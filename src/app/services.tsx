import React, { useState } from 'react';
import { StyleSheet, ScrollView, Pressable, View, Image, Modal, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing, Colors } from '@/constants/theme';
import { useColorScheme } from 'react-native';

const { width } = Dimensions.get('window');

interface ServiceItem {
  id: string;
  title: string;
  subtitle: string;
  image: any;
  badge?: string;
  badgeColor?: string;
  description: string;
  procedures: string[];
  actionText: string;
  targetRoute: string;
}

const JUSTICE_FLEET = [
  {
    id: 'f1',
    name: 'Mercedes-Benz S-Class',
    category: 'Luxury Sedan',
    price: 'Ksh 22,000 / day',
    seats: '5 Seats',
    transmission: 'Automatic',
    mode: 'Self-Drive or Chauffeur',
    image: require('@/assets/images/vip.png'),
  },
  {
    id: 'f2',
    name: 'Toyota Land Cruiser Prado V8',
    category: 'Rugged 4x4 SUV',
    price: 'Ksh 18,000 / day',
    seats: '7 Seats',
    transmission: 'Automatic',
    mode: 'Self-Drive or Chauffeur',
    image: require('@/assets/images/rental.png'),
  },
  {
    id: 'f3',
    name: 'Range Rover Sport Executive',
    category: 'Luxury SUV',
    price: 'Ksh 25,000 / day',
    seats: '5 Seats',
    transmission: 'Automatic',
    mode: 'Self-Drive or Chauffeur',
    image: require('@/assets/images/vip.png'),
  },
  {
    id: 'f4',
    name: 'Toyota Alphard Executive Van',
    category: 'Executive Van',
    price: 'Ksh 20,000 / day',
    seats: '7 Seats',
    transmission: 'Automatic',
    mode: 'Chauffeur-Driven',
    image: require('@/assets/images/car.png'),
  },
  {
    id: 'f5',
    name: 'BMW X5 M-Sport',
    category: 'Sport SUV',
    price: 'Ksh 22,000 / day',
    seats: '5 Seats',
    transmission: 'Automatic',
    mode: 'Self-Drive or Chauffeur',
    image: require('@/assets/images/rental.png'),
  },
];

