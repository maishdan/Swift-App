import React, { useState, useEffect, useRef, useMemo } from 'react';
import { StyleSheet, View, Pressable, ScrollView, Dimensions, Platform, PanResponder, Animated, Image, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { Colors, Spacing } from '@/constants/theme';
import { useColorScheme } from 'react-native';
import { addScheduledBooking } from '@/constants/scheduled-store';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/utils/supabase/client';
import { WebInteractiveMap } from '@/components/WebInteractiveMap';
import {
  Coord,
  TravelMode,
  SpeedBump,
  computeRoadRoute,
  fetchSpeedBumpsAlongRoute,
  getRouteMidpoint,
  calculateFareAmount,
  formatKsh,
  formatArrivalTime,
  formatDuration,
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
  } catch (e) {
    // fallback
  }
}

const { width, height } = Dimensions.get('window');

interface RideOption {
  id: string;
  name: string;
  time: string;
  eta: string;
  price: string;
  originalPrice?: string;
  badge?: string;
  image: any;
  seats?: string;
  travelMode?: 'DRIVE' | 'TWO_WHEELER';
}

const RIDE_AMENITIES: Record<string, string[]> = {
  vip: [
    '🥂 Complimentary Bottled Water / Refreshments',
    '❄️ Premium Climate Control (AC)',
    '🎵 Premium Sound System / Bluetooth',
    '🔌 Fast Phone Chargers (Type-C / Lightning)',
    '🧳 Luggage Assistance / Boot Space',
    '🎩 Professional Chauffeur (Suit & Tie)',
    '🌐 Free Onboard Wi-Fi',
    '🛡️ Privacy Tinted Windows'
  ],
  priority: [
    '⚡ Priority Dispatch (Fastest Pickup)',
    '❄️ Air Conditioning',
    '🎵 Music / Radio on Request',
    '🔌 USB Charging Port',
    '🧳 Standard Boot Space',
    '🛣️ Express / Fastest Route'
  ],
  swiftx: [
    '❄️ Air Conditioning',
    '🎵 Radio / AUX Music',
    '🔌 USB Charging',
    '🧳 Standard Boot Space',
    '💺 Clean & Sanitized Seats',
    '🛡️ Seatbelts for All Passengers'
  ],
  boda: [
    '🪖 Complimentary Helmet (Sanitized)',
    '🧥 Reflective Safety Vest (on request)',
    '🌧️ Rain Poncho (weather dependent)',
    '📱 Phone Mount / GPS Route',
    '🎒 Small Backpack / Delivery Box Space',
    '🛡️ Experienced Rider'
  ],
  courier: [
    '📦 Secure Parcel Box / Sealed Carrier',
    '🔒 Tamper-Proof Package Handling',
    '📸 Photo Proof of Delivery',
    '📍 Live Tracking for Sender & Receiver',
    '⚡ Express Same-Day Dispatch',
    '🪪 ID Verification on Drop-off'
  ]
};

const generateTimeSlots = () => {
  const slots = [{ label: 'Now (Departure)', value: 'now' }];
  const now = new Date();
  const start = new Date(now);
  start.setMinutes(Math.ceil(now.getMinutes() / 30) * 30, 0, 0);

  for (let i = 0; i < 6; i++) {
    const t = new Date(start.getTime() + i * 30 * 60000);
    slots.push({
      label: t.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      }),
      value: t.toISOString(),
    });
  }
  return slots;
};

import { useTheme } from '@/hooks/use-theme';

