import React, { useState } from 'react';
import { StyleSheet, View, TextInput, Pressable, Platform, useColorScheme, Modal, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/components/themed-text';

interface NativeDateTimePickerProps {
  dateValue: string;
  onDateChange: (date: string) => void;
  timeValue: string;
  onTimeChange: (time: string) => void;
  onConfirm: () => void;
}

const QUICK_DATES = [
  'Today',
  'Tomorrow',
  'In 2 Days',
  'Next Monday',
  'Dec 20, 2026',
  'Dec 25, 2026',
  'Jan 1, 2027',
];

const QUICK_TIMES = [
  '06:00 AM',
  '08:00 AM',
  '10:30 AM',
  '12:00 PM',
  '02:30 PM',
  '05:00 PM',
  '07:30 PM',
  '09:00 PM',
];

export function NativeDateTimePicker({
  dateValue,
  onDateChange,
  timeValue,
  onTimeChange,
  onConfirm,
}: NativeDateTimePickerProps) {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const textColor = isDark ? '#f9fafb' : '#111827';
  const boxBg = isDark ? '#1f2937' : '#ffffff';
  const borderColor = isDark ? '#374151' : '#e2e8f0';
  const iconColor = isDark ? '#9ca3af' : '#6b7280';

  const [datePopupVisible, setDatePopupVisible] = useState(false);
  const [timePopupVisible, setTimePopupVisible] = useState(false);

  return (
    <View style={{ gap: 14, width: '100%' }}>
      {/* Date Field */}
      <View style={{ gap: 6 }}>
        <ThemedText type="smallBold">Appointment Date</ThemedText>
        <Pressable
          style={[styles.inputBox, { backgroundColor: boxBg, borderColor: borderColor }]}
          onPress={() => {
            if (Platform.OS !== 'web') {
              setDatePopupVisible(true);
            }
          }}>
          {Platform.OS === 'web' ? (
            <input
              type="date"
              value={dateValue}
              onChange={(e: any) => onDateChange(e.target.value)}
              style={{
                flex: 1,
                border: 'none',
                outline: 'none',
                background: 'transparent',
                fontSize: 16,
                fontFamily: 'inherit',
                color: textColor,
                cursor: 'pointer',
              }}
            />
          ) : (
            <TextInput
              style={[styles.nativeTextInput, { color: textColor }]}
              placeholder="dd-mm-yyyy"
              placeholderTextColor="#9ca3af"
              value={dateValue}
              onChangeText={onDateChange}
              editable={false}
              pointerEvents="none"
            />
          )}
          <Pressable onPress={() => setDatePopupVisible(true)}>
            <Ionicons name="calendar-outline" size={20} color={iconColor} />
          </Pressable>
        </Pressable>
      </View>

      {/* Time Field */}
      <View style={{ gap: 6 }}>
        <ThemedText type="smallBold">Appointment Time</ThemedText>
        <Pressable
          style={[styles.inputBox, { backgroundColor: boxBg, borderColor: borderColor }]}
          onPress={() => {
            if (Platform.OS !== 'web') {
              setTimePopupVisible(true);
            }
          }}>
          {Platform.OS === 'web' ? (
            <input
              type="time"
              value={timeValue}
              onChange={(e: any) => onTimeChange(e.target.value)}
              style={{
                flex: 1,
                border: 'none',
                outline: 'none',
                background: 'transparent',
                fontSize: 16,
                fontFamily: 'inherit',
                color: textColor,
                cursor: 'pointer',
              }}
            />
          ) : (
            <TextInput
              style={[styles.nativeTextInput, { color: textColor }]}
              placeholder="--:--"
              placeholderTextColor="#9ca3af"
              value={timeValue}
              onChangeText={onTimeChange}
              editable={false}
              pointerEvents="none"
            />
          )}
          <Pressable onPress={() => setTimePopupVisible(true)}>
            <Ionicons name="time-outline" size={20} color={iconColor} />
          </Pressable>
        </Pressable>
      </View>

      <Pressable style={styles.confirmBtn} onPress={onConfirm}>
        <ThemedText type="defaultSemiBold" style={{ color: '#fff' }}>Confirm Appointment</ThemedText>
      </Pressable>

      {/* Date Popup Modal */}
      <Modal visible={datePopupVisible} transparent={true} animationType="fade" onRequestClose={() => setDatePopupVisible(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setDatePopupVisible(false)}>
          <Pressable style={[styles.popoverCard, { backgroundColor: boxBg, borderColor }]} onPress={(e) => e.stopPropagation()}>
            <View style={styles.popoverHeader}>
              <ThemedText type="defaultSemiBold">📅 Select Date</ThemedText>
              <Pressable onPress={() => setDatePopupVisible(false)}>
                <Ionicons name="close" size={18} color={textColor} />
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 250 }} showsVerticalScrollIndicator={false}>
              {QUICK_DATES.map((d) => (
                <Pressable
                  key={d}
                  style={[styles.popoverItem, { borderColor }]}
                  onPress={() => {
                    onDateChange(d);
                    setDatePopupVisible(false);
                  }}>
                  <Ionicons name="calendar-sharp" size={16} color="#2563eb" />
                  <ThemedText type="default">{d}</ThemedText>
                </Pressable>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Time Popup Modal */}
      <Modal visible={timePopupVisible} transparent={true} animationType="fade" onRequestClose={() => setTimePopupVisible(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setTimePopupVisible(false)}>
          <Pressable style={[styles.popoverCard, { backgroundColor: boxBg, borderColor }]} onPress={(e) => e.stopPropagation()}>
            <View style={styles.popoverHeader}>
              <ThemedText type="defaultSemiBold">🕒 Select Time</ThemedText>
              <Pressable onPress={() => setTimePopupVisible(false)}>
                <Ionicons name="close" size={18} color={textColor} />
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 250 }} showsVerticalScrollIndicator={false}>
              {QUICK_TIMES.map((t) => (
                <Pressable
                  key={t}
                  style={[styles.popoverItem, { borderColor }]}
                  onPress={() => {
                    onTimeChange(t);
                    setTimePopupVisible(false);
                  }}>
                  <Ionicons name="time-sharp" size={16} color="#2563eb" />
                  <ThemedText type="default">{t}</ThemedText>
                </Pressable>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 52,
  },
  nativeTextInput: {
    flex: 1,
    fontSize: 16,
    padding: 0,
  },
  confirmBtn: {
    backgroundColor: '#2563eb',
    paddingVertical: 14,
    borderRadius: 24,
    alignItems: 'center',
    marginTop: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  popoverCard: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    gap: 12,
  },
  popoverHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  popoverItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
});
