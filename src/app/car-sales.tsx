import React, { useState } from 'react';
import { StyleSheet, ScrollView, Pressable, View, Image, Dimensions, Platform, Alert, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useTheme } from '@/hooks/use-theme';

const { width } = Dimensions.get('window');

interface CarItem {
  id: string;
  name: string;
  category: 'Rental' | 'Sale' | 'Both';
  priceDay: string;
  priceSale: string;
  image: any;
  features: string[];
  specs: string;
}

const SHOWROOM_CARS: CarItem[] = [
  {
    id: 'car-1',
    name: 'Toyota Prado TX (2024)',
    category: 'Both',
    priceDay: 'KSh 15,000 / day',
    priceSale: 'KSh 12,500,000',
    image: require('@/assets/images/car.png'),
    features: ['Chauffeur or Self-Drive', '4WD Off-Road Capability', 'Leather Seats', 'Sunroof & AC'],
    specs: '2.8L Diesel • Automatic • 7 Seater',
  },
  {
    id: 'car-2',
    name: 'Mercedes-Benz GLE 450',
    category: 'Both',
    priceDay: 'KSh 22,000 / day',
    priceSale: 'KSh 16,800,000',
    image: require('@/assets/images/car.png'),
    features: ['Executive Styling', 'Burmester Sound System', 'Panoramic Roof', 'Air Suspension'],
    specs: '3.0L Turbo • 9G-TRONIC • 5 Seater',
  },
  {
    id: 'car-3',
    name: 'Porsche Cayenne Turbo',
    category: 'Rental',
    priceDay: 'KSh 28,000 / day',
    priceSale: 'KSh 21,500,000',
    image: require('@/assets/images/car.png'),
    features: ['Sport Chrono Package', 'Sport Exhaust', 'Adaptive Cruise', 'V8 Biturbo Performance'],
    specs: '4.0L V8 • Tiptronic S • 5 Seater',
  },
  {
    id: 'car-4',
    name: 'Range Rover Sport HSE',
    category: 'Both',
    priceDay: 'KSh 25,000 / day',
    priceSale: 'KSh 18,900,000',
    image: require('@/assets/images/car.png'),
    features: ['Terrain Response 2', 'Meridian 3D Surround', 'Pixel LED Headlights', 'Executive Class Seating'],
    specs: '3.0L i6 MHEV • AWD • 5 Seater',
  },
];

