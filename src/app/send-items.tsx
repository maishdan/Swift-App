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

export default function SendItemsScreen() {
  const colors = useTheme();
  const scheme = useColorScheme();

  const [pickupLocation, setPickupLocation] = useState('Select pickup on map');
  const [destinationLocation, setDestinationLocation] = useState('Select delivery destination on map');

  // Package Declaration (Compliance CA 2026)
  const [packageType, setPackageType] = useState('Documents');
  const [packageDesc, setPackageDesc] = useState('');
  const [weightTier, setWeightTier] = useState('Under 5kg');

  // Recipient details
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.push('/');
    }
  };

  // Kenyan Courier Pricing Model (Base Ksh 110 covers first 2km + Ksh 50/km)
  const estimatedDistance = 5.2; // km
  const calculateFare = () => {
    const baseFare = 110;
    const extraKm = Math.max(0, estimatedDistance - 2);
    const fare = baseFare + extraKm * 50;
    return fare.toFixed(2);
  };

  const handleConfirmOrder = () => {
    if (!recipientName.trim() || !recipientPhone.trim()) {
      Alert.alert('Required Fields', 'Please enter recipient name and phone number for delivery contact.');
      return;
    }
    Alert.alert(
      'Courier Order Placed!',
      `Package: ${packageType} (${packageDesc || 'Parcel'})\nRecipient: ${recipientName} (${recipientPhone})\nTotal: Ksh ${calculateFare()}\n\nA SafeBoda courier has been assigned to pick up your package!`,
      [{ text: 'OK', onPress: () => router.push('/') }]
    );
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>

        {/* Header */}
        <View style={styles.header}>
          <Pressable onPress={handleBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </Pressable>
          <ThemedText type="defaultSemiBold" style={styles.headerTitle}>
            Courier Parcel Delivery
          </ThemedText>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

          {/* Top Banner Card */}
          <View style={styles.bannerCard}>
            <Image source={require('@/assets/images/carrier.png')} style={styles.bannerIcon} resizeMode="contain" />
            <View style={styles.bannerTextCol}>
              <ThemedText type="defaultSemiBold" style={{ color: '#fff', fontSize: 16 }}>
                Fast & Secure Package Delivery
              </ThemedText>
              <ThemedText style={{ color: '#93c5fd', fontSize: 12 }}>
                Time & distance pricing • Max 15kg for motorcycle
              </ThemedText>
            </View>
          </View>

          {/* Route Section */}
          <View style={styles.sectionCard}>
            <ThemedText type="smallBold" themeColor="textSecondary">ROUTE DETAILS</ThemedText>

            <View style={styles.routeBox}>
              <View style={styles.routeIndicator}>
                <View style={styles.startDot} />
                <View style={styles.routeLine} />
                <View style={styles.endSquare} />
              </View>

              <View style={styles.routeFieldsCol}>
                <Pressable style={styles.routeRow} onPress={() => router.push('/map-picker')}>
                  <ThemedText type="defaultSemiBold" numberOfLines={1}>{pickupLocation}</ThemedText>
                  <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
                </Pressable>
                <View style={styles.divider} />
                <Pressable style={styles.routeRow} onPress={() => router.push('/map-picker')}>
                  <ThemedText type="defaultSemiBold" numberOfLines={1}>{destinationLocation}</ThemedText>
                  <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
                </Pressable>
              </View>
            </View>
          </View>

          {/* Package Content Declaration (CA 2026 Compliance) */}
          <View style={styles.sectionCard}>
            <ThemedText type="smallBold" themeColor="textSecondary">PACKAGE CONTENT DECLARATION</ThemedText>

            {/* Category Pills */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillsScroll}>
              {['Documents', 'Food', 'Clothing', 'Electronics', 'Other'].map((cat) => (
                <Pressable
                  key={cat}
                  style={[styles.catPill, packageType === cat && styles.catPillActive]}
                  onPress={() => setPackageType(cat)}>
                  <ThemedText type="smallBold" style={{ color: packageType === cat ? '#fff' : colors.text }}>
                    {cat}
                  </ThemedText>
                </Pressable>
              ))}
            </ScrollView>

            {/* Description Input */}
            <View style={styles.inputBox}>
              <TextInput
                style={[styles.textInput, { color: colors.text }]}
                placeholder="What is inside the package? (Required by CA rules)"
                placeholderTextColor={colors.textSecondary}
                value={packageDesc}
                onChangeText={setPackageDesc}
              />
            </View>

            {/* Weight Limit Selection */}
            <View style={{ gap: 6, marginTop: 4 }}>
              <ThemedText type="small" themeColor="textSecondary">Weight Capacity:</ThemedText>
              <View style={styles.weightRow}>
                {['Under 5kg', '5 - 15kg (Max)'].map((w) => (
                  <Pressable
                    key={w}
                    style={[styles.weightPill, weightTier === w && styles.weightPillActive]}
                    onPress={() => setWeightTier(w)}>
                    <MaterialCommunityIcons name="weight" size={14} color={weightTier === w ? '#fff' : colors.text} />
                    <ThemedText type="smallBold" style={{ color: weightTier === w ? '#fff' : colors.text }}>
                      {w}
                    </ThemedText>
                  </Pressable>
                ))}
              </View>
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
                placeholder="Recipient Phone Number (+254...)"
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
                placeholder="Delivery instructions (e.g. Leave at gate)"
                placeholderTextColor={colors.textSecondary}
                value={deliveryNotes}
                onChangeText={setDeliveryNotes}
              />
            </View>
          </View>

          {/* Pricing Breakdown Card */}
          <View style={styles.pricingCard}>
            <View style={styles.pricingRow}>
              <ThemedText type="small">Base fare (First 2 km)</ThemedText>
              <ThemedText type="smallBold">Ksh 110.00</ThemedText>
            </View>
            <View style={styles.pricingRow}>
              <ThemedText type="small">Distance ({estimatedDistance} km @ Ksh 50/km)</ThemedText>
              <ThemedText type="smallBold">Ksh {((estimatedDistance - 2) * 50).toFixed(2)}</ThemedText>
            </View>
            <View style={styles.priceDivider} />
            <View style={styles.pricingRow}>
              <ThemedText type="defaultSemiBold">Total Delivery Fare</ThemedText>
              <ThemedText type="title" style={{ color: '#2563eb' }}>Ksh {calculateFare()}</ThemedText>
            </View>
          </View>

          {/* Confirm Button */}
          <Pressable style={styles.confirmButton} onPress={handleConfirmOrder}>
            <ThemedText type="defaultSemiBold" style={styles.confirmButtonText}>
              Send Package • Ksh {calculateFare()}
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
    backgroundColor: '#1d4ed8',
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
    backgroundColor: '#2563eb',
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
  pillsScroll: {
    gap: 8,
  },
  catPill: {
    backgroundColor: '#e5e7eb',
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 16,
  },
  catPillActive: {
    backgroundColor: '#2563eb',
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
  weightRow: {
    flexDirection: 'row',
    gap: 8,
  },
  weightPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e5e7eb',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
    gap: 6,
  },
  weightPillActive: {
    backgroundColor: '#16a34a',
  },
  pricingCard: {
    backgroundColor: '#eff6ff',
    borderRadius: 16,
    padding: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  pricingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  priceDivider: {
    height: 1,
    backgroundColor: '#cbd5e1',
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
