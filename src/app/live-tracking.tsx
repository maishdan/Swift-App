import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Pressable,
  Image,
  Modal,
  Alert,
  ActivityIndicator,
  Platform,
  Linking,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { supabase } from '@/utils/supabase/client';
import { WebInteractiveMap } from '@/components/WebInteractiveMap';
import {
  Coord,
  TravelMode,
  SpeedBump,
  computeRoadRoute,
  fetchSpeedBumpsAlongRoute,
  haversineDistanceMeters,
  getRouteMidpoint,
  formatDuration,
  formatDistance,
  formatArrivalTime,
  formatKsh,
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

interface RideRow {
  id: string;
  pickup_address: string | null;
  destination_address: string | null;
  pickup_lat: number | null;
  pickup_lng: number | null;
  dropoff_lat: number | null;
  dropoff_lng: number | null;
  service_type: string | null;
  travel_mode: string | null;
  fare: number | null;
  status: string;
  payment_status: string | null;
  mpesa_receipt: string | null;
  driver_id: string | null;
}

interface DriverProfile {
  full_name: string | null;
  phone: string | null;
  plate_number: string | null;
  car_model: string | null;
  car_color: string | null;
  car_image_url: string | null;
  avatar_url: string | null;
  rating: number | null;
}

export default function LiveTrackingScreen() {
  const params = useLocalSearchParams();
  const rideId = String(params.rideId || '');

  const mapRef = useRef<any>(null);
  const lastPosRef = useRef<{ latitude: number; longitude: number; t: number } | null>(null);
  const lastRouteFetchMsRef = useRef(0);
  const routeRequestIdRef = useRef(0);

  const [ride, setRide] = useState<RideRow | null>(null);
  const [loadingRide, setLoadingRide] = useState(true);
  const [rideError, setRideError] = useState<string | null>(null);

  const [driver, setDriver] = useState<DriverProfile | null>(null);
  const [driverPos, setDriverPos] = useState<Coord | null>(null);
  const [driverHeading, setDriverHeading] = useState<number>(0);
  const [driverAvatarError, setDriverAvatarError] = useState(false);
  const [carImageError, setCarImageError] = useState(false);

  const [myPos, setMyPos] = useState<Coord | null>(null);
  const [speedKmh, setSpeedKmh] = useState(0);

  const [routeCoords, setRouteCoords] = useState<Coord[]>([]);
  const [etaSeconds, setEtaSeconds] = useState<number | null>(null);
  const [distanceMeters, setDistanceMeters] = useState<number | null>(null);
  const [speedBumps, setSpeedBumps] = useState<SpeedBump[]>([]);
  const [regionDelta, setRegionDelta] = useState(0.02);

  const [showDriverModal, setShowDriverModal] = useState(false);

  // 1. Load ride & subscribe to Realtime updates on rides table
  useEffect(() => {
    if (!rideId) {
      setRideError('Missing ride ID.');
      setLoadingRide(false);
      return;
    }

    let active = true;

    (async () => {
      try {
        const { data, error } = await supabase
          .from('rides')
          .select('*')
          .eq('id', rideId)
          .single();
        if (!active) return;
        if (error || !data) {
          setRideError(error?.message || 'Ride not found.');
        } else {
          setRide(data as RideRow);
        }
      } catch (err: any) {
        if (active) setRideError(err?.message || 'Failed to load ride.');
      } finally {
        if (active) setLoadingRide(false);
      }
    })();

    const channel = supabase
      .channel(`live-ride-${rideId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'rides', filter: `id=eq.${rideId}` },
        (payload) => {
          if (active && payload.new) {
            setRide(payload.new as RideRow);
          }
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [rideId]);

  // 2. Load real driver profile once assigned
  useEffect(() => {
    if (!ride?.driver_id) {
      setDriver(null);
      return;
    }
    let active = true;
    setDriverAvatarError(false);
    setCarImageError(false);

    (async () => {
      const { data } = await supabase
        .from('profiles')
        .select('full_name, phone, plate_number, car_model, car_color, car_image_url, avatar_url, rating')
        .eq('id', ride.driver_id)
        .single();
      if (active && data) {
        setDriver(data as DriverProfile);
      }
    })();

    return () => {
      active = false;
    };
  }, [ride?.driver_id]);

  // 3. Subscribe to live driver location via Supabase Realtime
  useEffect(() => {
    if (!ride?.driver_id) {
      setDriverPos(null);
      return;
    }
    let active = true;

    const applyDriverRow = (row: any) => {
      if (!row || typeof row.lat !== 'number' || typeof row.lng !== 'number') return;
      setDriverPos({ latitude: row.lat, longitude: row.lng });
      if (typeof row.heading === 'number') setDriverHeading(row.heading);
      if (typeof row.speed_mps === 'number' && row.speed_mps >= 0) {
        setSpeedKmh(Math.round(row.speed_mps * 3.6));
      }
    };

    (async () => {
      const { data } = await supabase
        .from('driver_locations')
        .select('lat, lng, heading, speed_mps')
        .eq('driver_id', ride.driver_id)
        .single();
      if (active && data) applyDriverRow(data);
    })();

    const channel = supabase
      .channel(`live-driver-loc-${ride.driver_id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'driver_locations',
          filter: `driver_id=eq.${ride.driver_id}`,
        },
        (payload) => {
          if (active) applyDriverRow(payload.new);
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [ride?.driver_id]);

  // 4. Track customer's own live GPS location & real speed
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let mounted = true;
    let sub: Location.LocationSubscription | undefined;

    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted' || !mounted) return;

        sub = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.BestForNavigation,
            timeInterval: 2000,
            distanceInterval: 3,
          },
          (loc) => {
            if (!mounted) return;
            const now = Date.now();
            const current: Coord = {
              latitude: loc.coords.latitude,
              longitude: loc.coords.longitude,
            };
            setMyPos(current);

            // Only override speed from customer GPS when no live driver speed is streaming
            if (!ride?.driver_id || ride.status === 'ongoing') {
              let kmh = loc.coords.speed && loc.coords.speed > 0 ? loc.coords.speed * 3.6 : 0;
              if (!kmh && lastPosRef.current) {
                const dt = (now - lastPosRef.current.t) / 1000;
                const dist = haversineDistanceMeters(lastPosRef.current, current);
                kmh = dt > 0 ? (dist / dt) * 3.6 : 0;
              }
              setSpeedKmh(Math.max(0, Math.round(kmh)));
            }
            lastPosRef.current = { ...current, t: now };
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
  }, [ride?.driver_id, ride?.status]);

  // 5. Compute real curved road route + ETA via Google Routes API v2
  const refreshRoute = useCallback(
    async (origin: Coord, destination: Coord, mode: TravelMode, force = false) => {
      const now = Date.now();
      if (!force && now - lastRouteFetchMsRef.current < 8000) return;
      lastRouteFetchMsRef.current = now;

      const requestId = ++routeRequestIdRef.current;
      try {
        const route = await computeRoadRoute(origin, destination, mode);
        if (requestId !== routeRequestIdRef.current) return;

        setRouteCoords(route.coordinates);
        setEtaSeconds(route.durationSeconds);
        setDistanceMeters(route.distanceMeters);

        fetchSpeedBumpsAlongRoute(route.coordinates).then((bumps) => {
          if (requestId === routeRequestIdRef.current) {
            setSpeedBumps(bumps);
          }
        });

        if (Platform.OS !== 'web' && mapRef.current && route.coordinates.length >= 2) {
          setTimeout(() => {
            try {
              mapRef.current?.fitToCoordinates(route.coordinates, {
                edgePadding: { top: 120, right: 48, bottom: 260, left: 48 },
                animated: true,
              });
            } catch {
              // Ignore
            }
          }, 250);
        }
      } catch {
        // Keep previous route if transient network error occurs
      }
    },
    []
  );

  useEffect(() => {
    if (!ride) return;
    const mode: TravelMode = ride.travel_mode === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'DRIVE';
    const pickupCoord = isValidCoord(ride.pickup_lat, ride.pickup_lng)
      ? { latitude: ride.pickup_lat!, longitude: ride.pickup_lng! }
      : null;
    const dropoffCoord = isValidCoord(ride.dropoff_lat, ride.dropoff_lng)
      ? { latitude: ride.dropoff_lat!, longitude: ride.dropoff_lng! }
      : null;

    if (ride.status === 'ongoing' && (myPos || driverPos) && dropoffCoord) {
      refreshRoute((driverPos || myPos)!, dropoffCoord, mode, routeCoords.length === 0);
    } else if (
      (ride.status === 'accepted' || ride.status === 'arriving') &&
      driverPos &&
      (pickupCoord || myPos)
    ) {
      refreshRoute(driverPos, (pickupCoord || myPos)!, mode, routeCoords.length === 0);
    } else if (pickupCoord && dropoffCoord && routeCoords.length === 0) {
      refreshRoute(pickupCoord, dropoffCoord, mode, true);
    }
  }, [ride, driverPos, myPos, routeCoords.length, refreshRoute]);

  const handleCallDriver = () => {
    if (!driver?.phone) {
      Alert.alert('Phone Unavailable', 'This driver has not added a phone number yet.');
      return;
    }
    Linking.openURL(`tel:${driver.phone}`);
  };

  const handleCancelRide = () => {
    if (!ride) return;
    Alert.alert('Cancel Ride?', 'Are you sure you want to cancel this ride?', [
      { text: 'Keep Ride', style: 'cancel' },
      {
        text: 'Yes, Cancel',
        style: 'destructive',
        onPress: async () => {
          await supabase.from('rides').update({ status: 'cancelled' }).eq('id', ride.id);
          router.replace('/');
        },
      },
    ]);
  };

  const handleOpenTurnByTurn = () => {
    if (!ride) return;
    const pickupCoord = isValidCoord(ride.pickup_lat, ride.pickup_lng)
      ? { latitude: ride.pickup_lat!, longitude: ride.pickup_lng! }
      : myPos;
    const dropoffCoord = isValidCoord(ride.dropoff_lat, ride.dropoff_lng)
      ? { latitude: ride.dropoff_lat!, longitude: ride.dropoff_lng! }
      : null;
    if (!pickupCoord || !dropoffCoord) return;

    router.push({
      pathname: '/navigate',
      params: {
        pickup: ride.pickup_address || 'Pickup',
        destination: ride.destination_address || 'Destination',
        pickupLat: String(pickupCoord.latitude),
        pickupLng: String(pickupCoord.longitude),
        destLat: String(dropoffCoord.latitude),
        destLng: String(dropoffCoord.longitude),
        travelMode: ride.travel_mode === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'DRIVE',
      },
    });
  };

  const statusHeadline = (() => {
    if (!ride) return 'Loading ride...';
    switch (ride.status) {
      case 'pending_payment':
        return 'Waiting for M-Pesa payment...';
      case 'searching':
      case 'requested':
      case 'pending':
        return 'Finding your nearest driver...';
      case 'accepted':
      case 'arriving':
        return etaSeconds !== null
          ? `Driver arriving in ${formatDuration(etaSeconds)}`
          : 'Driver is on the way';
      case 'ongoing':
        return etaSeconds !== null
          ? `En route • ${formatDuration(etaSeconds)} left`
          : 'Trip in progress';
      case 'completed':
        return 'Trip completed';
      case 'cancelled':
        return 'Ride cancelled';
      default:
        return ride.status;
    }
  })();

  if (loadingRide) {
    return (
      <View style={styles.centerState}>
        <ActivityIndicator size="large" color="#16a34a" />
        <ThemedText type="defaultSemiBold" style={{ marginTop: 12 }}>
          Loading live ride status...
        </ThemedText>
      </View>
    );
  }

  if (rideError || !ride) {
    return (
      <View style={styles.centerState}>
        <Ionicons name="alert-circle-outline" size={48} color="#dc2626" />
        <ThemedText type="defaultSemiBold" style={{ marginTop: 12, textAlign: 'center' }}>
          {rideError || 'Ride not found.'}
        </ThemedText>
        <Pressable style={styles.primaryBtn} onPress={() => router.replace('/')}>
          <ThemedText style={styles.primaryBtnText}>Return Home</ThemedText>
        </Pressable>
      </View>
    );
  }

  const initialRegion = isValidCoord(ride.pickup_lat, ride.pickup_lng)
    ? {
        latitude: ride.pickup_lat!,
        longitude: ride.pickup_lng!,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      }
    : myPos
      ? {
          latitude: myPos.latitude,
          longitude: myPos.longitude,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        }
      : undefined;

  return (
    <View style={styles.container}>
      {/* Live Tracking Map */}
      {Platform.OS !== 'web' && MapView && initialRegion ? (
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
          {isValidCoord(ride.pickup_lat, ride.pickup_lng) && (
            <Marker
              coordinate={{ latitude: ride.pickup_lat!, longitude: ride.pickup_lng! }}
              title="Pickup"
              description={ride.pickup_address || 'Pickup'}>
              <View style={styles.pickupMarkerContainer}>
                <Ionicons name="navigate" size={16} color="#fff" />
              </View>
            </Marker>
          )}

          {isValidCoord(ride.dropoff_lat, ride.dropoff_lng) && (
            <Marker
              coordinate={{ latitude: ride.dropoff_lat!, longitude: ride.dropoff_lng! }}
              title="Destination"
              description={ride.destination_address || 'Destination'}>
              <View style={styles.destMarkerContainer}>
                <Ionicons name="flag" size={16} color="#fff" />
              </View>
            </Marker>
          )}

          {driverPos && (
            <Marker
              coordinate={driverPos}
              anchor={{ x: 0.5, y: 0.5 }}
              flat={true}
              rotation={driverHeading}
              title={driver?.full_name || 'Your Driver'}
              onPress={() => setShowDriverModal(true)}>
              <View style={styles.driverMarker}>
                <MaterialCommunityIcons
                  name={ride.travel_mode === 'TWO_WHEELER' ? 'motorbike' : 'car'}
                  size={20}
                  color="#fff"
                />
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
              {getRouteMidpoint(routeCoords) && etaSeconds !== null && (
                <Marker
                  coordinate={getRouteMidpoint(routeCoords)!}
                  anchor={{ x: 0.5, y: 0.5 }}
                  tracksViewChanges={false}>
                  <View style={styles.etaBubble}>
                    <ThemedText style={styles.etaBubbleText}>
                      {formatDuration(etaSeconds)}
                    </ThemedText>
                    <ThemedText style={styles.etaBubbleSub}>
                      Arrive {formatArrivalTime(etaSeconds)}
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
                title="Speed Bump">
                <View style={styles.speedBumpBadge}>
                  <MaterialCommunityIcons name="speedometer-slow" size={13} color="#78350f" />
                </View>
              </Marker>
            ))}
        </MapView>
      ) : (
        <WebInteractiveMap
          center={
            isValidCoord(ride.pickup_lat, ride.pickup_lng)
              ? { latitude: ride.pickup_lat!, longitude: ride.pickup_lng! }
              : myPos
          }
          pickup={
            isValidCoord(ride.pickup_lat, ride.pickup_lng)
              ? { latitude: ride.pickup_lat!, longitude: ride.pickup_lng!, label: ride.pickup_address || 'Pickup' }
              : null
          }
          destination={
            isValidCoord(ride.dropoff_lat, ride.dropoff_lng)
              ? { latitude: ride.dropoff_lat!, longitude: ride.dropoff_lng!, label: ride.destination_address || 'Destination' }
              : null
          }
          driver={driverPos}
          driverLabel={driver?.full_name || 'Your Driver'}
          routeCoords={routeCoords}
          etaLabel={etaSeconds !== null ? formatDuration(etaSeconds) : ''}
          etaSubLabel={etaSeconds !== null ? `Arrive ${formatArrivalTime(etaSeconds)}` : ''}
          speedBumps={speedBumps}
          onDriverPress={() => setShowDriverModal(true)}
          fitPaddingBottom={240}
        />
      )}

      {/* Top Live Speed, ETA & Arrival Time Overlay */}
      <SafeAreaView style={styles.topOverlay} edges={['top']}>
        <View style={styles.statsRow}>
          <Pressable style={styles.backBtn} onPress={() => router.replace('/')}>
            <Ionicons name="arrow-back" size={20} color="#111827" />
          </Pressable>

          <View style={styles.statCard}>
            <ThemedText style={styles.statValue}>{speedKmh} km/h</ThemedText>
            <ThemedText style={styles.statLabel}>Live Speed</ThemedText>
          </View>

          <View style={styles.statCard}>
            <ThemedText style={styles.statValue}>
              {etaSeconds !== null ? formatDuration(etaSeconds) : '--'}
            </ThemedText>
            <ThemedText style={styles.statLabel}>
              {etaSeconds !== null ? `Arrive ${formatArrivalTime(etaSeconds)}` : 'ETA'}
            </ThemedText>
          </View>
        </View>
      </SafeAreaView>

      {/* Bottom Ride Status & Driver Card */}
      <View style={styles.bottomSheet}>
        <View style={styles.statusHeader}>
          <View style={{ flex: 1 }}>
            <ThemedText type="defaultSemiBold" style={{ fontSize: 17 }}>
              {statusHeadline}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
              {distanceMeters !== null ? `${formatDistance(distanceMeters)} • ` : ''}
              {ride.fare ? formatKsh(Number(ride.fare)) : ''}
              {ride.mpesa_receipt ? ` • M-Pesa ${ride.mpesa_receipt}` : ''}
            </ThemedText>
          </View>
          <View
            style={[
              styles.paymentPill,
              ride.payment_status === 'paid' && { backgroundColor: '#dcfce7' },
            ]}>
            <ThemedText
              style={[
                styles.paymentPillText,
                ride.payment_status === 'paid' && { color: '#15803d' },
              ]}>
              {ride.payment_status === 'paid' ? 'Paid' : ride.payment_status || 'Pending'}
            </ThemedText>
          </View>
        </View>

        {driver ? (
          <Pressable style={styles.driverCard} onPress={() => setShowDriverModal(true)}>
            {driver.avatar_url && !driverAvatarError ? (
              <Image
                source={{ uri: driver.avatar_url }}
                style={styles.driverAvatar}
                onError={() => setDriverAvatarError(true)}
              />
            ) : (
              <View style={styles.driverAvatarPlaceholder}>
                <Ionicons name="person" size={24} color="#2563eb" />
              </View>
            )}

            <View style={{ flex: 1, marginLeft: 12 }}>
              <ThemedText type="defaultSemiBold">
                {driver.full_name || 'Assigned Driver'}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                {[driver.car_model, driver.plate_number].filter(Boolean).join(' • ') ||
                  'Tap to view driver details'}
              </ThemedText>
            </View>

            <View style={styles.viewDriverPill}>
              <ThemedText style={{ color: '#15803d', fontWeight: '700', fontSize: 12 }}>
                Details
              </ThemedText>
            </View>
          </Pressable>
        ) : (
          <View style={styles.searchingBox}>
            <ActivityIndicator size="small" color="#16a34a" />
            <ThemedText type="small" themeColor="textSecondary" style={{ flex: 1 }}>
              {ride.status === 'pending_payment'
                ? 'Complete M-Pesa payment to dispatch your driver.'
                : 'Waiting for an available driver to accept your ride...'}
            </ThemedText>
          </View>
        )}

        <View style={styles.actionsRow}>
          <Pressable style={styles.navBtn} onPress={handleOpenTurnByTurn}>
            <Ionicons name="navigate" size={16} color="#fff" />
            <ThemedText style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>
              Turn-by-Turn
            </ThemedText>
          </Pressable>

          {driver?.phone && (
            <Pressable style={styles.callBtn} onPress={handleCallDriver}>
              <Ionicons name="call" size={16} color="#15803d" />
              <ThemedText style={{ color: '#15803d', fontWeight: '700', fontSize: 13 }}>
                Call
              </ThemedText>
            </Pressable>
          )}

          {ride.status !== 'completed' && ride.status !== 'cancelled' && (
            <Pressable style={styles.cancelBtn} onPress={handleCancelRide}>
              <ThemedText style={{ color: '#dc2626', fontWeight: '700', fontSize: 13 }}>
                Cancel
              </ThemedText>
            </Pressable>
          )}
        </View>
      </View>

      {/* Driver & Vehicle Details Modal */}
      <Modal
        visible={showDriverModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowDriverModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <ThemedText type="defaultSemiBold" style={{ fontSize: 18 }}>
                Driver & Vehicle Details
              </ThemedText>
              <Pressable onPress={() => setShowDriverModal(false)}>
                <Ionicons name="close" size={24} color="#111827" />
              </Pressable>
            </View>

            {driver?.avatar_url && !driverAvatarError ? (
              <Image
                source={{ uri: driver.avatar_url }}
                style={styles.modalAvatar}
                onError={() => setDriverAvatarError(true)}
              />
            ) : (
              <View style={styles.modalAvatarPlaceholder}>
                <Ionicons name="person" size={40} color="#2563eb" />
              </View>
            )}

            <ThemedText type="title" style={{ textAlign: 'center', fontSize: 20 }}>
              {driver?.full_name || 'Assigned Driver'}
            </ThemedText>

            {driver?.rating ? (
              <ThemedText style={{ textAlign: 'center', color: '#15803d', fontWeight: '700' }}>
                ★ {Number(driver.rating).toFixed(2)}
              </ThemedText>
            ) : null}

            <View style={styles.detailRow}>
              <Ionicons name="call-outline" size={18} color="#2563eb" />
              <ThemedText type="default" style={{ flex: 1 }}>
                {driver?.phone || 'Phone not provided'}
              </ThemedText>
              {driver?.phone && (
                <Pressable style={styles.smallCallBtn} onPress={handleCallDriver}>
                  <ThemedText style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>
                    Call
                  </ThemedText>
                </Pressable>
              )}
            </View>

            <View style={styles.detailRow}>
              <MaterialCommunityIcons name="car-info" size={18} color="#2563eb" />
              <ThemedText type="default" style={{ flex: 1 }}>
                {[driver?.car_color, driver?.car_model].filter(Boolean).join(' ') || 'Vehicle model pending'}
              </ThemedText>
            </View>

            <View style={styles.detailRow}>
              <MaterialCommunityIcons name="card-text-outline" size={18} color="#2563eb" />
              <ThemedText type="defaultSemiBold" style={{ flex: 1 }}>
                {driver?.plate_number || 'Registration pending'}
              </ThemedText>
            </View>

            {driver?.car_image_url && !carImageError ? (
              <Image
                source={{ uri: driver.car_image_url }}
                style={styles.carImage}
                resizeMode="cover"
                onError={() => setCarImageError(true)}
              />
            ) : (
              <View style={styles.carImagePlaceholder}>
                <MaterialCommunityIcons
                  name={ride.travel_mode === 'TWO_WHEELER' ? 'motorbike' : 'car-side'}
                  size={44}
                  color="#6b7280"
                />
                <ThemedText type="small" themeColor="textSecondary">
                  Vehicle photo not uploaded yet
                </ThemedText>
              </View>
            )}

            <Pressable
              style={[styles.primaryBtn, { marginTop: 14 }]}
              onPress={() => setShowDriverModal(false)}>
              <ThemedText style={styles.primaryBtnText}>Close</ThemedText>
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
  centerState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#f8fafc',
  },
  webPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#f1f5f9',
  },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: Spacing.three,
    right: Spacing.three,
    zIndex: 20,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
  },
  statValue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#111827',
  },
  statLabel: {
    fontSize: 11,
    color: '#6b7280',
    fontWeight: '600',
  },
  driverMarker: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#064e3b',
    borderWidth: 2,
    borderColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  etaBubble: {
    backgroundColor: '#064e3b',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#fff',
    alignItems: 'center',
    elevation: 5,
  },
  etaBubbleText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
  },
  etaBubbleSub: {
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
  bottomSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: Spacing.four,
    paddingTop: 16,
    paddingBottom: 28,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 10,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  paymentPill: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  paymentPillText: {
    color: '#b45309',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  driverCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 16,
    padding: 12,
  },
  driverAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  driverAvatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  viewDriverPill: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  searchingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 14,
    padding: 12,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  navBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#16a34a',
    paddingVertical: 12,
    borderRadius: 14,
  },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#dcfce7',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
  },
  cancelBtn: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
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
    padding: 20,
    gap: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalAvatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignSelf: 'center',
    marginTop: 4,
  },
  modalAvatarPlaceholder: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginTop: 4,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#f8fafc',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  smallCallBtn: {
    backgroundColor: '#16a34a',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  carImage: {
    width: '100%',
    height: 150,
    borderRadius: 14,
    marginTop: 6,
  },
  carImagePlaceholder: {
    width: '100%',
    height: 120,
    borderRadius: 14,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  primaryBtn: {
    backgroundColor: '#111827',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 12,
  },
  primaryBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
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
