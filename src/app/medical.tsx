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

export default function MedicalScreen() {
  const colors = useTheme();
  const scheme = useColorScheme();

  const [emergencyModalVisible, setEmergencyModalVisible] = useState(false);
  const [patientName, setPatientName] = useState('John Kamau');
  const [mobility, setMobility] = useState<'ambulatory' | 'wheelchair' | 'stretcher'>('wheelchair');
  const [escortRequired, setEscortRequired] = useState(true);
  const [escortDetails, setEscortDetails] = useState('Mary Kamau (Caregiver) - 0712345678');
  const [pickupLocation, setPickupLocation] = useState('Nairobi Hospital');
  const [dropoffLocation, setDropoffLocation] = useState('Home, Kilimani');
  const [medicalNotes, setMedicalNotes] = useState('Oxygen tank space needed');

  const [appointmentDate, setAppointmentDate] = useState('');
  const [appointmentTime, setAppointmentTime] = useState('');

  const handleDispatchAmbulance = () => {
    const mobilityLabels = {
      ambulatory: 'Ambulatory (Patient can walk independently)',
      wheelchair: 'Wheelchair (Vehicle special with ramp/lift)',
      stretcher: 'Stretcher (Critical stretcher-equipped van)',
    };

    Alert.alert(
      '🚨 Medical Transport Confirmed!',
      `Patient Name: ${patientName}\nMobility: ${mobilityLabels[mobility]}\nEscort: ${escortRequired ? escortDetails : 'None'}\nPickup: ${pickupLocation}\nDrop-off: ${dropoffLocation}`,
      [{ text: 'OK', onPress: () => {
        if (appointmentDate && appointmentTime) {
          addScheduledBooking({
            pickup: pickupLocation,
            destination: dropoffLocation,
            date: appointmentDate,
            time: appointmentTime,
            passengerType: `Medical (${patientName} - ${mobility})`,
            fare: 'Ksh 3,500.00',
          });
        }
        setEmergencyModalVisible(false);
      } }]
    );
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

          {/* Header */}
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <ThemedText type="title" style={styles.title}>Swift Medical Care</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Emergency ambulance, hospital visits & pharmacy delivery
              </ThemedText>
            </View>
          </View>

          {/* Prominent Emergency Hotline Banner (Always Visible) */}
          <Pressable
            style={styles.prominentEmergencyBox}
            onPress={() => Alert.alert('Emergency Helpline', 'Dialing Swift Emergency Response: 0701 460 110 / 999')}>
            <View style={styles.emergencyIconCircle}>
              <Ionicons name="call" size={24} color="#dc2626" />
            </View>
            <View style={{ flex: 1 }}>
              <ThemedText type="smallBold" style={{ color: '#991b1b', fontSize: 11, textTransform: 'uppercase' }}>
                24/7 Emergency Dispatch Hotline
              </ThemedText>
              <ThemedText type="title" style={{ color: '#dc2626', fontSize: 20, fontWeight: '900' }}>
                999 / 112 / 0701 460 110
              </ThemedText>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#dc2626" />
          </Pressable>

          {/* Emergency Ambulance Banner */}
          <Pressable style={styles.emergencyBanner} onPress={() => setEmergencyModalVisible(true)}>
            <View style={{ flex: 1, gap: 6 }}>
              <View style={styles.emergencyBadge}>
                <ThemedText style={{ color: '#fff', fontSize: 10, fontWeight: 'bold' }}>CRITICAL CARE</ThemedText>
              </View>
              <ThemedText type="title" style={{ color: '#fff', fontSize: 22 }}>
                Request Medical Transport
              </ThemedText>
              <ThemedText style={{ color: '#fee2e2', fontSize: 13, lineHeight: 18 }}>
                Ambulatory, Wheelchair vehicle special, & Stretcher emergency transfers.
              </ThemedText>
              <View style={styles.dispatchBtn}>
                <ThemedText type="smallBold" style={{ color: '#dc2626' }}>Book Medical Transport</ThemedText>
              </View>
            </View>
            <MaterialCommunityIcons name="ambulance" size={64} color="#fee2e2" />
          </Pressable>

          {/* Medical Services Grid */}
          <View style={styles.sectionHeader}>
            <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>Medical Transport Services</ThemedText>
          </View>

          <View style={styles.servicesGrid}>
            <Pressable style={styles.serviceCard} onPress={() => setEmergencyModalVisible(true)}>
              <View style={[styles.iconBox, { backgroundColor: '#eff6ff' }]}>
                <Ionicons name="fitness-outline" size={26} color="#2563eb" />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <ThemedText type="defaultSemiBold">Hospital Visit Ride</ThemedText>
                <ThemedText type="small" themeColor="textSecondary" style={{ color: '#4b5563' }}>
                  Comfortable, clean cars for doctor appointments & checkups.
                </ThemedText>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </Pressable>

            <Pressable style={styles.serviceCard} onPress={() => router.push('/store-pickup')}>
              <View style={[styles.iconBox, { backgroundColor: '#f0fdf4' }]}>
                <Ionicons name="medkit-outline" size={26} color="#16a34a" />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <ThemedText type="defaultSemiBold">Pharmacy Prescription Delivery</ThemedText>
                <ThemedText type="small" themeColor="textSecondary" style={{ color: '#4b5563' }}>
                  Priority delivery of medicine and prescriptions from trusted chemists.
                </ThemedText>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </Pressable>
          </View>

        </ScrollView>

        {/* Detailed Medical Transport Booking Modal */}
        <Modal
          visible={emergencyModalVisible}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setEmergencyModalVisible(false)}>
          <Pressable style={styles.modalOverlay} onPress={() => setEmergencyModalVisible(false)}>
            <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
              <View style={styles.modalHeader}>
                <ThemedText type="defaultSemiBold" style={{ fontSize: 18, color: '#dc2626' }}>🚨 Medical Transport Booking</ThemedText>
                <Pressable style={styles.closeBtn} onPress={() => setEmergencyModalVisible(false)}>
                  <Ionicons name="close" size={18} color="#000" />
                </Pressable>
              </View>

              <ScrollView style={{ maxHeight: 460 }} showsVerticalScrollIndicator={false}>
                {/* 1. Patient Name */}
                <View style={styles.formGroup}>
                  <ThemedText type="smallBold">Patient Name:</ThemedText>
                  <TextInput
                    style={styles.textInput}
                    placeholder="Enter patient full name"
                    value={patientName}
                    onChangeText={setPatientName}
                  />
                </View>

                {/* 2. Mobility Requirement */}
                <View style={styles.formGroup}>
                  <ThemedText type="smallBold">Mobility Requirement:</ThemedText>
                  <View style={{ gap: 6, marginTop: 2 }}>
                    {[
                      { id: 'ambulatory', title: 'Ambulatory', desc: 'Patient can walk independently' },
                      { id: 'wheelchair', title: 'Wheelchair', desc: 'Requires vehicle with wheelchair ramp/lift (vehicleSpecial)' },
                      { id: 'stretcher', title: 'Stretcher', desc: 'Requires stretcher-equipped van (vehicleSpecial)' },
                    ].map((opt) => (
                      <Pressable
                        key={opt.id}
                        style={[styles.mobOption, mobility === opt.id && styles.mobOptionActive]}
                        onPress={() => setMobility(opt.id as any)}>
                        <ThemedText type="smallBold" style={{ color: mobility === opt.id ? '#fff' : '#111827' }}>
                          {opt.title}
                        </ThemedText>
                        <ThemedText type="small" style={{ color: mobility === opt.id ? '#fee2e2' : '#6b7280', fontSize: 11 }}>
                          {opt.desc}
                        </ThemedText>
                      </Pressable>
                    ))}
                  </View>
                </View>

                {/* 3. Escort Required Toggle */}
                <View style={styles.toggleRow}>
                  <View style={{ flex: 1 }}>
                    <ThemedText type="smallBold">Escort Required?</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11 }}>
                      Family member or caregiver accompanying patient
                    </ThemedText>
                  </View>
                  <Switch value={escortRequired} onValueChange={setEscortRequired} trackColor={{ false: '#d1d5db', true: '#dc2626' }} />
                </View>

                {escortRequired && (
                  <View style={styles.formGroup}>
                    <ThemedText type="smallBold">Escort Details (Caregiver Name & Phone):</ThemedText>
                    <TextInput
                      style={styles.textInput}
                      placeholder="e.g. Mary Kamau - 0712345678"
                      value={escortDetails}
                      onChangeText={setEscortDetails}
                    />
                  </View>
                )}

                {/* 4. Pickup & Dropoff Location */}
                <View style={styles.formGroup}>
                  <ThemedText type="smallBold">Pickup Location:</ThemedText>
                  <TextInput
                    style={styles.textInput}
                    placeholder="Hospital or home address"
                    value={pickupLocation}
                    onChangeText={setPickupLocation}
                  />
                </View>

                <View style={styles.formGroup}>
                  <ThemedText type="smallBold">Drop-off Location:</ThemedText>
                  <TextInput
                    style={styles.textInput}
                    placeholder="Hospital or home address"
                    value={dropoffLocation}
                    onChangeText={setDropoffLocation}
                  />
                </View>

                {/* 5. Optional Notes */}
                <View style={styles.formGroup}>
                  <ThemedText type="smallBold">Notes (Optional):</ThemedText>
                  <TextInput
                    style={[styles.textInput, { height: 60, textAlignVertical: 'top' }]}
                    placeholder="e.g. oxygen tank space, folding wheelchair"
                    value={medicalNotes}
                    onChangeText={setMedicalNotes}
                    multiline
                  />
                </View>

                {/* 6. Date & Time */}
                <NativeDateTimePicker
                  dateValue={appointmentDate}
                  onDateChange={setAppointmentDate}
                  timeValue={appointmentTime}
                  onTimeChange={setAppointmentTime}
                  onConfirm={handleDispatchAmbulance}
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
  prominentEmergencyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef2f2',
    borderRadius: 18,
    padding: 16,
    gap: 14,
    borderWidth: 2,
    borderColor: '#fca5a5',
    shadowColor: '#dc2626',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  emergencyIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#fee2e2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emergencyBanner: {
    backgroundColor: '#dc2626',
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
  emergencyBadge: {
    backgroundColor: '#991b1b',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  dispatchBtn: {
    backgroundColor: '#ffffff',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    alignSelf: 'flex-start',
    marginTop: 4,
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
  mobOption: {
    backgroundColor: '#f3f4f6',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    gap: 2,
  },
  mobOptionActive: {
    backgroundColor: '#dc2626',
    borderColor: '#dc2626',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fef2f2',
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#fca5a5',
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
