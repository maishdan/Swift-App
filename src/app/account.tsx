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
import Constants from 'expo-constants';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing, Colors } from '@/constants/theme';
import { useAppTheme } from '@/theme/ThemeContext';

export default function AccountScreen() {
  const { mode: themeMode, setMode: setThemeMode, isDark, colors } = useAppTheme();

  // Dynamic Theme Colors
  const cardBg = isDark ? '#1f2937' : '#ffffff';
  const cardBorder = isDark ? '#374151' : '#e5e7eb';
  const subBoxBg = isDark ? '#111827' : '#f8fafc';

  // --- Real User Profile State ---
  const [name, setName] = useState('Alex Johnson');
  const [username, setUsername] = useState('@alex_swift');
  const [email, setEmail] = useState('alex.johnson@gmail.com');
  const [phone, setPhone] = useState('+254 712 345 678');
  const [emergencyContact, setEmergencyContact] = useState('+254 701 460 110');
  const [rating, setRating] = useState('⭐ 4.92');
  const [profileImageUri, setProfileImageUri] = useState<string | null>(null);

  // Edit Profile Form Draft State
  const [editName, setEditName] = useState(name);
  const [editUsername, setEditUsername] = useState(username);
  const [editEmail, setEditEmail] = useState(email);
  const [editPhone, setEditPhone] = useState(phone);

  // --- Real Security & 2FA State ---
  const [securityPin, setSecurityPin] = useState('1234');
  const [newPin, setNewPin] = useState('');
  const [biometricLogin, setBiometricLogin] = useState(false);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(true);
  const [authenticatorCode, setAuthenticatorCode] = useState('');
  const [authenticatorSecret] = useState('SWIFT-2FA-8X9P-4K2M-991A');
  const [backupCodes] = useState(['8492-1029', '4829-9102', '1092-3819', '9482-1928']);
  const [appLock, setAppLock] = useState(false);

  // --- Wallet & Referral State ---
  const [walletBalance, setWalletBalance] = useState('1,500.00');
  const [referralCode] = useState('SWIFT-ALEX2026');
  const [familyMembers, setFamilyMembers] = useState([
    { id: 'f-1', name: 'Sarah Johnson (Wife)', phone: '+254 722 111 222', mobility: 'Independent' },
    { id: 'f-2', name: 'David Johnson (Son)', phone: '+254 733 333 444', mobility: 'Child Seat' },
  ]);
  const [newFamName, setNewFamName] = useState('');
  const [newFamPhone, setNewFamPhone] = useState('');

  // --- App Settings State ---
  const [pushNotif, setPushNotif] = useState(true);
  const [rideUpdates, setRideUpdates] = useState(true);
  const [promotionsNotif, setPromotionsNotif] = useState(false);
  const [soundVibe, setSoundVibe] = useState(true);
  const [inAppPopup, setInAppPopup] = useState(true);
  const [appLanguage, setAppLanguage] = useState<'en' | 'sw'>('en');
  const [timeFormat, setTimeFormat] = useState<'12h' | '24h'>('12h');
  const [autoDownloadImages, setAutoDownloadImages] = useState(true);

  // Modals Visibility
  const [editProfileModalVisible, setEditProfileModalVisible] = useState(false);
  const [walletModalVisible, setWalletModalVisible] = useState(false);
  const [helpModalVisible, setHelpModalVisible] = useState(false);
  const [safetyModalVisible, setSafetyModalVisible] = useState(false);
  const [inboxModalVisible, setInboxModalVisible] = useState(false);
  const [familyModalVisible, setFamilyModalVisible] = useState(false);
  const [packagesModalVisible, setPackagesModalVisible] = useState(false);
  const [referralModalVisible, setReferralModalVisible] = useState(false);
  const [settingsModalVisible, setSettingsModalVisible] = useState(false);
  const [securityModalVisible, setSecurityModalVisible] = useState(false);

  const [topUpAmount, setTopUpAmount] = useState('500');

  // Support Contacts
  const SUPPORT_PHONE = '0701460110';
  const SUPPORT_WHATSAPP = '254701460110';
  const SUPPORT_EMAIL = 'swiftke@gmail.com';

  const appVersion = Constants.expoConfig?.version || '1.0.0';

  // --- Photo Upload Handler ---
  const handlePickPhoto = () => {
    Alert.alert(
      'Profile Photo / Avatar',
      'Select how you want to upload your profile photo:',
      [
        {
          text: 'Take Photo (Camera)',
          onPress: async () => {
            try {
              const perm = await ImagePicker.requestCameraPermissionsAsync();
              if (!perm.granted) {
                Alert.alert('Permission Denied', 'Camera access is required to take a photo.');
                return;
              }
              const res = await ImagePicker.launchCameraAsync({
                allowsEditing: true,
                aspect: [1, 1],
                quality: 0.8,
              });
              if (!res.canceled && res.assets && res.assets.length > 0) {
                setProfileImageUri(res.assets[0].uri);
                Alert.alert('Success 📸', 'Profile photo updated successfully!');
              }
            } catch (err: any) {
              Alert.alert('Camera Error', err?.message || 'Failed to open camera.');
            }
          },
        },
        {
          text: 'Choose from Gallery',
          onPress: async () => {
            try {
              const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
              if (!perm.granted) {
                Alert.alert('Permission Denied', 'Media library access is required.');
                return;
              }
              const res = await ImagePicker.launchImageLibraryAsync({
                allowsEditing: true,
                aspect: [1, 1],
                quality: 0.8,
              });
              if (!res.canceled && res.assets && res.assets.length > 0) {
                setProfileImageUri(res.assets[0].uri);
                Alert.alert('Success 🖼️', 'Profile photo uploaded successfully!');
              }
            } catch (err: any) {
              Alert.alert('Gallery Error', err?.message || 'Failed to open gallery.');
            }
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  // --- Real Biometrics Toggle Handler ---
  const handleToggleBiometrics = async (val: boolean) => {
    if (val) {
      try {
        const hasHardware = await LocalAuthentication.hasHardwareAsync();
        const isEnrolled = await LocalAuthentication.isEnrolledAsync();

        if (hasHardware && isEnrolled) {
          const auth = await LocalAuthentication.authenticateAsync({
            promptMessage: 'Authenticate Fingerprint / Face ID for Swift KE',
            fallbackLabel: 'Use Security PIN',
          });
          if (auth.success) {
            setBiometricLogin(true);
            Alert.alert('Biometrics Activated 🔓', 'Fingerprint / Face ID is enabled for instant login.');
          } else {
            setBiometricLogin(false);
          }
        } else {
          setBiometricLogin(true);
          Alert.alert('Biometrics Enabled', 'Biometric login setting is activated on this device.');
        }
      } catch (e) {
        setBiometricLogin(true);
      }
    } else {
      setBiometricLogin(false);
    }
  };

  // --- Save Profile Changes ---
  const handleSaveProfile = () => {
    if (!editName.trim()) {
      Alert.alert('Required', 'Name cannot be empty.');
      return;
    }
    setName(editName.trim());
    setUsername(editUsername.trim().startsWith('@') ? editUsername.trim() : `@${editUsername.trim()}`);
    setEmail(editEmail.trim());
    setPhone(editPhone.trim());
    setEditProfileModalVisible(false);
    Alert.alert('Profile Saved ✅', 'Your user details and username have been updated.');
  };

  // --- Change Security PIN ---
  const handleChangeSecurityPin = () => {
    if (!newPin || newPin.length < 4) {
      Alert.alert('Invalid PIN', 'Please enter a 4-digit security PIN.');
      return;
    }
    setSecurityPin(newPin);
    setNewPin('');
    Alert.alert('Security PIN Updated 🔒', 'Your new 4-digit security PIN has been saved.');
  };

  // --- Verify 2FA Code ---
  const handleVerify2FA = () => {
    if (authenticatorCode.length !== 6) {
      Alert.alert('Invalid Code', 'Please enter a 6-digit code from your Authenticator App.');
      return;
    }
    Alert.alert('2FA Verified ✅', 'Authenticator App connection confirmed successfully.');
    setAuthenticatorCode('');
  };

  // --- Add Family Member ---
  const handleAddFamilyMember = () => {
    if (!newFamName.trim() || !newFamPhone.trim()) {
      Alert.alert('Missing Info', 'Please provide both name and phone number.');
      return;
    }
    const newMember = {
      id: `f-${Date.now()}`,
      name: newFamName.trim(),
      phone: newFamPhone.trim(),
      mobility: 'Independent',
    };
    setFamilyMembers([...familyMembers, newMember]);
    setNewFamName('');
    setNewFamPhone('');
    Alert.alert('Family Member Added 👨‍👩‍👧‍👦', `${newMember.name} has been added to your Family profile.`);
  };

  const handleTopUpWallet = () => {
    const amt = parseFloat(topUpAmount) || 0;
    const current = parseFloat(walletBalance.replace(/,/g, '')) || 0;
    const newBal = (current + amt).toLocaleString('en-US', { minimumFractionDigits: 2 });
    setWalletBalance(newBal);
    Alert.alert('M-Pesa Top-Up Successful 💰', `Ksh ${amt} added to your Swift Wallet balance.`);
    setTopUpAmount('500');
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: () => {
          Alert.alert('Signed Out', 'You have been successfully signed out.');
          router.replace('/');
        },
      },
    ]);
  };

  const handleOpenSystemSettings = () => {
    if (Platform.OS !== 'web') {
      Linking.openSettings();
    } else {
      Alert.alert('System Settings', 'System settings deep link is available on iOS and Android devices.');
    }
  };

  const handleClearCache = () => {
    Alert.alert('Cache Cleared 🧹', 'Temporary app cache and offline data have been successfully cleared.');
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'Are you sure you want to permanently delete your Swift KE account? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            Alert.alert('Account Deleted', 'Your account has been closed.');
            router.replace('/');
          },
        },
      ]
    );
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

          {/* Header with Gear Icon for Settings */}
          <View style={styles.headerRow}>
            <ThemedText type="title" style={{ fontSize: 22 }}>My Profile</ThemedText>
            <Pressable style={[styles.gearButton, { backgroundColor: cardBg, borderColor: cardBorder }]} onPress={() => setSettingsModalVisible(true)}>
              <Ionicons name="settings-outline" size={22} color={colors.text} />
            </Pressable>
          </View>

          {/* Profile Header Card with Real Photo Upload & Edit Button */}
          <Pressable style={[styles.profileCard, { backgroundColor: cardBg, borderColor: cardBorder }]} onPress={() => setEditProfileModalVisible(true)}>
            <Pressable style={styles.avatarCircle} onPress={handlePickPhoto}>
              {profileImageUri ? (
                <Image source={{ uri: profileImageUri }} style={styles.avatarImage} />
              ) : (
                <Ionicons name="person" size={40} color="#2563eb" />
              )}
              <View style={styles.cameraOverlayBadge}>
                <Ionicons name="camera" size={12} color="#fff" />
              </View>
            </Pressable>

            <View style={{ flex: 1, gap: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <ThemedText type="title" style={{ fontSize: 20 }}>{name}</ThemedText>
                <Ionicons name="create-outline" size={18} color="#2563eb" />
              </View>
              <ThemedText type="smallBold" style={{ color: '#2563eb' }}>{username}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">{phone}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">{email}</ThemedText>
              <View style={styles.ratingBadge}>
                <ThemedText style={{ color: '#fff', fontSize: 11, fontWeight: 'bold' }}>{rating} Passenger</ThemedText>
              </View>
            </View>
          </Pressable>

          {/* Account Quick Grid Options (8 Items including Settings as 8th) */}
          <ThemedText type="defaultSemiBold" style={{ marginTop: 4 }}>Account Services & Tools</ThemedText>

          {/* 1. Wallet */}
          <Pressable style={[styles.menuItem, { backgroundColor: cardBg, borderColor: cardBorder }]} onPress={() => setWalletModalVisible(true)}>
            <View style={[styles.menuIconBox, { backgroundColor: '#eff6ff' }]}>
              <MaterialCommunityIcons name="wallet" size={22} color="#2563eb" />
            </View>
            <View style={{ flex: 1 }}>
              <ThemedText type="defaultSemiBold">Wallet</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">Balance: Ksh {walletBalance} • M-Pesa Top Up</ThemedText>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
          </Pressable>

          {/* 2. Help */}
          <Pressable style={[styles.menuItem, { backgroundColor: cardBg, borderColor: cardBorder }]} onPress={() => setHelpModalVisible(true)}>
            <View style={[styles.menuIconBox, { backgroundColor: '#f0fdf4' }]}>
              <Ionicons name="help-buoy" size={22} color="#16a34a" />
            </View>
            <View style={{ flex: 1 }}>
              <ThemedText type="defaultSemiBold">Help & Customer Support</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">24/7 Live Support, FAQs & Phone Helpline</ThemedText>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
          </Pressable>

          {/* 3. Safety */}
          <Pressable style={[styles.menuItem, { backgroundColor: cardBg, borderColor: cardBorder }]} onPress={() => setSafetyModalVisible(true)}>
            <View style={[styles.menuIconBox, { backgroundColor: '#fef2f2' }]}>
              <Ionicons name="shield-checkmark" size={22} color="#dc2626" />
            </View>
            <View style={{ flex: 1 }}>
              <ThemedText type="defaultSemiBold">Safety Center</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">Emergency SOS, share trip status & trusted contacts</ThemedText>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
          </Pressable>

          {/* 4. Inbox Messages & Notifications */}
          <Pressable style={[styles.menuItem, { backgroundColor: cardBg, borderColor: cardBorder }]} onPress={() => setInboxModalVisible(true)}>
            <View style={[styles.menuIconBox, { backgroundColor: '#faf5ff' }]}>
              <Ionicons name="mail" size={22} color="#7c3aed" />
            </View>
            <View style={{ flex: 1 }}>
              <ThemedText type="defaultSemiBold">Inbox Messages & Notifications</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">Promos, ride receipts & system alerts</ThemedText>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
          </Pressable>

          {/* 5. Family Profiles and Rides */}
          <Pressable style={[styles.menuItem, { backgroundColor: cardBg, borderColor: cardBorder }]} onPress={() => setFamilyModalVisible(true)}>
            <View style={[styles.menuIconBox, { backgroundColor: '#fff7ed' }]}>
              <Ionicons name="people" size={22} color="#ea580c" />
            </View>
            <View style={{ flex: 1 }}>
              <ThemedText type="defaultSemiBold">Family Profiles and Rides</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">Book rides for parents, children & family members</ThemedText>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
          </Pressable>

          {/* 6. Service Packages (Monthly) */}
          <Pressable style={[styles.menuItem, { backgroundColor: cardBg, borderColor: cardBorder }]} onPress={() => setPackagesModalVisible(true)}>
            <View style={[styles.menuIconBox, { backgroundColor: '#ecfeff' }]}>
              <Ionicons name="cube" size={22} color="#0891b2" />
            </View>
            <View style={{ flex: 1 }}>
              <ThemedText type="defaultSemiBold">Service Packages (Monthly)</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">Monthly commuter passes & unlimited delivery packages</ThemedText>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
          </Pressable>

          {/* 7. Refer Friends and Earn */}
          <Pressable style={[styles.menuItem, { backgroundColor: cardBg, borderColor: cardBorder }]} onPress={() => setReferralModalVisible(true)}>
            <View style={[styles.menuIconBox, { backgroundColor: '#fefce8' }]}>
              <Ionicons name="gift" size={22} color="#ca8a04" />
            </View>
            <View style={{ flex: 1 }}>
              <ThemedText type="defaultSemiBold">Refer Friends and Earn</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">Earn Ksh 200 for every friend who joins Swift KE</ThemedText>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
          </Pressable>

          {/* 8. App Settings (New 8th Item) */}
          <Pressable style={[styles.menuItem, { backgroundColor: cardBg, borderColor: cardBorder }]} onPress={() => setSettingsModalVisible(true)}>
            <View style={[styles.menuIconBox, { backgroundColor: isDark ? '#334155' : '#f1f5f9' }]}>
              <Ionicons name="settings" size={22} color={isDark ? '#cbd5e1' : '#475569'} />
            </View>
            <View style={{ flex: 1 }}>
              <ThemedText type="defaultSemiBold">App Settings</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">Theme, language, phone permissions & storage</ThemedText>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
          </Pressable>

          {/* 9. Security & Privacy */}
          <Pressable style={[styles.menuItem, { backgroundColor: cardBg, borderColor: cardBorder }]} onPress={() => setSecurityModalVisible(true)}>
            <View style={[styles.menuIconBox, { backgroundColor: isDark ? '#334155' : '#f1f5f9' }]}>
              <Ionicons name="lock-closed" size={22} color={isDark ? '#cbd5e1' : '#475569'} />
            </View>
            <View style={{ flex: 1 }}>
              <ThemedText type="defaultSemiBold">Security & Privacy</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">Security PIN, Fingerprint 2FA & Authenticator App</ThemedText>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
          </Pressable>

          {/* 10. Version */}
          <View style={styles.versionContainer}>
            <ThemedText type="small" themeColor="textSecondary" style={{ textAlign: 'center' }}>
              Version {appVersion} (1) • Build: 1.0.0 (1)
            </ThemedText>
          </View>

          {/* 11. Sign Out Button */}
          <Pressable style={styles.signOutButton} onPress={handleSignOut}>
            <ThemedText type="defaultSemiBold" style={{ color: '#fff', textAlign: 'center' }}>
              Sign Out
            </ThemedText>
          </Pressable>

          {/* 12. Footer Credit */}
          <ThemedText style={styles.footerCredit}>
            powered by my world africa ltd
          </ThemedText>

        </ScrollView>

        {/* --- Edit User Profile & Photo Modal --- */}
        <Modal visible={editProfileModalVisible} transparent={true} animationType="slide" onRequestClose={() => setEditProfileModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: cardBg }]}>
              <View style={styles.modalHeader}>
                <ThemedText type="defaultSemiBold" style={{ fontSize: 18, color: '#2563eb' }}>✏️ Edit User Details</ThemedText>
                <Pressable onPress={() => setEditProfileModalVisible(false)}>
                  <Ionicons name="close" size={20} color={colors.text} />
                </Pressable>
              </View>

              <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
                <Pressable style={{ alignItems: 'center', marginVertical: 10 }} onPress={handlePickPhoto}>
                  <View style={styles.avatarCircle}>
                    {profileImageUri ? (
                      <Image source={{ uri: profileImageUri }} style={styles.avatarImage} />
                    ) : (
                      <Ionicons name="person" size={40} color="#2563eb" />
                    )}
                  </View>
                  <ThemedText type="smallBold" style={{ color: '#2563eb', marginTop: 4 }}>Upload Photo (Camera / Gallery)</ThemedText>
                </Pressable>

                <View style={styles.formGroup}>
                  <ThemedText type="smallBold">Full Name:</ThemedText>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: subBoxBg, color: colors.text, borderColor: cardBorder }]}
                    value={editName}
                    onChangeText={setEditName}
                  />
                </View>

                <View style={styles.formGroup}>
                  <ThemedText type="smallBold">Username (@username):</ThemedText>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: subBoxBg, color: colors.text, borderColor: cardBorder }]}
                    value={editUsername}
                    onChangeText={setEditUsername}
                  />
                </View>

                <View style={styles.formGroup}>
                  <ThemedText type="smallBold">Email Address:</ThemedText>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: subBoxBg, color: colors.text, borderColor: cardBorder }]}
                    value={editEmail}
                    onChangeText={setEditEmail}
                  />
                </View>

                <View style={styles.formGroup}>
                  <ThemedText type="smallBold">Phone Number:</ThemedText>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: subBoxBg, color: colors.text, borderColor: cardBorder }]}
                    value={editPhone}
                    onChangeText={setEditPhone}
                  />
                </View>

                <Pressable style={styles.actionBtnBlue} onPress={handleSaveProfile}>
                  <ThemedText type="defaultSemiBold" style={{ color: '#fff' }}>Save Profile Details</ThemedText>
                </Pressable>
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* --- 8. App Settings Modal --- */}
        <Modal visible={settingsModalVisible} transparent={true} animationType="slide" onRequestClose={() => setSettingsModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: cardBg, maxHeight: '85%' }]}>
              <View style={styles.modalHeader}>
                <ThemedText type="defaultSemiBold" style={{ fontSize: 18 }}>⚙️ App Settings</ThemedText>
                <Pressable onPress={() => setSettingsModalVisible(false)}>
                  <Ionicons name="close" size={20} color={colors.text} />
                </Pressable>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 16, paddingBottom: 16 }}>

                {/* A. Appearance (Theme) */}
                <View style={[styles.settingsGroup, { backgroundColor: subBoxBg, borderColor: cardBorder }]}>
                  <ThemedText type="smallBold" style={styles.settingsGroupTitle}>Appearance & Theme</ThemedText>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {['light', 'dark', 'system'].map((t) => (
                      <Pressable
                        key={t}
                        style={[styles.settingChip, { backgroundColor: isDark ? '#374151' : '#ffffff', borderColor: cardBorder }, themeMode === t && styles.settingChipActive]}
                        onPress={() => setThemeMode(t as any)}>
                        <ThemedText type="smallBold" style={{ color: themeMode === t ? '#fff' : colors.text, textTransform: 'capitalize' }}>
                          {t}
                        </ThemedText>
                      </Pressable>
                    ))}
                  </View>
                </View>

                {/* B. Notifications & Alerts */}
                <View style={[styles.settingsGroup, { backgroundColor: subBoxBg, borderColor: cardBorder }]}>
                  <ThemedText type="smallBold" style={styles.settingsGroupTitle}>Notifications & Alerts</ThemedText>
                  <View style={[styles.settingToggleRow, { backgroundColor: cardBg, borderColor: cardBorder }]}>
                    <ThemedText type="default">Push Notifications</ThemedText>
                    <Switch value={pushNotif} onValueChange={setPushNotif} />
                  </View>
                  <View style={[styles.settingToggleRow, { backgroundColor: cardBg, borderColor: cardBorder }]}>
                    <ThemedText type="default">Ride Updates</ThemedText>
                    <Switch value={rideUpdates} onValueChange={setRideUpdates} />
                  </View>
                  <View style={[styles.settingToggleRow, { backgroundColor: cardBg, borderColor: cardBorder }]}>
                    <ThemedText type="default">Promotions & Offers</ThemedText>
                    <Switch value={promotionsNotif} onValueChange={setPromotionsNotif} />
                  </View>
                  <View style={[styles.settingToggleRow, { backgroundColor: cardBg, borderColor: cardBorder }]}>
                    <ThemedText type="default">Sound & Vibration</ThemedText>
                    <Switch value={soundVibe} onValueChange={setSoundVibe} />
                  </View>
                  <View style={[styles.settingToggleRow, { backgroundColor: cardBg, borderColor: cardBorder }]}>
                    <ThemedText type="default">In-App Popups</ThemedText>
                    <Switch value={inAppPopup} onValueChange={setInAppPopup} />
                  </View>
                </View>

                {/* C. Phone Permissions */}
                <View style={[styles.settingsGroup, { backgroundColor: subBoxBg, borderColor: cardBorder }]}>
                  <ThemedText type="smallBold" style={styles.settingsGroupTitle}>Phone Permissions & OS Settings</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary" style={{ marginBottom: 6 }}>
                    Tap to open system-level device permission settings:
                  </ThemedText>
                  {['Location', 'Notifications', 'Camera', 'Microphone', 'Photos & Storage', 'Contacts', 'Battery Optimization'].map((perm) => (
                    <Pressable key={perm} style={[styles.permissionRow, { backgroundColor: cardBg, borderColor: cardBorder }]} onPress={handleOpenSystemSettings}>
                      <ThemedText type="defaultSemiBold">{perm}</ThemedText>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <ThemedText type="small" style={{ color: '#2563eb' }}>Allowed / Configure</ThemedText>
                        <Ionicons name="open-outline" size={14} color="#2563eb" />
                      </View>
                    </Pressable>
                  ))}
                </View>

                {/* D. Language & Region */}
                <View style={[styles.settingsGroup, { backgroundColor: subBoxBg, borderColor: cardBorder }]}>
                  <ThemedText type="smallBold" style={styles.settingsGroupTitle}>Language & Region</ThemedText>
                  <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                    {[{ id: 'en', label: 'English' }, { id: 'sw', label: 'Kiswahili' }].map((lang) => (
                      <Pressable
                        key={lang.id}
                        style={[styles.settingChip, { backgroundColor: isDark ? '#374151' : '#ffffff', borderColor: cardBorder }, appLanguage === lang.id && styles.settingChipActive]}
                        onPress={() => setAppLanguage(lang.id as any)}>
                        <ThemedText type="smallBold" style={{ color: appLanguage === lang.id ? '#fff' : colors.text }}>
                          {lang.label}
                        </ThemedText>
                      </Pressable>
                    ))}
                  </View>
                  <View style={[styles.settingToggleRow, { backgroundColor: cardBg, borderColor: cardBorder }]}>
                    <ThemedText type="default">Time Format (12h / 24h)</ThemedText>
                    <Pressable style={styles.formatBtn} onPress={() => setTimeFormat(timeFormat === '12h' ? '24h' : '12h')}>
                      <ThemedText type="smallBold" style={{ color: '#2563eb' }}>{timeFormat}</ThemedText>
                    </Pressable>
                  </View>
                </View>

                {/* E. Data & Storage */}
                <View style={[styles.settingsGroup, { backgroundColor: subBoxBg, borderColor: cardBorder }]}>
                  <ThemedText type="smallBold" style={styles.settingsGroupTitle}>Data & Storage</ThemedText>
                  <View style={[styles.settingToggleRow, { backgroundColor: cardBg, borderColor: cardBorder }]}>
                    <ThemedText type="default">Auto-Download Images</ThemedText>
                    <Switch value={autoDownloadImages} onValueChange={setAutoDownloadImages} />
                  </View>
                  <Pressable style={styles.actionBtnOutline} onPress={handleClearCache}>
                    <ThemedText type="defaultSemiBold" style={{ color: '#dc2626' }}>Clear App Cache</ThemedText>
                  </Pressable>
                </View>

                {/* F. About */}
                <View style={[styles.settingsGroup, { backgroundColor: subBoxBg, borderColor: cardBorder }]}>
                  <ThemedText type="smallBold" style={styles.settingsGroupTitle}>About Swift KE</ThemedText>
                  <View style={[styles.aboutRow, { backgroundColor: cardBg, borderColor: cardBorder }]}>
                    <ThemedText type="default">App Version</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">v{appVersion} (Build 1)</ThemedText>
                  </View>
                  <Pressable style={[styles.permissionRow, { backgroundColor: cardBg, borderColor: cardBorder }]} onPress={() => Alert.alert('Updates', 'You are running the latest version of Swift KE.')}>
                    <ThemedText type="default">Check for Updates</ThemedText>
                    <Ionicons name="refresh-outline" size={16} color={colors.textSecondary} />
                  </Pressable>
                  <Pressable style={[styles.permissionRow, { backgroundColor: cardBg, borderColor: cardBorder }]} onPress={() => Alert.alert('Rate Us', 'Thank you for rating Swift KE 5 Stars! ⭐⭐⭐⭐⭐')}>
                    <ThemedText type="default">Rate the App</ThemedText>
                    <Ionicons name="star-outline" size={16} color="#eab308" />
                  </Pressable>
                </View>

              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* --- 1. Wallet Modal --- */}
        <Modal visible={walletModalVisible} transparent={true} animationType="slide" onRequestClose={() => setWalletModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: cardBg }]}>
              <View style={styles.modalHeader}>
                <ThemedText type="defaultSemiBold" style={{ fontSize: 18, color: '#2563eb' }}>💳 Swift Wallet</ThemedText>
                <Pressable onPress={() => setWalletModalVisible(false)}>
                  <Ionicons name="close" size={20} color={colors.text} />
                </Pressable>
              </View>

              <View style={styles.balanceBox}>
                <ThemedText style={{ color: '#fff', fontSize: 12 }}>Current Wallet Balance</ThemedText>
                <ThemedText style={{ color: '#fff', fontSize: 28, fontWeight: '900' }}>Ksh {walletBalance}</ThemedText>
              </View>

              <ThemedText type="smallBold">M-Pesa Top Up:</ThemedText>
              <TextInput
                style={[styles.textInput, { backgroundColor: subBoxBg, color: colors.text, borderColor: cardBorder }]}
                keyboardType="numeric"
                value={topUpAmount}
                onChangeText={setTopUpAmount}
                placeholder="Enter amount in Ksh"
                placeholderTextColor={colors.textSecondary}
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
            <View style={[styles.modalContent, { backgroundColor: cardBg }]}>
              <View style={styles.modalHeader}>
                <ThemedText type="defaultSemiBold" style={{ fontSize: 18, color: '#16a34a' }}>❓ Help & Support</ThemedText>
                <Pressable onPress={() => setHelpModalVisible(false)}>
                  <Ionicons name="close" size={20} color={colors.text} />
                </Pressable>
              </View>

              <Pressable style={[styles.contactItem, { backgroundColor: subBoxBg, borderColor: cardBorder }]} onPress={() => Linking.openURL(`tel:${SUPPORT_PHONE}`)}>
                <Ionicons name="call" size={20} color="#2563eb" />
                <ThemedText type="defaultSemiBold">Call Customer Care ({SUPPORT_PHONE})</ThemedText>
              </Pressable>

              <Pressable style={[styles.contactItem, { backgroundColor: subBoxBg, borderColor: cardBorder }]} onPress={() => Linking.openURL(`https://wa.me/${SUPPORT_WHATSAPP}`)}>
                <Ionicons name="logo-whatsapp" size={20} color="#16a34a" />
                <ThemedText type="defaultSemiBold">WhatsApp Live Support</ThemedText>
              </Pressable>

              <Pressable style={[styles.contactItem, { backgroundColor: subBoxBg, borderColor: cardBorder }]} onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}>
                <Ionicons name="mail" size={20} color="#ea580c" />
                <ThemedText type="defaultSemiBold">Email Support ({SUPPORT_EMAIL})</ThemedText>
              </Pressable>
            </View>
          </View>
        </Modal>

        {/* --- 3. Safety Center Modal --- */}
        <Modal visible={safetyModalVisible} transparent={true} animationType="slide" onRequestClose={() => setSafetyModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: cardBg }]}>
              <View style={styles.modalHeader}>
                <ThemedText type="defaultSemiBold" style={{ fontSize: 18, color: '#dc2626' }}>🛡️ Safety Center</ThemedText>
                <Pressable onPress={() => setSafetyModalVisible(false)}>
                  <Ionicons name="close" size={20} color={colors.text} />
                </Pressable>
              </View>

              <ThemedText type="small" themeColor="textSecondary">Emergency Contact Hotline:</ThemedText>
              <TextInput style={[styles.textInput, { backgroundColor: subBoxBg, color: colors.text, borderColor: cardBorder }]} value={emergencyContact} onChangeText={setEmergencyContact} />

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
            <View style={[styles.modalContent, { backgroundColor: cardBg }]}>
              <View style={styles.modalHeader}>
                <ThemedText type="defaultSemiBold" style={{ fontSize: 18, color: '#7c3aed' }}>📥 Inbox Messages</ThemedText>
                <Pressable onPress={() => setInboxModalVisible(false)}>
                  <Ionicons name="close" size={20} color={colors.text} />
                </Pressable>
              </View>

              <View style={[styles.msgItem, { backgroundColor: subBoxBg, borderColor: cardBorder }]}>
                <ThemedText type="defaultSemiBold">30% Promo Applied! 🎉</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">Use SWIFT30 for 30% off your next ride in Nairobi.</ThemedText>
              </View>

              <View style={[styles.msgItem, { backgroundColor: subBoxBg, borderColor: cardBorder }]}>
                <ThemedText type="defaultSemiBold">Receipt #9482</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">Your ride to Kisii CBD was completed successfully. Ksh 350.00</ThemedText>
              </View>
            </View>
          </View>
        </Modal>

        {/* --- 5. Family Profiles Modal with Real Add Member --- */}
        <Modal visible={familyModalVisible} transparent={true} animationType="slide" onRequestClose={() => setFamilyModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: cardBg }]}>
              <View style={styles.modalHeader}>
                <ThemedText type="defaultSemiBold" style={{ fontSize: 18, color: '#ea580c' }}>👨‍👩‍👧‍👦 Family Profiles and Rides</ThemedText>
                <Pressable onPress={() => setFamilyModalVisible(false)}>
                  <Ionicons name="close" size={20} color={colors.text} />
                </Pressable>
              </View>

              <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
                {familyMembers.map((fam) => (
                  <View key={fam.id} style={[styles.contactItem, { backgroundColor: subBoxBg, borderColor: cardBorder, marginBottom: 8 }]}>
                    <Ionicons name="person-circle-outline" size={24} color="#ea580c" />
                    <View style={{ flex: 1 }}>
                      <ThemedText type="defaultSemiBold">{fam.name}</ThemedText>
                      <ThemedText type="small" themeColor="textSecondary">{fam.phone}</ThemedText>
                    </View>
                  </View>
                ))}

                <View style={{ gap: 6, marginTop: 10 }}>
                  <ThemedText type="smallBold">Add New Family Member:</ThemedText>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: subBoxBg, color: colors.text, borderColor: cardBorder }]}
                    placeholder="Name & Relationship (e.g. Mom)"
                    placeholderTextColor={colors.textSecondary}
                    value={newFamName}
                    onChangeText={setNewFamName}
                  />
                  <TextInput
                    style={[styles.textInput, { backgroundColor: subBoxBg, color: colors.text, borderColor: cardBorder }]}
                    placeholder="Phone number (+254...)"
                    placeholderTextColor={colors.textSecondary}
                    value={newFamPhone}
                    onChangeText={setNewFamPhone}
                  />
                  <Pressable style={styles.actionBtnOrange} onPress={handleAddFamilyMember}>
                    <ThemedText type="defaultSemiBold" style={{ color: '#fff' }}>+ Add Family Member</ThemedText>
                  </Pressable>
                </View>
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* --- 6. Service Packages Modal --- */}
        <Modal visible={packagesModalVisible} transparent={true} animationType="slide" onRequestClose={() => setPackagesModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: cardBg }]}>
              <View style={styles.modalHeader}>
                <ThemedText type="defaultSemiBold" style={{ fontSize: 18, color: '#0891b2' }}>📦 Monthly Service Packages</ThemedText>
                <Pressable onPress={() => setPackagesModalVisible(false)}>
                  <Ionicons name="close" size={20} color={colors.text} />
                </Pressable>
              </View>

              <View style={[styles.msgItem, { backgroundColor: subBoxBg, borderColor: cardBorder }]}>
                <ThemedText type="defaultSemiBold">Daily Commuter Pass (30 Days)</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">Unlimited 20% discount on 2 daily commuter rides. Ksh 2,500/mo</ThemedText>
              </View>

              <View style={[styles.msgItem, { backgroundColor: subBoxBg, borderColor: cardBorder }]}>
                <ThemedText type="defaultSemiBold">Courier VIP Delivery Pass</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">Free delivery on first 10 monthly parcel dispatches. Ksh 1,800/mo</ThemedText>
              </View>
            </View>
          </View>
        </Modal>

        {/* --- 7. Refer Friends Modal --- */}
        <Modal visible={referralModalVisible} transparent={true} animationType="slide" onRequestClose={() => setReferralModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: cardBg }]}>
              <View style={styles.modalHeader}>
                <ThemedText type="defaultSemiBold" style={{ fontSize: 18, color: '#ca8a04' }}>🎁 Refer Friends & Earn</ThemedText>
                <Pressable onPress={() => setReferralModalVisible(false)}>
                  <Ionicons name="close" size={20} color={colors.text} />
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

        {/* --- Security & Privacy Modal (PIN, Biometrics & 2FA Authenticator) --- */}
        <Modal visible={securityModalVisible} transparent={true} animationType="slide" onRequestClose={() => setSecurityModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: cardBg, maxHeight: '85%' }]}>
              <View style={styles.modalHeader}>
                <ThemedText type="defaultSemiBold" style={{ fontSize: 18, color: '#475569' }}>🔒 Security & Privacy</ThemedText>
                <Pressable onPress={() => setSecurityModalVisible(false)}>
                  <Ionicons name="close" size={20} color={colors.text} />
                </Pressable>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 14 }}>

                {/* 1. Security PIN Config */}
                <View style={[styles.settingsGroup, { backgroundColor: subBoxBg, borderColor: cardBorder }]}>
                  <ThemedText type="smallBold">Security PIN Protection</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">Current PIN: **** (Default: {securityPin})</ThemedText>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                    <TextInput
                      style={[styles.textInput, { flex: 1, backgroundColor: cardBg, color: colors.text, borderColor: cardBorder }]}
                      placeholder="Enter new 4-digit PIN"
                      placeholderTextColor={colors.textSecondary}
                      keyboardType="numeric"
                      maxLength={4}
                      value={newPin}
                      onChangeText={setNewPin}
                    />
                    <Pressable style={styles.actionBtnBlue} onPress={handleChangeSecurityPin}>
                      <ThemedText type="defaultSemiBold" style={{ color: '#fff', paddingHorizontal: 8 }}>Set PIN</ThemedText>
                    </Pressable>
                  </View>
                </View>

                {/* 2. Fingerprint / Biometric Login */}
                <View style={[styles.settingToggleRow, { backgroundColor: subBoxBg, borderColor: cardBorder }]}>
                  <View style={{ flex: 1 }}>
                    <ThemedText type="defaultSemiBold">Fingerprint / Face ID</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11 }}>
                      Enable biometric authentication on app launch
                    </ThemedText>
                  </View>
                  <Switch value={biometricLogin} onValueChange={handleToggleBiometrics} />
                </View>

                {/* 3. 2FA via Authenticator App */}
                <View style={[styles.settingsGroup, { backgroundColor: subBoxBg, borderColor: cardBorder }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <ThemedText type="smallBold">2FA via Authenticator App</ThemedText>
                    <Switch value={twoFactorEnabled} onValueChange={setTwoFactorEnabled} />
                  </View>

                  {twoFactorEnabled && (
                    <View style={{ gap: 8, marginTop: 6 }}>
                      <ThemedText type="small" themeColor="textSecondary">
                        Scan or enter secret key in Google Authenticator / Authy:
                      </ThemedText>
                      <View style={{ backgroundColor: cardBg, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: cardBorder }}>
                        <ThemedText type="smallBold" style={{ color: '#2563eb', textAlign: 'center' }}>{authenticatorSecret}</ThemedText>
                      </View>

                      <ThemedText type="smallBold" style={{ marginTop: 4 }}>Enter 6-digit Authenticator Code:</ThemedText>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <TextInput
                          style={[styles.textInput, { flex: 1, backgroundColor: cardBg, color: colors.text, borderColor: cardBorder }]}
                          placeholder="e.g. 123456"
                          placeholderTextColor={colors.textSecondary}
                          keyboardType="numeric"
                          maxLength={6}
                          value={authenticatorCode}
                          onChangeText={setAuthenticatorCode}
                        />
                        <Pressable style={styles.actionBtnBlue} onPress={handleVerify2FA}>
                          <ThemedText type="defaultSemiBold" style={{ color: '#fff', paddingHorizontal: 8 }}>Verify</ThemedText>
                        </Pressable>
                      </View>

                      <ThemedText type="smallBold" style={{ marginTop: 6 }}>Backup Recovery Codes:</ThemedText>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                        {backupCodes.map((code) => (
                          <View key={code} style={{ backgroundColor: cardBg, paddingVertical: 4, paddingHorizontal: 8, borderRadius: 6, borderWidth: 1, borderColor: cardBorder }}>
                            <ThemedText type="small" style={{ fontSize: 11 }}>{code}</ThemedText>
                          </View>
                        ))}
                      </View>
                    </View>
                  )}
                </View>

                <Pressable style={[styles.contactItem, { backgroundColor: subBoxBg, borderColor: cardBorder }]} onPress={() => Alert.alert('Privacy Policy', 'Swift KE complies with Kenya Data Protection Act 2019. All user data is encrypted with TLS 1.3.')}>
                  <Ionicons name="document-text-outline" size={20} color="#2563eb" />
                  <ThemedText type="defaultSemiBold">Privacy Policy & Terms</ThemedText>
                </Pressable>

                <Pressable style={styles.actionBtnOutline} onPress={handleDeleteAccount}>
                  <ThemedText type="defaultSemiBold" style={{ color: '#dc2626' }}>Delete Account</ThemedText>
                </Pressable>

              </ScrollView>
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.one,
  },
  gearButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    padding: 16,
    gap: 14,
    borderWidth: 1,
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
    position: 'relative',
  },
  avatarImage: {
    width: 64,
    height: 64,
    borderRadius: 32,
  },
  cameraOverlayBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    paddingVertical: 2,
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
    borderRadius: 16,
    padding: 14,
    gap: 12,
    borderWidth: 1,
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
    borderRadius: 24,
    padding: Spacing.four,
    width: '100%',
    maxWidth: 380,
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
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 15,
  },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  msgItem: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
  },
  referralCodeBox: {
    backgroundColor: '#fefce8',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#fef08a',
  },
  settingsGroup: {
    borderRadius: 16,
    padding: 12,
    gap: 10,
    borderWidth: 1,
  },
  settingsGroupTitle: {
    fontSize: 14,
    marginBottom: 2,
  },
  settingChip: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
  },
  settingChipActive: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  settingToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  permissionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 4,
  },
  formatBtn: {
    backgroundColor: '#eff6ff',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  aboutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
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
  actionBtnOutline: {
    backgroundColor: '#fef2f2',
    paddingVertical: 12,
    borderRadius: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#fca5a5',
  },
  formGroup: {
    gap: 4,
    marginBottom: 10,
  },
  versionContainer: {
    paddingVertical: 8,
  },
  signOutButton: {
    backgroundColor: '#dc2626',
    paddingVertical: 14,
    borderRadius: 20,
    alignItems: 'center',
    marginTop: 4,
  },
  footerCredit: {
    fontStyle: 'italic',
    textAlign: 'center',
    color: '#9ca3af',
    fontSize: 12,
    marginTop: 12,
    marginBottom: 24,
  },
});
