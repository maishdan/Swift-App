import React, { useState } from 'react';
import { StyleSheet, View, Pressable, ScrollView, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

interface RealCalendarModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: (dateStr: string, timeStr: string) => void;
}

const HOURS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

export function RealCalendarModal({ visible, onClose, onConfirm }: RealCalendarModalProps) {
  const [currentMonth, setCurrentMonth] = useState<Date>(new Date());
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());

  // Hour and Minute Dropdown/Selector state
  const [selectedHour, setSelectedHour] = useState<number>(10);
  const [selectedMinute, setSelectedMinute] = useState<number>(0);
  const [amPm, setAmPm] = useState<'AM' | 'PM'>('AM');

  if (!visible) return null;

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();

  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const handlePrevMonth = () => {
    setCurrentMonth(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonth(new Date(year, month + 1, 1));
  };

  const daysGrid = [];
  for (let i = 0; i < firstDayOfMonth; i++) {
    daysGrid.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    daysGrid.push(new Date(year, month, d));
  }

  const handleConfirm = () => {
    const dateStr = selectedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const formattedMinute = selectedMinute < 10 ? `0${selectedMinute}` : `${selectedMinute}`;
    const timeStr = `${selectedHour}:${formattedMinute} ${amPm}`;
    onConfirm(dateStr, timeStr);
    onClose();
  };

  return (
    <Modal visible={visible} transparent={true} animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.container}>

          {/* Header */}
          <View style={styles.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="calendar" size={22} color="#2563eb" />
              <ThemedText type="defaultSemiBold" style={{ fontSize: 18 }}>Select Date & Exact Time</ThemedText>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={18} color="#111827" />
            </Pressable>
          </View>

          <ThemedText type="small" themeColor="textSecondary" style={{ marginBottom: 10 }}>
            Pick a date from the calendar and select exact hours & minutes below.
          </ThemedText>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingBottom: 10 }}>

            {/* Calendar Widget */}
            <View style={styles.calendarBox}>
              {/* Month navigation */}
              <View style={styles.monthNav}>
                <Pressable onPress={handlePrevMonth} style={styles.navBtn}>
                  <Ionicons name="chevron-back" size={18} color="#111827" />
                </Pressable>
                <ThemedText type="defaultSemiBold">
                  {monthNames[month]} {year}
                </ThemedText>
                <Pressable onPress={handleNextMonth} style={styles.navBtn}>
                  <Ionicons name="chevron-forward" size={18} color="#111827" />
                </Pressable>
              </View>

              {/* Weekdays Header */}
              <View style={styles.weekdaysRow}>
                {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((wd) => (
                  <ThemedText key={wd} type="smallBold" style={{ width: '14%', textAlign: 'center', color: '#6b7280', fontSize: 12 }}>
                    {wd}
                  </ThemedText>
                ))}
              </View>

              {/* Days Grid */}
              <View style={styles.daysGrid}>
                {daysGrid.map((dateObj, index) => {
                  if (!dateObj) {
                    return <View key={`empty-${index}`} style={styles.dayCellEmpty} />;
                  }
                  const isSelected = dateObj.toDateString() === selectedDate.toDateString();
                  const isToday = dateObj.toDateString() === new Date().toDateString();
                  return (
                    <Pressable
                      key={dateObj.toISOString()}
                      style={[
                        styles.dayCell,
                        isSelected && styles.dayCellSelected,
                        isToday && !isSelected && styles.dayCellToday,
                      ]}
                      onPress={() => setSelectedDate(dateObj)}>
                      <ThemedText
                        type="smallBold"
                        style={{
                          color: isSelected ? '#fff' : '#111827',
                          fontSize: 13,
                        }}>
                        {dateObj.getDate()}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Selected Date Summary */}
            <View style={styles.summaryRow}>
              <Ionicons name="calendar-outline" size={16} color="#2563eb" />
              <ThemedText type="smallBold" style={{ color: '#2563eb' }}>
                Selected: {selectedDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })} at {selectedHour}:{selectedMinute < 10 ? `0${selectedMinute}` : selectedMinute} {amPm}
              </ThemedText>
            </View>

            {/* Hours & Minutes Dropdowns / Selectors */}
            <View style={styles.timePickerContainer}>
              {/* Hours Dropdown */}
              <View style={{ flex: 1, gap: 4 }}>
                <ThemedText type="smallBold">Hour:</ThemedText>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {HOURS.map((h) => {
                    const active = selectedHour === h;
                    return (
                      <Pressable
                        key={h}
                        style={[styles.selectorPill, active && styles.selectorPillActive]}
                        onPress={() => setSelectedHour(h)}>
                        <ThemedText type="smallBold" style={{ color: active ? '#fff' : '#111827' }}>{h}</ThemedText>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Minutes Dropdown */}
              <View style={{ flex: 1, gap: 4 }}>
                <ThemedText type="smallBold">Minute:</ThemedText>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {MINUTES.map((m) => {
                    const active = selectedMinute === m;
                    const minStr = m < 10 ? `0${m}` : `${m}`;
                    return (
                      <Pressable
                        key={m}
                        style={[styles.selectorPill, active && styles.selectorPillActive]}
                        onPress={() => setSelectedMinute(m)}>
                        <ThemedText type="smallBold" style={{ color: active ? '#fff' : '#111827' }}>{minStr}</ThemedText>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              {/* AM / PM Toggle */}
              <View style={{ gap: 4 }}>
                <ThemedText type="smallBold">AM/PM:</ThemedText>
                <View style={{ flexDirection: 'row', gap: 4 }}>
                  {['AM', 'PM'].map((p) => {
                    const active = amPm === p;
                    return (
                      <Pressable
                        key={p}
                        style={[styles.amPmPill, active && styles.amPmPillActive]}
                        onPress={() => setAmPm(p as any)}>
                        <ThemedText type="smallBold" style={{ color: active ? '#fff' : '#111827', fontSize: 11 }}>{p}</ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>

            {/* Confirm Button */}
            <Pressable style={styles.confirmBtn} onPress={handleConfirm}>
              <ThemedText type="defaultSemiBold" style={{ color: '#fff' }}>Confirm & Save Schedule</ThemedText>
            </Pressable>

          </ScrollView>

        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
  },
  container: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: Spacing.four,
    width: '100%',
    maxWidth: 400,
    maxHeight: '92%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
    marginBottom: 4,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  calendarBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  navBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  weekdaysRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCellEmpty: {
    width: '14%',
    height: 34,
  },
  dayCell: {
    width: '14%',
    height: 34,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
    marginVertical: 2,
  },
  dayCellSelected: {
    backgroundColor: '#2563eb',
  },
  dayCellToday: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#2563eb',
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#eff6ff',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  timePickerContainer: {
    gap: 10,
    backgroundColor: '#f8fafc',
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  selectorPill: {
    backgroundColor: '#ffffff',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    minWidth: 42,
    alignItems: 'center',
  },
  selectorPillActive: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  amPmPill: {
    backgroundColor: '#ffffff',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    alignItems: 'center',
  },
  amPmPillActive: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  confirmBtn: {
    backgroundColor: '#000000',
    paddingVertical: 14,
    borderRadius: 24,
    alignItems: 'center',
    marginTop: 4,
  },
});
