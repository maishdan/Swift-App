import React, { useState, useEffect, useCallback } from 'react';
import { StyleSheet, View, TextInput, Pressable, ScrollView, ActivityIndicator, Alert, Modal, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors, Spacing, MaxContentWidth } from '@/constants/theme';
import { useColorScheme } from 'react-native';
import { useTheme } from '@/hooks/use-theme';
import { addScheduledBooking } from '@/constants/scheduled-store';
import { NativeDateTimePicker } from '@/components/native-date-time-picker';
import {
  Coord,
  PlacePrediction,
  searchPlaces,
  fetchPlaceDetails,
  reverseGeocodeLabel,
  computeRoadRoute,
  calculateFareAmount,
  formatKsh,
} from '@/utils/maps';

interface RecentSearch {
  description: string;
  latitude: number;
  longitude: number;
}

const RECENT_SEARCHES_KEY = 'swift_recent_destination_searches_v1';

async function readRecentSearches(): Promise<RecentSearch[]> {
  try {
    const raw =
      Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage
        ? window.localStorage.getItem(RECENT_SEARCHES_KEY)
        : await AsyncStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeRecentSearches(items: RecentSearch[]): Promise<void> {
  try {
    const serialized = JSON.stringify(items);
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(RECENT_SEARCHES_KEY, serialized);
    } else {
      await AsyncStorage.setItem(RECENT_SEARCHES_KEY, serialized);
    }
  } catch {
    // Ignore persistence errors
  }
}

export default function PlanRideScreen() {
  const colors = useTheme();
  const scheme = useColorScheme();
  const params = useLocalSearchParams();

  const [pickup, setPickup] = useState('');
  const [pickupCoord, setPickupCoord] = useState<Coord | null>(null);
  const [destination, setDestination] = useState('');
  const [predictions, setPredictions] = useState<PlacePrediction[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [recentSearches, setRecentSearches] = useState<RecentSearch[]>([]);
  const [loadingLocation, setLoadingLocation] = useState(true);
  const [loadingPredictions, setLoadingPredictions] = useState(false);
  const [selectingDestination, setSelectingDestination] = useState(false);

  // Real functional state for top pills & modals
  const [scheduleTime, setScheduleTime] = useState('Pickup now');
  const [passengerType, setPassengerType] = useState('For me');
  const [scheduleModalVisible, setScheduleModalVisible] = useState(false);
  const [passengerModalVisible, setPassengerModalVisible] = useState(false);

  // Native Date & Time Picker State
  const [calendarModalVisible, setCalendarModalVisible] = useState(false);
  const [appointmentDate, setAppointmentDate] = useState('');
  const [appointmentTime, setAppointmentTime] = useState('');

  // Load persisted real recent searches (starts empty)
  useEffect(() => {
    readRecentSearches().then(setRecentSearches);
  }, []);

  useEffect(() => {
    if (params.pinnedLocation) {
      setPickup(params.pinnedLocation as string);
    }
  }, [params.pinnedLocation]);

  // Global live pickup location detection (no city default)
  useEffect(() => {
    if (params.pinnedLocation) {
      setLoadingLocation(false);
      return;
    }
    let isMounted = true;

    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          if (isMounted) setLoadingLocation(false);
          return;
        }

        const last = await Location.getLastKnownPositionAsync();
        if (last && isMounted) {
          setPickupCoord({ latitude: last.coords.latitude, longitude: last.coords.longitude });
        }

        const location = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });

        const coord: Coord = {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
        };
        if (isMounted) setPickupCoord(coord);

        const label = await reverseGeocodeLabel(coord);
        if (isMounted && label) {
          setPickup(label);
        }
      } catch {
        // Leave pickup blank so user can search or open map picker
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

  // Real global Google Places API (New) autocomplete
  useEffect(() => {
    const query = destination.trim();
    if (!query) {
      setPredictions([]);
      setSearchError(null);
      setLoadingPredictions(false);
      return;
    }

    let active = true;
    setLoadingPredictions(true);
    setSearchError(null);

    const timer = setTimeout(async () => {
      try {
        const results = await searchPlaces(query, pickupCoord);
        if (!active) return;
        setPredictions(results);
        if (results.length === 0) {
          setSearchError('No matching destinations found.');
        }
      } catch (err: any) {
        if (!active) return;
        setPredictions([]);
        setSearchError(err?.message || 'Unable to search destinations right now.');
      } finally {
        if (active) setLoadingPredictions(false);
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [destination, pickupCoord]);

  const navigateWithDestination = useCallback(
    async (destText: string, destCoord: Coord) => {
      setDestination(destText);
      setPredictions([]);
      setSearchError(null);

      const nextRecent: RecentSearch[] = [
        { description: destText, latitude: destCoord.latitude, longitude: destCoord.longitude },
        ...recentSearches.filter((r) => r.description !== destText),
      ].slice(0, 6);
      setRecentSearches(nextRecent);
      await writeRecentSearches(nextRecent);

      let originCoord = pickupCoord;
      if (!originCoord) {
        try {
          const { status } = await Location.requestForegroundPermissionsAsync();
          if (status === 'granted') {
            const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
            originCoord = { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
            setPickupCoord(originCoord);
          }
        } catch {
          // Proceed to choose-ride; user can also pick on map
        }
      }

      if (!originCoord) {
        Alert.alert(
          'Pickup Location Needed',
          'Please enable GPS or pick your starting point and destination on the map.',
          [
            { text: 'Open Map', onPress: () => router.push('/map-picker') },
            { text: 'Cancel', style: 'cancel' },
          ]
        );
        return;
      }

      let distance = '';
      let duration = '';
      let fare = '';
      try {
        const route = await computeRoadRoute(originCoord, destCoord, 'DRIVE');
        distance = route.distanceText;
        duration = route.durationText;
        fare = formatKsh(calculateFareAmount(route.distanceKm, 'priority'));
      } catch {
        // choose-ride will retry fetching the road route
      }

      router.push({
        pathname: '/choose-ride',
        params: {
          pickup: pickup || 'Current Location',
          destination: destText,
          pickupLat: String(originCoord.latitude),
          pickupLng: String(originCoord.longitude),
          destLat: String(destCoord.latitude),
          destLng: String(destCoord.longitude),
          schedule: scheduleTime,
          passenger: passengerType,
          distance,
          duration,
          fare,
        },
      });
    },
    [pickup, pickupCoord, recentSearches, scheduleTime, passengerType]
  );

  const handleSelectPrediction = async (item: PlacePrediction) => {
    setSelectingDestination(true);
    try {
      const details = await fetchPlaceDetails(item.placeId);
      if (!details) {
        throw new Error('Could not resolve coordinates for this place.');
      }
      await navigateWithDestination(details.formattedAddress, {
        latitude: details.latitude,
        longitude: details.longitude,
      });
    } catch (err: any) {
      Alert.alert('Location Error', err?.message || 'Could not load that destination.');
    } finally {
      setSelectingDestination(false);
    }
  };

  const handleSelectRecent = async (recent: RecentSearch) => {
    await navigateWithDestination(recent.description, {
      latitude: recent.latitude,
      longitude: recent.longitude,
    });
  };

  const handleClearRecentSearches = async () => {
    setRecentSearches([]);
    await writeRecentSearches([]);
  };

  const handleSearchDifferentCity = () => {
    router.push('/map-picker');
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
                  if (predictions.length > 0) {
                    handleSelectPrediction(predictions[0]);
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
          {(loadingPredictions || selectingDestination) && (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color={colors.text} />
              <ThemedText type="small" style={{ marginLeft: 8 }}>
                {selectingDestination ? 'Loading destination route...' : 'Searching destinations...'}
              </ThemedText>
            </View>
          )}

          {destination.trim().length > 0 && !loadingPredictions && searchError && predictions.length === 0 && (
            <ThemedText type="small" themeColor="textSecondary" style={{ paddingVertical: 8 }}>
              {searchError}
            </ThemedText>
          )}

          {/* Show Real Google Places Predictions when typing */}
          {destination.trim().length > 0 && predictions.map((item) => (
            <Pressable
              key={item.placeId}
              style={styles.resultItem}
              disabled={selectingDestination}
              onPress={() => handleSelectPrediction(item)}>
              <View style={styles.resultIconBox}>
                <Ionicons name="location-outline" size={20} color={colors.textSecondary} />
              </View>
              <View style={styles.resultTextCol}>
                <ThemedText type="defaultSemiBold">{item.mainText}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                  {item.secondaryText || item.description}
                </ThemedText>
              </View>
            </Pressable>
          ))}

          {/* Show Persisted Real Recent Searches when destination input is empty */}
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
                  No recent searches yet. Type any destination worldwide to search!
                </ThemedText>
              ) : (
                recentSearches.map((recent, index) => (
                  <Pressable
                    key={`${recent.description}-${index}`}
                    style={styles.resultItem}
                    onPress={() => handleSelectRecent(recent)}>
                    <View style={styles.resultIconBox}>
                      <Ionicons name="time-outline" size={20} color={colors.textSecondary} />
                    </View>
                    <View style={styles.resultTextCol}>
                      <ThemedText type="defaultSemiBold">{recent.description.split(',')[0]}</ThemedText>
                      <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                        {recent.description}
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
                onConfirm={async () => {
                  if (!appointmentDate || !appointmentTime) {
                    Alert.alert('Missing Fields', 'Please select both appointment date and time.');
                    return;
                  }
                  const formatted = `${appointmentDate} at ${appointmentTime}`;
                  setScheduleTime(formatted);
                  setCalendarModalVisible(false);

                  if (destination.trim()) {
                    await addScheduledBooking({
                      pickup: pickup || 'Current Location',
                      destination: destination.trim(),
                      date: appointmentDate,
                      time: appointmentTime,
                      passengerType,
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