export default function ChooseRideScreen() {
  const colors = useTheme();
  const scheme = useColorScheme();
  const params = useLocalSearchParams();
  const { user } = useAuth();

  const pickup = (params.pickup as string) || 'Selected Pickup';
  const destination = (params.destination as string) || 'Selected Destination';

  const parsedPickupLat = parseFloat(params.pickupLat as string);
  const parsedPickupLng = parseFloat(params.pickupLng as string);
  const parsedDestLat = parseFloat(params.destLat as string);
  const parsedDestLng = parseFloat(params.destLng as string);

  const hasValidRouteCoords =
    isValidCoord(parsedPickupLat, parsedPickupLng) && isValidCoord(parsedDestLat, parsedDestLng);

  // Persist route endpoints in state so switching ride types keeps the destination
  const [routeEndpoints] = useState<{ start: Coord | null; end: Coord | null }>({
    start: hasValidRouteCoords ? { latitude: parsedPickupLat, longitude: parsedPickupLng, label: pickup } : null,
    end: hasValidRouteCoords ? { latitude: parsedDestLat, longitude: parsedDestLng, label: destination } : null,
  });

  const [selectedRide, setSelectedRide] = useState('priority');
  const [isClient, setIsClient] = useState(false);

  // Real road route state
  const [routeCoordinates, setRouteCoordinates] = useState<Coord[]>([]);
  const [routeDistanceKm, setRouteDistanceKm] = useState<number>(() => {
    const d = parseFloat(String(params.distance || ''));
    return Number.isFinite(d) && d > 0 ? d : 0;
  });
  const [routeDurationSec, setRouteDurationSec] = useState<number>(0);
  const [routeDistanceText, setRouteDistanceText] = useState<string>((params.distance as string) || '');
  const [routeDurationText, setRouteDurationText] = useState<string>((params.duration as string) || '');
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [speedBumps, setSpeedBumps] = useState<SpeedBump[]>([]);
  const [regionDelta, setRegionDelta] = useState(0.02);

  // Departure Time & Seat Selection State
  const [departure, setDeparture] = useState('now');
  const [seats, setSeats] = useState(1);
  const timeSlots = useMemo(() => generateTimeSlots(), []);

  const mapRef = useRef<any>(null);
  const routeRequestIdRef = useRef(0);

  // Bottom sheet height animation (taller default to show options immediately)
  const minHeight = height * 0.45;
  const normalHeight = height * 0.72;
  const maxHeight = height * 0.92;

  const sheetHeight = useRef(new Animated.Value(normalHeight)).current;

  useEffect(() => {
    setIsClient(true);
  }, []);

  const activeTravelMode: TravelMode =
    selectedRide === 'boda' || selectedRide === 'courier' ? 'TWO_WHEELER' : 'DRIVE';

  // Fetch real road-following route whenever endpoints or travel mode change
  useEffect(() => {
    if (!routeEndpoints.start || !routeEndpoints.end) {
      setRouteError('Missing coordinates. Please pick pickup and destination again.');
      return;
    }

    const requestId = ++routeRequestIdRef.current;
    setLoadingRoute(true);
    setRouteError(null);

    computeRoadRoute(routeEndpoints.start, routeEndpoints.end, activeTravelMode)
      .then((route) => {
        if (requestId !== routeRequestIdRef.current) return;
        setRouteCoordinates(route.coordinates);
        setRouteDistanceKm(route.distanceKm);
        setRouteDurationSec(route.durationSeconds);
        setRouteDistanceText(route.distanceText);
        setRouteDurationText(route.durationText);

        fetchSpeedBumpsAlongRoute(route.coordinates).then((bumps) => {
          if (requestId === routeRequestIdRef.current) {
            setSpeedBumps(bumps);
          }
        });

        if (Platform.OS !== 'web' && mapRef.current && route.coordinates.length >= 2) {
          setTimeout(() => {
            try {
              mapRef.current?.fitToCoordinates(route.coordinates, {
                edgePadding: { top: 80, right: 50, bottom: height * 0.5, left: 50 },
                animated: true,
              });
            } catch {
              // Ignore if map ref isn't ready
            }
          }, 300);
        }
      })
      .catch((err: any) => {
        if (requestId !== routeRequestIdRef.current) return;
        setRouteError(err?.message || 'Could not load road route.');
      })
      .finally(() => {
        if (requestId === routeRequestIdRef.current) {
          setLoadingRoute(false);
        }
      });
  }, [routeEndpoints.start, routeEndpoints.end, activeTravelMode]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: (_, gestureState) => {
        const newHeight = normalHeight - gestureState.dy;
        if (newHeight >= minHeight && newHeight <= maxHeight) {
          sheetHeight.setValue(newHeight);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        const currentVal = (sheetHeight as any)._value;
        let targetHeight = normalHeight;

        if (gestureState.dy < -50 || currentVal > (normalHeight + maxHeight) / 2) {
          targetHeight = maxHeight;
        } else if (gestureState.dy > 50 || currentVal < (minHeight + normalHeight) / 2) {
          targetHeight = minHeight;
        } else {
          targetHeight = normalHeight;
        }

        Animated.spring(sheetHeight, {
          toValue: targetHeight,
          useNativeDriver: false,
          damping: 15,
          stiffness: 120,
        }).start();
      },
    })
  ).current;

  // Dynamic prices and ETAs derived from the real road route
  const rideOptions: RideOption[] = useMemo(() => {
    const hasDistance = routeDistanceKm > 0;
    const driveEta = routeDurationSec > 0 ? formatDuration(routeDurationSec) : routeDurationText || '--';
    const arrivalStr = routeDurationSec > 0 ? formatArrivalTime(routeDurationSec) : '--';

    const priceFor = (id: string) =>
      hasDistance ? formatKsh(calculateFareAmount(routeDistanceKm, id)) : (params.fare as string) || '--';

    return [
      {
        id: 'vip',
        name: 'VIP Chauffeur',
        time: arrivalStr,
        eta: driveEta,
        price: priceFor('vip'),
        badge: 'Luxury',
        image: require('@/assets/images/vip.png'),
        seats: '👤 4',
        travelMode: 'DRIVE',
      },
      {
        id: 'priority',
        name: 'Swift Priority',
        time: arrivalStr,
        eta: driveEta,
        price: priceFor('priority'),
        badge: 'Faster',
        image: require('@/assets/images/car.png'),
        seats: '👤 4',
        travelMode: 'DRIVE',
      },
      {
        id: 'swiftx',
        name: 'Swift Car',
        time: arrivalStr,
        eta: driveEta,
        price: priceFor('swiftx'),
        image: require('@/assets/images/car.png'),
        seats: '👤 4',
        travelMode: 'DRIVE',
      },
      {
        id: 'boda',
        name: 'Swift Boda',
        time: arrivalStr,
        eta: driveEta,
        price: priceFor('boda'),
        image: require('@/assets/images/rider.png'),
        seats: '👤 1',
        travelMode: 'TWO_WHEELER',
      },
      {
        id: 'courier',
        name: 'Courier Parcel',
        time: arrivalStr,
        eta: driveEta,
        price: priceFor('courier'),
        image: require('@/assets/images/carrier.png'),
        travelMode: 'TWO_WHEELER',
      },
    ];
  }, [routeDistanceKm, routeDurationSec, routeDurationText, params.fare]);

  const currentRide = rideOptions.find(r => r.id === selectedRide) || rideOptions[1];
  const isBoda = currentRide.travelMode === 'TWO_WHEELER';
  const isCourier = selectedRide === 'courier';
  const activeAmenities = RIDE_AMENITIES[selectedRide] || RIDE_AMENITIES['priority'];

  const [submittingRide, setSubmittingRide] = useState(false);

  const handleCancelBeforePay = () => {
    Alert.alert(
      'Cancel Ride?',
      'You have not paid yet. Return to the map?',
      [
        { text: 'Stay', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: () => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/map-picker');
            }
          },
        },
      ]
    );
  };

  const handleSelectRideOption = (optionId: string) => {
    setSelectedRide(optionId);
    // Smoothly zoom/fit from pickup to destination along the real road route
    if (Platform.OS !== 'web' && mapRef.current && routeCoordinates.length >= 2) {
      setTimeout(() => {
        try {
          mapRef.current?.fitToCoordinates(routeCoordinates, {
            edgePadding: { top: 90, right: 50, bottom: height * 0.45, left: 50 },
            animated: true,
          });
        } catch {
          // Ignore if map ref isn't ready
        }
      }, 150);
    }
  };

  const handleConfirmRide = async () => {
    if (submittingRide) return;
    const isImmediate = departure === 'now';
    const dateStr = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const timeStr = isImmediate
      ? 'Now'
      : new Date(departure).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    const numericFare = routeDistanceKm > 0 ? calculateFareAmount(routeDistanceKm, currentRide.id) : 0;

    if (!isImmediate) {
      await addScheduledBooking({
        pickup,
        destination,
        date: dateStr,
        time: timeStr,
        passengerType: isCourier ? 'Parcel Delivery' : `For me (${isBoda ? 1 : seats} seat${!isBoda && seats > 1 ? 's' : ''})`,
        fare: currentRide.price !== '--' ? currentRide.price : undefined,
        pickupLat: routeEndpoints.start?.latitude,
        pickupLng: routeEndpoints.start?.longitude,
        destLat: routeEndpoints.end?.latitude,
        destLng: routeEndpoints.end?.longitude,
      });
      Alert.alert(
        'Ride Scheduled Successfully! 🗓️',
        `Your ${currentRide.name} for ${dateStr} at ${timeStr} has been saved to your Scheduled reservations page.`,
        [{ text: 'View Scheduled', onPress: () => router.push('/reserve') }]
      );
      return;
    }

    if (!user) {
      Alert.alert('Sign In Required', 'Please sign in before paying for a ride.');
      return;
    }
    if (!routeEndpoints.start || !routeEndpoints.end) {
      Alert.alert('Missing Route', 'Please select your pickup and destination on the map first.');
      return;
    }
    if (numericFare < 1) {
      Alert.alert('Calculating Fare', 'Please wait for the road route fare to finish calculating.');
      return;
    }

    setSubmittingRide(true);
    try {
      const durationMinutes = routeDurationSec > 0 ? Math.max(1, Math.round(routeDurationSec / 60)) : 1;
      const fullPayload = {
        customer_id: user.id,
        pickup_address: pickup,
        destination_address: destination,
        pickup_lat: routeEndpoints.start.latitude,
        pickup_lng: routeEndpoints.start.longitude,
        dropoff_lat: routeEndpoints.end.latitude,
        dropoff_lng: routeEndpoints.end.longitude,
        service_type: currentRide.name,
        ride_type: currentRide.id,
        travel_mode: activeTravelMode,
        distance_km: Number(routeDistanceKm.toFixed(2)),
        duration_minutes: durationMinutes,
        fare: numericFare,
        payment_status: 'pending',
        status: 'pending_payment',
      };

      let createdRideId: string | null = null;
      let { data, error } = await supabase
        .from('rides')
        .insert(fullPayload)
        .select('id')
        .single();

      // If Supabase schema cache hasn't been refreshed/migrated yet (e.g. missing distance_km),
      // retry cleanly with core rides columns so the user isn't blocked.
      if (error && (error.code === 'PGRST204' || /schema cache|column .* of 'rides'/i.test(error.message))) {
        const fallbackRes = await supabase
          .from('rides')
          .insert({
            customer_id: user.id,
            pickup_address: pickup,
            destination_address: destination,
            service_type: currentRide.name,
            fare: numericFare,
            status: 'requested',
          })
          .select('id')
          .single();
        data = fallbackRes.data;
        error = fallbackRes.error;
      }

      createdRideId = data?.id || null;

      if (error || !createdRideId) {
        Alert.alert(
          'Could Not Create Ride',
          error?.message || 'Run supabase/migrations/20261219_realtime_rides_mpesa.sql in Supabase SQL Editor and reload the schema.'
        );
        return;
      }

      router.push({
        pathname: '/payment',
        params: {
          rideId: createdRideId,
          amount: String(numericFare),
          rideName: currentRide.name,
          pickup,
          destination,
          travelMode: activeTravelMode,
        },
      });
    } finally {
      setSubmittingRide(false);
    }
  };

  const initialRegion = routeEndpoints.start
    ? {
        latitude: routeEndpoints.end
          ? (routeEndpoints.start.latitude + routeEndpoints.end.latitude) / 2
          : routeEndpoints.start.latitude,
        longitude: routeEndpoints.end
          ? (routeEndpoints.start.longitude + routeEndpoints.end.longitude) / 2
          : routeEndpoints.start.longitude,
        latitudeDelta: routeEndpoints.end
          ? Math.max(0.02, Math.abs(routeEndpoints.start.latitude - routeEndpoints.end.latitude) * 2.2)
          : 0.02,
        longitudeDelta: routeEndpoints.end
          ? Math.max(0.02, Math.abs(routeEndpoints.start.longitude - routeEndpoints.end.longitude) * 2.2)
          : 0.02,
      }
    : undefined;

  return (
    <View style={styles.container}>
      {/* Map Background */}
      <View style={styles.mapBackground}>
        {isClient && Platform.OS !== 'web' && MapView && initialRegion ? (
          <MapView
            ref={mapRef}
            style={styles.map}
            provider="google"
            initialRegion={initialRegion}
            showsUserLocation={true}
            showsTraffic={true}
            onRegionChangeComplete={(reg: any) => {
              if (typeof reg?.latitudeDelta === 'number') {
                setRegionDelta(reg.latitudeDelta);
              }
            }}>
            {routeEndpoints.start && (
              <Marker
                coordinate={{ latitude: routeEndpoints.start.latitude, longitude: routeEndpoints.start.longitude }}
                title="Pickup"
                description={pickup}>
                <View style={styles.pickupMarkerContainer}>
                  <Ionicons name="navigate" size={16} color="#fff" />
                </View>
              </Marker>
            )}
            {routeEndpoints.end && (
              <Marker
                coordinate={{ latitude: routeEndpoints.end.latitude, longitude: routeEndpoints.end.longitude }}
                title="Destination"
                description={destination}>
                <View style={styles.destMarkerContainer}>
                  <Ionicons name="flag" size={16} color="#fff" />
                </View>
              </Marker>
            )}
            {routeCoordinates.length >= 2 && (
              <>
                <Polyline
                  coordinates={routeCoordinates}
                  strokeColor="#065f46"
                  strokeWidth={9}
                  lineCap="round"
                  lineJoin="round"
                  geodesic={true}
                />
                <Polyline
                  coordinates={routeCoordinates}
                  strokeColor="#22c55e"
                  strokeWidth={5}
                  lineCap="round"
                  lineJoin="round"
                  geodesic={true}
                />
                {getRouteMidpoint(routeCoordinates) && routeDurationSec > 0 && (
                  <Marker
                    coordinate={getRouteMidpoint(routeCoordinates)!}
                    anchor={{ x: 0.5, y: 0.5 }}
                    tracksViewChanges={false}>
                    <View style={styles.routeEtaBubble}>
                      <ThemedText style={styles.routeEtaText}>
                        {formatDuration(routeDurationSec)}
                      </ThemedText>
                      <ThemedText style={styles.routeEtaSub}>
                        Arrive {formatArrivalTime(routeDurationSec)}
                      </ThemedText>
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
          <WebInteractiveMap
            center={routeEndpoints.start}
            pickup={routeEndpoints.start}
            destination={routeEndpoints.end}
            routeCoords={routeCoordinates}
            etaLabel={routeDurationSec > 0 ? formatDuration(routeDurationSec) : routeDurationText}
            etaSubLabel={routeDurationSec > 0 ? `Arrive ${formatArrivalTime(routeDurationSec)}` : ''}
            speedBumps={speedBumps}
            fitPaddingBottom={140}
          />
        )}
      </View>

      {/* Cancel Ride + Live Navigation Button */}
      <SafeAreaView style={styles.topOverlay} edges={['top']}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable onPress={handleCancelBeforePay} style={styles.cancelPillTop}>
            <Ionicons name="close" size={18} color="#dc2626" />
            <ThemedText style={{ color: '#dc2626', fontWeight: '700', fontSize: 13 }}>
              Cancel
            </ThemedText>
          </Pressable>

          {routeEndpoints.start && routeEndpoints.end && (
            <Pressable
              style={styles.startNavButton}
              onPress={() =>
                router.push({
                  pathname: '/navigate',
                  params: {
                    pickup,
                    destination,
                    pickupLat: String(routeEndpoints.start!.latitude),
                    pickupLng: String(routeEndpoints.start!.longitude),
                    destLat: String(routeEndpoints.end!.latitude),
                    destLng: String(routeEndpoints.end!.longitude),
                    travelMode: activeTravelMode,
                  },
                })
              }>
              <Ionicons name="navigate" size={16} color="#fff" />
              <ThemedText style={styles.startNavButtonText}>
                Start Trip
              </ThemedText>
            </Pressable>
          )}
        </View>
      </SafeAreaView>

      {/* Draggable Bottom Sheet */}
      <Animated.View style={[styles.bottomSheet, { height: sheetHeight }]}>
        {/* Drag Handle Area */}
        <View {...panResponder.panHandlers} style={styles.dragHandleContainer}>
          <View style={styles.dragHandle} />
        </View>

        <ThemedText type="title" style={styles.sheetTitle}>
          Choose a ride
        </ThemedText>

        <ScrollView contentContainerStyle={styles.sheetScrollContent} showsVerticalScrollIndicator={false}>

          {/* TOP: Departure Time & Seat Selection Config Section */}
          <View style={styles.bookingConfigSection}>
            <View style={{ gap: 2 }}>
              <ThemedText type="smallBold">Departure Time</ThemedText>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 2 }}>
                {timeSlots.map((slot) => (
                  <Pressable
                    key={slot.value}
                    style={[styles.timeChip, departure === slot.value && styles.timeChipActive]}
                    onPress={() => setDeparture(slot.value)}>
                    <ThemedText type="small" style={{ color: departure === slot.value ? '#fff' : '#374151', fontSize: 11, fontWeight: '600' }}>
                      {slot.label}
                    </ThemedText>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            {!isCourier && (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 }}>
                <View>
                  <ThemedText type="smallBold">Number of Seats</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11 }}>
                    {isBoda ? 'Boda carries 1 passenger only' : `Max 3 passenger seats`}
                  </ThemedText>
                </View>

                {!isBoda ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Pressable
                      style={styles.seatBtn}
                      onPress={() => setSeats((s) => Math.max(1, s - 1))}>
                      <ThemedText style={{ fontSize: 16, fontWeight: 'bold' }}>−</ThemedText>
                    </Pressable>
                    <ThemedText type="defaultSemiBold" style={{ fontSize: 15, width: 16, textAlign: 'center' }}>{seats}</ThemedText>
                    <Pressable
                      style={styles.seatBtn}
                      onPress={() => setSeats((s) => Math.min(3, s + 1))}>
                      <ThemedText style={{ fontSize: 16, fontWeight: 'bold' }}>+</ThemedText>
                    </Pressable>
                  </View>
                ) : (
                  <View style={styles.fixedSeatPill}>
                    <ThemedText type="smallBold" style={{ color: '#2563eb' }}>1 Seat</ThemedText>
                  </View>
                )}
              </View>
            )}
          </View>

          {/* MIDDLE: Route Amenities Section with Clickable Popup Alerts */}
          <View style={styles.amenitiesSection}>
            <ThemedText type="smallBold" style={{ marginBottom: 4 }}>Route Amenities ({currentRide.name}):</ThemedText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {activeAmenities.map((amenity, idx) => (
                <Pressable
                  key={idx}
                  style={styles.amenityChip}
                  onPress={() => {
                    Alert.alert(
                      'Amenity Feature Detail ✨',
                      `Amenity: ${amenity}\n\nIncluded with your ${currentRide.name} ride at no additional cost.`
                    );
                  }}>
                  <ThemedText type="small" style={{ color: '#1e3a8a', fontSize: 11, fontWeight: '600' }}>
                    {amenity}
                  </ThemedText>
                </Pressable>
              ))}
            </View>
          </View>

          {/* RIDE OPTIONS LIST */}
          <View style={{ gap: 8 }}>
            <ThemedText type="smallBold">Available Vehicles:</ThemedText>
            {rideOptions.map((option) => {
              const isSelected = selectedRide === option.id;
              return (
                <Pressable
                  key={option.id}
                  style={[styles.rideCard, isSelected && styles.selectedRideCard]}
                  onPress={() => handleSelectRideOption(option.id)}>

                  <View style={styles.rideCardLeft}>
                    <Image source={option.image} style={styles.rideOptionImage} resizeMode="contain" />
                    <View style={styles.rideInfo}>
                      <View style={styles.rideTitleRow}>
                        <ThemedText type="defaultSemiBold">{option.name}</ThemedText>
                        {option.seats && <ThemedText type="small" style={{ marginLeft: 6 }}>{option.seats}</ThemedText>}
                      </View>
                      <ThemedText type="small" themeColor="textSecondary">
                        {option.time} • {option.eta}
                      </ThemedText>
                      {option.badge && (
                        <View style={[styles.fasterBadge, option.badge === 'Luxury' && { backgroundColor: '#7c3aed' }]}>
                          <Ionicons name={option.badge === 'Luxury' ? 'star' : 'flash'} size={10} color="#fff" />
                          <ThemedText style={styles.fasterBadgeText}>{option.badge}</ThemedText>
                        </View>
                      )}
                    </View>
                  </View>

                  <View style={styles.rideCardRight}>
                    <ThemedText type="defaultSemiBold">{option.price}</ThemedText>
                    {option.originalPrice && (
                      <ThemedText type="small" style={styles.originalPrice}>
                        {option.originalPrice}
                      </ThemedText>
                    )}
                  </View>

                </Pressable>
              );
            })}
          </View>

        </ScrollView>

        {/* Fixed Action Area Above Bottom Sheet */}
        <View style={styles.fixedActionArea}>
          <View style={styles.paymentSelector}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <MaterialCommunityIcons name="cellphone-check" size={20} color="#15803d" />
              <ThemedText type="defaultSemiBold" style={{ color: '#15803d' }}>
                Lipa Na M-Pesa
              </ThemedText>
            </View>
            <View style={{ backgroundColor: '#dcfce7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
              <ThemedText style={{ color: '#15803d', fontSize: 11, fontWeight: '700' }}>
                M-Pesa Only
              </ThemedText>
            </View>
          </View>

          <Pressable
            style={[styles.actionButton, submittingRide && { opacity: 0.7 }]}
            disabled={submittingRide}
            onPress={handleConfirmRide}>
            <ThemedText type="defaultSemiBold" style={styles.actionButtonText}>
              {submittingRide
                ? 'Preparing Payment...'
                : departure === 'now'
                  ? `Confirm & Pay • ${currentRide.price}`
                  : `Schedule ${currentRide.name}`}
            </ThemedText>
          </Pressable>
        </View>

      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  mapBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: height * 0.70,
    backgroundColor: '#e5e7eb',
  },
  map: {
    width: '100%',
    height: '100%',
  },
  webMapBackground: {
    flex: 1,
    backgroundColor: '#e2e8f0',
    position: 'relative',
    overflow: 'hidden',
  },
  roadCurvedLineMock: {
    position: 'absolute',
    top: '15%',
    left: '20%',
    width: '60%',
    height: '60%',
    borderColor: '#111827',
    borderWidth: 5,
    borderRadius: 90,
    borderTopColor: 'transparent',
    borderRightColor: 'transparent',
    transform: [{ rotate: '-15deg' }],
  },
  mapPin: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinCircleBlack: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#111827',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
  },
  pinCircleSquare: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: '#111827',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
  },
  blackSquareInner: {
    width: 10,
    height: 10,
    backgroundColor: '#fff',
    borderRadius: 2,
  },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: Spacing.four,
    zIndex: 20,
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
  bottomSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: Spacing.four,
    paddingTop: 4,
    paddingBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 10,
  },
  dragHandleContainer: {
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dragHandle: {
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#d1d5db',
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  sheetScrollContent: {
    gap: 12,
    paddingBottom: 160,
  },
  rideCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f9fafb',
    borderRadius: 14,
    padding: 10,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selectedRideCard: {
    borderColor: '#111827',
    backgroundColor: '#fff',
  },
  rideCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  rideOptionImage: {
    width: 44,
    height: 44,
  },
  rideInfo: {
    gap: 2,
    flex: 1,
  },
  rideTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  fasterBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2563eb',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    alignSelf: 'flex-start',
    gap: 2,
    marginTop: 2,
  },
  fasterBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
  rideCardRight: {
    alignItems: 'flex-end',
    gap: 1,
  },
  originalPrice: {
    textDecorationLine: 'line-through',
    color: '#9ca3af',
    fontSize: 11,
  },
  bookingConfigSection: {
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    padding: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  amenitiesSection: {
    backgroundColor: '#eff6ff',
    borderRadius: 14,
    padding: 10,
    gap: 6,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  amenityChip: {
    backgroundColor: '#ffffff',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#93c5fd',
  },
  timeChip: {
    backgroundColor: '#f3f4f6',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  timeChipActive: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  seatBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#d1d5db',
  },
  fixedSeatPill: {
    backgroundColor: '#eff6ff',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  fixedActionArea: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    paddingHorizontal: Spacing.four,
    paddingTop: 8,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
    gap: 8,
  },
  paymentSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f3f4f6',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  actionButton: {
    backgroundColor: '#000',
    paddingVertical: 14,
    borderRadius: 24,
    alignItems: 'center',
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: 'bold',
  },
  startNavButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#16a34a',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 22,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  cancelPillTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#fecaca',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
  },
  startNavButtonText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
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
  pickupMarkerContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#2563eb',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 4,
  },
  destMarkerContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#dc2626',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 4,
  },
});