export default function CarSalesScreen() {
  const colors = useTheme();
  const [selectedTab, setSelectedTab] = useState<'all' | 'rental' | 'sale'>('all');
  const [selectedCar, setSelectedCar] = useState<CarItem | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [actionType, setActionType] = useState<'rental' | 'purchase' | 'testdrive'>('rental');

  const filteredCars = SHOWROOM_CARS.filter((c) => {
    if (selectedTab === 'rental') return c.category === 'Rental' || c.category === 'Both';
    if (selectedTab === 'sale') return c.category === 'Sale' || c.category === 'Both';
    return true;
  });

  const handleOpenCarAction = (car: CarItem, type: 'rental' | 'purchase' | 'testdrive') => {
    setSelectedCar(car);
    setActionType(type);
    setModalVisible(true);
  };

  const handleConfirmAction = () => {
    setModalVisible(false);
    const actionLabel = actionType === 'rental' ? 'Car Rental Booking' : actionType === 'purchase' ? 'Car Purchase Inquiry' : 'Showroom Test Drive';
    Alert.alert(
      `${actionLabel} Confirmed! 🚗`,
      `Vehicle: ${selectedCar?.name}\nShowroom: Justice Ultimate Automobiles\nLocation: Mpesi Lane 11, Westlands, Nairobi\n\nOur showroom consultant will contact you shortly to finalize paperwork or arrange vehicle pickup from our Westlands showroom.`
    );
  };

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        {/* Header */}
        <View style={styles.headerRow}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={20} color={colors.text} />
          </Pressable>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <ThemedText type="defaultSemiBold" style={{ fontSize: 18 }}>
              Justice Ultimate Automobiles
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Car Sales & Luxury Rentals • Westlands
            </ThemedText>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Showroom Location Banner Card */}
          <View style={styles.showroomBanner}>
            <View style={styles.showroomIconBox}>
              <Ionicons name="business" size={28} color="#2563eb" />
            </View>
            <View style={{ flex: 1 }}>
              <ThemedText type="defaultSemiBold" style={{ color: '#1e3a8a', fontSize: 16 }}>
                Showroom Location & Pickup
              </ThemedText>
              <ThemedText type="small" style={{ color: '#1e40af', marginTop: 2 }}>
                📍 Mpesi Lane 11, Westlands, Nairobi
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary" style={{ marginTop: 4 }}>
                Visit our premier showroom to inspect luxury fleet vehicles, test drive, or complete car purchases.
              </ThemedText>
              <Pressable
                style={styles.mapNavigateBtn}
                onPress={() => {
                  router.push({
                    pathname: '/map-picker',
                    params: {
                      destination: 'Justice Ultimate Automobiles - Mpesi Lane 11, Westlands',
                      destLat: '-1.2642',
                      destLng: '36.8075',
                    },
                  });
                }}>
                <Ionicons name="map" size={14} color="#fff" />
                <ThemedText type="smallBold" style={{ color: '#fff' }}>View Showroom on Map</ThemedText>
              </Pressable>
            </View>
          </View>

          {/* Filter Tabs */}
          <View style={styles.filterRow}>
            <Pressable
              style={[styles.filterPill, selectedTab === 'all' && styles.filterPillActive]}
              onPress={() => setSelectedTab('all')}>
              <ThemedText type="smallBold" style={{ color: selectedTab === 'all' ? '#fff' : colors.text }}>
                All Vehicles
              </ThemedText>
            </Pressable>
            <Pressable
              style={[styles.filterPill, selectedTab === 'rental' && styles.filterPillActive]}
              onPress={() => setSelectedTab('rental')}>
              <ThemedText type="smallBold" style={{ color: selectedTab === 'rental' ? '#fff' : colors.text }}>
                For Rental
              </ThemedText>
            </Pressable>
            <Pressable
              style={[styles.filterPill, selectedTab === 'sale' && styles.filterPillActive]}
              onPress={() => setSelectedTab('sale')}>
              <ThemedText type="smallBold" style={{ color: selectedTab === 'sale' ? '#fff' : colors.text }}>
                For Sale
              </ThemedText>
            </Pressable>
          </View>

          {/* Car Catalog Grid */}
          <View style={styles.carGrid}>
            {filteredCars.map((car) => (
              <View key={car.id} style={[styles.carCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Image source={car.image} style={styles.carImage} resizeMode="cover" />
                <View style={styles.carInfo}>
                  <ThemedText type="defaultSemiBold" style={{ fontSize: 16 }}>{car.name}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary" style={{ marginTop: 2 }}>{car.specs}</ThemedText>

                  <View style={styles.priceRow}>
                    <View>
                      <ThemedText type="small" themeColor="textSecondary">Rental Rate</ThemedText>
                      <ThemedText type="smallBold" style={{ color: '#2563eb' }}>{car.priceDay}</ThemedText>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <ThemedText type="small" themeColor="textSecondary">Purchase Price</ThemedText>
                      <ThemedText type="smallBold" style={{ color: '#16a34a' }}>{car.priceSale}</ThemedText>
                    </View>
                  </View>

                  <View style={styles.featuresList}>
                    {car.features.map((feat, idx) => (
                      <View key={idx} style={styles.featureItem}>
                        <Ionicons name="checkmark-circle" size={12} color="#16a34a" />
                        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>{feat}</ThemedText>
                      </View>
                    ))}
                  </View>

                  <View style={styles.cardActions}>
                    <Pressable
                      style={styles.actionBtnRent}
                      onPress={() => handleOpenCarAction(car, 'rental')}>
                      <Ionicons name="car-sport" size={14} color="#fff" />
                      <ThemedText type="smallBold" style={{ color: '#fff' }}>Rent</ThemedText>
                    </Pressable>
                    <Pressable
                      style={styles.actionBtnTest}
                      onPress={() => handleOpenCarAction(car, 'testdrive')}>
                      <Ionicons name="speedometer" size={14} color="#2563eb" />
                      <ThemedText type="smallBold" style={{ color: '#2563eb' }}>Test Drive</ThemedText>
                    </Pressable>
                    <Pressable
                      style={styles.actionBtnBuy}
                      onPress={() => handleOpenCarAction(car, 'purchase')}>
                      <Ionicons name="cash" size={14} color="#fff" />
                      <ThemedText type="smallBold" style={{ color: '#fff' }}>Buy</ThemedText>
                    </Pressable>
                  </View>
                </View>
              </View>
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>

      {/* Booking / Purchase Modal */}
      <Modal visible={modalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <ThemedText type="defaultSemiBold" style={{ fontSize: 18 }}>
                {actionType === 'rental' ? 'Book Car Rental' : actionType === 'purchase' ? 'Car Purchase Inquiry' : 'Schedule Test Drive'}
              </ThemedText>
              <Pressable onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={20} color={colors.text} />
              </Pressable>
            </View>

            {selectedCar && (
              <View style={{ marginTop: 12 }}>
                <ThemedText type="defaultSemiBold" style={{ color: '#2563eb', fontSize: 16 }}>{selectedCar.name}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary" style={{ marginTop: 2 }}>{selectedCar.specs}</ThemedText>
                <ThemedText type="smallBold" style={{ marginTop: 8 }}>
                  Rate: {actionType === 'rental' ? selectedCar.priceDay : selectedCar.priceSale}
                </ThemedText>

                <View style={styles.showroomNotice}>
                  <Ionicons name="location" size={16} color="#1e3a8a" />
                  <ThemedText type="small" style={{ color: '#1e3a8a', flex: 1 }}>
                    Pickup Location: Justice Ultimate Automobiles showroom at Mpesi Lane 11, Westlands, Nairobi.
                  </ThemedText>
                </View>
              </View>
            )}

            <Pressable style={styles.confirmBtn} onPress={handleConfirmAction}>
              <ThemedText type="defaultSemiBold" style={{ color: '#fff' }}>Confirm Request</ThemedText>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  safeArea: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  showroomBanner: {
    flexDirection: 'row',
    backgroundColor: '#eff6ff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    gap: 12,
    marginBottom: 20,
  },
  showroomIconBox: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#dbeafe',
    justifyContent: 'center',
    alignItems: 'center',
  },
  mapNavigateBtn: {
    flexDirection: 'row',
    backgroundColor: '#2563eb',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginTop: 10,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#e2e8f0',
  },
  filterPillActive: {
    backgroundColor: '#2563eb',
  },
  carGrid: {
    gap: 16,
  },
  carCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  carImage: {
    width: '100%',
    height: 160,
  },
  carInfo: {
    padding: 14,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    backgroundColor: '#f8fafc',
    padding: 8,
    borderRadius: 10,
  },
  featuresList: {
    marginTop: 10,
    gap: 4,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  actionBtnRent: {
    flex: 1,
    backgroundColor: '#2563eb',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 4,
  },
  actionBtnTest: {
    flex: 1,
    backgroundColor: '#eff6ff',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    gap: 4,
  },
  actionBtnBuy: {
    flex: 1,
    backgroundColor: '#16a34a',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    paddingBottom: 10,
  },
  showroomNotice: {
    flexDirection: 'row',
    backgroundColor: '#eff6ff',
    padding: 10,
    borderRadius: 10,
    gap: 8,
    marginTop: 12,
    alignItems: 'center',
  },
  confirmBtn: {
    backgroundColor: '#16a34a',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 20,
  },
});
