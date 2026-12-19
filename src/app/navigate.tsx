import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  StyleSheet,
  View,
  Pressable,
  ScrollView,
  Platform,
  ActivityIndicator,
  Modal,
  Dimensions,
  Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import * as Location from 'expo-location';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import {
  Coord,
  TravelMode,
  NavigationStep,
  SpeedBump,
  RoadHazard,
  computeRoadRoute,
  fetchSpeedBumpsAlongRoute,
  detectRouteHazards,
  haversineDistanceMeters,
  distanceToPolylineMeters,
  computeBearingDegrees,
  getManeuverIconName,
  formatDistance,
  formatDuration,
  formatArrivalTime,
  formatKsh,
  calculateFareAmount,
  isValidCoord,
} from '@/utils/maps';

let MapView: any = null;
let Marker: any = null;
let Polyline: any = null;

if (Platform.OS !== 'web') {
  try {
    const Maps = require('react-native-maps');
    MapView = Maps.default;
    Marker = Maps.Marker;
    Polyline = Maps.Polyline;
  } catch {
    // Fallback when native maps module is unavailable
  }
}

const { width, height } = Dimensions.get('window');

export default function NavigateScreen() {
  const params = useLocalSearchParams();

  const pickupLabel = (params.pickup as string) || 'Start Location';
  const destinationLabel = (params.destination as string) || 'Destination';
  const initialMode: TravelMode =
    params.travelMode === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'DRIVE';

  const pickupLat = parseFloat(params.pickupLat as string);
  const pickupLng = parseFloat(params.pickupLng as string);
  const destLat = parseFloat(params.destLat as string);
  const destLng = parseFloat(params.destLng as string);

  const validOrigin = isValidCoord(pickupLat, pickupLng);
  const validDest = isValidCoord(destLat, destLng);

  const initialOrigin: Coord | null = validOrigin
    ? { latitude: pickupLat, longitude: pickupLng, label: pickupLabel }
    : null;
  const destination: Coord | null = validDest
    ? { latitude: destLat, longitude: destLng, label: destinationLabel }
    : null;

  const [travelMode, setTravelMode] = useState<TravelMode>(initialMode);
  const [routeCoords, setRouteCoords] = useState<Coord[]>([]);
  const [steps, setSteps] = useState<NavigationStep[]>([]);
  const [totalDistanceMeters, setTotalDistanceMeters] = useState(0);
  const [totalDurationSec, setTotalDurationSec] = useState(0);
  const [loadingRoute, setLoadingRoute] = useState(true);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [speedBumps, setSpeedBumps] = useState<SpeedBump[]>([]);
  const [hazards, setHazards] = useState<RoadHazard[]>([]);
  const [showTypingWarning, setShowTypingWarning] = useState(false);

  // Live GPS tracking state
  const [userPos, setUserPos] = useState<Coord | null>(initialOrigin);
  const [userHeading, setUserHeading] = useState<number>(0);
  const [speedKmh, setSpeedKmh] = useState<number>(0);
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [distanceToNextTurn, setDistanceToNextTurn] = useState<number>(0);
  const [followingCamera, setFollowingCamera] = useState(true);
  const [arrived, setArrived] = useState(false);

  // Zoom state (show speed bumps cleanly when zoomed in)
  const [regionDelta, setRegionDelta] = useState(0.015);
  const [stepsModalVisible, setStepsModalVisible] = useState(false);

  // Polyline trimming (vanishing path) state
  const [visibleRouteCoords, setVisibleRouteCoords] = useState<Coord[]>([]);

  const mapRef = useRef<any>(null);
  const routeRequestIdRef = useRef(0);
  const lastRerouteMsRef = useRef(0);
  const userDraggingRef = useRef(false);
  const hasFittedInitialRef = useRef(false);
  const arrivalCountRef = useRef(0);
  const lastClosestIdxRef = useRef(0);
  const spokenBumpRef = useRef<string | null>(null);

  const loadRoute = useCallback(
    async (originCoord: Coord, destCoord: Coord, mode: TravelMode, isReroute = false) => {
      const requestId = ++routeRequestIdRef.current;
      if (!isReroute) setLoadingRoute(true);
      setRouteError(null);
      lastClosestIdxRef.current = 0;
      arrivalCountRef.current = 0;

      try {
        const result = await computeRoadRoute(originCoord, destCoord, mode);
        if (requestId !== routeRequestIdRef.current) return;

        setRouteCoords(result.coordinates);
        setSteps(result.steps);
        setTotalDistanceMeters(result.distanceMeters);
        setTotalDurationSec(result.durationSeconds);
        setActiveStepIndex(0);
        setArrived(false);
        if (result.steps[0]) {
          setDistanceToNextTurn(result.steps[0].distanceMeters);
        }

        // Detect geographic landmarks, mountain passes, rivers & speed limits
        const detectedHazards = detectRouteHazards(result.coordinates, result.steps);
        setHazards(detectedHazards);

        // Fetch real mapped speed bumps from OpenStreetMap along this route
        fetchSpeedBumpsAlongRoute(result.coordinates).then((bumps) => {
          if (requestId === routeRequestIdRef.current) {
            setSpeedBumps(bumps);
          }
        });

        // On initial load, briefly frame the full route so the user sees the road path clearly
        if (
          !isReroute &&
          !hasFittedInitialRef.current &&
          Platform.OS !== 'web' &&
          mapRef.current &&
          result.coordinates.length >= 2
        ) {
          hasFittedInitialRef.current = true;
          setTimeout(() => {
            try {
              mapRef.current?.fitToCoordinates(result.coordinates, {
                edgePadding: { top: 170, right: 50, bottom: 180, left: 50 },
                animated: true,
              });
            } catch {
              // Ignore if map isn't ready
            }
          }, 350);
        }
      } catch (err: any) {
        if (requestId !== routeRequestIdRef.current) return;
        setRouteError(err?.message || 'Unable to compute navigation route.');
      } finally {
        if (requestId === routeRequestIdRef.current) {
          setLoadingRoute(false);
        }
      }
    },
    []
  );

  // Initial route calculation
  useEffect(() => {
    if (!destination) {
      setRouteError('Missing destination coordinates. Return to the map and select a destination.');
      setLoadingRoute(false);
      return;
    }

    if (initialOrigin) {
      loadRoute(initialOrigin, destination, travelMode, false);
    } else {
      // Grab live GPS if pickup wasn't passed
      Location.requestForegroundPermissionsAsync()
        .then(async ({ status }) => {
          if (status !== 'granted') {
            setRouteError('Location permission required to start live navigation.');
            setLoadingRoute(false);
            return;
          }
          const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
          const liveStart: Coord = { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
          setUserPos(liveStart);
          await loadRoute(liveStart, destination, travelMode, false);
        })
        .catch(() => {
          setRouteError('Could not detect your starting location.');
          setLoadingRoute(false);
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [travelMode]);

  // Compute vanishing route polyline (trims passed points behind userPos)
  useEffect(() => {
    if (!userPos || routeCoords.length < 2) {
      setVisibleRouteCoords(routeCoords);
      return;
    }

    // Search window around lastClosestIdxRef for performance
    const searchStart = Math.max(0, lastClosestIdxRef.current - 5);
    const searchEnd = Math.min(routeCoords.length - 1, lastClosestIdxRef.current + 40);

    let minDistance = Infinity;
    let bestIdx = lastClosestIdxRef.current;

    for (let i = searchStart; i <= searchEnd; i++) {
      const dist = haversineDistanceMeters(userPos, routeCoords[i]);
      if (dist < minDistance) {
        minDistance = dist;
        bestIdx = i;
      }
    }

    // Full scan fallback if position jumped outside window
    if (minDistance > 150) {
      for (let i = 0; i < routeCoords.length; i++) {
        const dist = haversineDistanceMeters(userPos, routeCoords[i]);
        if (dist < minDistance) {
          minDistance = dist;
          bestIdx = i;
        }
      }
    }

    lastClosestIdxRef.current = bestIdx;
    const trimmed = [userPos, ...routeCoords.slice(bestIdx + 1)];
    setVisibleRouteCoords(trimmed.length >= 2 ? trimmed : routeCoords);
  }, [userPos, routeCoords]);

  // Live GPS tracking while traveling
  useEffect(() => {
    if (Platform.OS === 'web' || !destination) return;
    let mounted = true;
    let sub: Location.LocationSubscription | undefined;

    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted' || !mounted) return;

        sub = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.BestForNavigation,
            timeInterval: 1000,
            distanceInterval: 2,
          },
          (loc) => {
            if (!mounted) return;
            const liveCoord: Coord = {
              latitude: loc.coords.latitude,
              longitude: loc.coords.longitude,
            };
            setUserPos(liveCoord);

            const rawSpeed = loc.coords.speed;
            const kmh = rawSpeed && rawSpeed > 0 ? Math.round(rawSpeed * 3.6) : 0;
            setSpeedKmh(kmh);

            // Use real GPS heading when moving, else point along the upcoming route step
            const rawHeading = loc.coords.heading;
            let resolvedHeading: number | null =
              typeof rawHeading === 'number' && rawHeading >= 0 ? rawHeading : null;

            if (resolvedHeading === null) {
              const target = steps[activeStepIndex]?.endLocation || destination;
              if (target) {
                resolvedHeading = computeBearingDegrees(liveCoord, target);
              }
            }
            if (resolvedHeading !== null) {
              setUserHeading(resolvedHeading);
            }

            // Robust multi-fix arrival check (requires 3 consecutive close + slow fixes)
            const distToDest = haversineDistanceMeters(liveCoord, destination);
            const accuracy = typeof loc.coords.accuracy === 'number' ? loc.coords.accuracy : 10;
            if (distToDest <= 28 && accuracy < 100 && kmh <= 8) {
              arrivalCountRef.current += 1;
              if (arrivalCountRef.current >= 3) {
                setArrived(true);
                setFollowingCamera(false);
                if (mapRef.current && Platform.OS !== 'web') {
                  try {
                    mapRef.current.animateCamera(
                      {
                        center: destination,
                        heading: 0,
                        pitch: 0,
                        zoom: 15.5,
                      },
                      { duration: 800 }
                    );
                  } catch {
                    // Ignore
                  }
                }
              }
            } else {
              arrivalCountRef.current = 0;
            }

            // Smooth 3D follow camera with speed-based dynamic zoom
            if (followingCamera && !userDraggingRef.current && mapRef.current && !arrived) {
              const dynamicZoom = kmh > 60 ? 15.5 : kmh > 30 ? 16.5 : 17.2;
              try {
                mapRef.current.animateCamera(
                  {
                    center: liveCoord,
                    heading: resolvedHeading ?? 0,
                    pitch: 45,
                    zoom: dynamicZoom,
                  },
                  { duration: 600 }
                );
              } catch {
                // Ignore if camera API isn't ready
              }
            }
          }
        );
      } catch {
        // Ignore watch errors
      }
    })();

    return () => {
      mounted = false;
      sub?.remove();
    };
  }, [destination, followingCamera, steps, activeStepIndex, arrived]);

  // Update active turn step, distance countdown, and off-route rerouting from live position
  useEffect(() => {
    if (!userPos || steps.length === 0 || arrived) return;

    const currentStep = steps[activeStepIndex];
    if (currentStep) {
      const dist = haversineDistanceMeters(userPos, currentStep.endLocation);
      setDistanceToNextTurn(dist);

      if (dist <= 32 && activeStepIndex < steps.length - 1) {
        setActiveStepIndex((idx) => Math.min(idx + 1, steps.length - 1));
      }
    }

    // Off-route check (> 70 m off road polyline, max once every 15 seconds)
    if (destination && routeCoords.length >= 2) {
      const offRouteDist = distanceToPolylineMeters(userPos, routeCoords);
      const now = Date.now();
      if (offRouteDist > 70 && now - lastRerouteMsRef.current > 15000) {
        lastRerouteMsRef.current = now;
        loadRoute(userPos, destination, travelMode, true);
      }
    }
  }, [userPos, steps, activeStepIndex, arrived, destination, routeCoords, travelMode, loadRoute]);

  // Remaining distance & ETA computed dynamically from current step onward
  const { remainingMeters, remainingSeconds } = useMemo(() => {
    if (steps.length === 0) {
      return { remainingMeters: totalDistanceMeters, remainingSeconds: totalDurationSec };
    }
    const current = steps[activeStepIndex];
    let meters = Math.min(current?.distanceMeters || distanceToNextTurn, distanceToNextTurn);
    let secs =
      current && current.distanceMeters > 0
        ? current.durationSeconds * Math.min(1, meters / current.distanceMeters)
        : 0;

    for (let i = activeStepIndex + 1; i < steps.length; i++) {
      meters += steps[i].distanceMeters;
      secs += steps[i].durationSeconds;
    }

    return {
      remainingMeters: Math.max(0, meters),
      remainingSeconds: Math.max(0, secs),
    };
  }, [steps, activeStepIndex, distanceToNextTurn, totalDistanceMeters, totalDurationSec]);

  // Check if a real OSM speed bump is right ahead (within 180 m)
  const upcomingSpeedBump = useMemo(() => {
    if (!userPos || speedBumps.length === 0) return null;
    let closest: { bump: SpeedBump; distance: number } | null = null;
    for (const bump of speedBumps) {
      const d = haversineDistanceMeters(userPos, {
        latitude: bump.latitude,
        longitude: bump.longitude,
      });
      if (d <= 180 && (!closest || d < closest.distance)) {
        closest = { bump, distance: d };
      }
    }
    return closest;
  }, [userPos, speedBumps]);

  // "Caution: Do Not Type & Drive" distraction listener
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      if (speedKmh > 12) {
        setShowTypingWarning(true);
        Keyboard.dismiss();
      }
    });
    return () => sub.remove();
  }, [speedKmh]);

  // Voice announcement when approaching a speed bump within 150m
  useEffect(() => {
    if (upcomingSpeedBump && upcomingSpeedBump.distance <= 150) {
      const bumpId = upcomingSpeedBump.bump.id;
      if (spokenBumpRef.current !== bumpId) {
        spokenBumpRef.current = bumpId;
        const text = `Speed bump ahead in ${Math.round(upcomingSpeedBump.distance)} meters. Slow down.`;
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          try {
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.rate = 1.0;
            window.speechSynthesis.speak(utterance);
          } catch {
            // Speech unavailable
          }
        }
      }
    }
  }, [upcomingSpeedBump]);

  const currentStep = steps[activeStepIndex];
  const nextStep = steps[activeStepIndex + 1];
  const showSpeedBumpsOnMap = regionDelta < 0.03;

  const handleRecenterFollow = () => {
    setFollowingCamera(true);
    if (userPos && mapRef.current && Platform.OS !== 'web') {
      try {
        mapRef.current.animateCamera(
          {
            center: userPos,
            heading: userHeading,
            pitch: 45,
            zoom: 17.2,
          },
          { duration: 650 }
        );
      } catch {
        // Ignore
      }
    }
  };

  const handleShowOverview = () => {
    setFollowingCamera(false);
    if (routeCoords.length >= 2 && mapRef.current && Platform.OS !== 'web') {
      try {
        mapRef.current.fitToCoordinates(routeCoords, {
          edgePadding: { top: 170, right: 50, bottom: 180, left: 50 },
          animated: true,
        });
      } catch {
        // Ignore
      }
    }
  };

  const initialRegion = initialOrigin
    ? {
        latitude: initialOrigin.latitude,
        longitude: initialOrigin.longitude,
        latitudeDelta: 0.015,
        longitudeDelta: 0.015,
      }
    : destination
      ? {
          latitude: destination.latitude,
          longitude: destination.longitude,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        }
      : undefined;

  return (
    <View style={styles.container}>
      {/* Live Navigation Map */}
      {Platform.OS === 'web' || !MapView || !initialRegion ? (
        <View style={styles.webDirectionsContainer}>
          <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
            <View style={styles.webHeader}>
              <Pressable style={styles.webBackBtn} onPress={() => router.back()}>
                <Ionicons name="arrow-back" size={20} color="#111827" />
              </Pressable>
              <View style={{ flex: 1 }}>
                <ThemedText type="defaultSemiBold" numberOfLines={1}>
                  Turn-by-Turn Directions
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                  {destinationLabel}
                </ThemedText>
              </View>
            </View>

            {loadingRoute ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color="#16a34a" />
                <ThemedText type="small" style={{ marginTop: 10 }}>
                  Calculating road route & turn instructions...
                </ThemedText>
              </View>
            ) : routeError ? (
              <View style={styles.centerBox}>
                <ThemedText type="small" style={{ color: '#dc2626', textAlign: 'center' }}>
                  {routeError}
                </ThemedText>
              </View>
            ) : (
              <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
                <View style={styles.webEtaCard}>
                  <ThemedText type="title" style={{ color: '#fff', fontSize: 22 }}>
                    {formatDuration(remainingSeconds)}
                  </ThemedText>
                  <ThemedText style={{ color: '#d1fae5', fontSize: 13 }}>
                    {formatDistance(remainingMeters)} • Arrive {formatArrivalTime(remainingSeconds)}
                  </ThemedText>
                </View>

                {steps.map((s) => (
                  <View key={s.index} style={styles.stepListItem}>
                    <View style={styles.stepIconCircle}>
                      <MaterialCommunityIcons
                        name={getManeuverIconName(s.maneuver)}
                        size={20}
                        color="#065f46"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <ThemedText type="defaultSemiBold" style={{ fontSize: 14 }}>
                        {s.instruction}
                      </ThemedText>
                      <ThemedText type="small" themeColor="textSecondary">
                        {s.distanceText} • {s.durationText}
                      </ThemedText>
                    </View>
                  </View>
                ))}
              </ScrollView>
            )}
          </SafeAreaView>
        </View>
      ) : (
        <MapView
          ref={mapRef}
          style={styles.map}
          provider="google"
          initialRegion={initialRegion}
          showsUserLocation={false}
          showsCompass={false}
          showsTraffic={true}
          showsBuildings={true}
          onPanDrag={() => {
            userDraggingRef.current = true;
            setFollowingCamera(false);
          }}
          onRegionChangeComplete={(reg: any) => {
            userDraggingRef.current = false;
            if (typeof reg?.latitudeDelta === 'number') {
              setRegionDelta(reg.latitudeDelta);
            }
          }}>
          {/* Vanishing road route polyline (trims passed path behind vehicle location) */}
          {(visibleRouteCoords.length >= 2 ? visibleRouteCoords : routeCoords).length >= 2 && (
            <>
              <Polyline
                coordinates={visibleRouteCoords.length >= 2 ? visibleRouteCoords : routeCoords}
                strokeColor="#065f46"
                strokeWidth={9}
                lineCap="round"
                lineJoin="round"
                geodesic={true}
              />
              <Polyline
                coordinates={visibleRouteCoords.length >= 2 ? visibleRouteCoords : routeCoords}
                strokeColor="#22c55e"
                strokeWidth={5}
                lineCap="round"
                lineJoin="round"
                geodesic={true}
              />
            </>
          )}

          {/* Highlight active upcoming maneuver segment */}
          {currentStep && currentStep.coordinates.length >= 2 && (
            <Polyline
              coordinates={currentStep.coordinates}
              strokeColor="#bbf7d0"
              strokeWidth={3}
              lineCap="round"
              lineJoin="round"
              geodesic={true}
            />
          )}

          {/* Real OpenStreetMap speed bump markers when zoomed in */}
          {showSpeedBumpsOnMap &&
            speedBumps.map((bump) => (
              <Marker
                key={bump.id}
                coordinate={{ latitude: bump.latitude, longitude: bump.longitude }}
                anchor={{ x: 0.5, y: 0.5 }}
                title="Speed Bump"
                description={`Traffic calming (${bump.kind})`}>
                <View style={styles.speedBumpBadge}>
                  <MaterialCommunityIcons name="speedometer-slow" size={14} color="#78350f" />
                </View>
              </Marker>
            ))}

          {/* Geographic Features & Road Hazard Markers */}
          {hazards.map((h) => (
            <Marker
              key={h.id}
              coordinate={{ latitude: h.latitude, longitude: h.longitude }}
              title={h.title}
              description={h.description}>
              <View
                style={[
                  styles.hazardBadge,
                  h.severity === 'warning' && { backgroundColor: '#fef08a', borderColor: '#b45309' },
                  h.severity === 'danger' && { backgroundColor: '#fecdd3', borderColor: '#e11d48' },
                ]}>
                <MaterialCommunityIcons
                  name={h.icon as any}
                  size={14}
                  color={h.severity === 'warning' ? '#78350f' : h.severity === 'danger' ? '#9f1239' : '#0369a1'}
                />
              </View>
            </Marker>
          ))}

          {/* Destination pin */}
          {destination && (
            <Marker
              coordinate={{ latitude: destination.latitude, longitude: destination.longitude }}
              title={destinationLabel}>
              <View style={styles.destPin}>
                <Ionicons name="flag" size={18} color="#fff" />
              </View>
            </Marker>
          )}

          {/* Live moving GPS navigation puck rotated to heading */}
          {userPos && (
            <Marker
              coordinate={{ latitude: userPos.latitude, longitude: userPos.longitude }}
              anchor={{ x: 0.5, y: 0.5 }}
              flat={true}
              rotation={userHeading}>
              <View style={styles.livePuckOuter}>
                <View style={styles.livePuckInner}>
                  <Ionicons name="navigate" size={16} color="#fff" />
                </View>
              </View>
            </Marker>
          )}
        </MapView>
      )}

      {/* Top Turn-by-Turn Banner (Native) */}
      {Platform.OS !== 'web' && MapView && (
        <SafeAreaView style={styles.topOverlay} edges={['top']}>
          {loadingRoute ? (
            <View style={styles.navBanner}>
              <ActivityIndicator size="small" color="#fff" />
              <ThemedText style={styles.navInstructionText}>
                Calculating exact road route...
              </ThemedText>
            </View>
          ) : routeError ? (
            <View style={[styles.navBanner, { backgroundColor: '#991b1b' }]}>
              <Ionicons name="alert-circle" size={26} color="#fff" />
              <ThemedText style={[styles.navInstructionText, { flex: 1 }]}>
                {routeError}
              </ThemedText>
            </View>
          ) : arrived ? (
            <View style={[styles.navBanner, { backgroundColor: '#15803d' }]}>
              <MaterialCommunityIcons name="flag-checkered" size={32} color="#fff" />
              <View style={{ flex: 1 }}>
                <ThemedText style={styles.navDistanceText}>You have arrived</ThemedText>
                <ThemedText style={styles.navInstructionText} numberOfLines={1}>
                  {destinationLabel}
                </ThemedText>
              </View>
            </View>
          ) : currentStep ? (
            <View>
              <Pressable
                style={styles.navBanner}
                onPress={() => setStepsModalVisible(true)}>
                <View style={styles.maneuverBox}>
                  <MaterialCommunityIcons
                    name={getManeuverIconName(currentStep.maneuver)}
                    size={34}
                    color="#fff"
                  />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <ThemedText style={styles.navDistanceText}>
                    {formatDistance(distanceToNextTurn)}
                  </ThemedText>
                  <ThemedText style={styles.navInstructionText} numberOfLines={2}>
                    {currentStep.instruction}
                  </ThemedText>
                </View>
              </Pressable>

              {nextStep && (
                <View style={styles.thenPill}>
                  <ThemedText style={styles.thenText}>Then</ThemedText>
                  <MaterialCommunityIcons
                    name={getManeuverIconName(nextStep.maneuver)}
                    size={16}
                    color="#d1fae5"
                  />
                  <ThemedText style={styles.thenInstruction} numberOfLines={1}>
                    {nextStep.instruction}
                  </ThemedText>
                </View>
              )}
            </View>
          ) : null}

          {/* Real Speed Bump Ahead Warning */}
          {upcomingSpeedBump && !arrived && (
            <View style={styles.speedBumpAlert}>
              <MaterialCommunityIcons name="speedometer-slow" size={18} color="#78350f" />
              <ThemedText style={styles.speedBumpAlertText}>
                Speed bump ahead • {formatDistance(upcomingSpeedBump.distance)}
              </ThemedText>
            </View>
          )}
        </SafeAreaView>
      )}

      {/* Floating Right Controls (Native) */}
      {Platform.OS !== 'web' && MapView && (
        <View style={styles.sideControls}>
          <View style={styles.speedCircle}>
            <ThemedText style={styles.speedValue}>{speedKmh}</ThemedText>
            <ThemedText style={styles.speedUnit}>km/h</ThemedText>
          </View>

          <Pressable style={styles.controlBtn} onPress={handleShowOverview}>
            <Ionicons name="map-outline" size={20} color="#111827" />
          </Pressable>

          <Pressable
            style={[
              styles.controlBtn,
              followingCamera && { backgroundColor: '#2563eb' },
            ]}
            onPress={handleRecenterFollow}>
            <Ionicons
              name="locate"
              size={20}
              color={followingCamera ? '#fff' : '#2563eb'}
            />
          </Pressable>

          <Pressable
            style={styles.controlBtn}
            onPress={() =>
              setTravelMode((m) => (m === 'DRIVE' ? 'TWO_WHEELER' : 'DRIVE'))
            }>
            <MaterialCommunityIcons
              name={travelMode === 'TWO_WHEELER' ? 'motorbike' : 'car'}
              size={20}
              color="#111827"
            />
          </Pressable>
        </View>
      )}

      {/* Bottom Live ETA Bar (Native) */}
      {Platform.OS !== 'web' && MapView && (
        <View style={styles.bottomBar}>
          <View style={{ flex: 1 }}>
            <ThemedText style={styles.etaMainText}>
              {loadingRoute ? '--' : formatDuration(remainingSeconds)}
            </ThemedText>
            <ThemedText style={styles.etaSubText}>
              {loadingRoute
                ? 'Calculating...'
                : `${formatDistance(remainingMeters)} • Arrive ${formatArrivalTime(remainingSeconds)}`}
            </ThemedText>
            {showSpeedBumpsOnMap && speedBumps.length > 0 && (
              <ThemedText style={styles.bumpCountText}>
                {speedBumps.length} speed bump{speedBumps.length === 1 ? '' : 's'} mapped on route
              </ThemedText>
            )}
          </View>

          <Pressable
            style={styles.stepsBtn}
            onPress={() => setStepsModalVisible(true)}>
            <Ionicons name="list" size={18} color="#111827" />
            <ThemedText type="smallBold">Steps</ThemedText>
          </Pressable>

          <Pressable style={styles.exitBtn} onPress={() => router.back()}>
            <ThemedText style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>
              Exit
            </ThemedText>
          </Pressable>
        </View>
      )}

      {/* Full Turn-by-Turn Steps Modal */}
      <Modal
        visible={stepsModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setStepsModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <ThemedText type="defaultSemiBold" style={{ fontSize: 17 }}>
                Driving Directions ({steps.length})
              </ThemedText>
              <Pressable onPress={() => setStepsModalVisible(false)}>
                <Ionicons name="close" size={24} color="#111827" />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={{ gap: 8, paddingBottom: 24 }}>
              {steps.map((s) => {
                const isCurrent = s.index === activeStepIndex;
                return (
                  <View
                    key={s.index}
                    style={[
                      styles.stepListItem,
                      isCurrent && styles.stepListItemActive,
                    ]}>
                    <View
                      style={[
                        styles.stepIconCircle,
                        isCurrent && { backgroundColor: '#16a34a' },
                      ]}>
                      <MaterialCommunityIcons
                        name={getManeuverIconName(s.maneuver)}
                        size={20}
                        color={isCurrent ? '#fff' : '#065f46'}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <ThemedText type="defaultSemiBold" style={{ fontSize: 14 }}>
                        {s.instruction}
                      </ThemedText>
                      <ThemedText type="small" themeColor="textSecondary">
                        {s.distanceText} • {s.durationText}
                      </ThemedText>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* "Caution: Do Not Type & Drive" Warning Modal */}
      <Modal
        visible={showTypingWarning}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setShowTypingWarning(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.warningCard}>
            <View style={styles.warningIconCircle}>
              <Ionicons name="warning" size={32} color="#dc2626" />
            </View>
            <ThemedText type="subtitle" style={{ color: '#111827', textAlign: 'center', fontSize: 18 }}>
              Caution: Do Not Type & Drive!
            </ThemedText>
            <ThemedText type="small" style={{ color: '#4b5563', textAlign: 'center', lineHeight: 20 }}>
              Interactive typing is strictly disabled while your vehicle is moving ({speedKmh} km/h) to prevent driver distraction. Please focus on the road.
            </ThemedText>
            <Pressable style={styles.warningBtn} onPress={() => setShowTypingWarning(false)}>
              <ThemedText style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>
                I Understand & Safe Drive
              </ThemedText>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* "You Have Arrived Safely!" Celebration Completion Modal */}
      <Modal
        visible={arrived}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {}}>
        <View style={styles.modalOverlay}>
          <View style={styles.arrivalCard}>
            <View style={styles.arrivalIconCircle}>
              <MaterialCommunityIcons name="party-popper" size={36} color="#15803d" />
            </View>
            <ThemedText type="subtitle" style={{ color: '#111827', textAlign: 'center', fontSize: 20 }}>
              You Have Arrived Safely! 🎉
            </ThemedText>
            <ThemedText type="small" style={{ color: '#4b5563', textAlign: 'center' }}>
              Destination reached at {destinationLabel}
            </ThemedText>

            <View style={styles.summaryBox}>
              <View style={styles.summaryItem}>
                <ThemedText type="small" themeColor="textSecondary">Distance</ThemedText>
                <ThemedText type="defaultSemiBold">{formatDistance(totalDistanceMeters)}</ThemedText>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryItem}>
                <ThemedText type="small" themeColor="textSecondary">Time Taken</ThemedText>
                <ThemedText type="defaultSemiBold">{formatDuration(totalDurationSec)}</ThemedText>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryItem}>
                <ThemedText type="small" themeColor="textSecondary">Total Fare</ThemedText>
                <ThemedText type="defaultSemiBold" style={{ color: '#16a34a' }}>
                  {formatKsh(calculateFareAmount(totalDistanceMeters / 1000, 'swiftx'))}
                </ThemedText>
              </View>
            </View>

            <Pressable
              style={styles.completeBtn}
              onPress={() => router.replace('/')}>
              <ThemedText style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>
                Complete Ride & Finish
              </ThemedText>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  map: {
    width,
    height,
  },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: Spacing.three,
    right: Spacing.three,
    zIndex: 30,
    gap: 6,
  },
  navBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#064e3b',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  maneuverBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#047857',
    justifyContent: 'center',
    alignItems: 'center',
  },
  navDistanceText: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '800',
    lineHeight: 26,
  },
  navInstructionText: {
    color: '#ecfdf5',
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 19,
  },
  thenPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#065f46',
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    marginLeft: 18,
    paddingHorizontal: 12,
    paddingVertical: 5,
    gap: 6,
    maxWidth: '88%',
  },
  thenText: {
    color: '#a7f3d0',
    fontSize: 11,
    fontWeight: '700',
  },
  thenInstruction: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
  },
  speedBumpAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#fef3c7',
    borderColor: '#f59e0b',
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
  },
  speedBumpAlertText: {
    color: '#78350f',
    fontSize: 12,
    fontWeight: '700',
  },
  sideControls: {
    position: 'absolute',
    right: Spacing.three,
    bottom: 130,
    gap: 10,
    alignItems: 'center',
    zIndex: 25,
  },
  speedCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#111827',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
  },
  speedValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111827',
    lineHeight: 18,
  },
  speedUnit: {
    fontSize: 9,
    fontWeight: '600',
    color: '#6b7280',
  },
  controlBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: Spacing.four,
    paddingTop: 14,
    paddingBottom: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 10,
  },
  etaMainText: {
    fontSize: 22,
    fontWeight: '800',
    color: '#15803d',
  },
  etaSubText: {
    fontSize: 13,
    color: '#4b5563',
    fontWeight: '600',
  },
  bumpCountText: {
    fontSize: 11,
    color: '#b45309',
    fontWeight: '600',
    marginTop: 2,
  },
  stepsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 18,
  },
  exitBtn: {
    backgroundColor: '#dc2626',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 18,
  },
  livePuckOuter: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(37, 99, 235, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  livePuckInner: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#2563eb',
    borderWidth: 2,
    borderColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  speedBumpBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#fef08a',
    borderWidth: 1.5,
    borderColor: '#b45309',
    justifyContent: 'center',
    alignItems: 'center',
  },
  destPin: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#dc2626',
    borderWidth: 2,
    borderColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: height * 0.72,
    paddingHorizontal: Spacing.four,
    paddingTop: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  stepListItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#f8fafc',
  },
  stepListItemActive: {
    backgroundColor: '#dcfce7',
    borderWidth: 1,
    borderColor: '#16a34a',
  },
  stepIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#d1fae5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  webDirectionsContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  webHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  webBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  webEtaCard: {
    backgroundColor: '#064e3b',
    borderRadius: 16,
    padding: 16,
    gap: 2,
  },
  hazardBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#e0f2fe',
    borderWidth: 1.5,
    borderColor: '#0284c7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  warningCard: {
    backgroundColor: '#fff',
    borderRadius: 24,
    margin: 24,
    padding: 24,
    alignItems: 'center',
    gap: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 10,
  },
  warningIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#fee2e2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  warningBtn: {
    backgroundColor: '#dc2626',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 24,
    width: '100%',
    alignItems: 'center',
    marginTop: 6,
  },
  arrivalCard: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    alignItems: 'center',
    gap: 12,
    width: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 12,
  },
  arrivalIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#dcfce7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  summaryBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 16,
    padding: 14,
    marginVertical: 10,
    width: '100%',
    justifyContent: 'space-around',
  },
  summaryItem: {
    alignItems: 'center',
    gap: 4,
  },
  summaryDivider: {
    width: 1,
    height: 32,
    backgroundColor: '#e2e8f0',
  },
  completeBtn: {
    backgroundColor: '#16a34a',
    borderRadius: 16,
    paddingVertical: 15,
    width: '100%',
    alignItems: 'center',
    marginTop: 4,
  },
});
