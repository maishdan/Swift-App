import React from 'react';
import { StyleSheet, View, TextInput, Pressable, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/components/themed-text';

interface NativeDateTimePickerProps {
  dateValue: string;
  onDateChange: (date: string) => void;
  timeValue: string;
  onTimeChange: (time: string) => void;
  onConfirm: () => void;
}

export function NativeDateTimePicker({
  dateValue,
  onDateChange,
  timeValue,
  onTimeChange,
  onConfirm,
}: NativeDateTimePickerProps) {
  return (
    <View style={{ gap: 14, width: '100%' }}>
      {/* Date Field */}
      <View style={{ gap: 6 }}>
        <ThemedText type="smallBold">Appointment Date</ThemedText>
        <View style={styles.inputBox}>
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
                color: '#111827',
                cursor: 'pointer',
              }}
            />
          ) : (
            <TextInput
              style={styles.nativeTextInput}
              placeholder="dd-mm-yyyy"
              placeholderTextColor="#9ca3af"
              value={dateValue}
              onChangeText={onDateChange}
            />
          )}
          <Ionicons name="calendar-outline" size={20} color="#6b7280" />
        </View>
      </View>

      {/* Time Field */}
      <View style={{ gap: 6 }}>
        <ThemedText type="smallBold">Appointment Time</ThemedText>
        <View style={styles.inputBox}>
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
                color: '#111827',
                cursor: 'pointer',
              }}
            />
          ) : (
            <TextInput
              style={styles.nativeTextInput}
              placeholder="--:--"
              placeholderTextColor="#9ca3af"
              value={timeValue}
              onChangeText={onTimeChange}
            />
          )}
          <Ionicons name="time-outline" size={20} color="#6b7280" />
        </View>
      </View>

      <Pressable style={styles.confirmBtn} onPress={onConfirm}>
        <ThemedText type="defaultSemiBold" style={{ color: '#fff' }}>Confirm Appointment</ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    backgroundColor: '#fff',
    paddingHorizontal: 14,
    height: 52,
  },
  nativeTextInput: {
    flex: 1,
    fontSize: 16,
    color: '#111827',
    padding: 0,
  },
  confirmBtn: {
    backgroundColor: '#000000',
    paddingVertical: 14,
    borderRadius: 24,
    alignItems: 'center',
    marginTop: 8,
  },
});
