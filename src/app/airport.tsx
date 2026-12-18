import React, { useState } from 'react';
import { StyleSheet, ScrollView, View, Pressable, Modal, TextInput, Switch, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing, Colors } from '@/constants/theme';
import { useColorScheme } from 'react-native';
import { useTheme } from '@/hooks/use-theme';
import { NativeDateTimePicker } from '@/components/native-date-time-picker';
import { addScheduledBooking } from '@/constants/scheduled-store';

export const KENYA_AIRPORTS = [
  {
    code: "JKIA",
    name: "Jomo Kenyatta International Airport",
    city: "Nairobi",
    terminals: ["Terminal 1A", "Terminal 1B", "Terminal 1C", "Terminal 1D", "Terminal 1E", "Terminal 2"]
  },
  {
    code: "WIL",
    name: "Wilson Airport",
    city: "Nairobi",
    terminals: ["Main Terminal", "Cargo Terminal"]
  },
  {
    code: "MBA",
    name: "Moi International Airport",
    city: "Mombasa",
    terminals: ["Terminal 1", "Terminal 2"]
  },
  {
    code: "KIS",
    name: "Kisumu International Airport",
    city: "Kisumu",
    terminals: ["Main Terminal"]
  },
  {
    code: "EDL",
    name: "Eldoret International Airport",
    city: "Eldoret",
    terminals: ["Main Terminal"]
  }
];

export default function AirportScreen() {
  const colors = useTheme();
  const scheme = useColorScheme();

  const [bookingModalVisible, setBookingModalVisible] = useState(false);
  const [selectedAirportIndex, setSelectedAirportIndex] = useState(0);
  const [terminal, setTerminal] = useState(KENYA_AIRPORTS[0].terminals[0]);
  const [flightNumber, setFlightNumber] = useState('KQ100');
  const [luggageType, setLuggageType] = useState<'Carry On' | 'Checked'>('Checked');
  const [meetAndGreet, setMeetAndGreet] = useState(true);
  const [transferType, setTransferType] = useState<'pickup' | 'dropoff'>('pickup');
  const [dropoffAddress, setDropoffAddress] = useState('Radisson Blu, Upper Hill');

  const [appointmentDate, setAppointmentDate] = useState('');
  const [appointmentTime, setAppointmentTime] = useState('');

  const currentAirport = KENYA_AIRPORTS[selectedAirportIndex];

  const handleBookAirport = () => {
    Alert.alert(
      'Airport Transfer Confirmed! ✈️',
      `Airport: ${currentAirport.name} (${currentAirport.code})\nTerminal: ${terminal}\nFlight: ${flightNumber || 'N/A'}\nLuggage: ${luggageType}\nMeet & Greet: ${meetAndGreet ? 'Enabled' : 'Disabled'}\nDropoff: ${dropoffAddress}`,
      [{ text: 'OK', onPress: () => {
        if (appointmentDate && appointmentTime) {
          addScheduledBooking({
            pickup: `${currentAirport.code} - ${terminal}`,
            destination: dropoffAddress,
            date: appointmentDate,
            time: appointmentTime,
            passengerType: `Airport (${luggageType} Luggage)`,
            fare: luggageType === 'Checked' ? 'Ksh 2,800.00' : 'Ksh 2,200.00',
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

          {/* Airport Banner */}
          <Pressable style={styles.banner} onPress={() => setBookingModalVisible(true)}>
            <View style={{ flex: 1, gap: 6 }}>
              <View style={styles.bannerBadge}>
                <ThemedText style={{ color: '#fff', fontSize: 10, fontWeight: 'bold' }}>VIP MEET & GREET</ThemedText>
              </View>
              <ThemedText type="title" style={{ color: '#fff', fontSize: 22 }}>
                Airport Pickup & Dropoff
              </ThemedText>
              <ThemedText style={{ color: '#e0f2fe', fontSize: 13, lineHeight: 18 }}>
                Fixed rates, live flight monitoring across all 5 major Kenyan airports.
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

          {/* Features Grid */}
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

              <ScrollView style={{ maxHeight: 460 }} showsVerticalScrollIndicator={false}>
                {/* 1. Pickup Airport Selection (5 Kenyan Airports) */}
                <View style={styles.formGroup}>
                  <ThemedText type="smallBold">Pickup Airport:</ThemedText>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginTop: 4 }}>
                    {KENYA_AIRPORTS.map((apt, idx) => (
                      <Pressable
                        key={apt.code}
                        style={[styles.airportPill, selectedAirportIndex === idx && styles.airportPillActive]}
                        onPress={() => {
                          setSelectedAirportIndex(idx);
                          setTerminal(apt.terminals[0]);
                        }}>
                        <ThemedText type="smallBold" style={{ color: selectedAirportIndex === idx ? '#fff' : '#111827', fontSize: 12 }}>
                          {apt.code} ({apt.city})
                        </ThemedText>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>

                {/* 2. Terminal Selection */}
                <View style={styles.formGroup}>
                  <ThemedText type="smallBold">Terminal ({currentAirport.name}):</ThemedText>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                    {currentAirport.terminals.map((term) => (
                      <Pressable
                        key={term}
                        style={[styles.termOption, terminal === term && styles.termOptionActive]}
                        onPress={() => setTerminal(term)}>
                        <ThemedText type="smallBold" style={{ color: terminal === term ? '#fff' : '#111827', fontSize: 12 }}>{term}</ThemedText>
                      </Pressable>
                    ))}
                  </View>
                </View>

                {/* 3. Flight Number */}
                <View style={styles.formGroup}>
                  <ThemedText type="smallBold">Flight Number (optional):</ThemedText>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. KQ100, JM8600"
                    value={flightNumber}
                    onChangeText={setFlightNumber}
                  />
                </View>

                {/* 4. Luggage Chips */}
                <View style={styles.formGroup}>
                  <ThemedText type="smallBold">Luggage Type:</ThemedText>
                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                    {['Carry On', 'Checked'].map((lug) => (
                      <Pressable
                        key={lug}
                        style={[styles.typePill, luggageType === lug && styles.typePillActive]}
                        onPress={() => setLuggageType(lug as any)}>
                        <ThemedText type="smallBold" style={{ color: luggageType === lug ? '#fff' : '#111827' }}>{lug}</ThemedText>
                      </Pressable>
                    ))}
                  </View>
                </View>

                {/* 5. Meet & Greet Toggle */}
                <View style={styles.toggleRow}>
                  <View style={{ flex: 1 }}>
                    <ThemedText type="smallBold">Meet & Greet Service</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11 }}>
                      Driver waits inside arrivals with name sign
                    </ThemedText>
                  </View>
                  <Switch value={meetAndGreet} onValueChange={setMeetAndGreet} trackColor={{ false: '#d1d5db', true: '#0284c7' }} />
                </View>

                {/* 6. Drop-off Address */}
                <View style={styles.formGroup}>
                  <ThemedText type="smallBold">Drop-off Address:</ThemedText>
                  <TextInput
                    style={styles.textInput}
                    placeholder="Hotel, home, or office address"
                    value={dropoffAddress}
                    onChangeText={setDropoffAddress}
                  />
                </View>

                {/* 7. Date & Time */}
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
  airportPill: {
    backgroundColor: '#f3f4f6',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  airportPillActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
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
  typePill: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  typePillActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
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
