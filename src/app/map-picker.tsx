import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  StyleSheet,
  View,
  TextInput,
  Pressable,
  Dimensions,
  Platform,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Location from 'expo-location';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { addScheduledBooking } from '@/constants/scheduled-store';
import { RealCalendarModal } from '@/components/real-calendar-modal';
import { WebInteractiveMap } from '@/components/WebInteractiveMap';
import {
  Coord,
  PlacePrediction,
  SpeedBump,
  searchPlaces,
  fetchPlaceDetails,
  computeRoadRoute,
  fetchSpeedBumpsAlongRoute,
  getRouteMidpoint,
  reverseGeocodeLabel,
  calculateFareAmount,
  formatKsh,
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

export default function MapPickerScreen() {
  // Global live GPS state (no hardcoded city default)
  const [currentLocation, setCurrentLocation] = useState<Coord | null>(null);
  const [pickup, setPickup] = useState<Coord | null>(null);
  const [locating, setLocating] = useState(true);
  const [locationError, setLocationError] = useState<string | null>(null);

  const [destinationCoord, setDestinationCoord] = useState<Coord | null>(null);
  const [addressName, setAddressName] = useState('Tap anywhere on map to set destination');
  const [routeCoords, setRouteCoords] = useState<Coord[]>([]);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const [distanceKm, setDistanceKm] = useState('0.0 km');
  const [durationMin, setDurationMin] = useState('0 min');
  const [estimatedFare, setEstimatedFare] = useState('Ksh 0.00');
  const [arrivalTime, setArrivalTime] = useState('');
  const [speedBumps, setSpeedBumps] = useState<SpeedBump[]>([]);
  const [regionDelta, setRegionDelta] = useState(0.015);

  const [searchQuery, setSearchQuery] = useState('');
  const [predictions, setPredictions] = useState<PlacePrediction[]>([]);
  const [searchingPlaces, setSearchingPlaces] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [selectingPlace, setSelectingPlace] = useState(false);

  const [calendarModalVisible, setCalendarModalVisible] = useState(false);

  const mapRef = useRef<any>(null);
  const mapReadyRef = useRef(false);
  const hasCenteredRef = useRef(false);
  const pickupManuallyChangedRef = useRef(false);
  const routeRequestIdRef = useRef(0);

  const animateToCoord = useCallback((coord: Coord, delta = 0.008, duration = 700) => {
    if (Platform.OS === 'web' || !mapRef.current) return;
    try {
      mapRef.current.animateToRegion(
        {
          latitude: coord.latitude,
          longitude: coord.longitude,
          latitudeDelta: delta,
          longitudeDelta: delta,
        },
        duration
      );
    } catch {
      // Ignore if map isn't ready yet
    }
  }, []);

  const fitRoute = useCallback((coords: Coord[]) => {
    if (Platform.OS === 'web' || !mapRef.current || coords.length < 2) return;
    try {
      mapRef.current.fitToCoordinates(coords, {
        edgePadding: { top: 120, right: 48, bottom: 260, left: 48 },
        animated: true,
      });
    } catch {
      // Ignore if map isn't ready yet
    }
  }, []);

  // Fetch real road-following route between pickup and destination
  const updateRoadRoute = useCallback(
    async (origin: Coord, dest: Coord) => {
      const requestId = ++routeRequestIdRef.current;
      setLoadingRoute(true);
      setRouteError(null);

      try {
        const route = await computeRoadRoute(origin, dest, 'DRIVE');
        if (requestId !== routeRequestIdRef.current) return;

        setRouteCoords(route.coordinates);
        setDistanceKm(route.distanceText);
        setDurationMin(route.durationText);
        setArrivalTime(route.arrivalTimeText);
        setEstimatedFare(formatKsh(calculateFareAmount(route.distanceKm, 'swiftx')));
        fitRoute(route.coordinates);

        // Load real OpenStreetMap speed bumps along the route (shown when zoomed in)
        fetchSpeedBumpsAlongRoute(route.coordinates).then((bumps) => {
          if (requestId === routeRequestIdRef.current) {
            setSpeedBumps(bumps);
          }
        });
      } catch (err: any) {
        if (requestId !== routeRequestIdRef.current) return;
        setRouteCoords([]);
        setDistanceKm('--');
        setDurationMin('--');
        setArrivalTime('');
        setEstimatedFare('--');
        setRouteError(err?.message || 'Could not calculate road route.');
      } finally {
        if (requestId === routeRequestIdRef.current) {
          setLoadingRoute(false);
        }
      }
    },
    [fitRoute]
  );

  // 1. Detect exact user location globally + keep it fresh
  useEffect(() => {
    let mounted = true;
    let sub: Location.LocationSubscription | undefined;

    const applyFix = async (coords: { latitude: number; longitude: number }, shouldLabel: boolean) => {
      if (!mounted) return;
      const loc: Coord = { latitude: coords.latitude, longitude: coords.longitude, label: 'My current location' };
      setCurrentLocation(loc);
      setLocationError(null);

      if (!hasCenteredRef.current && mapReadyRef.current) {
        hasCenteredRef.current = true;
        animateToCoord(loc, 0.008, 700);
      }

      if (!pickupManuallyChangedRef.current) {
        setPickup((prev) => ({
          latitude: coords.latitude,
          longitude: coords.longitude,
          label: prev?.label || 'My current location',
        }));

        if (shouldLabel) {
          const label = await reverseGeocodeLabel(loc);
          if (mounted && !pickupManuallyChangedRef.current) {
            setPickup((prev) =>
              prev ? { ...prev, label } : { latitude: coords.latitude, longitude: coords.longitude, label }
            );
          }
        }
      }
    };

    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          if (mounted) {
            setLocationError('Location permission denied. Search for a place or enable GPS.');
            setLocating(false);
          }
          return;
        }

        // Fast first fix
        const last = await Location.getLastKnownPositionAsync();
        if (last && mounted) {
          await applyFix(last.coords, false);
          setLocating(false);
        }

        // Exact GPS fix
        const exact = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        if (mounted) {
          await applyFix(exact.coords, true);
          setLocating(false);
        }

        // Keep live position fresh
        sub = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.High,
            timeInterval: 4000,
            distanceInterval: 5,
          },
          (loc) => {
            if (!mounted) return;
            const updated: Coord = {
              latitude: loc.coords.latitude,
              longitude: loc.coords.longitude,
              label: 'My current location',
            };
            setCurrentLocation(updated);
            if (!pickupManuallyChangedRef.current) {
              setPickup((prev) => ({
                latitude: loc.coords.latitude,
                longitude: loc.coords.longitude,
                label: prev?.label || 'My current location',
              }));
            }
          }
        );
      } catch (err: any) {
        if (mounted) {
          setLocationError(err?.message || 'Unable to detect your current location.');
          setLocating(false);
        }
      }
    })();

    return () => {
      mounted = false;
      sub?.remove();
    };
  }, [animateToCoord]);

  // Global Places API (New) autocomplete
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setPredictions([]);
      setSearchError(null);
      setSearchingPlaces(false);
      return;
    }

    let active = true;
    setSearchingPlaces(true);
    setSearchError(null);

    const timer = setTimeout(async () => {
      try {
        const results = await searchPlaces(trimmed, currentLocation);
        if (!active) return;
        setPredictions(results);
        if (results.length === 0) {
          setSearchError('No matching places found.');
        }
      } catch (err: any) {
        if (!active) return;
        setPredictions([]);
        setSearchError(err?.message || 'Place search failed.');
      } finally {
        if (active) setSearchingPlaces(false);
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchQuery, currentLocation]);

  const handleMapReady = () => {
    mapReadyRef.current = true;
    if (routeCoords.length >= 2) {
      fitRoute(routeCoords);
    } else if (currentLocation && !hasCenteredRef.current) {
      hasCenteredRef.current = true;
      animateToCoord(currentLocation, 0.008, 600);
    }
  };

  // Recentre to exact live user GPS
  const recenterToMe = () => {
    if (!currentLocation) {
      Alert.alert('Locating', 'Still waiting for your current GPS location.');
      return;
    }
    animateToCoord(currentLocation, 0.006, 700);
  };

  // Shared handler for native & web map taps -> reverse geocode + real road route
  const selectDestinationCoord = useCallback(
    async (coord: Coord) => {
      const dest: Coord = { latitude: coord.latitude, longitude: coord.longitude };
      setDestinationCoord(dest);
      setAddressName('Resolving address...');
      setRouteError(null);

      const origin = pickup || currentLocation;
      if (origin) {
        updateRoadRoute(origin, dest);
      } else {
        setRouteError('Waiting for your pickup location to calculate the road route.');
      }

      const label = await reverseGeocodeLabel(dest);
      setDestinationCoord((prev) =>
        prev && prev.latitude === dest.latitude && prev.longitude === dest.longitude
          ? { ...prev, label }
          : prev
      );
      setAddressName(label);
    },
    [pickup, currentLocation, updateRoadRoute]
  );

  // Native MapView tap handler
  const handleMapPress = (e: any) => {
    const coord = e.nativeEvent?.coordinate;
    if (!coord) return;
    selectDestinationCoord({ latitude: coord.latitude, longitude: coord.longitude });
  };

  // User picks a real place from Places API (New) -> Place Details -> real road route
  const handleSelectPrediction = async (item: PlacePrediction) => {
    setSearchQuery('');
    setPredictions([]);
    setSearchError(null);
    setSelectingPlace(true);
    setAddressName(item.description);

    try {
      const details = await fetchPlaceDetails(item.placeId);
      if (!details) {
        throw new Error('Could not find coordinates for that location.');
      }

      const dest: Coord = {
        latitude: details.latitude,
        longitude: details.longitude,
        label: details.formattedAddress,
      };
      setDestinationCoord(dest);
      setAddressName(details.formattedAddress);

      const origin = pickup || currentLocation;
      if (origin) {
        await updateRoadRoute(origin, dest);
      } else {
        animateToCoord(dest, 0.015, 600);
        setRouteError('Enable location to draw the road route from your current position.');
      }
    } catch (err: any) {
      setRouteError(err?.message || 'Failed to load destination details.');
      Alert.alert('Location Error', err?.message || 'Could not load that destination.');
    } finally {
      setSelectingPlace(false);
    }
  };

  // If pickup arrives after destination was already chosen, compute route automatically
  useEffect(() => {
    if (pickup && destinationCoord && routeCoords.length === 0 && !loadingRoute && !routeError) {
      updateRoadRoute(pickup, destinationCoord);
    }
  }, [pickup, destinationCoord, routeCoords.length, loadingRoute, routeError, updateRoadRoute]);

  const handleClearDestination = () => {
    routeRequestIdRef.current++;
    setDestinationCoord(null);
    setRouteCoords([]);
    setSpeedBumps([]);
    setRouteError(null);
    setLoadingRoute(false);
    setAddressName('Tap anywhere on map to set destination');
    setDistanceKm('0.0 km');
    setDurationMin('0 min');
    setEstimatedFare('Ksh 0.00');
    setArrivalTime('');
  };

  const handleConfirmAndChooseRide = () => {
    if (!destinationCoord) {
      Alert.alert(
        'Select Destination',
        'Please tap anywhere on the map or search for a destination first.'
      );
      return;
    }

    const origin = pickup || currentLocation;
    if (!origin) {
      Alert.alert(
        'Waiting for Location',
        'We need your pickup location before choosing a ride. Please enable location services.'
      );
      return;
    }

    router.push({
      pathname: '/choose-ride',
      params: {
        pickup: origin.label || 'Current Location',
        destination: addressName,
        pickupLat: String(origin.latitude),
        pickupLng: String(origin.longitude),
        destLat: String(destinationCoord.latitude),
        destLng: String(destinationCoord.longitude),
        fare: estimatedFare,
        distance: distanceKm,
        duration: durationMin,
      },
    });
  };

  const handleConfirmCalendarSchedule = async (dateStr: string, timeStr: string) => {
    if (!destinationCoord) {
      Alert.alert('Select Destination', 'Please tap on the map or search for a destination first.');
      return;
    }

    const origin = pickup || currentLocation;
    await addScheduledBooking({
      pickup: origin?.label || 'Current Location',
      destination: addressName,
      date: dateStr,
      time: timeStr,
      passengerType: 'For me',
      fare: estimatedFare !== '--' ? estimatedFare : undefined,
      pickupLat: origin?.latitude,
      pickupLng: origin?.longitude,
      destLat: destinationCoord.latitude,
      destLng: destinationCoord.longitude,
    });

    setCalendarModalVisible(false);

    if (Platform.OS === 'web') {
      router.push('/reserve');
      return;
    }

    Alert.alert(
      'Ride Scheduled Successfully! 🗓️',
      `Your reservation to ${addressName} for ${dateStr} at ${timeStr} has been saved to your Scheduled page.`,
      [{ text: 'View Scheduled', onPress: () => router.push('/reserve') }]
    );
  };

  const initialMapRegion = currentLocation
    ? {
        latitude: currentLocation.latitude,
        longitude: currentLocation.longitude,
        latitudeDelta: 0.008,
        longitudeDelta: 0.008,
      }
    : undefined;

  return (
    <View style={styles.container}>
      {/* Interactive Map View (Leaflet on Web, Google Maps on iOS & Android) */}
      {Platform.OS === 'web' || !MapView ? (
        <WebInteractiveMap
          center={currentLocation}
          pickup={pickup}
          destination={destinationCoord}
          routeCoords={routeCoords}
          etaLabel={!loadingRoute && durationMin !== '--' && destinationCoord ? durationMin : ''}
          etaSubLabel={arrivalTime ? `Arrive ${arrivalTime}` : ''}
          speedBumps={speedBumps}
          onMapPress={selectDestinationCoord}
          fitPaddingBottom={240}
        />
      ) : initialMapRegion ? (
        <MapView
          ref={mapRef}
          style={styles.map}
          provider="google"
          initialRegion={initialMapRegion}
          onMapReady={handleMapReady}
          showsUserLocation={true}
          showsTraffic={true}
          showsMyLocationButton={false}
          onRegionChangeComplete={(reg: any) => {
            if (typeof reg?.latitudeDelta === 'number') {
              setRegionDelta(reg.latitudeDelta);
            }
          }}
          onPress={handleMapPress}>
          {pickup && (
            <Marker
              coordinate={{ latitude: pickup.latitude, longitude: pickup.longitude }}
              title="Pickup"
              description={pickup.label || 'Current Location'}
              pinColor="#2563eb"
            />
          )}

          {destinationCoord && (
            <Marker
              coordinate={{ latitude: destinationCoord.latitude, longitude: destinationCoord.longitude }}
              title="Destination"
              description={addressName}>
              <View style={styles.markerContainer}>
                <Ionicons name="location" size={34} color="#dc2626" />
              </View>
            </Marker>
          )}

          {routeCoords.length >= 2 && (
            <>
              <Polyline
                coordinates={routeCoords}
                strokeColor="#065f46"
                strokeWidth={9}
                lineCap="round"
                lineJoin="round"
                geodesic={true}
              />
              <Polyline
                coordinates={routeCoords}
                strokeColor="#22c55e"
                strokeWidth={5}
                lineCap="round"
                lineJoin="round"
                geodesic={true}
              />
              {getRouteMidpoint(routeCoords) && !loadingRoute && durationMin !== '--' && (
                <Marker
                  coordinate={getRouteMidpoint(routeCoords)!}
                  anchor={{ x: 0.5, y: 0.5 }}
                  tracksViewChanges={false}>
                  <View style={styles.routeEtaBubble}>
                    <ThemedText style={styles.routeEtaText}>
                      {durationMin}
                    </ThemedText>
                    {arrivalTime ? (
                      <ThemedText style={styles.routeEtaSub}>
                        Arrive {arrivalTime}
                      </ThemedText>
                    ) : null}
                  </View>
                </Marker>
              )}
            </>
          )}

          {regionDelta < 0.03 &&
            speedBumps.map((bump) => (
              <Marker
                key={bump.id}
                coordinate={{ latitude: bump.latitude, longitude: bump.longitude }}
                anchor={{ x: 0.5, y: 0.5 }}
                title="Speed Bump"
                description={`Traffic calming (${bump.kind})`}>
                <View style={styles.speedBumpBadge}>
                  <MaterialCommunityIcons name="speedometer-slow" size={13} color="#78350f" />
                </View>
              </Marker>
            ))}
        </MapView>
      ) : (
        <View style={styles.locatingContainer}>
          {locating ? (
            <>
              <ActivityIndicator size="large" color="#2563eb" />
              <ThemedText type="defaultSemiBold" style={{ marginTop: 12 }}>
                Detecting your exact location...
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary" style={{ marginTop: 4, textAlign: 'center' }}>
                Please allow location access so the map centers on you.
              </ThemedText>
            </>
          ) : (
            <>
              <Ionicons name="location-outline" size={48} color="#dc2626" />
              <ThemedText type="defaultSemiBold" style={{ marginTop: 12, textAlign: 'center' }}>
                {locationError || 'Location unavailable'}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary" style={{ marginTop: 4, textAlign: 'center' }}>
                You can still search any destination worldwide using the search bar above.
              </ThemedText>
            </>
          )}
        </View>
      )}

      {/* Top Search Bar & Back Overlay */}
      <SafeAreaView style={styles.topOverlayContainer} edges={['top']}>
        <View style={styles.topRow}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={20} color="#111827" />
          </Pressable>

          <View style={styles.searchBar}>
            <Ionicons name="search" size={16} color="#6b7280" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search any destination worldwide..."
              placeholderTextColor="#9ca3af"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {(searchingPlaces || selectingPlace) && <ActivityIndicator size="small" color="#2563eb" />}
            {searchQuery.length > 0 && !searchingPlaces && (
              <Pressable onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={16} color="#6b7280" />
              </Pressable>
            )}
          </View>
        </View>

        {(predictions.length > 0 || searchError) && (
          <View style={styles.predictionsDropdown}>
            {predictions.map((item) => (
              <Pressable
                key={item.placeId}
                style={styles.predictionItem}
                onPress={() => handleSelectPrediction(item)}>
                <Ionicons name="location-outline" size={16} color="#4b5563" />
                <View style={{ flex: 1 }}>
                  <ThemedText type="smallBold" numberOfLines={1}>
                    {item.mainText}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                    {item.secondaryText || item.description}
                  </ThemedText>
                </View>
              </Pressable>
            ))}
            {predictions.length === 0 && searchError && (
              <ThemedText type="small" themeColor="textSecondary" style={{ padding: 10 }}>
                {searchError}
              </ThemedText>
            )}
          </View>
        )}
      </SafeAreaView>

      {/* Recentre GPS Button */}
      {Platform.OS !== 'web' && (
        <Pressable style={styles.recentreButton} onPress={recenterToMe}>
          <Ionicons name="locate" size={22} color="#2563eb" />
        </Pressable>
      )}

      {/* Bottom Card */}
      <View style={styles.bottomCard}>
        <View style={styles.dragHandle} />

        <View style={styles.cardHeader}>
          <View style={styles.titleRow}>
            <ThemedText type="defaultSemiBold" style={styles.locationTitle} numberOfLines={1}>
              {addressName}
            </ThemedText>
            {destinationCoord && (
              <Pressable onPress={handleClearDestination} style={styles.reselectButton}>
                <ThemedText type="smallBold" style={{ color: '#dc2626' }}>
                  Change
                </ThemedText>
              </Pressable>
            )}
          </View>

          {loadingRoute && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
              <ActivityIndicator size="small" color="#16a34a" />
              <ThemedText type="small" style={{ color: '#16a34a' }}>
                Calculating road route...
              </ThemedText>
            </View>
          )}

          {routeError && (
            <ThemedText type="small" style={{ color: '#dc2626', marginTop: 4 }}>
              {routeError}
            </ThemedText>
          )}

          {destinationCoord && !loadingRoute && (
            <View style={styles.badgesRow}>
              <View style={styles.badgeInfo}>
                <Ionicons name="navigate-outline" size={14} color="#2563eb" />
                <ThemedText type="smallBold">{distanceKm}</ThemedText>
              </View>
              <View style={styles.badgeInfo}>
                <Ionicons name="time-outline" size={14} color="#16a34a" />
                <ThemedText type="smallBold">
                  {durationMin} {arrivalTime ? `(Arrive ${arrivalTime})` : ''}
                </ThemedText>
              </View>
              <View style={styles.badgeInfo}>
                <MaterialCommunityIcons name="cash" size={14} color="#dc2626" />
                <ThemedText type="smallBold">{estimatedFare}</ThemedText>
              </View>
            </View>
          )}
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable
            style={[styles.confirmButton, !destinationCoord && { opacity: 0.6 }, { flex: 1 }]}
            onPress={handleConfirmAndChooseRide}>
            <ThemedText type="defaultSemiBold" style={{ color: '#fff', fontSize: 15 }}>
              {destinationCoord ? 'Choose Ride' : 'Select Destination'}
            </ThemedText>
          </Pressable>

          <Pressable
            style={[styles.scheduleBtnMap, !destinationCoord && { opacity: 0.6 }]}
            onPress={() => {
              if (!destinationCoord) {
                Alert.alert('Select Destination', 'Please select a destination on the map first.');
                return;
              }
              setCalendarModalVisible(true);
            }}>
            <Ionicons name="calendar" size={18} color="#2563eb" />
            <ThemedText type="smallBold" style={{ color: '#2563eb' }}>
              Schedule
            </ThemedText>
          </Pressable>
        </View>
      </View>

      {/* Real Calendar Modal Component */}
      <RealCalendarModal
        visible={calendarModalVisible}
        onClose={() => setCalendarModalVisible(false)}
        onConfirm={handleConfirmCalendarSchedule}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  map: {
    width: width,
    height: height,
  },
  locatingContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  webMapPlaceholder: {
    flex: 1,
    backgroundColor: '#e2e8f0',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  topOverlayContainer: {
    position: 'absolute',
    top: 0,
    left: Spacing.four,
    right: Spacing.four,
    zIndex: 20,
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 20,
    paddingHorizontal: 12,
    height: 40,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    padding: 0,
    color: '#111827',
  },
  predictionsDropdown: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 6,
    maxHeight: 240,
  },
  predictionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  recentreButton: {
    position: 'absolute',
    right: Spacing.four,
    top: 110,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
    zIndex: 20,
  },
  bottomCard: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: Spacing.four,
    paddingTop: 12,
    paddingBottom: 32,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 10,
  },
  dragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#d1d5db',
    alignSelf: 'center',
  },
  cardHeader: {
    gap: 6,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  locationTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    flex: 1,
  },
  reselectButton: {
    backgroundColor: '#ffeeec',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  badgeInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
    gap: 4,
  },
  confirmButton: {
    backgroundColor: '#000',
    paddingVertical: 16,
    borderRadius: 28,
    alignItems: 'center',
    marginTop: 6,
  },
  scheduleBtnMap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 16,
    borderRadius: 28,
    gap: 6,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    marginTop: 6,
  },
  markerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  navigateBtnMap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#16a34a',
    paddingHorizontal: 14,
    borderRadius: 28,
    gap: 6,
    marginTop: 6,
  },
  routeEtaBubble: {
    backgroundColor: '#064e3b',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#fff',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  routeEtaText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
  },
  routeEtaSub: {
    color: '#a7f3d0',
    fontSize: 10,
    fontWeight: '600',
  },
  speedBumpBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#fef08a',
    borderWidth: 1.5,
    borderColor: '#b45309',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
