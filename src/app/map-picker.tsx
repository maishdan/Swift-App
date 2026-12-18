import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, View, TextInput, Pressable, ScrollView, Dimensions, Platform, Alert, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Location from 'expo-location';

import { ThemedText } from '@/components/themed-text';
import { Colors, Spacing } from '@/constants/theme';
import { useColorScheme } from 'react-native';
import { addScheduledBooking } from '@/constants/scheduled-store';
import { RealCalendarModal } from '@/components/real-calendar-modal';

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

interface Coord {
  latitude: number;
  longitude: number;
  label?: string;
}

interface Prediction {
  place_id: string;
  description: string;
}

import { useTheme } from '@/hooks/use-theme';

export default function MapPickerScreen() {
  const colors = useTheme();
  const scheme = useColorScheme();

  // Live GPS tracking state
  const [currentLocation, setCurrentLocation] = useState<Coord>({ latitude: -0.6817, longitude: 34.7679, label: 'My current location' });
  const [pickup, setPickup] = useState<Coord>({ latitude: -0.6817, longitude: 34.7679, label: 'My current location' });
  const [pickupManuallyChanged, setPickupManuallyChanged] = useState(false);

  const [destinationCoord, setDestinationCoord] = useState<Coord | null>(null);
  const [addressName, setAddressName] = useState('Tap anywhere on map to set destination');
  const [distanceKm, setDistanceKm] = useState('0.0 km');
  const [durationMin, setDurationMin] = useState('0 min');
  const [estimatedFare, setEstimatedFare] = useState('Ksh 0.00');
  const [arrivalTime, setArrivalTime] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [isClient, setIsClient] = useState(false);

  // Calendar Modal State for Map scheduling
  const [calendarModalVisible, setCalendarModalVisible] = useState(false);

  const mapRef = useRef<any>(null);
  const apiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || process.env.EXPO_PUBLIC_GOOGLE_MAPS_APIKEY;

  useEffect(() => {
    setIsClient(true);
  }, []);

  // 1. Get exact location once + keep it fresh with watchPositionAsync
  useEffect(() => {
    let sub: Location.LocationSubscription | undefined;

    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') return;

        // Fast first fix
        const last = await Location.getLastKnownPositionAsync();
        if (last) {
          const loc = { latitude: last.coords.latitude, longitude: last.coords.longitude, label: 'My current location' };
          setCurrentLocation(loc);
          if (!pickupManuallyChanged) setPickup(loc);
        }

        // Exact fix
        const exact = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        const exactLoc = { latitude: exact.coords.latitude, longitude: exact.coords.longitude, label: 'My current location' };
        setCurrentLocation(exactLoc);
        if (!pickupManuallyChanged) setPickup(exactLoc);

        // Keep updating location in real-time
        sub = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.High,
            timeInterval: 3000,
            distanceInterval: 2,
          },
          (loc) => {
            const updatedLoc = { latitude: loc.coords.latitude, longitude: loc.coords.longitude, label: 'My current location' };
            setCurrentLocation(updatedLoc);
            if (!pickupManuallyChanged) setPickup(updatedLoc);
          }
        );
      } catch (err) {
        // Fallback
      }
    })();

    return () => {
      sub?.remove();
    };
  }, [pickupManuallyChanged]);

  // Google Places Autocomplete API for search
  useEffect(() => {
    if (!searchQuery.trim() || !apiKey) {
      setPredictions([]);
      return;
    }

    const fetchPredictions = async () => {
      try {
        const response = await fetch(
          `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(
            searchQuery
          )}&key=${apiKey}`
        );
        const data = await response.json();
        if (data.predictions) {
          setPredictions(data.predictions);
        }
      } catch (err) {
        // Fallback
      }
    };

    const timer = setTimeout(fetchPredictions, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, apiKey]);

  // Recentre Button — Smooth camera move to user's exact current GPS coordinates (street-level zoom 0.006)
  const recenterToMe = () => {
    if (!currentLocation || !mapRef.current) return;

    if (Platform.OS !== 'web') {
      mapRef.current.animateToRegion(
        {
          latitude: currentLocation.latitude,
          longitude: currentLocation.longitude,
          latitudeDelta: 0.006, // Street level close zoom like Google Maps
          longitudeDelta: 0.006,
        },
        800
      );
    }
  };

  // When user taps on map
  const handleMapPress = (e: any) => {
    const coord = e.nativeEvent.coordinate;
    const dest = { latitude: coord.latitude, longitude: coord.longitude, label: 'Pinned Destination' };
    setDestinationCoord(dest);
    setAddressName(`Location: ${coord.latitude.toFixed(4)}, ${coord.longitude.toFixed(4)}`);

    // Calculate mock distance & fare from current pickup
    const dist = (Math.abs(coord.latitude - pickup.latitude) + Math.abs(coord.longitude - pickup.longitude)) * 111; // ~km
    const calculatedDist = Math.max(1.5, parseFloat(dist.toFixed(1)));
    setDistanceKm(`${calculatedDist} km`);
    const mins = Math.round(calculatedDist * 3);
    setDurationMin(`${mins} min`);
    const fareAmt = Math.round(150 + calculatedDist * 60);
    setEstimatedFare(`Ksh ${fareAmt}.00`);

    const now = new Date();
    now.setMinutes(now.getMinutes() + mins);
    setArrivalTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  };

  const handleSelectPrediction = async (desc: string) => {
    setSearchQuery('');
    setPredictions([]);
    setAddressName(desc);

    // Mock coords for search items in Kenya
    const mockDest = { latitude: -0.6900, longitude: 34.7700, label: desc };
    setDestinationCoord(mockDest);
    setDistanceKm('4.2 km');
    setDurationMin('12 min');
    setEstimatedFare('Ksh 380.00');
    const now = new Date();
    now.setMinutes(now.getMinutes() + 12);
    setArrivalTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));

    if (mapRef.current && Platform.OS !== 'web') {
      mapRef.current.animateToRegion(
        {
          latitude: mockDest.latitude,
          longitude: mockDest.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        },
        600
      );
    }
  };

  const handleClearDestination = () => {
    setDestinationCoord(null);
    setAddressName('Tap anywhere on map to set destination');
    setDistanceKm('0.0 km');
    setDurationMin('0 min');
    setEstimatedFare('Ksh 0.00');
    setArrivalTime('');
  };

  const handleConfirmAndChooseRide = () => {
    if (!destinationCoord) {
      Alert.alert('Select Destination', 'Please tap anywhere on the map or search for a location to set your destination.');
      return;
    }

    router.push({
      pathname: '/choose-ride',
      params: {
        pickup: pickup.label || 'Current Location',
        destination: addressName,
        fare: estimatedFare,
        distance: distanceKm,
      },
    });
  };

  const handleConfirmCalendarSchedule = (dateStr: string, timeStr: string) => {
    if (!destinationCoord) {
      Alert.alert('Select Destination', 'Please tap on the map or search for a destination first.');
      return;
    }

    addScheduledBooking({
      pickup: pickup.label || 'Current Location',
      destination: addressName,
      date: dateStr,
      time: timeStr,
      passengerType: 'For me',
      fare: estimatedFare,
    });

    setCalendarModalVisible(false);
    Alert.alert(
      'Ride Scheduled Successfully! 🗓️',
      `Your map reservation to ${addressName} for ${dateStr} at ${timeStr} has been saved to your Scheduled page.`,
      [{ text: 'View Scheduled', onPress: () => router.push('/reserve') }]
    );
  };

  return (
    <View style={styles.container}>
      {/* Map View */}
      {Platform.OS === 'web' || !MapView ? (
        <View style={styles.webMapPlaceholder}>
          <MaterialCommunityIcons name="map-marker-radius" size={64} color="#2563eb" />
          <ThemedText type="title" style={{ marginTop: 12, textAlign: 'center' }}>Map View (Web Preview)</ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={{ textAlign: 'center', marginTop: 6 }}>
            Interactive maps run natively on iOS & Android emulators. Search destinations above to proceed.
          </ThemedText>
        </View>
      ) : (
        <MapView
          ref={mapRef}
          style={styles.map}
          provider="google"
          initialRegion={{
            latitude: currentLocation.latitude,
            longitude: currentLocation.longitude,
            latitudeDelta: 0.008,
            longitudeDelta: 0.008,
          }}
          showsUserLocation={true}
          showsMyLocationButton={false}
          onPress={handleMapPress}>
          {destinationCoord && (
            <Marker coordinate={{ latitude: destinationCoord.latitude, longitude: destinationCoord.longitude }}>
              <View style={styles.markerContainer}>
                <Ionicons name="location" size={32} color="#dc2626" />
              </View>
            </Marker>
          )}

          {destinationCoord && (
            <Polyline
              coordinates={[
                { latitude: pickup.latitude, longitude: pickup.longitude },
                { latitude: destinationCoord.latitude, longitude: destinationCoord.longitude },
              ]}
              strokeColor="#2563eb"
              strokeWidth={4}
            />
          )}
        </MapView>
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
              placeholder="Search destination on map..."
              placeholderTextColor="#9ca3af"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <Pressable onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={16} color="#6b7280" />
              </Pressable>
            )}
          </View>
        </View>

        {predictions.length > 0 && (
          <View style={styles.predictionsDropdown}>
            {predictions.map((item) => (
              <Pressable
                key={item.place_id}
                style={styles.predictionItem}
                onPress={() => handleSelectPrediction(item.description)}>
                <Ionicons name="location-outline" size={16} color="#4b5563" />
                <ThemedText type="small" numberOfLines={1} style={{ flex: 1 }}>{item.description}</ThemedText>
              </Pressable>
            ))}
          </View>
        )}
      </SafeAreaView>

      {/* Recentre GPS Button — Pure camera move to user's exact coordinates */}
      <Pressable style={styles.recentreButton} onPress={recenterToMe}>
        <Ionicons name="locate" size={22} color="#2563eb" />
      </Pressable>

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
                <ThemedText type="smallBold" style={{ color: '#dc2626' }}>Change</ThemedText>
              </Pressable>
            )}
          </View>

          {destinationCoord && (
            <View style={styles.badgesRow}>
              <View style={styles.badgeInfo}>
                <Ionicons name="navigate-outline" size={14} color="#2563eb" />
                <ThemedText type="smallBold">{distanceKm}</ThemedText>
              </View>
              <View style={styles.badgeInfo}>
                <Ionicons name="time-outline" size={14} color="#16a34a" />
                <ThemedText type="smallBold">{durationMin} {arrivalTime ? `(Arrive ${arrivalTime})` : ''}</ThemedText>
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
              {destinationCoord ? 'Choose Ride Now' : 'Tap Map Destination'}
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
            <ThemedText type="smallBold" style={{ color: '#2563eb' }}>Schedule</ThemedText>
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
    height: 38,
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
    maxHeight: 200,
  },
  predictionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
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
  },
  locationTitle: {
    fontSize: 18,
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
    gap: 10,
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
  },
  markerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
