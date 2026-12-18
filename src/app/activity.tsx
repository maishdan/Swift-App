import React, { useState } from 'react';
import { StyleSheet, ScrollView, View, Pressable, Image, Modal, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing, Colors } from '@/constants/theme';
import { useColorScheme } from 'react-native';

interface ActivityItem {
  id: string;
  type: 'ride' | 'courier' | 'eats' | 'shop';
  title: string;
  pickup: string;
  destination: string;
  date: string;
  amount: string;
  status: string;
  statusColor: string;
  image: any;
  paymentMethod: string;
  driverName: string;
  distance: string;
}

const initialActivities: ActivityItem[] = [
  {
    id: '1',
    type: 'ride',
    title: 'VIP Airport Transfer',
    pickup: 'Kisii CBD, Kenya',
    destination: 'JKIA Airport, Nairobi',
    date: 'Today, 2:15 PM',
    amount: 'Ksh 2,500.00',
    status: 'Completed',
    statusColor: '#16a34a',
    image: require('@/assets/images/vip.png'),
    paymentMethod: 'M-Pesa',
    driverName: 'David Ochieng (KCD 892A)',
    distance: '310.5 km',
  },
  {
    id: '2',
    type: 'courier',
    title: 'Courier Package Delivery',
    pickup: 'Daraja Mbili Market, Kisii',
    destination: 'Milimani Estate, Kisii',
    date: 'Yesterday, 4:30 PM',
    amount: 'Ksh 350.00',
    status: 'Delivered',
    statusColor: '#16a34a',
    image: require('@/assets/images/carrier.png'),
    paymentMethod: 'Cash on Delivery',
    driverName: 'Samuel Mwangi (SafeBoda)',
    distance: '4.8 km',
  },
  {
    id: '3',
    type: 'ride',
    title: 'Safe Boda Motorbike',
    pickup: 'Kisii University Main Campus',
    destination: 'Kisii Town CBD',
    date: '3 days ago',
    amount: 'Ksh 250.00',
    status: 'Completed',
    statusColor: '#16a34a',
    image: require('@/assets/images/rider.png'),
    paymentMethod: 'M-Pesa',
    driverName: 'Peter Kamau (Boda #412)',
    distance: '3.2 km',
  },
  {
    id: '4',
    type: 'shop',
    title: 'Naivas Store Pickup',
    pickup: 'Naivas Supermarket, Kisii',
    destination: 'Milimani Estate, Kisii',
    date: 'Last week',
    amount: 'Ksh 450.00',
    status: 'Completed',
    statusColor: '#16a34a',
    image: require('@/assets/images/pick.png'),
    paymentMethod: 'M-Pesa',
    driverName: 'John Njoroge',
    distance: '5.1 km',
  },
];

