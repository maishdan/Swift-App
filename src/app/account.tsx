import React, { useState } from 'react';
import {
  StyleSheet,
  ScrollView,
  View,
  Pressable,
  Image,
  Modal,
  TextInput,
  Switch,
  Alert,
  Platform,
  useColorScheme,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as LocalAuthentication from 'expo-local-authentication';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing, Colors } from '@/constants/theme';

// Preset Avatars for quick profile picture selection
const PRESET_AVATARS = [
  { id: '1', name: 'Executive', icon: 'briefcase', bg: '#2563eb' },
  { id: '2', name: 'Rider', icon: 'bicycle', bg: '#16a34a' },
  { id: '3', name: 'VIP Gold', icon: 'star', bg: '#eab308' },
  { id: '4', name: 'Tech', icon: 'code-slash', bg: '#7c3aed' },
  { id: '5', name: 'Traveler', icon: 'car', bg: '#0284c7' },
  { id: '6', name: 'Shield', icon: 'shield-checkmark', bg: '#dc2626' },
];

export default function AccountScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  // --- User Profile State ---
  const [name, setName] = useState('Alex Johnson');
  const [email, setEmail] = useState('alex.johnson@gmail.com');
  const [phone, setPhone] = useState('+254 712 345 678');
  const [emergencyContact, setEmergencyContact] = useState('+254 701 460 110');
  const [rating, setRating] = useState('⭐ 4.92');
  const [language, setLanguage] = useState('English');
  const [profileImageUri, setProfileImageUri] = useState<string | null>(null);
  const [selectedPresetAvatar, setSelectedPresetAvatar] = useState<typeof PRESET_AVATARS[0] | null>(null);

  // --- Wallet & Referral State ---
  const [walletBalance, setWalletBalance] = useState('1,500.00');
  const [referralCode, setReferralCode] = useState('SWIFT-ALEX2026');
  const [familyMembers, setFamilyMembers] = useState([
    { id: 'f-1', name: 'Sarah Johnson (Wife)', phone: '+254 722 111 222' },
    { id: 'f-2', name: 'David Johnson (Son)', phone: '+254 733 333 444' },
  ]);

  // Modals Visibility
  const [walletModalVisible, setWalletModalVisible] = useState(false);
  const [helpModalVisible, setHelpModalVisible] = useState(false);
  const [safetyModalVisible, setSafetyModalVisible] = useState(false);
  const [inboxModalVisible, setInboxModalVisible] = useState(false);
  const [familyModalVisible, setFamilyModalVisible] = useState(false);
  const [packagesModalVisible, setPackagesModalVisible] = useState(false);
  const [referralModalVisible, setReferralModalVisible] = useState(false);

  const [topUpAmount, setTopUpAmount] = useState('500');

  // Support Contacts
  const SUPPORT_PHONE = '0701460110';
  const SUPPORT_WHATSAPP = '254701460110';
  const SUPPORT_EMAIL = 'swiftke@gmail.com';

  const handleTopUpWallet = () => {
    const amt = parseFloat(topUpAmount) || 0;
    const current = parseFloat(walletBalance.replace(/,/g, '')) || 0;
    const newBal = (current + amt).toLocaleString('en-US', { minimumFractionDigits: 2 });
    setWalletBalance(newBal);
    Alert.alert('M-Pesa Top-Up Successful 💰', `Ksh ${amt} added to your Swift Wallet balance.`);
    setTopUpAmount('500');
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

          {/* Profile Header Card */}
          <View style={styles.profileCard}>
            <View style={styles.avatarCircle}>
              {profileImageUri ? (
                <Image source={{ uri: profileImageUri }} style={styles.avatarImage} />
              ) : selectedPresetAvatar ? (
                <View style={[styles.avatarImage, { backgroundColor: selectedPresetAvatar.bg, justifyContent: 'center', alignItems: 'center' }]}>
                  <Ionicons name={selectedPresetAvatar.icon as any} size={36} color="#fff" />
                </View>
              ) : (
                <Ionicons name="person" size={40} color="#2563eb" />
              )}
            </View>

            <View style={{ flex: 1, gap: 2 }}>
              <ThemedText type="title" style={{ fontSize: 20 }}>{name}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">{phone}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">{email}</ThemedText>
              <View style={styles.ratingBadge}>
                <ThemedText style={{ color: '#fff', fontSize: 11, fontWeight: 'bold' }}>{rating} Passenger</ThemedText>
              </View>
            </View>
          </View>

          {/* Account Quick Grid Options */}
          <ThemedText type="defaultSemiBold" style={{ marginTop: 4 }}>Account Services & Tools</ThemedText>

          {/* 1. Wallet */}
          <Pressable style={styles.menuItem} onPress={() => setWalletModalVisible(true)}>
            <View style={[styles.menuIconBox, { backgroundColor: '#eff6ff' }]}>
              <MaterialCommunityIcons name="wallet" size={22} color="#2563eb" />
            </View>
            <View style={{ flex: 1 }}>
              <ThemedText type="defaultSemiBold">Wallet</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">Balance: Ksh {walletBalance} • M-Pesa Top Up</ThemedText>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
          </Pressable>

          {/* 2. Help */}
          <Pressable style={styles.menuItem} onPress={() => setHelpModalVisible(true)}>
            <View style={[styles.menuIconBox, { backgroundColor: '#f0fdf4' }]}>
              <Ionicons name="help-buoy" size={22} color="#16a34a" />
            </View>
            <View style={{ flex: 1 }}>
              <ThemedText type="defaultSemiBold">Help & Customer Support</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">24/7 Live Support, FAQs & Phone Helpline</ThemedText>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
          </Pressable>

          {/* 3. Safety */}
          <Pressable style={styles.menuItem} onPress={() => setSafetyModalVisible(true)}>
            <View style={[styles.menuIconBox, { backgroundColor: '#fef2f2' }]}>
              <Ionicons name="shield-checkmark" size={22} color="#dc2626" />
            </View>
            <View style={{ flex: 1 }}>
              <ThemedText type="defaultSemiBold">Safety Center</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">Share trip status, Emergency contacts & Biometrics</ThemedText>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
          </Pressable>

          {/* 4. Inbox Messages & Notification */}
          <Pressable style={styles.menuItem} onPress={() => setInboxModalVisible(true)}>
            <View style={[styles.menuIconBox, { backgroundColor: '#faf5ff' }]}>
              <Ionicons name="mail" size={22} color="#7c3aed" />
            </View>
            <View style={{ flex: 1 }}>
              <ThemedText type="defaultSemiBold">Inbox Messages & Notifications</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">Promos, ride receipts & system alerts</ThemedText>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
          </Pressable>

          {/* 5. Family Profiles and Rides */}
          <Pressable style={styles.menuItem} onPress={() => setFamilyModalVisible(true)}>
            <View style={[styles.menuIconBox, { backgroundColor: '#fff7ed' }]}>
              <Ionicons name="people" size={22} color="#ea580c" />
            </View>
            <View style={{ flex: 1 }}>
              <ThemedText type="defaultSemiBold">Family Profiles & Rides</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">Book rides for parents, children & family members</ThemedText>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
          </Pressable>

          {/* 6. Service Packages (Monthly) */}
          <Pressable style={styles.menuItem} onPress={() => setPackagesModalVisible(true)}>
            <View style={[styles.menuIconBox, { backgroundColor: '#ecfeff' }]}>
              <Ionicons name="cube" size={22} color="#0891b2" />
            </View>
            <View style={{ flex: 1 }}>
              <ThemedText type="defaultSemiBold">Service Packages (Monthly)</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">Monthly commuter passes & unlimited delivery packages</ThemedText>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
          </Pressable>

          {/* 7. Refer Friends and Earn */}
          <Pressable style={styles.menuItem} onPress={() => setReferralModalVisible(true)}>
            <View style={[styles.menuIconBox, { backgroundColor: '#fefce8' }]}>
              <Ionicons name="gift" size={22} color="#ca8a04" />
            </View>
            <View style={{ flex: 1 }}>
              <ThemedText type="defaultSemiBold">Refer Friends and Earn</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">Earn Ksh 200 for every friend who joins Swift KE</ThemedText>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
          </Pressable>

        </ScrollView>

        {/* --- 1. Wallet Modal --- */}
        <Modal visible={walletModalVisible} transparent={true} animationType="slide" onRequestClose={() => setWalletModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <ThemedText type="defaultSemiBold" style={{ fontSize: 18, color: '#2563eb' }}>💳 Swift Wallet</ThemedText>
                <Pressable onPress={() => setWalletModalVisible(false)}>
                  <Ionicons name="close" size={20} color="#000" />
                </Pressable>
              </View>

              <View style={styles.balanceBox}>
                <ThemedText style={{ color: '#fff', fontSize: 12 }}>Current Wallet Balance</ThemedText>
                <ThemedText style={{ color: '#fff', fontSize: 28, fontWeight: '900' }}>Ksh {walletBalance}</ThemedText>
              </View>

              <ThemedText type="smallBold">M-Pesa Top Up:</ThemedText>
              <TextInput
                style={styles.textInput}
                keyboardType="numeric"
                value={topUpAmount}
                onChangeText={setTopUpAmount}
                placeholder="Enter amount in Ksh"
              />

              <Pressable style={styles.actionBtnBlue} onPress={handleTopUpWallet}>
                <ThemedText type="defaultSemiBold" style={{ color: '#fff' }}>Top Up via M-Pesa</ThemedText>
              </Pressable>
            </View>
          </View>
        </Modal>

        {/* --- 2. Help Support Modal --- */}
        <Modal visible={helpModalVisible} transparent={true} animationType="slide" onRequestClose={() => setHelpModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <ThemedText type="defaultSemiBold" style={{ fontSize: 18, color: '#16a34a' }}>❓ Help & Support</ThemedText>
                <Pressable onPress={() => setHelpModalVisible(false)}>
                  <Ionicons name="close" size={20} color="#000" />
                </Pressable>
              </View>

              <Pressable style={styles.contactItem} onPress={() => Linking.openURL(`tel:${SUPPORT_PHONE}`)}>
                <Ionicons name="call" size={20} color="#2563eb" />
                <ThemedText type="defaultSemiBold">Call Customer Care ({SUPPORT_PHONE})</ThemedText>
              </Pressable>

              <Pressable style={styles.contactItem} onPress={() => Linking.openURL(`https://wa.me/${SUPPORT_WHATSAPP}`)}>
                <Ionicons name="logo-whatsapp" size={20} color="#16a34a" />
                <ThemedText type="defaultSemiBold">WhatsApp Live Support</ThemedText>
              </Pressable>

              <Pressable style={styles.contactItem} onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}>
                <Ionicons name="mail" size={20} color="#ea580c" />
                <ThemedText type="defaultSemiBold">Email Support ({SUPPORT_EMAIL})</ThemedText>
              </Pressable>
            </View>
          </View>
        </Modal>

        {/* --- 3. Safety Center Modal --- */}
        <Modal visible={safetyModalVisible} transparent={true} animationType="slide" onRequestClose={() => setSafetyModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <ThemedText type="defaultSemiBold" style={{ fontSize: 18, color: '#dc2626' }}>🛡️ Safety Center</ThemedText>
                <Pressable onPress={() => setSafetyModalVisible(false)}>
                  <Ionicons name="close" size={20} color="#000" />
                </Pressable>
              </View>

              <ThemedText type="small" themeColor="textSecondary">Emergency Contact Hotline:</ThemedText>
              <TextInput style={styles.textInput} value={emergencyContact} onChangeText={setEmergencyContact} />

              <Pressable
                style={styles.actionBtnRed}
                onPress={() => Alert.alert('Share Trip Status', 'Your live trip link will be sent via SMS to your emergency contacts.')}>
                <ThemedText type="defaultSemiBold" style={{ color: '#fff' }}>Share Live Trip Status</ThemedText>
              </Pressable>
            </View>
          </View>
        </Modal>

        {/* --- 4. Inbox Messages Modal --- */}
        <Modal visible={inboxModalVisible} transparent={true} animationType="slide" onRequestClose={() => setInboxModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <ThemedText type="defaultSemiBold" style={{ fontSize: 18, color: '#7c3aed' }}>📥 Inbox Messages</ThemedText>
                <Pressable onPress={() => setInboxModalVisible(false)}>
                  <Ionicons name="close" size={20} color="#000" />
                </Pressable>
              </View>

              <View style={styles.msgItem}>
                <ThemedText type="defaultSemiBold">30% Promo Applied! 🎉</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">Use SWIFT30 for 30% off your next ride in Nairobi.</ThemedText>
              </View>

              <View style={styles.msgItem}>
                <ThemedText type="defaultSemiBold">Receipt #9482</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">Your ride to Kisii CBD was completed successfully. Ksh 350.00</ThemedText>
              </View>
            </View>
          </View>
        </Modal>

        {/* --- 5. Family Profiles Modal --- */}
        <Modal visible={familyModalVisible} transparent={true} animationType="slide" onRequestClose={() => setFamilyModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <ThemedText type="defaultSemiBold" style={{ fontSize: 18, color: '#ea580c' }}>👨‍👩‍👧‍👦 Family Profiles & Rides</ThemedText>
                <Pressable onPress={() => setFamilyModalVisible(false)}>
                  <Ionicons name="close" size={20} color="#000" />
                </Pressable>
              </View>

              {familyMembers.map((fam) => (
                <View key={fam.id} style={styles.contactItem}>
                  <Ionicons name="person-circle-outline" size={22} color="#ea580c" />
                  <View style={{ flex: 1 }}>
                    <ThemedText type="defaultSemiBold">{fam.name}</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">{fam.phone}</ThemedText>
                  </View>
                </View>
              ))}

              <Pressable
                style={styles.actionBtnOrange}
                onPress={() => Alert.alert('Add Family Member', 'Invite sent to family member via SMS.')}>
                <ThemedText type="defaultSemiBold" style={{ color: '#fff' }}>+ Add Family Member</ThemedText>
              </Pressable>
            </View>
          </View>
        </Modal>

        {/* --- 6. Service Packages Modal --- */}
        <Modal visible={packagesModalVisible} transparent={true} animationType="slide" onRequestClose={() => setPackagesModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <ThemedText type="defaultSemiBold" style={{ fontSize: 18, color: '#0891b2' }}>📦 Monthly Service Packages</ThemedText>
                <Pressable onPress={() => setPackagesModalVisible(false)}>
                  <Ionicons name="close" size={20} color="#000" />
                </Pressable>
              </View>

              <View style={styles.msgItem}>
                <ThemedText type="defaultSemiBold">Daily Commuter Pass (30 Days)</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">Unlimited 20% discount on 2 daily commuter rides. Ksh 2,500/mo</ThemedText>
              </View>

              <View style={styles.msgItem}>
                <ThemedText type="defaultSemiBold">Courier VIP Delivery Pass</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">Free delivery on first 10 monthly parcel dispatches. Ksh 1,800/mo</ThemedText>
              </View>
            </View>
          </View>
        </Modal>

        {/* --- 7. Refer Friends Modal --- */}
        <Modal visible={referralModalVisible} transparent={true} animationType="slide" onRequestClose={() => setReferralModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <ThemedText type="defaultSemiBold" style={{ fontSize: 18, color: '#ca8a04' }}>🎁 Refer Friends & Earn</ThemedText>
                <Pressable onPress={() => setReferralModalVisible(false)}>
                  <Ionicons name="close" size={20} color="#000" />
                </Pressable>
              </View>

              <ThemedText type="small" themeColor="textSecondary">Your Unique Referral Code:</ThemedText>
              <View style={styles.referralCodeBox}>
                <ThemedText type="title" style={{ color: '#ca8a04', textAlign: 'center' }}>{referralCode}</ThemedText>
              </View>

              <Pressable
                style={styles.actionBtnYellow}
                onPress={() => Alert.alert('Referral Link Copied! 📋', 'Share code SWIFT-ALEX2026 to earn Ksh 200 per friend.')}>
                <ThemedText type="defaultSemiBold" style={{ color: '#fff' }}>Share Referral Code</ThemedText>
              </Pressable>
            </View>
          </View>
        </Modal>

      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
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
    gap: 12,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 3,
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 64,
    height: 64,
    borderRadius: 32,
  },
  ratingBadge: {
    backgroundColor: '#16a34a',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  menuIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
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
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  balanceBox: {
    backgroundColor: '#2563eb',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    gap: 4,
  },
  textInput: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 15,
  },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#f8fafc',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  msgItem: {
    backgroundColor: '#f8fafc',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 4,
  },
  referralCodeBox: {
    backgroundColor: '#fefce8',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#fef08a',
  },
  actionBtnBlue: {
    backgroundColor: '#2563eb',
    paddingVertical: 12,
    borderRadius: 20,
    alignItems: 'center',
  },
  actionBtnRed: {
    backgroundColor: '#dc2626',
    paddingVertical: 12,
    borderRadius: 20,
    alignItems: 'center',
  },
  actionBtnOrange: {
    backgroundColor: '#ea580c',
    paddingVertical: 12,
    borderRadius: 20,
    alignItems: 'center',
  },
  actionBtnYellow: {
    backgroundColor: '#ca8a04',
    paddingVertical: 12,
    borderRadius: 20,
    alignItems: 'center',
  },
});
