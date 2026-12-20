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
  Animated,
  Alert,
  Image,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import * as Location from 'expo-location';
import * as Speech from 'expo-speech';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { supabase } from '@/utils/supabase/client';
import { useAuth } from '@/context/AuthContext';
import {
  Coord,
  TravelMode,
  NavigationStep,
  SpeedBump,
  SpeedLimitSegment,
  RoadSign,
  NearbyPoi,
  RoadHazard,
  computeRoadRoute,
  fetchSpeedBumpsAlongRoute,
  fetchRoadSignsAlongRoute,
  fetchSpeedLimitsAlongRoute,
  fetchNearbyPoisAroundCoord,
  getSpeedLimitAtPosition,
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
const TRAFFIC_OFFICER_ICON = require('@/assets/images/traffic-officer.png');

export default function NavigateScreen() {
  const params = useLocalSearchParams();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();

  const rideId = typeof params.rideId === 'string' ? params.rideId : '';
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
  const [speedLimitSegments, setSpeedLimitSegments] = useState<SpeedLimitSegment[]>([]);
  const [roadSigns, setRoadSigns] = useState<RoadSign[]>([]);
  const [nearbyPois, setNearbyPois] = useState<NearbyPoi[]>([]);
  const [dbHazards, setDbHazards] = useState<RoadHazard[]>([]);
  const [hazards, setHazards] = useState<RoadHazard[]>([]);
  const [showTypingWarning, setShowTypingWarning] = useState(false);
  const [muted, setMuted] = useState(false);
  const [reportingPolice, setReportingPolice] = useState(false);

  // Live GPS tracking state
  const [userPos, setUserPos] = useState<Coord | null>(initialOrigin);
  const [userHeading, setUserHeading] = useState<number>(0);
  const [speedKmh, setSpeedKmh] = useState<number>(0);
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [distanceToNextTurn, setDistanceToNextTurn] = useState<number>(0);
  const [followingCamera, setFollowingCamera] = useState(true);
  const [arrived, setArrived] = useState(false);
  const [rerouting, setRerouting] = useState(false);

  // Zoom state (show speed bumps cleanly when zoomed in)
  const [regionDelta, setRegionDelta] = useState(0.015);
  const [stepsModalVisible, setStepsModalVisible] = useState(false);

  // Polyline trimming (vanishing path) state
  const [visibleRouteCoords, setVisibleRouteCoords] = useState<Coord[]>([]);

  const mapRef = useRef<any>(null);
  const routeRequestIdRef = useRef(0);
  const lastRerouteMsRef = useRef(0);
  const offRouteCountRef = useRef(0);
  const userDraggingRef = useRef(false);
  const hasZoomedInitialRef = useRef(false);
  const arrivalCountRef = useRef(0);
  const lastClosestIdxRef = useRef(0);
  const spokenBumpRef = useRef<string | null>(null);
  const spokenSignRef = useRef<string | null>(null);
  const spokenPoliceRef = useRef<string | null>(null);
  const spokenStepRef = useRef<number>(-1);
  const lastOverspeedSpokenMsRef = useRef<number>(0);
  const lastPoiFetchPosRef = useRef<Coord | null>(null);
  const mutedRef = useRef(false);
  const typingWarningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hazardTileAnim = useRef(new Animated.Value(0)).current;
  const typingTileAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => { mutedRef.current = muted; }, [muted]);

  const speakAlert = useCallback((text: string) => {
    if (mutedRef.current || !text.trim()) return;
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.lang = 'en-GB';
          utterance.pitch = 1.1;
          utterance.rate = 0.95;
          window.speechSynthesis.speak(utterance);
        } catch {
          // Ignore web speech errors
        }
      }
      return;
    }

    try {
      Speech.stop();
      Speech.speak(text, {
        language: 'en-GB',
        pitch: 1.1,
        rate: 0.95,
      });
    } catch {
      // Ignore native speech errors
    }
  }, []);

  useEffect(() => {
    return () => {
      if (Platform.OS !== 'web') {
        Speech.stop().catch?.(() => {});
      }
    };
  }, []);

  // Refs for stable single-subscription GPS watcher
  const stepsRef = useRef<NavigationStep[]>([]);
  const activeStepIndexRef = useRef(0);
  const followingCameraRef = useRef(true);
  const arrivedRef = useRef(false);
  const routeCoordsRef = useRef<Coord[]>([]);
  const travelModeRef = useRef<TravelMode>(initialMode);
  const userHeadingRef = useRef(0);
  const speedKmhRef = useRef(0);

  useEffect(() => { stepsRef.current = steps; }, [steps]);
  useEffect(() => { activeStepIndexRef.current = activeStepIndex; }, [activeStepIndex]);
  useEffect(() => { followingCameraRef.current = followingCamera; }, [followingCamera]);
  useEffect(() => { arrivedRef.current = arrived; }, [arrived]);
  useEffect(() => { routeCoordsRef.current = routeCoords; }, [routeCoords]);
  useEffect(() => { travelModeRef.current = travelMode; }, [travelMode]);
  useEffect(() => { userHeadingRef.current = userHeading; }, [userHeading]);
  useEffect(() => { speedKmhRef.current = speedKmh; }, [speedKmh]);

  const zoomToLivePosition = useCallback(
    (center: Coord, headingDeg: number, kmh: number, duration = 650, forceStreetZoom = false) => {
      if (Platform.OS === 'web' || !mapRef.current) return;
      const dynamicZoom = forceStreetZoom
        ? 19
        : kmh > 60
          ? 16.2
          : kmh > 30
            ? 17.5
            : 18.6;
      const pitch = forceStreetZoom ? 50 : 45;
      try {
        mapRef.current.animateCamera(
          {
            center,
            heading: headingDeg,
            pitch,
            zoom: dynamicZoom,
          },
          { duration }
        );
      } catch {
        // Ignore if camera API isn't ready yet
      }
    },
    []
  );

  const loadRoute = useCallback(
    async (originCoord: Coord, destCoord: Coord, mode: TravelMode, isReroute = false) => {
      const requestId = ++routeRequestIdRef.current;
      if (isReroute) setRerouting(true);
      else setLoadingRoute(true);
      setRouteError(null);
      lastClosestIdxRef.current = 0;
      arrivalCountRef.current = 0;
      offRouteCountRef.current = 0;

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

        // Fetch real mapped speed bumps, road signs, speed limits & POIs from OpenStreetMap
        fetchSpeedBumpsAlongRoute(result.coordinates).then((bumps) => {
          if (requestId === routeRequestIdRef.current) {
            setSpeedBumps(bumps);
          }
        });

        fetchRoadSignsAlongRoute(result.coordinates).then((signs) => {
          if (requestId === routeRequestIdRef.current) {
            setRoadSigns(signs);
          }
        });

        fetchSpeedLimitsAlongRoute(result.coordinates).then((segments) => {
          if (requestId === routeRequestIdRef.current) {
            setSpeedLimitSegments(segments);
          }
        });

        const poiCenter = result.coordinates[0] || originCoord;
        lastPoiFetchPosRef.current = poiCenter;
        fetchNearbyPoisAroundCoord(poiCenter, 2000).then((pois) => {
          if (requestId === routeRequestIdRef.current) {
            setNearbyPois(pois);
          }
        });

        // Start Trip: zoom completely into the exact starting point of the path
        if (
          !isReroute &&
          Platform.OS !== 'web' &&
          mapRef.current &&
          result.coordinates.length >= 2
        ) {
          hasZoomedInitialRef.current = true;
          const startPoint = result.coordinates[0];
          const lookAhead = result.coordinates[Math.min(3, result.coordinates.length - 1)];
          const initialBearing = computeBearingDegrees(startPoint, lookAhead);
          setUserPos((prev) => prev || startPoint);
          setUserHeading(initialBearing);
          setFollowingCamera(true);
          setTimeout(() => {
            zoomToLivePosition(startPoint, initialBearing, speedKmhRef.current, 800, true);
          }, 220);

          if (result.steps[0]?.instruction) {
            spokenStepRef.current = 0;
            speakAlert(`Starting trip. ${result.steps[0].instruction}`);
          }
        }
      } catch (err: any) {
        if (requestId !== routeRequestIdRef.current) return;
        setRouteError(err?.message || 'Unable to compute navigation route.');
      } finally {
        if (requestId === routeRequestIdRef.current) {
          setLoadingRoute(false);
          setRerouting(false);
        }
      }
    },
    [zoomToLivePosition, speakAlert]
  );

  // Load crowdsourced active hazards & traffic officers from Supabase road_hazards (if migrated)
  useEffect(() => {
    let active = true;

    const mapRow = (row: any): RoadHazard | null => {
      if (typeof row?.lat !== 'number' || typeof row?.lng !== 'number') return null;
      const type = String(row.type || 'hazard');
      const isPolice = type === 'police';
      const isLimit = type === 'speed_limit';
      return {
        id: `db-${row.id}`,
        latitude: row.lat,
        longitude: row.lng,
        type: (isPolice || isLimit || type === 'construction' || type === 'stop' ? type : 'speed_bump') as RoadHazard['type'],
        title: isPolice
          ? 'Traffic Officers Ahead'
          : isLimit && row.value
            ? `Speed Limit: ${row.value} km/h`
            : type === 'construction'
              ? 'Road Construction'
              : 'Road Hazard',
        description: row.description || (isPolice ? 'Reported traffic checkpoint ahead.' : 'Drive carefully.'),
        icon: isPolice ? 'shield-account' : isLimit ? 'speedometer' : type === 'construction' ? 'cone' : 'alert',
        severity: isPolice ? 'danger' : isLimit ? 'info' : 'warning',
        speedLimitKmh: isLimit && typeof row.value === 'number' ? row.value : undefined,
      };
    };

    const loadDbHazards = async () => {
      try {
        const nowIso = new Date().toISOString();
        const { data, error } = await supabase
          .from('road_hazards')
          .select('id, lat, lng, type, value, description, expires_at')
          .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
          .limit(100);
        if (!active || error || !Array.isArray(data)) return;
        const mapped = data.map(mapRow).filter((x): x is RoadHazard => x !== null);
        setDbHazards(mapped);
      } catch {
        // Silently ignore if road_hazards migration hasn't been executed yet
      }
    };

    loadDbHazards();

    const channel = supabase
      .channel('nav-road-hazards')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'road_hazards' },
        (payload) => {
          if (!active) return;
          const mapped = mapRow(payload.new);
          if (mapped) {
            setDbHazards((prev) => [mapped, ...prev.filter((h) => h.id !== mapped.id)]);
          }
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, []);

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

  // Compute vanishing route polyline (trims passed points behind userPos with 20m jitter tolerance)
  useEffect(() => {
    if (!userPos || routeCoords.length < 2) {
      setVisibleRouteCoords(routeCoords);
      return;
    }

    // Search forward window around lastClosestIdxRef so GPS jitter doesn't jump the line backwards
    const searchStart = Math.max(0, lastClosestIdxRef.current);
    const searchEnd = Math.min(routeCoords.length - 1, lastClosestIdxRef.current + 45);

    let minDistance = Infinity;
    let bestIdx = lastClosestIdxRef.current;

    for (let i = searchStart; i <= searchEnd; i++) {
      const dist = haversineDistanceMeters(userPos, routeCoords[i]);
      if (dist < minDistance) {
        minDistance = dist;
        bestIdx = i;
      }
    }

    // Full scan fallback if position jumped outside window (e.g., after reroute)
    if (minDistance > 150) {
      for (let i = 0; i < routeCoords.length; i++) {
        const dist = haversineDistanceMeters(userPos, routeCoords[i]);
        if (dist < minDistance) {
          minDistance = dist;
          bestIdx = i;
        }
      }
    }

    // Only advance index when within 20m tolerance (or after a large jump)
    if (minDistance <= 20 || minDistance > 150 || bestIdx > lastClosestIdxRef.current) {
      lastClosestIdxRef.current = bestIdx;
    }
    const trimmed = [userPos, ...routeCoords.slice(lastClosestIdxRef.current + 1)];
    setVisibleRouteCoords(trimmed.length >= 2 ? trimmed : routeCoords);
  }, [userPos, routeCoords]);

  // Single continuous live GPS watcher (uses refs so it never re-subscribes per step/fix)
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
            let resolvedHeading: number =
              typeof rawHeading === 'number' && rawHeading >= 0
                ? rawHeading
                : userHeadingRef.current;

            if (typeof rawHeading !== 'number' || rawHeading < 0) {
              const target = stepsRef.current[activeStepIndexRef.current]?.endLocation || destination;
              if (target) {
                resolvedHeading = computeBearingDegrees(liveCoord, target);
              }
            }
            setUserHeading(resolvedHeading);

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

            // Off-route check: > 50m from route for 2 consecutive readings (prevents GPS jitter reroutes)
            const currentRoute = routeCoordsRef.current;
            if (currentRoute.length >= 2 && !arrivedRef.current) {
              const offRouteDist = distanceToPolylineMeters(liveCoord, currentRoute);
              if (offRouteDist > 50) {
                offRouteCountRef.current += 1;
                const now = Date.now();
                if (offRouteCountRef.current >= 2 && now - lastRerouteMsRef.current > 12000) {
                  offRouteCountRef.current = 0;
                  lastRerouteMsRef.current = now;
                  loadRoute(liveCoord, destination, travelModeRef.current, true);
                }
              } else {
                offRouteCountRef.current = 0;
              }
            }

            // Smooth 3D follow camera locked to driver GPS with speed-based dynamic zoom
            if (followingCameraRef.current && !userDraggingRef.current && !arrivedRef.current) {
              hasZoomedInitialRef.current = true;
              zoomToLivePosition(liveCoord, resolvedHeading, kmh, 600);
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
  }, [destination?.latitude, destination?.longitude, loadRoute, zoomToLivePosition]);

  // Update active turn step & distance countdown from live position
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
  }, [userPos, steps, activeStepIndex, arrived]);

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

  // Check if a real OSM speed bump is right ahead (within 150 m)
  const upcomingSpeedBump = useMemo(() => {
    if (!userPos || speedBumps.length === 0) return null;
    let closest: { bump: SpeedBump; distance: number } | null = null;
    for (const bump of speedBumps) {
      const d = haversineDistanceMeters(userPos, {
        latitude: bump.latitude,
        longitude: bump.longitude,
      });
      if (d <= 150 && (!closest || d < closest.distance)) {
        closest = { bump, distance: d };
      }
    }
    return closest;
  }, [userPos, speedBumps]);

  // Check if a real OSM road sign is ahead (within 100 m)
  const upcomingRoadSign = useMemo(() => {
    if (!userPos || roadSigns.length === 0) return null;
    let closest: { sign: RoadSign; distance: number } | null = null;
    for (const sign of roadSigns) {
      const d = haversineDistanceMeters(userPos, {
        latitude: sign.latitude,
        longitude: sign.longitude,
      });
      if (d <= 100 && (!closest || d < closest.distance)) {
        closest = { sign, distance: d };
      }
    }
    return closest;
  }, [userPos, roadSigns]);

  // Check if a crowdsourced traffic officer / police checkpoint is ahead (within 500 m)
  const upcomingPolice = useMemo(() => {
    if (!userPos || dbHazards.length === 0) return null;
    let closest: { hazard: RoadHazard; distance: number } | null = null;
    for (const h of dbHazards) {
      if (h.type !== 'police') continue;
      const d = haversineDistanceMeters(userPos, { latitude: h.latitude, longitude: h.longitude });
      if (d <= 500 && (!closest || d < closest.distance)) {
        closest = { hazard: h, distance: d };
      }
    }
    return closest;
  }, [userPos, dbHazards]);

  // Exact live speed limit at current GPS coordinate from OSM `maxspeed` ways or Supabase road_hazards
  const activeSpeedLimitInfo = useMemo(() => {
    return getSpeedLimitAtPosition(userPos, speedLimitSegments, dbHazards);
  }, [userPos, speedLimitSegments, dbHazards]);

  const activeSpeedLimit = activeSpeedLimitInfo?.limitKmh ?? null;
  const isOverSpeed = activeSpeedLimit !== null && speedKmh > activeSpeedLimit;

  // Refresh nearby POIs automatically whenever driver moves > 1 km
  useEffect(() => {
    if (!userPos) return;
    if (
      !lastPoiFetchPosRef.current ||
      haversineDistanceMeters(lastPoiFetchPosRef.current, userPos) > 1000
    ) {
      lastPoiFetchPosRef.current = userPos;
      fetchNearbyPoisAroundCoord(userPos, 2000).then((pois) => {
        if (pois.length > 0) setNearbyPois(pois);
      });
    }
  }, [userPos]);

  // Smooth fade/slide animation for top-right bump / sign / police alert tile
  useEffect(() => {
    Animated.timing(hazardTileAnim, {
      toValue: (upcomingSpeedBump || upcomingRoadSign || upcomingPolice) && !arrived ? 1 : 0,
      duration: 240,
      useNativeDriver: true,
    }).start();
  }, [upcomingSpeedBump, upcomingRoadSign, upcomingPolice, arrived, hazardTileAnim]);

  // "Caution: Do Not Type & Drive" distraction listener (smooth top-right pop-up tile)
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      if (speedKmhRef.current > 15) {
        setShowTypingWarning(true);
        Keyboard.dismiss();
        if (typingWarningTimerRef.current) {
          clearTimeout(typingWarningTimerRef.current);
        }
        typingWarningTimerRef.current = setTimeout(() => {
          setShowTypingWarning(false);
        }, 4500);
      }
    });
    return () => {
      sub.remove();
      if (typingWarningTimerRef.current) {
        clearTimeout(typingWarningTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    Animated.timing(typingTileAnim, {
      toValue: showTypingWarning ? 1 : 0,
      duration: 220,
      useNativeDriver: true,
    }).start();
  }, [showTypingWarning, typingTileAnim]);

  // Speak turn-by-turn instruction when advancing to a new step
  useEffect(() => {
    if (arrived || steps.length === 0) return;
    if (activeStepIndex > 0 && spokenStepRef.current !== activeStepIndex) {
      spokenStepRef.current = activeStepIndex;
      const step = steps[activeStepIndex];
      if (step?.instruction) {
        speakAlert(step.instruction);
      }
    }
  }, [activeStepIndex, steps, arrived, speakAlert]);

  // Voice announcement when approaching a speed bump within 150m
  useEffect(() => {
    if (upcomingSpeedBump && upcomingSpeedBump.distance <= 150) {
      const bumpId = upcomingSpeedBump.bump.id;
      if (spokenBumpRef.current !== bumpId) {
        spokenBumpRef.current = bumpId;
        speakAlert(`Speed bump in ${Math.round(upcomingSpeedBump.distance)} meters. Slow down.`);
      }
    }
  }, [upcomingSpeedBump, speakAlert]);

  // Voice announcement when approaching a road sign within 100m
  useEffect(() => {
    if (upcomingRoadSign && upcomingRoadSign.distance <= 100) {
      const signId = upcomingRoadSign.sign.id;
      if (spokenSignRef.current !== signId) {
        spokenSignRef.current = signId;
        speakAlert(upcomingRoadSign.sign.warningText);
      }
    }
  }, [upcomingRoadSign, speakAlert]);

  // Voice announcement when approaching reported traffic officers within 500m
  useEffect(() => {
    if (upcomingPolice && upcomingPolice.distance <= 500) {
      const policeId = upcomingPolice.hazard.id;
      if (spokenPoliceRef.current !== policeId) {
        spokenPoliceRef.current = policeId;
        speakAlert(`Traffic officers reported ahead in ${Math.round(upcomingPolice.distance)} meters.`);
      }
    }
  }, [upcomingPolice, speakAlert]);

  // Voice warning when exceeding the mapped speed limit (max once every 20 seconds)
  useEffect(() => {
    if (!isOverSpeed || arrived) return;
    const now = Date.now();
    if (now - lastOverspeedSpokenMsRef.current > 20000) {
      lastOverspeedSpokenMsRef.current = now;
      speakAlert(`Slow down. Speed limit is ${activeSpeedLimit} kilometers per hour.`);
    }
  }, [isOverSpeed, activeSpeedLimit, arrived, speakAlert]);

  const handleReportPolice = async () => {
    if (!userPos || reportingPolice) return;
    setReportingPolice(true);
    try {
      const expiresAt = new Date(Date.now() + 45 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from('road_hazards')
        .insert({
          lat: userPos.latitude,
          lng: userPos.longitude,
          type: 'police',
          description: 'Traffic officers reported by a Swift user (expires in 45 min).',
          reported_by: user?.id ?? null,
          expires_at: expiresAt,
        })
        .select('id')
        .single();

      if (error) {
        Alert.alert(
          'Report Saved Locally',
          'To share traffic officer alerts with all drivers, run supabase/migrations/20261220_road_hazards.sql in Supabase.'
        );
        const localPolice: RoadHazard = {
          id: `local-police-${Date.now()}`,
          latitude: userPos.latitude,
          longitude: userPos.longitude,
          type: 'police',
          title: 'Traffic Officers Ahead',
          description: 'Reported at your current location.',
          icon: 'shield-account',
          severity: 'danger',
        };
        setDbHazards((prev) => [localPolice, ...prev]);
      } else {
        setDbHazards((prev) => [
          {
            id: `db-${data.id}`,
            latitude: userPos.latitude,
            longitude: userPos.longitude,
            type: 'police',
            title: 'Traffic Officers Ahead',
            description: 'Reported traffic checkpoint (expires in 45 min).',
            icon: 'shield-account',
            severity: 'danger',
          },
          ...prev,
        ]);
        Alert.alert('Reported', 'Traffic officers reported. Nearby drivers will be alerted for 45 minutes.');
      }
    } catch {
      Alert.alert('Error', 'Could not submit report right now.');
    } finally {
      setReportingPolice(false);
    }
  };

  const handleCancelTrip = () => {
    Alert.alert(
      'Cancel Trip?',
      'Are you sure you want to cancel this trip? You will be refunded within 72 hours.',
      [
        { text: 'Keep Trip', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            if (Platform.OS !== 'web') {
              Speech.stop().catch?.(() => {});
            }
            if (rideId) {
              try {
                await supabase
                  .from('rides')
                  .update({ status: 'cancelled' })
                  .eq('id', rideId);
              } catch {
                // Ignore if ride update fails
              }
            }
            Alert.alert(
              'Trip Cancelled',
              'Your trip has been cancelled. If you paid, you will be refunded within 72 hours.',
              [{ text: 'OK', onPress: () => router.back() }]
            );
          },
        },
      ]
    );
  };

  const currentStep = steps[activeStepIndex];
  const nextStep = steps[activeStepIndex + 1];
  const showSpeedBumpsOnMap = regionDelta < 0.03;

  const handleRecenterFollow = () => {
    setFollowingCamera(true);
    if (userPos && mapRef.current && Platform.OS !== 'web') {
      zoomToLivePosition(userPos, userHeading, speedKmh, 650, true);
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
        latitudeDelta: 0.0025,
        longitudeDelta: 0.0025,
      }
    : destination
      ? {
          latitude: destination.latitude,
          longitude: destination.longitude,
          latitudeDelta: 0.004,
          longitudeDelta: 0.004,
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
          onMapReady={() => {
            const targetStart = userPos || initialOrigin;
            if (targetStart && !hasZoomedInitialRef.current) {
              const rc = routeCoordsRef.current;
              const lookAhead = rc.length >= 2 ? rc[Math.min(3, rc.length - 1)] : destination;
              const bearing = lookAhead ? computeBearingDegrees(targetStart, lookAhead) : userHeadingRef.current;
              hasZoomedInitialRef.current = true;
              zoomToLivePosition(targetStart, bearing, speedKmhRef.current, 600, true);
            }
          }}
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
                zIndex={1}
              />
              <Polyline
                coordinates={visibleRouteCoords.length >= 2 ? visibleRouteCoords : routeCoords}
                strokeColor="#22c55e"
                strokeWidth={5}
                lineCap="round"
                lineJoin="round"
                geodesic={true}
                zIndex={2}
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
              zIndex={3}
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

          {/* Real OpenStreetMap road signs (stop, yield, lights, crossings, toll) when zoomed in */}
          {showSpeedBumpsOnMap &&
            roadSigns.map((sign) => (
              <Marker
                key={sign.id}
                coordinate={{ latitude: sign.latitude, longitude: sign.longitude }}
                anchor={{ x: 0.5, y: 0.5 }}
                title={sign.title}
                description={sign.warningText}>
                <View style={[styles.roadSignBadge, { borderColor: sign.color }]}>
                  <MaterialCommunityIcons name={sign.icon as any} size={13} color={sign.color} />
                </View>
              </Marker>
            ))}

          {/* Nearby POIs (restaurants, filling stations, hospitals, airports, schools, clubs, restrooms, rivers, lakes) */}
          {regionDelta < 0.05 &&
            nearbyPois.map((poi) => (
              <Marker
                key={poi.id}
                coordinate={{ latitude: poi.latitude, longitude: poi.longitude }}
                anchor={{ x: 0.5, y: 0.5 }}
                title={poi.name}
                description={poi.description}>
                <View style={[styles.poiBadge, { backgroundColor: poi.color }]}>
                  <MaterialCommunityIcons name={poi.icon as any} size={12} color="#fff" />
                </View>
              </Marker>
            ))}

          {/* Crowdsourced Supabase hazards & traffic officers */}
          {dbHazards.map((h) => (
            <Marker
              key={h.id}
              coordinate={{ latitude: h.latitude, longitude: h.longitude }}
              anchor={{ x: 0.5, y: 0.5 }}
              title={h.title}
              description={h.description}>
              {h.type === 'police' ? (
                <View style={styles.officerMarkerBadge}>
                  <Image source={TRAFFIC_OFFICER_ICON} style={styles.officerMarkerImg} resizeMode="contain" />
                </View>
              ) : (
                <View
                  style={[
                    styles.hazardBadge,
                    h.severity === 'warning' && { backgroundColor: '#fef08a', borderColor: '#b45309' },
                  ]}>
                  <MaterialCommunityIcons
                    name={h.icon as any}
                    size={15}
                    color={h.severity === 'warning' ? '#78350f' : '#0369a1'}
                  />
                </View>
              )}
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

          {/* Smooth Top-Right Status / Alert Stack (Bumps, Rerouting, Do Not Type & Drive) */}
          <View style={styles.topRightAlerts} pointerEvents="box-none">
            {rerouting && !arrived && (
              <View style={styles.reroutingTile}>
                <ActivityIndicator size="small" color="#fff" />
                <ThemedText style={styles.reroutingTileText}>
                  Recalculating route...
                </ThemedText>
              </View>
            )}

            {upcomingSpeedBump && !arrived && (
              <Animated.View
                style={[
                  styles.topRightBumpTile,
                  {
                    opacity: hazardTileAnim,
                    transform: [
                      {
                        translateY: hazardTileAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [-10, 0],
                        }),
                      },
                    ],
                  },
                ]}>
                <View style={styles.bumpSignIcon}>
                  <MaterialCommunityIcons name="speedometer-slow" size={18} color="#78350f" />
                </View>
                <View style={{ flexShrink: 1 }}>
                  <ThemedText style={styles.bumpTileTitle}>
                    Bump in {formatDistance(upcomingSpeedBump.distance)}
                  </ThemedText>
                  <ThemedText style={styles.bumpTileSub}>
                    Slow down ahead
                  </ThemedText>
                </View>
              </Animated.View>
            )}

            {upcomingPolice && !arrived && (
              <Animated.View
                style={[
                  styles.topRightPoliceTile,
                  {
                    opacity: hazardTileAnim,
                    transform: [
                      {
                        translateY: hazardTileAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [-10, 0],
                        }),
                      },
                    ],
                  },
                ]}>
                <View style={styles.policeIconBox}>
                  <Image source={TRAFFIC_OFFICER_ICON} style={styles.officerTileImg} resizeMode="contain" />
                </View>
                <View style={{ flexShrink: 1 }}>
                  <ThemedText style={styles.policeTileTitle}>
                    Police in {formatDistance(upcomingPolice.distance)}
                  </ThemedText>
                  <ThemedText style={styles.policeTileSub}>
                    Reported traffic officers
                  </ThemedText>
                </View>
              </Animated.View>
            )}

            {upcomingRoadSign && !upcomingSpeedBump && !arrived && (
              <Animated.View
                style={[
                  styles.topRightSignTile,
                  {
                    borderColor: upcomingRoadSign.sign.color,
                    opacity: hazardTileAnim,
                    transform: [
                      {
                        translateY: hazardTileAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [-10, 0],
                        }),
                      },
                    ],
                  },
                ]}>
                <View style={[styles.roadSignTileIcon, { borderColor: upcomingRoadSign.sign.color }]}>
                  <MaterialCommunityIcons
                    name={upcomingRoadSign.sign.icon as any}
                    size={16}
                    color={upcomingRoadSign.sign.color}
                  />
                </View>
                <View style={{ flexShrink: 1 }}>
                  <ThemedText style={styles.signTileTitle}>
                    {upcomingRoadSign.sign.title} • {formatDistance(upcomingRoadSign.distance)}
                  </ThemedText>
                  <ThemedText style={styles.signTileSub} numberOfLines={1}>
                    {upcomingRoadSign.sign.warningText}
                  </ThemedText>
                </View>
              </Animated.View>
            )}

            {isOverSpeed && !arrived && (
              <View style={styles.overspeedTile}>
                <Ionicons name="speedometer" size={16} color="#fff" />
                <ThemedText style={styles.overspeedTileText}>
                  Over limit ({activeSpeedLimit} km/h) • Slow down
                </ThemedText>
              </View>
            )}

            {showTypingWarning && (
              <Animated.View
                style={[
                  styles.topRightCautionTile,
                  {
                    opacity: typingTileAnim,
                    transform: [
                      {
                        translateY: typingTileAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [-10, 0],
                        }),
                      },
                    ],
                  },
                ]}>
                <Pressable
                  style={styles.cautionTileInner}
                  onPress={() => setShowTypingWarning(false)}>
                  <Ionicons name="warning" size={18} color="#dc2626" />
                  <View style={{ flexShrink: 1 }}>
                    <ThemedText style={styles.cautionTileTitle}>
                      Caution: Do not type & drive
                    </ThemedText>
                    <ThemedText style={styles.cautionTileSub}>
                      Moving at {speedKmh} km/h
                    </ThemedText>
                  </View>
                </Pressable>
              </Animated.View>
            )}
          </View>
        </SafeAreaView>
      )}

      {/* Floating Right Controls (Native) */}
      {Platform.OS !== 'web' && MapView && (
        <View style={styles.sideControls}>
          {activeSpeedLimit !== null && (
            <View style={styles.speedLimitSign}>
              <ThemedText style={styles.speedLimitValue}>
                {activeSpeedLimit}
              </ThemedText>
            </View>
          )}

          <View
            style={[
              styles.speedCircle,
              { borderColor: isOverSpeed ? '#ef4444' : '#22c55e' },
            ]}>
            <ThemedText style={styles.speedValue}>{speedKmh}</ThemedText>
            <ThemedText style={styles.speedUnit}>km/h</ThemedText>
          </View>

          <Pressable
            style={[styles.controlBtn, muted && { backgroundColor: '#111827' }]}
            onPress={() => {
              const next = !muted;
              setMuted(next);
              if (next && Platform.OS !== 'web') Speech.stop().catch?.(() => {});
            }}>
            <Ionicons
              name={muted ? 'volume-mute' : 'volume-high'}
              size={20}
              color={muted ? '#fff' : '#111827'}
            />
          </Pressable>

          <Pressable
            style={styles.reportPoliceBtn}
            disabled={reportingPolice}
            onPress={handleReportPolice}>
            <Image source={TRAFFIC_OFFICER_ICON} style={styles.officerBtnImg} resizeMode="contain" />
          </Pressable>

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
        <View style={[styles.bottomBar, { paddingBottom: Math.max(24, insets.bottom + 12) }]}>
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

          <Pressable style={styles.exitBtn} onPress={handleCancelTrip}>
            <ThemedText style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>
              Cancel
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
  topRightAlerts: {
    alignSelf: 'flex-end',
    alignItems: 'flex-end',
    gap: 8,
    marginTop: 4,
    maxWidth: '78%',
  },
  reroutingTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#1d4ed8',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 5,
    elevation: 6,
  },
  reroutingTileText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  topRightBumpTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fef3c7',
    borderColor: '#f59e0b',
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 6,
  },
  bumpSignIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#fde68a',
    borderWidth: 1.5,
    borderColor: '#b45309',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bumpTileTitle: {
    color: '#78350f',
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 15,
  },
  bumpTileSub: {
    color: '#92400e',
    fontSize: 10,
    fontWeight: '600',
    lineHeight: 13,
  },
  topRightCautionTile: {
    backgroundColor: '#fef2f2',
    borderColor: '#ef4444',
    borderWidth: 1.5,
    borderRadius: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 6,
    elevation: 7,
  },
  cautionTileInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  cautionTileTitle: {
    color: '#991b1b',
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 15,
  },
  cautionTileSub: {
    color: '#b91c1c',
    fontSize: 10,
    fontWeight: '600',
    lineHeight: 13,
  },
  speedLimitSign: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#fff',
    borderWidth: 5,
    borderColor: '#dc2626',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
  },
  speedLimitValue: {
    fontSize: 16,
    fontWeight: '900',
    color: '#111827',
    lineHeight: 18,
  },
  sideControls: {
    position: 'absolute',
    right: Spacing.three,
    bottom: 112,
    gap: 7,
    alignItems: 'center',
    zIndex: 25,
  },
  speedCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#111827',
    borderWidth: 4,
    borderColor: '#22c55e',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 6,
  },
  speedValue: {
    fontSize: 19,
    fontWeight: '800',
    color: '#fff',
    lineHeight: 21,
  },
  speedUnit: {
    fontSize: 9,
    fontWeight: '600',
    color: '#9ca3af',
  },
  reportPoliceBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#dbeafe',
    borderWidth: 1.5,
    borderColor: '#1d4ed8',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
  },
  roadSignBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#fff',
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  poiBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  topRightPoliceTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#eff6ff',
    borderColor: '#1d4ed8',
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 6,
  },
  policeIconBox: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#eff6ff',
    borderWidth: 1.5,
    borderColor: '#1d4ed8',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  officerMarkerBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#ffffff',
    borderWidth: 2.5,
    borderColor: '#1d4ed8',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.28,
    shadowRadius: 4,
    elevation: 6,
  },
  officerMarkerImg: {
    width: 30,
    height: 30,
  },
  officerTileImg: {
    width: 26,
    height: 26,
  },
  officerBtnImg: {
    width: 30,
    height: 30,
  },
  policeTileTitle: {
    color: '#1e3a8a',
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 15,
  },
  policeTileSub: {
    color: '#1d4ed8',
    fontSize: 10,
    fontWeight: '600',
    lineHeight: 13,
  },
  topRightSignTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fff',
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 5,
    elevation: 6,
  },
  roadSignTileIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  signTileTitle: {
    color: '#111827',
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 15,
  },
  signTileSub: {
    color: '#4b5563',
    fontSize: 10,
    fontWeight: '600',
    lineHeight: 13,
  },
  overspeedTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#dc2626',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 7,
  },
  overspeedTileText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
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