export default function ServicesScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);
  const [faqModalVisible, setFaqModalVisible] = useState(false);

  const servicesData: ServiceItem[] = [
    {
      id: 'justice',
      title: 'Justice Ultimate Automobiles',
      subtitle: 'Self-Drive & Chauffeur-Driven Fleet',
      image: require('@/assets/images/rental.png'),
      badge: 'Premier Fleet',
      badgeColor: '#dc2626',
      description: 'Premier car rentals by Justice Ultimate Automobiles. Rent a car and drive yourself (Self-Drive) or have a professional chauffeur come with the car. Explore our elite fleet of luxury sedans, 4x4 SUVs, and executive vans.',
      procedures: [
        'Browse our several fleet of luxury cars below.',
        'Choose your rental mode: Self-Drive (Driver license required) or Chauffeur-Driven (Driver included).',
        'Select daily, weekly, or monthly package in Ksh.',
        'Instant delivery to your home, office, or airport pickup.',
      ],
      actionText: 'Book Justice Rental',
      targetRoute: '/plan-ride',
    },
    {
      id: 'airport',
      title: 'Airport Transfers',
      subtitle: 'JKIA & Wilson Airport Pickup / Dropoff',
      image: require('@/assets/images/vip.png'),
      badge: 'Fixed Rate',
      badgeColor: '#0284c7',
      description: 'Prompt, reliable airport transfer service with live flight tracking, meet & greet service, and fixed transparent rates in Ksh.',
      procedures: [
        'Enter your flight number and terminal arrival time.',
        'Professional driver waits with your name tag at arrivals.',
        'Fixed distance pricing with zero surge fees.',
        'Comfortable air-conditioned transit directly to your destination.',
      ],
      actionText: 'Book Airport Transfer',
      targetRoute: '/plan-ride',
    },
    {
      id: 'chauffeur',
      title: 'Chauffeur Services',
      subtitle: 'Hourly & Daily Private Driver Hire',
      image: require('@/assets/images/car.png'),
      badge: 'Professional',
      badgeColor: '#7c3aed',
      description: 'Hire a polite, defensive-driving professional chauffeur for business meetings, weddings, city errands, or all-day tours.',
      procedures: [
        'Select hourly or full-day hire package.',
        'Verified professional driver assigned to your preferred vehicle.',
        'Complete flexibility for multi-stop city itineraries.',
        'Secure cashless payments via M-Pesa or Swift Wallet.',
      ],
      actionText: 'Hire Chauffeur',
      targetRoute: '/plan-ride',
    },
    {
      id: 'comfort',
      title: 'Swift Comfort Cars',
      subtitle: 'Spacious Sedans & Everyday Comfort',
      image: require('@/assets/images/car.png'),
      badge: 'Popular',
      badgeColor: '#2563eb',
      description: 'Enjoy comfortable, reliable, and affordable everyday rides in clean, spacious sedans with top-rated vetted drivers.',
      procedures: [
        'Set your pickup location and destination on the map.',
        'Select Swift Comfort for the best balance of price and extra legroom.',
        'Get matched with a top-rated comfort driver instantly.',
        'Relax and enjoy a smooth, air-conditioned ride to your destination.',
      ],
      actionText: 'Book Comfort Ride',
      targetRoute: '/plan-ride',
    },
    {
      id: 'vip',
      title: 'VIP Chauffeur Driven',
      subtitle: 'Luxury & Executive Transport',
      image: require('@/assets/images/vip.png'),
      badge: 'Luxury',
      badgeColor: '#7c3aed',
      description: 'Experience premium luxury transport with professional chauffeur-driven vehicles, climate control, and executive comfort.',
      procedures: [
        'Select your pickup location and destination on map.',
        'Choose VIP Chauffeur ride tier with fixed Ksh pricing.',
        'Your private chauffeur arrives in a luxury vehicle with open-door service.',
        'Enjoy a quiet, air-conditioned ride to your destination.',
      ],
      actionText: 'Book VIP Chauffeur',
      targetRoute: '/plan-ride',
    },
    {
      id: 'boda',
      title: 'Safe Boda Rider',
      subtitle: 'Fast Motorbike Rides',
      image: require('@/assets/images/rider.png'),
      badge: 'Economical',
      badgeColor: '#16a34a',
      description: 'Beat city traffic with verified SafeBoda riders equipped with helmets, hairnets, and experienced navigation.',
      procedures: [
        'Set your pickup point and destination.',
        'Tap Safe Boda for the lowest Ksh distance fare.',
        'Wear the provided sanitized helmet for safety.',
        'Arrive at your destination quickly through heavy traffic.',
      ],
      actionText: 'Book Safe Boda',
      targetRoute: '/plan-ride',
    },
    {
      id: 'food',
      title: 'Swift Food Delivery',
      subtitle: 'Kibanda & Restaurant Meals',
      image: require('@/assets/images/delivery.png'),
      badge: 'Hot Deals',
      badgeColor: '#dc2626',
      description: 'Order hot meals from local kibandas, fast food joints, and top restaurants delivered right to your doorstep.',
      procedures: [
        'Browse nearby restaurants or kibandas in Swift Eats.',
        'Add your favorite dishes to the cart.',
        'Review food total + distance delivery fee in Ksh.',
        'Live-track your rider from the kitchen to your door.',
      ],
      actionText: 'Order Food Now',
      targetRoute: '/store-pickup',
    },
    {
      id: 'courier',
      title: 'Courier Parcel Express',
      subtitle: 'Same-Day Package Delivery',
      image: require('@/assets/images/carrier.png'),
      badge: 'CA 2026 Compliant',
      badgeColor: '#2563eb',
      description: 'Send documents, gifts, or parcels up to 15kg securely with real-time tracking and content declaration.',
      procedures: [
        'Enter pickup and recipient delivery address.',
        'Declare package contents and select weight tier (Under 5kg / 5-15kg).',
        'Enter recipient name and phone number for delivery SMS.',
        'Hand package to the courier rider and track in real-time.',
      ],
      actionText: 'Send Package',
      targetRoute: '/send-items',
    },
    {
      id: 'pickup',
      title: 'Store Pickup & Retail',
      subtitle: 'Rider Pick & Deliver',
      image: require('@/assets/images/pick.png'),
      badge: 'Pre-Bought',
      badgeColor: '#9333ea',
      description: 'Have a rider collect your pre-bought groceries, retail items, or pharmacy prescriptions from any store.',
      procedures: [
        'Provide store name, address, and your Pickup Code / Order Name.',
        'Enter recipient phone and delivery instructions.',
        'Rider verifies pickup code at the store till.',
        'Items delivered safely to your location.',
      ],
      actionText: 'Start Store Pickup',
      targetRoute: '/store-pickup',
    },
  ];

  const faqs = [
    {
      q: 'How is ride and delivery pricing calculated?',
      a: 'All pricing in Swift KE is formatted in Kenyan Shillings (Ksh) based on time, distance, and base fare. Courier orders start at a base of Ksh 110 covering the first 2 km, + Ksh 50/km thereafter.',
    },
    {
      q: 'Can I rent a car and drive myself with Justice Ultimate Automobiles?',
      a: 'Yes! You can choose Self-Drive (requires a valid driver license and ID) or Chauffeur-Driven (a professional polite driver comes with the car).',
    },
    {
      q: 'What is included in Swift Comfort Cars?',
      a: 'Swift Comfort provides spacious, air-conditioned everyday sedans with top-rated drivers for your daily commuting and city rides.',
    },
    {
      q: 'Are package contents required for Courier?',
      a: 'Yes, per Communications Authority (CA) regulations, all senders must declare package content type and recipient phone number.',
    },
  ];

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

          {/* Header Row */}
          <View style={styles.headerRow}>
            <View>
              <ThemedText type="title" style={styles.title}>Swift Services</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                All transportation, rentals & courier solutions in Kenya
              </ThemedText>
            </View>

            {/* FAQ Icon Button */}
            <Pressable style={styles.faqButton} onPress={() => setFaqModalVisible(true)}>
              <Ionicons name="help-circle-outline" size={24} color="#2563eb" />
              <ThemedText type="smallBold" style={{ color: '#2563eb' }}>FAQs</ThemedText>
            </Pressable>
          </View>

          {/* Services List */}
          <View style={styles.servicesGrid}>
            {servicesData.map((item) => (
              <Pressable
                key={item.id}
                style={styles.serviceCard}
                onPress={() => setSelectedService(item)}>

                <View style={styles.cardHeader}>
                  <View style={styles.serviceIconContainer}>
                    <Image source={item.image} style={styles.serviceIconImage} resizeMode="contain" />
                  </View>
                  {item.badge && (
                    <View style={[styles.badge, { backgroundColor: item.badgeColor || '#2563eb' }]}>
                      <ThemedText style={styles.badgeText}>{item.badge}</ThemedText>
                    </View>
                  )}
                </View>

                <View style={styles.cardBody}>
                  <ThemedText type="defaultSemiBold" style={styles.cardTitle}>{item.title}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">{item.subtitle}</ThemedText>
                  <ThemedText type="small" numberOfLines={2} style={styles.cardDesc}>
                    {item.description}
                  </ThemedText>
                </View>

                <View style={styles.cardFooter}>
                  <ThemedText type="smallBold" style={{ color: '#2563eb' }}>View Details & Fleet</ThemedText>
                  <Ionicons name="chevron-forward" size={16} color="#2563eb" />
                </View>

              </Pressable>
            ))}
          </View>

        </ScrollView>

        {/* Interactive Service Details & Fleet Modal */}
        <Modal
          visible={selectedService !== null}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setSelectedService(null)}>

          <Pressable style={styles.modalOverlay} onPress={() => setSelectedService(null)}>
            <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>

              {/* Modal Header */}
              <View style={styles.modalHeader}>
                <View style={styles.modalHeaderTitleRow}>
                  {selectedService && (
                    <Image source={selectedService.image} style={styles.modalHeaderImage} resizeMode="contain" />
                  )}
                  <View style={{ flex: 1 }}>
                    <ThemedText type="defaultSemiBold" style={{ fontSize: 18 }}>{selectedService?.title}</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">{selectedService?.subtitle}</ThemedText>
                  </View>
                </View>

                {/* Cancel / Close Button */}
                <Pressable style={styles.closeButton} onPress={() => setSelectedService(null)}>
                  <Ionicons name="close" size={20} color="#000" />
                </Pressable>
              </View>

              <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
                {/* Description */}
                <ThemedText type="default" style={styles.modalDesc}>{selectedService?.description}</ThemedText>

                {/* If Justice Ultimate Automobiles, Show Elite Fleet Showcase */}
                {selectedService?.id === 'justice' && (
                  <View style={{ marginTop: 14, gap: 10 }}>
                    <ThemedText type="smallBold" style={{ color: '#dc2626', fontSize: 14 }}>
                      🚗 JUSTICE ULTIMATE AUTOMOBILES FLEET (Self-Drive or Chauffeur)
                    </ThemedText>

                    {JUSTICE_FLEET.map((car) => (
                      <View key={car.id} style={styles.fleetCarCard}>
                        <View style={styles.fleetCarImgBox}>
                          <Image source={car.image} style={styles.fleetCarImg} resizeMode="contain" />
                        </View>
                        <View style={{ flex: 1, gap: 2 }}>
                          <ThemedText type="defaultSemiBold">{car.name}</ThemedText>
                          <ThemedText type="small" themeColor="textSecondary">{car.category} • {car.seats} • {car.transmission}</ThemedText>
                          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                            <ThemedText type="smallBold" style={{ color: '#16a34a' }}>{car.price}</ThemedText>
                            <View style={styles.modePill}>
                              <ThemedText style={{ fontSize: 10, fontWeight: 'bold', color: '#2563eb' }}>{car.mode}</ThemedText>
                            </View>
                          </View>
                        </View>
                      </View>
                    ))}
                  </View>
                )}

                {/* Step-by-Step Procedure */}
                <ThemedText type="smallBold" themeColor="textSecondary" style={{ marginTop: 14, marginBottom: 8 }}>
                  STEP-BY-STEP PROCEDURE
                </ThemedText>

                {selectedService?.procedures.map((proc, index) => (
                  <View key={index} style={styles.procedureRow}>
                    <View style={styles.stepBadge}>
                      <ThemedText style={styles.stepBadgeText}>{index + 1}</ThemedText>
                    </View>
                    <ThemedText type="small" style={{ flex: 1, lineHeight: 18 }}>{proc}</ThemedText>
                  </View>
                ))}
              </ScrollView>

              {/* Get Service Action Button */}
              <View style={styles.modalActionArea}>
                <Pressable
                  style={styles.getServiceButton}
                  onPress={() => {
                    const route = selectedService?.targetRoute;
                    setSelectedService(null);
                    if (route) router.push(route as any);
                  }}>
                  <ThemedText type="defaultSemiBold" style={{ color: '#fff', fontSize: 16 }}>
                    {selectedService?.actionText || 'Get Service'}
                  </ThemedText>
                </Pressable>
              </View>

            </Pressable>
          </Pressable>
        </Modal>

        {/* Interactive FAQs Modal */}
        <Modal
          visible={faqModalVisible}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setFaqModalVisible(false)}>

          <Pressable style={styles.modalOverlay} onPress={() => setFaqModalVisible(false)}>
            <Pressable style={styles.faqModalContent} onPress={(e) => e.stopPropagation()}>

              <View style={styles.faqHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="help-circle" size={24} color="#2563eb" />
                  <ThemedText type="defaultSemiBold" style={{ fontSize: 18 }}>Frequently Asked Questions</ThemedText>
                </View>
                <Pressable style={styles.closeButton} onPress={() => setFaqModalVisible(false)}>
                  <Ionicons name="close" size={20} color="#000" />
                </Pressable>
              </View>

              <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
                {faqs.map((faq, idx) => (
                  <View key={idx} style={styles.faqItem}>
                    <ThemedText type="defaultSemiBold" style={styles.faqQuestion}>{faq.q}</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary" style={styles.faqAnswer}>{faq.a}</ThemedText>
                  </View>
                ))}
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
  faqButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    gap: 4,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  servicesGrid: {
    gap: Spacing.three,
  },
  serviceCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  serviceIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  serviceIconImage: {
    width: 46,
    height: 46,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  badgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  cardBody: {
    gap: 4,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  cardDesc: {
    marginTop: 2,
    lineHeight: 18,
    color: '#4b5563',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  fleetCarCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
    borderRadius: 14,
    padding: 10,
    gap: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  fleetCarImgBox: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: '#e5e7eb',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fleetCarImg: {
    width: 46,
    height: 46,
  },
  modePill: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bfdbfe',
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
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  modalHeaderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  modalHeaderImage: {
    width: 42,
    height: 42,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalDesc: {
    fontSize: 14,
    lineHeight: 20,
    color: '#374151',
  },
  procedureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  stepBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#2563eb',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  modalActionArea: {
    marginTop: 8,
    paddingTop: 8,
  },
  getServiceButton: {
    backgroundColor: '#000',
    paddingVertical: 14,
    borderRadius: 24,
    alignItems: 'center',
  },
  faqModalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: Spacing.four,
    marginHorizontal: Spacing.four,
    marginVertical: 'auto',
    gap: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 10,
  },
  faqHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  faqItem: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
    gap: 4,
  },
  faqQuestion: {
    fontSize: 14,
    color: '#111827',
  },
  faqAnswer: {
    fontSize: 13,
    lineHeight: 18,
    color: '#4b5563',
  },
});
