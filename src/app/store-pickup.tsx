import React, { useState } from 'react';
import { StyleSheet, View, Pressable, ScrollView, TextInput, Alert, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors, Spacing, MaxContentWidth } from '@/constants/theme';
import { useColorScheme } from 'react-native';
import { useTheme } from '@/hooks/use-theme';

export default function StorePickupScreen() {
  const colors = useTheme();
  const scheme = useColorScheme();

  const [storeAddress, setStoreAddress] = useState('Select store location on map');
  const [deliveryAddress, setDeliveryAddress] = useState('Select delivery address on map');

  // Pickup Details
  const [pickupCode, setPickupCode] = useState('');
  const [storePhone, setStorePhone] = useState('');
  const [itemDescription, setItemDescription] = useState('');

  // Recipient details
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');

  const estimatedDistance = 4.8; // km
  const calculateFare = () => {
    const baseFare = 110;
    const extraKm = Math.max(0, estimatedDistance - 2);
    const fare = baseFare + extraKm * 50;
    return fare.toFixed(2);
  };

  const handleConfirmStorePickup = () => {
    if (!pickupCode.trim() || !recipientPhone.trim()) {
      Alert.alert('Required Information', 'Please provide the Pickup Code / Order Name and Recipient Phone Number.');
      return;
    }
    Alert.alert(
      'Store Pickup Order Sent!',
      `Store: ${storeAddress}\nPickup Code: ${pickupCode}\nDelivery: ${deliveryAddress}\nTotal Fare: Ksh ${calculateFare()}\n\nA rider has been dispatched to collect your pre-ordered items!`,
      [{ text: 'OK', onPress: () => router.push('/') }]
    );
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>

        {/* Header */}
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </Pressable>
          <ThemedText type="defaultSemiBold" style={styles.headerTitle}>
            Store Pickup (Pre-Bought Items)
          </ThemedText>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

          {/* Top Banner Card */}
          <View style={styles.bannerCard}>
            <Image source={require('@/assets/images/pick.png')} style={styles.bannerIcon} resizeMode="contain" />
            <View style={styles.bannerTextCol}>
              <ThemedText type="defaultSemiBold" style={{ color: '#fff', fontSize: 16 }}>
                Rider Collects & Delivers For You
              </ThemedText>
              <ThemedText style={{ color: '#e9d5ff', fontSize: 12 }}>
                Pre-ordered groceries, pharmacy, or retail items
              </ThemedText>
            </View>
          </View>

          {/* Locations Section */}
          <View style={styles.sectionCard}>
            <ThemedText type="smallBold" themeColor="textSecondary">STORE & DELIVERY ADDRESS</ThemedText>

            <View style={styles.routeBox}>
              <View style={styles.routeIndicator}>
                <View style={styles.startDot} />
                <View style={styles.routeLine} />
                <View style={styles.endSquare} />
              </View>

              <View style={styles.routeFieldsCol}>
                <Pressable style={styles.routeRow} onPress={() => router.push('/map-picker')}>
                  <ThemedText type="defaultSemiBold" numberOfLines={1}>{storeAddress}</ThemedText>
                  <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
                </Pressable>
                <View style={styles.divider} />
                <Pressable style={styles.routeRow} onPress={() => router.push('/map-picker')}>
                  <ThemedText type="defaultSemiBold" numberOfLines={1}>{deliveryAddress}</ThemedText>
                  <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
                </Pressable>
              </View>
            </View>
          </View>

          {/* Store Pickup Verification Details */}
          <View style={styles.sectionCard}>
            <ThemedText type="smallBold" themeColor="textSecondary">STORE PICKUP VERIFICATION</ThemedText>

            <View style={styles.inputBox}>
              <Ionicons name="qr-code-outline" size={18} color={colors.textSecondary} />
              <TextInput
                style={[styles.textInput, { color: colors.text }]}
                placeholder="Order Name / Pickup Code (e.g. #NV-8920)"
                placeholderTextColor={colors.textSecondary}
                value={pickupCode}
                onChangeText={setPickupCode}
              />
            </View>

            <View style={styles.inputBox}>
              <Ionicons name="call-outline" size={18} color={colors.textSecondary} />
              <TextInput
                style={[styles.textInput, { color: colors.text }]}
                placeholder="Store Phone Number (Optional)"
                placeholderTextColor={colors.textSecondary}
                keyboardType="phone-pad"
                value={storePhone}
                onChangeText={setStorePhone}
              />
            </View>

            <View style={styles.inputBox}>
              <Ionicons name="bag-handle-outline" size={18} color={colors.textSecondary} />
              <TextInput
                style={[styles.textInput, { color: colors.text }]}
                placeholder="Items Description (e.g. 2 Groceries bags)"
                placeholderTextColor={colors.textSecondary}
                value={itemDescription}
                onChangeText={setItemDescription}
              />
            </View>
          </View>

          {/* Recipient Details */}
          <View style={styles.sectionCard}>
            <ThemedText type="smallBold" themeColor="textSecondary">RECIPIENT DETAILS</ThemedText>

            <View style={styles.inputBox}>
              <Ionicons name="person-outline" size={18} color={colors.textSecondary} />
              <TextInput
                style={[styles.textInput, { color: colors.text }]}
                placeholder="Recipient Name"
                placeholderTextColor={colors.textSecondary}
                value={recipientName}
                onChangeText={setRecipientName}
              />
            </View>

            <View style={styles.inputBox}>
              <Ionicons name="call-outline" size={18} color={colors.textSecondary} />
              <TextInput
                style={[styles.textInput, { color: colors.text }]}
                placeholder="Recipient Phone (+254...)"
                placeholderTextColor={colors.textSecondary}
                keyboardType="phone-pad"
                value={recipientPhone}
                onChangeText={setRecipientPhone}
              />
            </View>

            <View style={styles.inputBox}>
              <Ionicons name="chatbox-ellipses-outline" size={18} color={colors.textSecondary} />
              <TextInput
                style={[styles.textInput, { color: colors.text }]}
                placeholder="Delivery instructions for rider"
                placeholderTextColor={colors.textSecondary}
                value={deliveryNotes}
                onChangeText={setDeliveryNotes}
              />
            </View>
          </View>

          {/* Pricing Breakdown Card */}
          <View style={styles.pricingCard}>
            <View style={styles.pricingRow}>
              <ThemedText type="small">Base pickup fare (First 2 km)</ThemedText>
              <ThemedText type="smallBold">Ksh 110.00</ThemedText>
            </View>
            <View style={styles.pricingRow}>
              <ThemedText type="small">Distance ({estimatedDistance} km @ Ksh 50/km)</ThemedText>
              <ThemedText type="smallBold">Ksh {((estimatedDistance - 2) * 50).toFixed(2)}</ThemedText>
            </View>
            <View style={styles.priceDivider} />
            <View style={styles.pricingRow}>
              <ThemedText type="defaultSemiBold">Total Delivery Fare</ThemedText>
              <ThemedText type="title" style={{ color: '#9333ea' }}>Ksh {calculateFare()}</ThemedText>
            </View>
          </View>

          {/* Confirm Button */}
          <Pressable style={styles.confirmButton} onPress={handleConfirmStorePickup}>
            <ThemedText type="defaultSemiBold" style={styles.confirmButtonText}>
              Send Rider to Pick Up • Ksh {calculateFare()}
            </ThemedText>
          </Pressable>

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
  },
  safeArea: {
    flex: 1,
    maxWidth: MaxContentWidth,
    width: '100%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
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
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.six,
    gap: Spacing.three,
  },
  bannerCard: {
    backgroundColor: '#9333ea',
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  bannerIcon: {
    width: 48,
    height: 48,
  },
  bannerTextCol: {
    flex: 1,
    gap: 2,
  },
  sectionCard: {
    backgroundColor: '#f9fafb',
    borderRadius: 16,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  routeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
  },
  routeIndicator: {
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 44,
  },
  startDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#9333ea',
  },
  routeLine: {
    width: 2,
    height: 24,
    backgroundColor: '#9ca3af',
  },
  endSquare: {
    width: 8,
    height: 8,
    backgroundColor: '#000',
  },
  routeFieldsCol: {
    flex: 1,
  },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  divider: {
    height: 1,
    backgroundColor: '#e5e7eb',
    marginVertical: 4,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    gap: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  textInput: {
    flex: 1,
    fontSize: 14,
  },
  pricingCard: {
    backgroundColor: '#faf5ff',
    borderRadius: 16,
    padding: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: '#e9d5ff',
  },
  pricingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  priceDivider: {
    height: 1,
    backgroundColor: '#e9d5ff',
    marginVertical: 4,
  },
  confirmButton: {
    backgroundColor: '#000',
    paddingVertical: 16,
    borderRadius: 28,
    alignItems: 'center',
    marginTop: 4,
  },
  confirmButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
