import React, { useState, useEffect } from 'react';
import { StyleSheet, View, TextInput, Pressable, ScrollView, ActivityIndicator, Alert, Modal, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import * as Location from 'expo-location';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors, Spacing, MaxContentWidth } from '@/constants/theme';
import { useColorScheme } from 'react-native';
import { useTheme } from '@/hooks/use-theme';
import { addScheduledBooking } from '@/constants/scheduled-store';
import { NativeDateTimePicker } from '@/components/native-date-time-picker';

interface Prediction {
  place_id: string;
  description: string;
}

let cachedPickupLocation = '';
let recentSearchesList: string[] = [
  'Kisii University Main Campus, Kisii',
  'Kisii Town CBD, Kisii',
  'Milimani Estate, Kisii',
];

export default function PlanRideScreen() {
  const colors = useTheme();
  const scheme = useColorScheme();
  const params = useLocalSearchParams();

  const [pickup, setPickup] = useState(cachedPickupLocation || 'Kisii Town, Kenya');
  const [destination, setDestination] = useState('');
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>(recentSearchesList);
  const [loadingLocation, setLoadingLocation] = useState(true);
  const [loadingPredictions, setLoadingPredictions] = useState(false);

  // Real functional state for top pills & modals
  const [scheduleTime, setScheduleTime] = useState('Pickup now');
  const [passengerType, setPassengerType] = useState('For me');
  const [scheduleModalVisible, setScheduleModalVisible] = useState(false);
  const [passengerModalVisible, setPassengerModalVisible] = useState(false);

  // Native Date & Time Picker State
  const [calendarModalVisible, setCalendarModalVisible] = useState(false);
  const [appointmentDate, setAppointmentDate] = useState('');
  const [appointmentTime, setAppointmentTime] = useState('');

  const apiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || process.env.EXPO_PUBLIC_GOOGLE_MAPS_APIKEY;

  useEffect(() => {
    if (params.pinnedLocation) {
      setPickup(params.pinnedLocation as string);
      cachedPickupLocation = params.pinnedLocation as string;
    }
  }, [params.pinnedLocation]);

  useEffect(() => {
    if (params.pinnedLocation) return;
    let isMounted = true;

    (async () => {
      try {
        let { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          if (isMounted) setLoadingLocation(false);
          return;
        }

        let location = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });

        const { latitude, longitude } = location.coords;

        let reverseGeocode = await Location.reverseGeocodeAsync({ latitude, longitude });
        if (reverseGeocode && reverseGeocode.length > 0) {
          const addr = reverseGeocode[0];
          const streetName = [addr.name, addr.street].filter(Boolean).join(' ');
          const cityName = [addr.subregion || addr.city, addr.region].filter(Boolean).join(', ');
          const exactLocationName = [streetName || 'Current Location', cityName].filter(Boolean).join(', ');

          if (exactLocationName) {
            cachedPickupLocation = exactLocationName;
            if (isMounted) {
              setPickup(exactLocationName);
            }
          }
        }
      } catch (error) {
        // Fallback
      } finally {
        if (isMounted) {
          setLoadingLocation(false);
        }
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [params.pinnedLocation]);

  // Destination predictions with robust search matching any location name
  useEffect(() => {
    if (!destination.trim()) {
      setPredictions([]);
      return;
    }

    const fetchPredictions = async () => {
      setLoadingPredictions(true);
      try {
        const query = destination.toLowerCase();
        const sampleLocations = [
          { place_id: '1', description: 'Kisii University Main Campus, Kisii, Kenya' },
          { place_id: '2', description: 'Kisii Town CBD, Kisii, Kenya' },
          { place_id: '3', description: 'Milimani Estate, Kisii, Kenya' },
          { place_id: '4', description: 'Daraja Mbili Market, Kisii, Kenya' },
          { place_id: '5', description: 'Nairobi CBD, Kenyatta Avenue, Nairobi, Kenya' },
          { place_id: '6', description: 'Jomo Kenyatta International Airport (JKIA), Nairobi, Kenya' },
          { place_id: '7', description: 'Westlands Mall, Nairobi, Kenya' },
          { place_id: '8', description: 'Mombasa Beach Hotel, Mombasa, Kenya' },
          { place_id: '9', description: 'Nakuru National Park, Nakuru, Kenya' },
        ];
        const filtered = sampleLocations.filter(loc => loc.description.toLowerCase().includes(query));
        setPredictions(filtered.length > 0 ? filtered : [
          { place_id: 'custom_1', description: `${destination}, Kisii, Kenya` },
          { place_id: 'custom_2', description: `${destination}, Nairobi, Kenya` },
        ]);
      } catch (err) {
        setPredictions([
          { place_id: 'fallback_1', description: `${destination}, Kisii, Kenya` },
        ]);
      } finally {
        setLoadingPredictions(false);
      }
    };

    const timer = setTimeout(fetchPredictions, 300);
    return () => clearTimeout(timer);
  }, [destination]);

  const handleSelectDestination = (destText: string) => {
    setDestination(destText);
    setPredictions([]);

    if (!recentSearchesList.includes(destText)) {
      recentSearchesList = [destText, ...recentSearchesList].slice(0, 5);
      setRecentSearches(recentSearchesList);
    }

    router.push({
      pathname: '/choose-ride',
      params: { pickup, destination: destText, schedule: scheduleTime, passenger: passengerType },
    });
  };

  const handleClearRecentSearches = () => {
    recentSearchesList = [];
    setRecentSearches([]);
  };

  const handleSearchDifferentCity = () => {
    Alert.alert(
      'Search in a Different City',
      'Select a target city for your ride:',
      [
        { text: 'Kisii', onPress: () => setPickup('Kisii Town CBD, Kenya') },
        { text: 'Nairobi', onPress: () => setPickup('Nairobi CBD, Kenya') },
        { text: 'Mombasa', onPress: () => setPickup('Mombasa CBD, Kenya') },
        { text: 'Nakuru', onPress: () => setPickup('Nakuru Town, Kenya') },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const handleSetLocationOnMap = () => {
    router.push('/map-picker');
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>

        {/* Header */}
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </Pressable>
          <ThemedText type="defaultSemiBold" style={styles.headerTitle}>
            Plan your ride
          </ThemedText>
          <View style={{ width: 24 }} />
        </View>

        {/* Top Pills (Pickup now / Calendar Icon Button / Passenger) */}
        <View style={styles.pillsRow}>
          <Pressable style={styles.pill} onPress={() => setScheduleModalVisible(true)}>
            <Ionicons name="time-outline" size={16} color={colors.text} />
            <ThemedText type="smallBold">{scheduleTime}</ThemedText>
            <Ionicons name="chevron-down" size={14} color={colors.text} />
          </Pressable>

          {/* Native Calendar Schedule Button with Calendar Icon */}
          <Pressable style={[styles.pill, { backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#bfdbfe' }]} onPress={() => setCalendarModalVisible(true)}>
            <Ionicons name="calendar" size={16} color="#2563eb" />
            <ThemedText type="smallBold" style={{ color: '#2563eb' }}>Schedule Later</ThemedText>
          </Pressable>

          <Pressable style={styles.pill} onPress={() => setPassengerModalVisible(true)}>
            <Ionicons name="person-outline" size={16} color={colors.text} />
            <ThemedText type="smallBold">{passengerType}</ThemedText>
            <Ionicons name="chevron-down" size={14} color={colors.text} />
          </Pressable>
        </View>

        {/* Route Inputs Box */}
        <ThemedView type="backgroundElement" style={styles.inputsBox}>
          <View style={styles.routeIndicator}>
            <View style={styles.startDot} />
            <View style={styles.routeLine} />
            <View style={styles.endSquare} />
          </View>

          <View style={styles.inputFieldsColumn}>
            <View style={styles.inputRow}>
              <TextInput
                style={[styles.input, { color: colors.text }]}
                value={pickup}
                onChangeText={setPickup}
                placeholder="Current location"
                placeholderTextColor={colors.textSecondary}
              />
              {loadingLocation && <ActivityIndicator size="small" color={colors.text} />}
            </View>

            <View style={styles.divider} />

            <View style={styles.inputRow}>
              <TextInput
                style={[styles.input, { color: colors.text }]}
                value={destination}
                onChangeText={setDestination}
                placeholder="Where to?"
                placeholderTextColor={colors.textSecondary}
                autoFocus={true}
                onSubmitEditing={() => {
                  if (destination.trim()) {
                    handleSelectDestination(destination.trim());
                  }
                }}
              />
              {destination.length > 0 && (
                <Pressable onPress={() => setDestination('')}>
                  <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
                </Pressable>
              )}
            </View>
          </View>

          <Pressable style={styles.plusButton}>
            <Ionicons name="add" size={18} color={colors.text} />
          </Pressable>
        </ThemedView>

        {/* Suggestions / Recent Searches / Autocomplete Results */}
        <ScrollView contentContainerStyle={styles.resultsContainer} keyboardShouldPersistTaps="handled">
          {loadingPredictions && (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color={colors.text} />
              <ThemedText type="small" style={{ marginLeft: 8 }}>Searching destinations...</ThemedText>
            </View>
          )}

          {/* Show Predictions when typing */}
          {destination.trim().length > 0 && predictions.map((item) => (
            <Pressable
              key={item.place_id}
              style={styles.resultItem}
              onPress={() => handleSelectDestination(item.description)}>
              <View style={styles.resultIconBox}>
                <Ionicons name="location-outline" size={20} color={colors.textSecondary} />
              </View>
              <View style={styles.resultTextCol}>
                <ThemedText type="defaultSemiBold">{item.description.split(',')[0]}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                  {item.description}
                </ThemedText>
              </View>
            </Pressable>
          ))}

          {/* Show Recent Searches when destination input is empty */}
          {destination.trim().length === 0 && (
            <View style={{ gap: 8 }}>
              <View style={styles.recentHeaderRow}>
                <ThemedText type="smallBold" themeColor="textSecondary">Recent Searches</ThemedText>
                {recentSearches.length > 0 && (
                  <Pressable onPress={handleClearRecentSearches}>
                    <ThemedText type="smallBold" style={{ color: '#2563eb' }}>Clear all</ThemedText>
                  </Pressable>
                )}
              </View>

              {recentSearches.length === 0 ? (
                <ThemedText type="small" themeColor="textSecondary" style={{ fontStyle: 'italic', paddingVertical: 4 }}>
                  No recent searches. Start typing to search destinations!
                </ThemedText>
              ) : (
                recentSearches.map((recent, index) => (
                  <Pressable
                    key={index}
                    style={styles.resultItem}
                    onPress={() => handleSelectDestination(recent)}>
                    <View style={styles.resultIconBox}>
                      <Ionicons name="time-outline" size={20} color={colors.textSecondary} />
                    </View>
                    <View style={styles.resultTextCol}>
                      <ThemedText type="defaultSemiBold">{recent.split(',')[0]}</ThemedText>
                      <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                        {recent}
                      </ThemedText>
                    </View>
                  </Pressable>
                ))
              )}
            </View>
          )}

          {/* Action options */}
          <Pressable style={styles.actionRow} onPress={handleSearchDifferentCity}>
            <View style={styles.resultIconBox}>
              <Ionicons name="globe-outline" size={20} color={colors.textSecondary} />
            </View>
            <ThemedText type="default">Search in a different city</ThemedText>
          </Pressable>

          <Pressable style={styles.actionRow} onPress={handleSetLocationOnMap}>
            <View style={styles.resultIconBox}>
              <Ionicons name="map-outline" size={20} color={colors.textSecondary} />
            </View>
            <ThemedText type="default">Set pick up and destination on map</ThemedText>
          </Pressable>
        </ScrollView>

        {/* Schedule Time Modal */}
        <Modal
          visible={scheduleModalVisible}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setScheduleModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <ThemedText type="defaultSemiBold" style={styles.modalTitle}>Select Pickup Time</ThemedText>

              <Pressable
                style={styles.modalOption}
                onPress={() => { setScheduleTime('Pickup now'); setScheduleModalVisible(false); }}>
                <Ionicons name="flash-outline" size={20} color="#2563eb" />
                <ThemedText type="default">Pickup now</ThemedText>
              </Pressable>

              <Pressable
                style={styles.modalOption}
                onPress={() => { setScheduleTime('In 15 mins'); setScheduleModalVisible(false); }}>
                <Ionicons name="time-outline" size={20} color="#16a34a" />
                <ThemedText type="default">Schedule for later (15 mins)</ThemedText>
              </Pressable>

              <Pressable
                style={styles.modalOption}
                onPress={() => { setScheduleTime('Tomorrow'); setScheduleModalVisible(false); }}>
                <Ionicons name="calendar-outline" size={20} color="#dc2626" />
                <ThemedText type="default">Schedule for tomorrow</ThemedText>
              </Pressable>

              <Pressable
                style={[styles.modalOption, { borderBottomWidth: 0, marginTop: 8, justifyContent: 'center' }]}
                onPress={() => setScheduleModalVisible(false)}>
                <ThemedText type="defaultSemiBold" style={{ color: '#2563eb' }}>Cancel</ThemedText>
              </Pressable>
            </View>
          </View>
        </Modal>

        {/* Native Date & Time Picker Modal */}
        <Modal
          visible={calendarModalVisible}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setCalendarModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { maxWidth: 380 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="calendar" size={22} color="#2563eb" />
                  <ThemedText type="defaultSemiBold" style={{ fontSize: 18 }}>Schedule Appointment</ThemedText>
                </View>
                <Pressable onPress={() => setCalendarModalVisible(false)}>
                  <Ionicons name="close" size={20} color="#111827" />
                </Pressable>
              </View>

              <NativeDateTimePicker
                dateValue={appointmentDate}
                onDateChange={setAppointmentDate}
                timeValue={appointmentTime}
                onTimeChange={setAppointmentTime}
                onConfirm={() => {
                  if (!appointmentDate || !appointmentTime) {
                    Alert.alert('Missing Fields', 'Please select both appointment date and time.');
                    return;
                  }
                  const formatted = `${appointmentDate} at ${appointmentTime}`;
                  setScheduleTime(formatted);
                  setCalendarModalVisible(false);

                  if (destination.trim()) {
                    addScheduledBooking({
                      pickup,
                      destination: destination.trim(),
                      date: appointmentDate,
                      time: appointmentTime,
                      passengerType,
                      fare: 'Ksh 450.00',
                    });
                    Alert.alert(
                      'Ride Scheduled Successfully! 🗓️',
                      `Your reservation for ${appointmentDate} at ${appointmentTime} has been added to your Scheduled reservations page.`,
                      [{ text: 'View Scheduled', onPress: () => router.push('/reserve') }]
                    );
                  } else {
                    Alert.alert('Schedule Saved 🗓️', `Departure set for ${appointmentDate} at ${appointmentTime}. Choose your destination to complete booking.`);
                  }
                }}
              />
            </View>
          </View>
        </Modal>

        {/* Passenger Type Modal */}
        <Modal
          visible={passengerModalVisible}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setPassengerModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <ThemedText type="defaultSemiBold" style={styles.modalTitle}>Who is riding?</ThemedText>

              <Pressable
                style={styles.modalOption}
                onPress={() => { setPassengerType('For me'); setPassengerModalVisible(false); }}>
                <Ionicons name="person-outline" size={20} color="#2563eb" />
                <ThemedText type="default">For me</ThemedText>
              </Pressable>

              <Pressable
                style={styles.modalOption}
                onPress={() => { setPassengerType('Guest Rider'); setPassengerModalVisible(false); }}>
                <Ionicons name="people-outline" size={20} color="#16a34a" />
                <ThemedText type="default">For someone else (Guest)</ThemedText>
              </Pressable>

              <Pressable
                style={[styles.modalOption, { borderBottomWidth: 0, marginTop: 8, justifyContent: 'center' }]}
                onPress={() => setPassengerModalVisible(false)}>
                <ThemedText type="defaultSemiBold" style={{ color: '#2563eb' }}>Cancel</ThemedText>
              </Pressable>
            </View>
          </View>
        </Modal>

      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  safeArea: {
    flex: 1,
    maxWidth: MaxContentWidth,
    width: '100%',
    paddingHorizontal: Spacing.four,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.two,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  pillsRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginVertical: Spacing.two,
    flexWrap: 'wrap',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    gap: 6,
  },
  inputsBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    borderRadius: 16,
    padding: 12,
    gap: 12,
    marginVertical: Spacing.two,
  },
  routeIndicator: {
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 60,
    paddingVertical: 4,
  },
  startDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#000',
  },
  routeLine: {
    width: 2,
    height: 32,
    backgroundColor: '#9ca3af',
  },
  endSquare: {
    width: 8,
    height: 8,
    backgroundColor: '#000',
  },
  inputFieldsColumn: {
    flex: 1,
    gap: 4,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 32,
  },
  input: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
    padding: 0,
  },
  divider: {
    height: 1,
    backgroundColor: '#e5e7eb',
    marginVertical: 4,
  },
  plusButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#e5e7eb',
    justifyContent: 'center',
    alignItems: 'center',
  },
  resultsContainer: {
    marginTop: Spacing.two,
    gap: Spacing.three,
    paddingBottom: Spacing.six,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.two,
  },
  recentHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: 8,
  },
  resultIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  resultTextCol: {
    flex: 1,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: 10,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: Spacing.four,
    width: '100%',
    maxWidth: 340,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 10,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
    textAlign: 'center',
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
});
