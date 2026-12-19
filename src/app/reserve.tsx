import React, { useState, useCallback } from 'react';
import { StyleSheet, View, Pressable, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors, Spacing, MaxContentWidth, BottomTabInset } from '@/constants/theme';
import { useColorScheme } from 'react-native';
import { useTheme } from '@/hooks/use-theme';
import {
  loadScheduledBookings,
  removeScheduledBooking,
  ScheduledBooking,
} from '@/constants/scheduled-store';

export default function ReserveScreen() {
  const colors = useTheme();
  const scheme = useColorScheme();

  const [bookings, setBookings] = useState<ScheduledBooking[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      loadScheduledBookings()
        .then((items) => {
          if (active) setBookings(items);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [])
  );

  const handleCancelBooking = (id: string) => {
    Alert.alert(
      'Cancel Scheduled Ride',
      'Are you sure you want to cancel this scheduled reservation?',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            const updated = await removeScheduledBooking(id);
            setBookings(updated);
            Alert.alert('Cancelled', 'Scheduled ride has been removed.');
          },
        },
      ]
    );
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </Pressable>
          <ThemedText type="defaultSemiBold" style={styles.headerTitle}>
            Scheduled Reservations
          </ThemedText>
          <Pressable onPress={() => router.push('/plan-ride')}>
            <Ionicons name="add-circle-outline" size={24} color="#2563eb" />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {loading ? (
            <View style={styles.content}>
              <ActivityIndicator size="large" color="#2563eb" />
              <ThemedText type="small" themeColor="textSecondary" style={{ marginTop: 12 }}>
                Loading scheduled rides...
              </ThemedText>
            </View>
          ) : bookings.length === 0 ? (
            <View style={styles.content}>
              <MaterialCommunityIcons name="calendar-clock" size={64} color="#dc2626" />
              <ThemedText type="title" style={{ textAlign: 'center', marginTop: 16 }}>
                No Scheduled Rides
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary" style={{ textAlign: 'center', marginTop: 8 }}>
                Book your rides in advance for airport trips, meetings, or future travel.
              </ThemedText>

              <Pressable style={styles.button} onPress={() => router.push('/plan-ride')}>
                <ThemedText type="defaultSemiBold" style={{ color: '#fff' }}>Schedule a Ride Now</ThemedText>
              </Pressable>
            </View>
          ) : (
            <View style={{ gap: 12, paddingVertical: 8 }}>
              {bookings.map((item) => (
                <View key={item.id} style={styles.bookingCard}>
                  <View style={styles.bookingCardHeader}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Ionicons name="calendar" size={16} color="#2563eb" />
                      <ThemedText type="smallBold" style={{ color: '#2563eb' }}>{item.date} at {item.time}</ThemedText>
                    </View>
                    <Pressable onPress={() => handleCancelBooking(item.id)}>
                      <Ionicons name="trash-outline" size={18} color="#dc2626" />
                    </Pressable>
                  </View>

                  <View style={styles.routeRow}>
                    <View style={styles.dotStart} />
                    <ThemedText type="default" numberOfLines={1} style={{ flex: 1, fontWeight: '600' }}>{item.pickup}</ThemedText>
                  </View>
                  <View style={styles.routeRow}>
                    <View style={styles.dotEnd} />
                    <ThemedText type="default" numberOfLines={1} style={{ flex: 1, fontWeight: '600' }}>{item.destination}</ThemedText>
                  </View>

                  <View style={styles.bookingCardFooter}>
                    <ThemedText type="small" themeColor="textSecondary">Passenger: {item.passengerType}</ThemedText>
                    {item.fare && <ThemedText type="smallBold" style={{ color: '#16a34a' }}>{item.fare}</ThemedText>}
                  </View>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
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
  scrollContent: {
    paddingBottom: BottomTabInset + Spacing.six,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
    gap: Spacing.three,
    marginTop: 80,
  },
  button: {
    backgroundColor: '#dc2626',
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 24,
    marginTop: Spacing.four,
  },
  bookingCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  bookingCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dotStart: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#2563eb',
  },
  dotEnd: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#dc2626',
  },
  bookingCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
});
