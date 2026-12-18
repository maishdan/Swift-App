import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, View, Pressable, ScrollView, Dimensions, Platform, PanResponder, Animated, Image, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { Colors, Spacing } from '@/constants/theme';
import { useColorScheme } from 'react-native';
import { addScheduledBooking } from '@/constants/scheduled-store';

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

  const pickup = (params.pickup as string) || 'Kisii Town, Kenya';
  const destination = (params.destination as string) || 'Kisii University Main Campus';

  const [selectedRide, setSelectedRide] = useState('priority');
  const [paymentMethod, setPaymentMethod] = useState('M-Pesa / Cash');
  const [isClient, setIsClient] = useState(false);

  // Departure Time & Seat Selection State
  const [departure, setDeparture] = useState('now');
  const [seats, setSeats] = useState(1);
  const timeSlots = generateTimeSlots();

  const mapRef = useRef<any>(null);

  // Bottom sheet height animation (taller default to show options immediately)
  const minHeight = height * 0.45;
  const normalHeight = height * 0.75;
  const maxHeight = height * 0.92;

  const sheetHeight = useRef(new Animated.Value(normalHeight)).current;

  useEffect(() => {
    setIsClient(true);
  }, []);

  const startCoord = { latitude: -0.6817, longitude: 34.7679 };
  const endCoord = { latitude: -0.7000, longitude: 34.7800 };

  const generateRoadPath = (start: { latitude: number, longitude: number }, end: { latitude: number, longitude: number }) => {
    const points = [];
    const steps = 18;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const lat = start.latitude + (end.latitude - start.latitude) * t + Math.sin(t * Math.PI * 2.5) * 0.004;
      const lng = start.longitude + (end.longitude - start.longitude) * t + Math.cos(t * Math.PI * 1.5) * 0.004;
      points.push({ latitude: lat, longitude: lng });
    }
    return points;
  };

  const routeCoordinates = generateRoadPath(startCoord, endCoord);

  // Auto-fit map to road route when loaded
  useEffect(() => {
    if (isClient && Platform.OS !== 'web' && mapRef.current) {
      const timer = setTimeout(() => {
        try {
          mapRef.current?.fitToCoordinates(routeCoordinates, {
            edgePadding: { top: 80, right: 50, bottom: height * 0.5, left: 50 },
            animated: true,
          });
        } catch (err) {
          // Ignore if map ref not ready
        }
      }, 600);
      return () => clearTimeout(timer);
    }
  }, [isClient]);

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

  // Custom vehicle icons & hierarchical pricing
  const rideOptions: RideOption[] = [
    {
      id: 'vip',
      name: 'VIP Chauffeur',
      time: '6:45 PM',
      eta: '5 min',
      price: 'Ksh 2,500.00',
      badge: 'Luxury',
      image: require('@/assets/images/vip.png'),
      seats: '👤 4',
      travelMode: 'DRIVE',
    },
    {
      id: 'priority',
      name: 'Swift Priority',
      time: '6:46 PM',
      eta: '9 min',
      price: 'Ksh 1,200.00',
      badge: 'Faster',
      image: require('@/assets/images/car.png'),
      seats: '👤 4',
      travelMode: 'DRIVE',
    },
    {
      id: 'swiftx',
      name: 'Swift Car',
      time: '6:47 PM',
      eta: '11 min',
      price: 'Ksh 950.00',
      image: require('@/assets/images/car.png'),
      seats: '👤 4',
      travelMode: 'DRIVE',
    },
    {
      id: 'boda',
      name: 'Swift Boda',
      time: '6:42 PM',
      eta: '4 min',
      price: 'Ksh 250.00',
      image: require('@/assets/images/rider.png'),
      seats: '👤 1',
      travelMode: 'TWO_WHEELER',
    },
    {
      id: 'courier',
      name: 'Courier Parcel',
      time: '6:43 PM',
      eta: '6 min',
      price: 'Ksh 350.00',
      originalPrice: 'Ksh 500.00',
      image: require('@/assets/images/carrier.png'),
      travelMode: 'TWO_WHEELER',
    },
  ];

  const currentRide = rideOptions.find(r => r.id === selectedRide) || rideOptions[1];
  const isBoda = currentRide.travelMode === 'TWO_WHEELER';
  const isCourier = selectedRide === 'courier';
  const activeAmenities = RIDE_AMENITIES[selectedRide] || RIDE_AMENITIES['priority'];

  const handleConfirmRide = () => {
    const isImmediate = departure === 'now';
    const dateStr = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const timeStr = isImmediate ? 'Now' : new Date(departure).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });

    if (!isImmediate) {
      addScheduledBooking({
        pickup,
        destination,
        date: dateStr,
        time: timeStr,
        passengerType: isCourier ? 'Parcel Delivery' : `For me (${isBoda ? 1 : seats} seat${!isBoda && seats > 1 ? 's' : ''})`,
        fare: currentRide.price,
      });
      Alert.alert(
        'Ride Scheduled Successfully! 🗓️',
        `Your ${currentRide.name} for ${dateStr} at ${timeStr} has been added to your Scheduled reservations page.`,
        [{ text: 'View Scheduled', onPress: () => router.push('/reserve') }]
      );
    } else {
      Alert.alert(
        'Ride Dispatched! 🚖',
        `Your ${currentRide.name} is dispatched immediately. Driver is on the way!`
      );
      router.push('/');
    }
  };

  return (
    <View style={styles.container}>
      {/* Map Background */}
      <View style={styles.mapBackground}>
        {isClient && Platform.OS !== 'web' && MapView ? (
          <MapView
            ref={mapRef}
            style={styles.map}
            provider="google"
            initialRegion={{
              latitude: -0.6900,
              longitude: 34.7740,
              latitudeDelta: 0.05,
              longitudeDelta: 0.05,
            }}>
            <Marker coordinate={routeCoordinates[0]} title="Pickup" description={pickup} />
            <Marker coordinate={routeCoordinates[routeCoordinates.length - 1]} title="Destination" description={destination} />
            <Polyline coordinates={routeCoordinates} strokeColor="#111827" strokeWidth={6} />
          </MapView>
        ) : (
          <View style={styles.webMapBackground}>
            <View style={styles.roadCurvedLineMock} />
            <View style={[styles.mapPin, { top: '35%', left: '30%' }]}>
              <View style={styles.pinCircleBlack}>
                <Ionicons name="location" size={14} color="#fff" />
              </View>
            </View>
            <View style={[styles.mapPin, { top: '25%', left: '72%' }]}>
              <View style={styles.pinCircleSquare}>
                <View style={styles.blackSquareInner} />
              </View>
            </View>
          </View>
        )}
      </View>

      {/* Back Button */}
      <SafeAreaView style={styles.topOverlay} edges={['top']}>
        <Pressable onPress={() => router.push('/plan-ride')} style={styles.backButton}>
          <Ionicons name="arrow-back" size={22} color="#000" />
        </Pressable>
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
                  onPress={() => setSelectedRide(option.id)}>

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
          <Pressable style={styles.paymentSelector}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <MaterialCommunityIcons name="wallet-outline" size={20} color="#2563eb" />
              <ThemedText type="defaultSemiBold">{paymentMethod}</ThemedText>
            </View>
            <Ionicons name="chevron-forward" size={16} color="#6b7280" />
          </Pressable>

          <Pressable
            style={styles.actionButton}
            onPress={handleConfirmRide}>
            <ThemedText type="defaultSemiBold" style={styles.actionButtonText}>
              {departure === 'now' ? `Choose ${currentRide.name}` : `Schedule ${currentRide.name}`}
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
});
