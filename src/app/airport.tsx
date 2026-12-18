import React, { useState } from 'react';
import { StyleSheet, ScrollView, View, Pressable, Modal, TextInput, Switch, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing, Colors } from '@/constants/theme';
import { useColorScheme } from 'react-native';
import { NativeDateTimePicker } from '@/components/native-date-time-picker';
import { addScheduledBooking } from '@/constants/scheduled-store';

export default function AirportScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  const [bookingModalVisible, setBookingModalVisible] = useState(false);
  const [pickupLocation, setPickupLocation] = useState('Main International Airport');
  const [flightNumber, setFlightNumber] = useState('FL-204');
  const [terminal, setTerminal] = useState('Terminal 1');
  const [transferType, setTransferType] = useState<'pickup' | 'dropoff'>('pickup');
  const [carryOnBags, setCarryOnBags] = useState(1);
  const [checkedBags, setCheckedBags] = useState(2);
  const [meetAndGreet, setMeetAndGreet] = useState(true);

  const [appointmentDate, setAppointmentDate] = useState('');
  const [appointmentTime, setAppointmentTime] = useState('');

  const handleBookAirport = () => {
    Alert.alert(
      'Airport Transfer Confirmed! ✈️',
      `Your airport ${transferType} from "${pickupLocation}" (Flight: ${flightNumber || 'N/A'}, ${terminal}) is booked.\n\nLuggage: ${carryOnBags} carry-on, ${checkedBags} checked.\nMeet & Greet: ${meetAndGreet ? 'Enabled (Driver with name sign)' : 'Disabled'}.`,
      [{ text: 'OK', onPress: () => {
        if (appointmentDate && appointmentTime) {
          addScheduledBooking({
            pickup: pickupLocation,
            destination: terminal,
            date: appointmentDate,
            time: appointmentTime,
            passengerType: 'Airport Transfer',
            fare: 'Ksh 2,500.00',
          });
        }
        setBookingModalVisible(false);
      } }]
    );
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

          {/* Header */}
          <View style={styles.headerRow}>
            <View>
              <ThemedText type="title" style={styles.title}>Airport Transfers</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Seamless airport pickup & dropoff with real-time flight tracking
              </ThemedText>
            </View>
            <Pressable
              style={styles.helpBtn}
              onPress={() => Alert.alert('Airport Support', 'Call Airport Transfer Dispatch: 0701 460 110')}>
              <Ionicons name="airplane" size={18} color="#0284c7" />
              <ThemedText type="smallBold" style={{ color: '#0284c7' }}>Support</ThemedText>
            </Pressable>
          </View>

          {/* Airport Banner with Real Icons */}
          <Pressable style={styles.banner} onPress={() => setBookingModalVisible(true)}>
            <View style={{ flex: 1, gap: 6 }}>
              <View style={styles.bannerBadge}>
                <ThemedText style={{ color: '#fff', fontSize: 10, fontWeight: 'bold' }}>VIP MEET & GREET</ThemedText>
              </View>
              <ThemedText type="title" style={{ color: '#fff', fontSize: 22 }}>
                Airport Pickup & Dropoff
              </ThemedText>
              <ThemedText style={{ color: '#e0f2fe', fontSize: 13, lineHeight: 18 }}>
                Fixed rates, flight tracking, Terminal 1/2 pick-up, and luggage assistance.
              </ThemedText>
              <View style={styles.bannerBtn}>
                <ThemedText type="smallBold" style={{ color: '#0284c7' }}>Book Airport Ride Now</ThemedText>
              </View>
            </View>
            <MaterialCommunityIcons name="airplane-takeoff" size={64} color="#e0f2fe" />
          </Pressable>

          {/* Select Airport From Map Quick Action */}
          <Pressable style={styles.mapSelectCard} onPress={() => router.push('/map-picker')}>
            <View style={styles.mapIconBox}>
              <Ionicons name="map-outline" size={28} color="#2563eb" />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <ThemedText type="defaultSemiBold">Select Airport Location From Map</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Pinpoint exact airport terminal or pickup gate using interactive map.
              </ThemedText>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
          </Pressable>

          {/* Features Grid with Real Icons */}
          <View style={styles.sectionHeader}>
            <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>Transfer Benefits</ThemedText>
          </View>

          <View style={styles.servicesGrid}>
            <View style={styles.serviceCard}>
              <View style={[styles.iconBox, { backgroundColor: '#eff6ff' }]}>
                <MaterialCommunityIcons name="radar" size={26} color="#0284c7" />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <ThemedText type="defaultSemiBold">Live Flight Tracking</ThemedText>
                <ThemedText type="small" themeColor="textSecondary" style={{ color: '#4b5563' }}>
                  We monitor your flight status in real-time so your driver adjusts arrival automatically.
                </ThemedText>
              </View>
            </View>

            <View style={styles.serviceCard}>
              <View style={[styles.iconBox, { backgroundColor: '#f0fdf4' }]}>
                <Ionicons name="person-circle-outline" size={26} color="#16a34a" />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <ThemedText type="defaultSemiBold">Meet & Greet Service</ThemedText>
                <ThemedText type="small" themeColor="textSecondary" style={{ color: '#4b5563' }}>
                  Professional chauffeur waits at arrivals holding a name sign for effortless transit.
                </ThemedText>
              </View>
            </View>

            <View style={styles.serviceCard}>
              <View style={[styles.iconBox, { backgroundColor: '#fef2f2' }]}>
                <Ionicons name="shield-checkmark-outline" size={26} color="#dc2626" />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <ThemedText type="defaultSemiBold">Fixed Transparent Pricing</ThemedText>
                <ThemedText type="small" themeColor="textSecondary" style={{ color: '#4b5563' }}>
                  No surge pricing. Know your exact fare before confirming your transfer.
                </ThemedText>
              </View>
            </View>
          </View>

        </ScrollView>

        {/* Detailed Airport Booking Modal */}
        <Modal
          visible={bookingModalVisible}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setBookingModalVisible(false)}>
          <Pressable style={styles.modalOverlay} onPress={() => setBookingModalVisible(false)}>
            <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
              <View style={styles.modalHeader}>
                <ThemedText type="defaultSemiBold" style={{ fontSize: 18, color: '#0284c7' }}>✈️ Book Airport Transfer</ThemedText>
                <Pressable style={styles.closeBtn} onPress={() => setBookingModalVisible(false)}>
                  <Ionicons name="close" size={18} color="#000" />
                </Pressable>
              </View>

              <ScrollView style={{ maxHeight: 440 }} showsVerticalScrollIndicator={false}>
                {/* 1. Pick up Location (Airport name) */}
                <View style={styles.formGroup}>
                  <ThemedText type="smallBold">Pick Up Location (Airport Name):</ThemedText>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Main International Airport / Gate A"
                    value={pickupLocation}
                    onChangeText={setPickupLocation}
                  />
                </View>

                {/* 2. Flight Number (optional) */}
                <View style={styles.formGroup}>
                  <ThemedText type="smallBold">Flight Number (optional):</ThemedText>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. KQ-102, QR-1341"
                    value={flightNumber}
                    onChangeText={setFlightNumber}
                  />
                </View>

                {/* 3. Terminal Selection (Terminal 1, etc.) */}
                <View style={styles.formGroup}>
                  <ThemedText type="smallBold">Terminal Selection:</ThemedText>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                    {['Terminal 1', 'Terminal 1A', 'Terminal 1B/1C', 'Terminal 2', 'VIP Hangar'].map((term) => (
                      <Pressable
                        key={term}
                        style={[styles.termOption, terminal === term && styles.termOptionActive]}
                        onPress={() => setTerminal(term)}>
                        <ThemedText type="smallBold" style={{ color: terminal === term ? '#fff' : '#111827', fontSize: 12 }}>{term}</ThemedText>
                      </Pressable>
                    ))}
                  </View>
                </View>

                {/* 4. Luggage (Carry-on / Checked) */}
                <View style={styles.formGroup}>
                  <ThemedText type="smallBold">Luggage (Carry-on / Checked):</ThemedText>
                  <View style={styles.luggageRow}>
                    <View style={styles.luggageCounter}>
                      <ThemedText type="small">Carry-on:</ThemedText>
                      <Pressable style={styles.counterBtn} onPress={() => setCarryOnBags(Math.max(0, carryOnBags - 1))}>
                        <ThemedText style={{ fontWeight: 'bold' }}>-</ThemedText>
                      </Pressable>
                      <ThemedText type="smallBold">{carryOnBags}</ThemedText>
                      <Pressable style={styles.counterBtn} onPress={() => setCarryOnBags(carryOnBags + 1)}>
                        <ThemedText style={{ fontWeight: 'bold' }}>+</ThemedText>
                      </Pressable>
                    </View>

                    <View style={styles.luggageCounter}>
                      <ThemedText type="small">Checked:</ThemedText>
                      <Pressable style={styles.counterBtn} onPress={() => setCheckedBags(Math.max(0, checkedBags - 1))}>
                        <ThemedText style={{ fontWeight: 'bold' }}>-</ThemedText>
                      </Pressable>
                      <ThemedText type="smallBold">{checkedBags}</ThemedText>
                      <Pressable style={styles.counterBtn} onPress={() => setCheckedBags(checkedBags + 1)}>
                        <ThemedText style={{ fontWeight: 'bold' }}>+</ThemedText>
                      </Pressable>
                    </View>
                  </View>
                </View>

                {/* 5. Meet and Greet Toggle */}
                <View style={styles.toggleRow}>
                  <View style={{ flex: 1 }}>
                    <ThemedText type="smallBold">Meet and Greet Service</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11 }}>
                      Driver waits at arrivals gate with passenger name sign
                    </ThemedText>
                  </View>
                  <Switch value={meetAndGreet} onValueChange={setMeetAndGreet} trackColor={{ false: '#d1d5db', true: '#0284c7' }} />
                </View>

                {/* 6. Date & Time */}
                <NativeDateTimePicker
                  dateValue={appointmentDate}
                  onDateChange={setAppointmentDate}
                  timeValue={appointmentTime}
                  onTimeChange={setAppointmentTime}
                  onConfirm={handleBookAirport}
                />
              </ScrollView>
            </Pressable>
          </Pressable>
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
    backgroundColor: '#f8fafc',
  },
  safeArea: {
    flex: 1,
    maxWidth: MaxContentWidth,
    width: '100%',
  },
  scrollContent: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
    paddingBottom: BottomTabInset + Spacing.six,
    gap: Spacing.four,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.one,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  helpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e0f2fe',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    gap: 6,
    borderWidth: 1,
    borderColor: '#bae6fd',
  },
  banner: {
    backgroundColor: '#0284c7',
    borderRadius: 20,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  bannerBadge: {
    backgroundColor: '#0369a1',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  bannerBtn: {
    backgroundColor: '#ffffff',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  mapSelectCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  mapIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionHeader: {
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  servicesGrid: {
    gap: 12,
  },
  serviceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: Spacing.four,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  formGroup: {
    gap: 6,
    marginBottom: 12,
  },
  termOption: {
    backgroundColor: '#f3f4f6',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  termOptionActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  luggageRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
  },
  luggageCounter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    padding: 8,
    borderRadius: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  counterBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#e5e7eb',
    justifyContent: 'center',
    alignItems: 'center',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f0f9ff',
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#bae6fd',
  },
  textInput: {
    backgroundColor: '#f9fafb',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 14,
  },
});