export default function ActivityScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  const [activities, setActivities] = useState<ActivityItem[]>(initialActivities);
  const [activeFilter, setActiveFilter] = useState<'all' | 'ride' | 'courier' | 'shop'>('all');
  const [selectedActivity, setSelectedActivity] = useState<ActivityItem | null>(null);

  const handleClearHistory = () => {
    Alert.alert(
      'Clear Activity History',
      'Are you sure you want to clear all recent activity history?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: () => setActivities([]),
        },
      ]
    );
  };

  const filteredActivities = activities.filter((act) => {
    if (activeFilter === 'all') return true;
    return act.type === activeFilter;
  });

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

          {/* Header Row */}
          <View style={styles.headerRow}>
            <View>
              <ThemedText type="title" style={styles.title}>Activity</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Your past rides, packages & store pickups
              </ThemedText>
            </View>

            {/* Clear History Button */}
            {activities.length > 0 && (
              <Pressable style={styles.clearButton} onPress={handleClearHistory}>
                <Ionicons name="trash-outline" size={16} color="#dc2626" />
                <ThemedText type="smallBold" style={{ color: '#dc2626' }}>Clear All</ThemedText>
              </Pressable>
            )}
          </View>

          {/* Filter Pills */}
          <View style={styles.filtersRow}>
            {[
              { id: 'all', label: 'All' },
              { id: 'ride', label: 'Rides' },
              { id: 'courier', label: 'Courier' },
              { id: 'shop', label: 'Store Pickups' },
            ].map((f) => (
              <Pressable
                key={f.id}
                style={[styles.filterPill, activeFilter === f.id && styles.filterPillActive]}
                onPress={() => setActiveFilter(f.id as any)}>
                <ThemedText
                  type="smallBold"
                  style={{ color: activeFilter === f.id ? '#fff' : colors.text }}>
                  {f.label}
                </ThemedText>
              </Pressable>
            ))}
          </View>

          {/* Empty State */}
          {filteredActivities.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="time-outline" size={64} color="#9ca3af" />
              <ThemedText type="defaultSemiBold" style={{ fontSize: 18, marginTop: 12 }}>
                No Activity Found
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary" style={{ textAlign: 'center', marginTop: 4 }}>
                Your completed rides, courier parcel deliveries, and store pickups will appear here.
              </ThemedText>
              <Pressable style={styles.bookNewButton} onPress={() => router.push('/plan-ride')}>
                <ThemedText type="defaultSemiBold" style={{ color: '#fff' }}>Plan a Ride Now</ThemedText>
              </Pressable>
            </View>
          ) : (
            /* Activity List */
            <View style={styles.list}>
              {filteredActivities.map((item) => (
                <Pressable
                  key={item.id}
                  style={styles.activityCard}
                  onPress={() => setSelectedActivity(item)}>

                  <View style={styles.iconBox}>
                    <Image source={item.image} style={styles.activityIconImage} resizeMode="contain" />
                  </View>

                  <View style={styles.activityInfo}>
                    <ThemedText type="defaultSemiBold" numberOfLines={1}>{item.title}</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                      {item.destination}
                    </ThemedText>
                    <ThemedText type="small" style={{ color: '#6b7280', fontSize: 11, marginTop: 2 }}>
                      {item.date}
                    </ThemedText>
                  </View>

                  <View style={styles.activityPriceCol}>
                    <ThemedText type="defaultSemiBold">{item.amount}</ThemedText>
                    <View style={styles.statusBadge}>
                      <ThemedText style={[styles.statusText, { color: item.statusColor }]}>
                        {item.status}
                      </ThemedText>
                    </View>
                  </View>

                </Pressable>
              ))}
            </View>
          )}

        </ScrollView>

        {/* Detailed Activity Receipt Modal */}
        <Modal
          visible={selectedActivity !== null}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setSelectedActivity(null)}>

          <Pressable style={styles.modalOverlay} onPress={() => setSelectedActivity(null)}>
            <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>

              <View style={styles.modalHeader}>
                <View style={styles.modalHeaderTitleRow}>
                  {selectedActivity && (
                    <Image source={selectedActivity.image} style={styles.modalHeaderImage} resizeMode="contain" />
                  )}
                  <View style={{ flex: 1 }}>
                    <ThemedText type="defaultSemiBold" style={{ fontSize: 18 }}>{selectedActivity?.title}</ThemedText>
                    <ThemedText type="small" style={{ color: '#16a34a', fontWeight: 'bold' }}>{selectedActivity?.status}</ThemedText>
                  </View>
                </View>

                <Pressable style={styles.closeButton} onPress={() => setSelectedActivity(null)}>
                  <Ionicons name="close" size={20} color="#000" />
                </Pressable>
              </View>

              <ScrollView style={{ maxHeight: 340 }} showsVerticalScrollIndicator={false}>
                <View style={styles.receiptSection}>
                  <ThemedText type="smallBold" themeColor="textSecondary">ROUTE INFORMATION</ThemedText>

                  <View style={styles.routeBox}>
                    <View style={styles.startDot} />
                    <ThemedText type="small" numberOfLines={1} style={styles.routeText}>
                      From: {selectedActivity?.pickup}
                    </ThemedText>
                  </View>

                  <View style={styles.routeBox}>
                    <View style={styles.endSquare} />
                    <ThemedText type="small" numberOfLines={1} style={styles.routeText}>
                      To: {selectedActivity?.destination}
                    </ThemedText>
                  </View>
                </View>

                <View style={styles.divider} />

                <View style={styles.receiptRow}>
                  <ThemedText type="small" themeColor="textSecondary">Date & Time</ThemedText>
                  <ThemedText type="smallBold">{selectedActivity?.date}</ThemedText>
                </View>

                <View style={styles.receiptRow}>
                  <ThemedText type="small" themeColor="textSecondary">Total Distance</ThemedText>
                  <ThemedText type="smallBold">{selectedActivity?.distance}</ThemedText>
                </View>

                <View style={styles.receiptRow}>
                  <ThemedText type="small" themeColor="textSecondary">Driver / Courier</ThemedText>
                  <ThemedText type="smallBold">{selectedActivity?.driverName}</ThemedText>
                </View>

                <View style={styles.receiptRow}>
                  <ThemedText type="small" themeColor="textSecondary">Payment Method</ThemedText>
                  <ThemedText type="smallBold">{selectedActivity?.paymentMethod}</ThemedText>
                </View>

                <View style={styles.divider} />

                <View style={styles.receiptRow}>
                  <ThemedText type="defaultSemiBold">Total Amount Paid</ThemedText>
                  <ThemedText type="title" style={{ color: '#2563eb' }}>{selectedActivity?.amount}</ThemedText>
                </View>
              </ScrollView>

              <Pressable style={styles.rebookButton} onPress={() => { setSelectedActivity(null); router.push('/plan-ride'); }}>
                <ThemedText type="defaultSemiBold" style={{ color: '#fff' }}>Rebook This Service</ThemedText>
              </Pressable>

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
    fontSize: 26,
    fontWeight: 'bold',
  },
  clearButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffeeec',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    gap: 4,
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  filtersRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterPill: {
    backgroundColor: '#f3f4f6',
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 16,
  },
  filterPillActive: {
    backgroundColor: '#000000',
  },
  emptyContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: Spacing.six,
    gap: 8,
  },
  bookNewButton: {
    backgroundColor: '#000',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 24,
    marginTop: 12,
  },
  list: {
    gap: 12,
  },
  activityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  activityIconImage: {
    width: 36,
    height: 36,
  },
  activityInfo: {
    flex: 1,
    gap: 2,
  },
  activityPriceCol: {
    alignItems: 'flex-end',
    gap: 4,
  },
  statusBadge: {
    backgroundColor: '#f0fdf4',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: Spacing.four,
    width: '100%',
    maxWidth: 360,
    gap: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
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
  modalHeaderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  modalHeaderImage: {
    width: 40,
    height: 40,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  receiptSection: {
    gap: 8,
    marginVertical: 4,
  },
  routeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  startDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#2563eb',
  },
  endSquare: {
    width: 8,
    height: 8,
    backgroundColor: '#000',
  },
  routeText: {
    flex: 1,
    color: '#374151',
  },
  divider: {
    height: 1,
    backgroundColor: '#f3f4f6',
    marginVertical: 8,
  },
  receiptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  rebookButton: {
    backgroundColor: '#000',
    paddingVertical: 14,
    borderRadius: 24,
    alignItems: 'center',
    marginTop: 6,
  },
});
