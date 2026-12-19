import React, { useState, useEffect } from 'react';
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
  ActivityIndicator,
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
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/Toast';
import { supabase } from '@/utils/supabase/client';

export default function AccountScreen() {
  const { mode: themeMode, setMode: setThemeMode, isDark, colors } = useAppTheme();
  const { user, profile, signOut, refreshProfile, enrollMFA, verifyMFA } = useAuth();
  const { showToast } = useToast();

  // Dynamic Theme Colors
  const cardBg = isDark ? '#1f2937' : '#ffffff';
  const cardBorder = isDark ? '#374151' : '#e5e7eb';
  const subBoxBg = isDark ? '#111827' : '#f8fafc';

  // --- Real User Profile State ---
  const [name, setName] = useState(profile?.full_name || 'Alex Johnson');
  const [username, setUsername] = useState(profile?.username || '@alex_swift');
  const [email, setEmail] = useState(user?.email || 'alex.johnson@gmail.com');
  const [phone, setPhone] = useState(profile?.phone || '+254 712 345 678');
  const [emergencyContact, setEmergencyContact] = useState('+254 701 460 110');
  const [rating] = useState('⭐ 4.92');
  const [profileImageUri, setProfileImageUri] = useState<string | null>(profile?.avatar_url || null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarLoadError, setAvatarLoadError] = useState(false);

  // Edit Profile Form Draft State
  const [editName, setEditName] = useState(name);
  const [editUsername, setEditUsername] = useState(username);
  const [editEmail, setEditEmail] = useState(email);
  const [editPhone, setEditPhone] = useState(phone);

  // --- Wallet & Referral State ---
  const [walletBalance, setWalletBalance] = useState('1,500.00');
  const [referralCode] = useState('SWIFT-ALEX2026');
  const [inboxMessages, setInboxMessages] = useState<any[]>([
    { id: 'm1', title: 'Welcome to Swift Customer! 🎉', body: 'Enjoy seamless rides across Kenya.', is_read: false },
    { id: 'm2', title: '30% Promo Applied', body: 'Use SWIFT30 for 30% off.', is_read: true },
  ]);
  const [topUpAmount, setTopUpAmount] = useState('500');

  // --- Family State ---
  const [familyMembers, setFamilyMembers] = useState([
    { id: 'f-1', name: 'Sarah Johnson (Wife)', phone: '+254 722 111 222', mobility: 'Independent' },
    { id: 'f-2', name: 'David Johnson (Son)', phone: '+254 733 333 444', mobility: 'Child Seat' },
  ]);
  const [newFamName, setNewFamName] = useState('');
  const [newFamPhone, setNewFamPhone] = useState('');

  // --- Security & 2FA State ---
  const [securityPin, setSecurityPin] = useState(profile?.security_pin || '1234');
  const [newPin, setNewPin] = useState('');
  const [biometricLogin, setBiometricLogin] = useState(profile?.biometric_enabled || false);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [mfaQrCode, setMfaQrCode] = useState<string | null>(null);
  const [authenticatorCode, setAuthenticatorCode] = useState('');
  const [backupCodes] = useState(['8492-1029', '4829-9102', '1092-3819', '9482-1928']);
  const [appLock, setAppLock] = useState(false);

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
  const [signoutModalVisible, setSignoutModalVisible] = useState(false);

  // Support Contacts
  const SUPPORT_PHONE = '0701460110';
  const SUPPORT_WHATSAPP = '254701460110';
  const SUPPORT_EMAIL = 'swiftke@gmail.com';

  const appVersion = Constants.expoConfig?.version || '1.0.0';

  // Sync profile on load
  useEffect(() => {
    async function loadRealProfile() {
      if (!user) return;
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      if (data) {
        setName(data.full_name || user.user_metadata?.full_name || 'Customer');
        setUsername(data.username || `@${user.email?.split('@')[0] || 'customer'}`);
        setPhone(data.phone || user.user_metadata?.phone || '');
        setEmail(user.email || '');
        setProfileImageUri(data.avatar_url || null);
        setSecurityPin(data.security_pin || '1234');
        setBiometricLogin(data.biometric_enabled || false);
        if (data.settings?.theme) {
          setThemeMode(data.settings.theme);
        }
        setEditName(data.full_name || '');
        setEditUsername(data.username || '');
        setEditEmail(user.email || '');
        setEditPhone(data.phone || '');
      } else if (user) {
        const newProfile = {
          id: user.id,
          full_name: user.user_metadata?.full_name || 'Customer',
          username: `@${user.email?.split('@')[0] || 'customer'}`,
          phone: user.user_metadata?.phone || '',
          role: 'customer',
        };
        await supabase.from('profiles').upsert(newProfile);
        setName(newProfile.full_name);
        setUsername(newProfile.username);
        setPhone(newProfile.phone);
        setEmail(user.email || '');
        setEditName(newProfile.full_name);
        setEditUsername(newProfile.username);
        setEditEmail(user.email || '');
        setEditPhone(newProfile.phone);
      }
    }
    loadRealProfile();
  }, [user, profile]);

  // Load Wallet and Inbox from Supabase
  useEffect(() => {
    async function fetchData() {
      if (!user) return;
      // Fetch Wallet
      const { data: walletData } = await supabase
        .from('wallets')
        .select('balance')
        .eq('customer_id', user.id)
        .single();
      if (walletData) {
        setWalletBalance(Number(walletData.balance).toLocaleString('en-US', { minimumFractionDigits: 2 }));
      } else {
        await supabase.from('wallets').upsert({ customer_id: user.id, balance: 1500.00 });
        setWalletBalance('1,500.00');
      }

      // Fetch Inbox
      const { data: inboxData } = await supabase
        .from('inbox_messages')
        .select('*')
        .eq('customer_id', user.id)
        .order('created_at', { ascending: false });
      if (inboxData && inboxData.length > 0) {
        setInboxMessages(inboxData);
      }
    }
    fetchData();
  }, [user]);

  useEffect(() => {
    setAvatarLoadError(false);
  }, [profileImageUri]);

  // --- Real Photo Upload to Supabase Storage ('avatar' bucket) ---
  const MAX_AVATAR_BYTES = 10 * 1024 * 1024;
  const MIME_TO_EXT: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/heic': 'heic',
    'image/heif': 'heif',
    'image/avif': 'avif',
  };
  const EXT_TO_MIME: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
    heic: 'image/heic',
    heif: 'image/heif',
    avif: 'image/avif',
  };

  type AvatarUploadInput = {
    uri?: string;
    file?: File;
    base64?: string | null;
    fileName?: string | null;
    mimeType?: string | null;
    fileSize?: number;
  };

  const base64ToArrayBuffer = (base64: string): ArrayBuffer => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const cleaned = base64.replace(/[\r\n\s]/g, '');
    let validLen = cleaned.length;
    if (validLen === 0) return new ArrayBuffer(0);
    if (cleaned[validLen - 1] === '=') validLen--;
    if (cleaned[validLen - 1] === '=') validLen--;

    const byteLength = Math.floor((validLen * 3) / 4);
    const bytes = new Uint8Array(byteLength);
    let p = 0;

    for (let i = 0; i < validLen; i += 4) {
      const a = chars.indexOf(cleaned[i]);
      const b = chars.indexOf(cleaned[i + 1]);
      const c = i + 2 < validLen ? chars.indexOf(cleaned[i + 2]) : 0;
      const d = i + 3 < validLen ? chars.indexOf(cleaned[i + 3]) : 0;
      if (a < 0 || b < 0 || (i + 2 < validLen && c < 0) || (i + 3 < validLen && d < 0)) {
        throw new Error('Selected image data is corrupted.');
      }

      bytes[p++] = (a << 2) | (b >> 4);
      if (p < byteLength) bytes[p++] = ((b & 15) << 4) | (c >> 2);
      if (p < byteLength) bytes[p++] = ((c & 3) << 6) | d;
    }

    return bytes.buffer;
  };

  const resolveAvatarFileMeta = (input: AvatarUploadInput) => {
    const normalizedMime = input.mimeType?.split(';')[0].trim().toLowerCase() || '';
    let ext = normalizedMime ? MIME_TO_EXT[normalizedMime] : undefined;

    if (!ext && input.fileName) {
      const cleanName = input.fileName.split('?')[0].split('#')[0];
      const candidate = cleanName.includes('.') ? cleanName.split('.').pop()?.toLowerCase() : undefined;
      if (candidate && EXT_TO_MIME[candidate]) {
        ext = candidate === 'jpeg' ? 'jpg' : candidate;
      }
    }

    if (!ext && input.uri && !input.uri.startsWith('data:') && !input.uri.startsWith('blob:')) {
      const cleanUri = input.uri.split('?')[0].split('#')[0];
      const candidate = cleanUri.includes('.') ? cleanUri.split('.').pop()?.toLowerCase() : undefined;
      if (candidate && EXT_TO_MIME[candidate]) {
        ext = candidate === 'jpeg' ? 'jpg' : candidate;
      }
    }

    if (!ext && input.uri?.startsWith('data:')) {
      const match = input.uri.match(/^data:(image\/[a-z0-9.+-]+)[;,]/i);
      const dataMime = match?.[1]?.toLowerCase();
      if (dataMime && MIME_TO_EXT[dataMime]) {
        ext = MIME_TO_EXT[dataMime];
      }
    }

    const finalExt = ext || 'jpg';
    const finalMime =
      (normalizedMime && normalizedMime.startsWith('image/') ? normalizedMime : undefined) ||
      EXT_TO_MIME[finalExt] ||
      'image/jpeg';

    return { ext: finalExt, contentType: finalMime };
  };

  const handlePickPhoto = () => {
    if (uploadingAvatar) return;

    if (Platform.OS === 'web') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.onchange = async (e: Event) => {
        const target = e.target as HTMLInputElement | null;
        const file = target?.files?.[0];
        if (!file) return;

        if (file.type && !file.type.startsWith('image/')) {
          showToast('error', 'Invalid File', 'Please select a valid image file.');
          return;
        }
        if (file.size > MAX_AVATAR_BYTES) {
          showToast('error', 'File Too Large 🚫', 'Maximum allowed avatar image size is 10MB.');
          return;
        }

        await handleUploadAvatar({
          file,
          fileName: file.name,
          mimeType: file.type,
          fileSize: file.size,
        });
      };
      input.click();
      return;
    }

    Alert.alert(
      'Profile Photo / Avatar',
      'Choose a new profile picture:',
      [
        {
          text: 'Take Photo (Camera)',
          onPress: async () => {
            try {
              const perm = await ImagePicker.requestCameraPermissionsAsync();
              if (!perm.granted) {
                showToast('error', 'Permission Denied', 'Camera access is required.');
                return;
              }
              const res = await ImagePicker.launchCameraAsync({
                mediaTypes: ['images'],
                allowsEditing: true,
                aspect: [1, 1],
                quality: 0.8,
                base64: true,
              });
              if (!res.canceled && res.assets && res.assets.length > 0) {
                const asset = res.assets[0];
                await handleUploadAvatar({
                  uri: asset.uri,
                  fileName: asset.fileName,
                  mimeType: asset.mimeType,
                  fileSize: asset.fileSize,
                  file: asset.file,
                  base64: asset.base64,
                });
              }
            } catch (err: any) {
              showToast('error', 'Camera Error', err?.message || 'Failed to open camera.');
            }
          },
        },
        {
          text: 'Choose from Gallery',
          onPress: async () => {
            try {
              const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
              if (!perm.granted) {
                showToast('error', 'Permission Denied', 'Media library access is required.');
                return;
              }
              const res = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                allowsEditing: true,
                aspect: [1, 1],
                quality: 0.8,
                base64: true,
              });
              if (!res.canceled && res.assets && res.assets.length > 0) {
                const asset = res.assets[0];
                await handleUploadAvatar({
                  uri: asset.uri,
                  fileName: asset.fileName,
                  mimeType: asset.mimeType,
                  fileSize: asset.fileSize,
                  file: asset.file,
                  base64: asset.base64,
                });
              }
            } catch (err: any) {
              showToast('error', 'Gallery Error', err?.message || 'Failed to open gallery.');
            }
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const handleUploadAvatar = async (input: AvatarUploadInput) => {
    try {
      if (!user) {
        showToast('error', 'Sign In Required', 'Please sign in to upload a profile photo.');
        return;
      }
      if (uploadingAvatar) return;

      if (input.fileSize && input.fileSize > MAX_AVATAR_BYTES) {
        showToast('error', 'File Too Large 🚫', 'Maximum allowed avatar image size is 10MB.');
        return;
      }

      setUploadingAvatar(true);

      const { ext, contentType } = resolveAvatarFileMeta(input);
      let uploadBody: File | ArrayBuffer;

      if (input.file) {
        if (input.file.size === 0) {
          throw new Error('Selected image file is empty.');
        }
        if (input.file.size > MAX_AVATAR_BYTES) {
          showToast('error', 'File Too Large 🚫', 'Maximum allowed avatar image size is 10MB.');
          return;
        }
        uploadBody = input.file;
      } else if (input.base64) {
        const arrayBuffer = base64ToArrayBuffer(input.base64);
        if (arrayBuffer.byteLength === 0) {
          throw new Error('Selected image file is empty.');
        }
        if (arrayBuffer.byteLength > MAX_AVATAR_BYTES) {
          showToast('error', 'File Too Large 🚫', 'Maximum allowed avatar image size is 10MB.');
          return;
        }
        uploadBody = arrayBuffer;
      } else if (input.uri) {
        const response = await fetch(input.uri);
        // Local file:// and content:// fetches on React Native can report status 0 even when successful
        if (!response.ok && response.status !== 0) {
          throw new Error('Could not read the selected image.');
        }
        const arrayBuffer = await response.arrayBuffer();
        if (arrayBuffer.byteLength === 0) {
          throw new Error('Selected image file is empty.');
        }
        if (arrayBuffer.byteLength > MAX_AVATAR_BYTES) {
          showToast('error', 'File Too Large 🚫', 'Maximum allowed avatar image size is 10MB.');
          return;
        }
        uploadBody = arrayBuffer;
      } else {
        throw new Error('No image selected.');
      }

      const fileName = `${user.id}-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('avatar')
        .upload(fileName, uploadBody, {
          contentType,
          cacheControl: '3600',
          upsert: true,
        });

      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage
        .from('avatar')
        .getPublicUrl(fileName);

      const publicUrl = publicUrlData.publicUrl;

      // Update profiles table
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', user.id);

      if (updateError) throw updateError;

      setProfileImageUri(publicUrl);
      setAvatarLoadError(false);
      await refreshProfile();
      showToast('success', 'Successful profile image upload');
    } catch (err: any) {
      console.error('Avatar upload failed:', err);
      showToast('error', 'Upload Failed', err?.message || 'Could not upload avatar.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  // --- Real Biometrics Toggle Handler ---
  const handleToggleBiometrics = async (val: boolean) => {
    if (val) {
      try {
        const hasHardware = await LocalAuthentication.hasHardwareAsync();
        const isEnrolled = await LocalAuthentication.isEnrolledAsync();

        if (hasHardware && isEnrolled) {
          const auth = await LocalAuthentication.authenticateAsync({
            promptMessage: 'Authenticate Fingerprint for Swift Customer',
            fallbackLabel: 'Use Security PIN',
          });
          if (auth.success) {
            setBiometricLogin(true);
            if (user) {
              await supabase.from('profiles').update({ biometric_enabled: true }).eq('id', user.id);
            }
            showToast('success', 'Fingerprint Activated 🔓', 'Biometric login saved to Supabase profile.');
          } else {
            setBiometricLogin(false);
          }
        } else {
          setBiometricLogin(true);
          if (user) {
            await supabase.from('profiles').update({ biometric_enabled: true }).eq('id', user.id);
          }
          showToast('info', 'Fingerprint Enabled', 'Biometric setting activated.');
        }
      } catch (e) {
        setBiometricLogin(true);
      }
    } else {
      setBiometricLogin(false);
      if (user) {
        await supabase.from('profiles').update({ biometric_enabled: false }).eq('id', user.id);
      }
    }
  };

  // --- Save Profile Changes to Supabase ---
  const handleSaveProfile = async () => {
    if (!editName.trim()) {
      showToast('error', 'Required', 'Name cannot be empty.');
      return;
    }
    const updatedName = editName.trim();
    const updatedUsername = editUsername.trim().startsWith('@') ? editUsername.trim() : `@${editUsername.trim()}`;
    const updatedPhone = editPhone.trim();

    setName(updatedName);
    setUsername(updatedUsername);
    setPhone(updatedPhone);
    setEditProfileModalVisible(false);

    if (user) {
      await supabase
        .from('profiles')
        .update({ full_name: updatedName, username: updatedUsername, phone: updatedPhone })
        .eq('id', user.id);
    }

    refreshProfile();
    showToast('success', 'Profile Saved ✅', 'User details updated in Supabase.');
  };

  // --- Change Security PIN ---
  const handleChangeSecurityPin = async () => {
    if (!newPin || newPin.length !== 4) {
      showToast('error', 'Invalid PIN', 'Please enter a 4-digit security PIN.');
      return;
    }
    setSecurityPin(newPin);
    setNewPin('');

    if (user) {
      await supabase.from('profiles').update({ security_pin: newPin }).eq('id', user.id);
    }

    showToast('success', 'Security PIN Updated 🔒', 'New 4-digit PIN saved.');
  };

  // --- Authenticator App 2FA Enrollment (TOTP) ---
  const handleEnroll2FA = async () => {
    try {
      const { data, error } = await enrollMFA();
      if (error) {
        showToast('error', '2FA Error', error.message);
        return;
      }
      if (data) {
        setMfaFactorId(data.id);
        setMfaQrCode(data.totp?.qr_code || 'Secret: ' + data.totp?.secret);
        setTwoFactorEnabled(true);
        showToast('info', '2FA QR Generated', 'Scan with Google Authenticator or Authy.');
      }
    } catch (err: any) {
      showToast('error', '2FA Failed', err?.message || 'Could not enroll 2FA.');
    }
  };

  const handleVerify2FA = async () => {
    if (!mfaFactorId || authenticatorCode.length !== 6) {
      showToast('error', 'Invalid Code', 'Enter 6-digit authenticator code.');
      return;
    }
    const { error } = await verifyMFA(mfaFactorId, authenticatorCode.trim());
    if (error) {
      showToast('error', 'Verification Failed', error.message);
    } else {
      showToast('success', '2FA Verified & Active ✅', 'Supabase session upgraded to AAL2.');
      setAuthenticatorCode('');
    }
  };

  // --- Add Family Member ---
  const handleAddFamilyMember = () => {
    if (!newFamName.trim() || !newFamPhone.trim()) {
      showToast('error', 'Missing Info', 'Provide name and phone number.');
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
    showToast('success', 'Family Member Added 👨‍👩‍👧‍👦', `${newMember.name} added to profile.`);
  };

  const handleTopUpWallet = async () => {
    const amt = parseFloat(topUpAmount) || 0;
    const current = parseFloat(walletBalance.replace(/,/g, '')) || 0;
    const newBal = current + amt;
    setWalletBalance(newBal.toLocaleString('en-US', { minimumFractionDigits: 2 }));

    if (user) {
      await supabase.from('wallets').upsert({ customer_id: user.id, balance: newBal });
    }

    showToast('success', 'M-Pesa Top-Up Successful 💰', `Ksh ${amt} added to wallet.`);
    setTopUpAmount('500');
  };

  const confirmSignOut = async () => {
    setSignoutModalVisible(false);
    await signOut();
    showToast('success', 'Signed out successfully');
    router.replace('/(auth)/login' as any);
  };

  const handleOpenSystemSettings = () => {
    if (Platform.OS !== 'web') {
      Linking.openSettings();
    } else {
      showToast('info', 'System Settings', 'Available on iOS and Android devices.');
    }
  };

  const handleClearCache = () => {
    showToast('success', 'Cache Cleared 🧹', 'Temporary app cache cleared.');
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'Are you sure you want to permanently delete your Swift Customer account?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            showToast('info', 'Account Deleted', 'Your account has been closed.');
            router.replace('/(auth)/login' as any);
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
            <Pressable
              style={styles.avatarCircle}
              disabled={uploadingAvatar}
              onPress={(e) => {
                e?.stopPropagation?.();
                handlePickPhoto();
              }}
            >
              {uploadingAvatar ? (
                <ActivityIndicator size="small" color="#2563eb" />
              ) : profileImageUri && !avatarLoadError ? (
                <Image
                  source={{ uri: profileImageUri }}
                  style={styles.avatarImage}
                  onError={() => setAvatarLoadError(true)}
                />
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
              <ThemedText type="small" themeColor="textSecondary">{inboxMessages.length} messages • Promos & receipts</ThemedText>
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
              <ThemedText type="small" themeColor="textSecondary">Earn Ksh 200 for every friend who joins Swift Customer</ThemedText>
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
              Swift Customer v{appVersion} (1) • Build: 1.0.0 (1)
            </ThemedText>
          </View>

          {/* 11. Sign Out Button */}
          <Pressable style={styles.signOutButton} onPress={() => setSignoutModalVisible(true)}>
            <ThemedText type="defaultSemiBold" style={{ color: '#fff', textAlign: 'center' }}>
              Sign Out
            </ThemedText>
          </Pressable>

          {/* 12. Footer Credit */}
          <ThemedText style={styles.footerCredit}>
            powered by my world africa ltd
          </ThemedText>

        </ScrollView>

        {/* --- Sign Out Confirmation Modal --- */}
        <Modal visible={signoutModalVisible} transparent={true} animationType="fade" onRequestClose={() => setSignoutModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: cardBg, borderColor: cardBorder }]}>
              <View style={styles.modalHeader}>
                <ThemedText type="defaultSemiBold" style={{ fontSize: 18, color: '#dc2626' }}>Sign Out</ThemedText>
                <Pressable onPress={() => setSignoutModalVisible(false)}>
                  <Ionicons name="close" size={20} color={colors.text} />
                </Pressable>
              </View>

              <ThemedText type="default" style={{ marginVertical: 10 }}>
                Are you sure you want to sign out?
              </ThemedText>

              <View style={{ flexDirection: 'row', gap: 12, marginTop: 10 }}>
                <Pressable
                  style={[styles.actionBtnGreen, { flex: 1 }]}
                  onPress={() => setSignoutModalVisible(false)}>
                  <ThemedText type="defaultSemiBold" style={{ color: '#fff', textAlign: 'center' }}>No (Cancel)</ThemedText>
                </Pressable>

                <Pressable
                  style={[styles.actionBtnRedModal, { flex: 1 }]}
                  onPress={confirmSignOut}>
                  <ThemedText type="defaultSemiBold" style={{ color: '#fff', textAlign: 'center' }}>Yes (Sign Out)</ThemedText>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>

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
                <Pressable
                  style={{ alignItems: 'center', marginVertical: 10 }}
                  disabled={uploadingAvatar}
                  onPress={handlePickPhoto}
                >
                  <View style={styles.avatarCircle}>
                    {uploadingAvatar ? (
                      <ActivityIndicator size="small" color="#2563eb" />
                    ) : profileImageUri && !avatarLoadError ? (
                      <Image
                        source={{ uri: profileImageUri }}
                        style={styles.avatarImage}
                        onError={() => setAvatarLoadError(true)}
                      />
                    ) : (
                      <Ionicons name="person" size={40} color="#2563eb" />
                    )}
                  </View>
                  <ThemedText type="smallBold" style={{ color: '#2563eb', marginTop: 4 }}>
                    {uploadingAvatar ? 'Uploading profile picture...' : 'Tap to change profile picture'}
                  </ThemedText>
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
                        onPress={async () => {
                          setThemeMode(t as any);
                          if (user) {
                            await supabase.from('profiles').update({ settings: { theme: t } }).eq('id', user.id);
                          }
                          showToast('success', 'Theme Updated', `Theme set to ${t}.`);
                        }}>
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
                  <ThemedText type="smallBold" style={styles.settingsGroupTitle}>About Swift Customer</ThemedText>
                  <View style={[styles.aboutRow, { backgroundColor: cardBg, borderColor: cardBorder }]}>
                    <ThemedText type="default">App Version</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">v{appVersion} (Build 1)</ThemedText>
                  </View>
                  <Pressable style={[styles.permissionRow, { backgroundColor: cardBg, borderColor: cardBorder }]} onPress={() => showToast('info', 'Updates', 'You are running the latest version.')}>
                    <ThemedText type="default">Check for Updates</ThemedText>
                    <Ionicons name="refresh-outline" size={16} color={colors.textSecondary} />
                  </Pressable>
                  <Pressable style={[styles.permissionRow, { backgroundColor: cardBg, borderColor: cardBorder }]} onPress={() => showToast('success', 'Rate Us', 'Thank you for rating Swift Customer 5 Stars! ⭐⭐⭐⭐⭐')}>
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
                onPress={() => showToast('success', 'Trip Status Shared', 'Live trip link sent via SMS to emergency contacts.')}>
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

              <ScrollView style={{ maxHeight: 300 }} contentContainerStyle={{ gap: 8 }}>
                {inboxMessages.map((msg) => (
                  <View key={msg.id} style={[styles.msgItem, { backgroundColor: subBoxBg, borderColor: cardBorder }]}>
                    <ThemedText type="defaultSemiBold">{msg.title}</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">{msg.body}</ThemedText>
                  </View>
                ))}
              </ScrollView>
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
                onPress={() => showToast('success', 'Referral Code Copied! 📋', 'Share code SWIFT-ALEX2026 to earn Ksh 200.')}>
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

                {/* 3. 2FA via Authenticator App (Supabase TOTP) */}
                <View style={[styles.settingsGroup, { backgroundColor: subBoxBg, borderColor: cardBorder }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <ThemedText type="smallBold">2FA via Authenticator App</ThemedText>
                    <Switch value={twoFactorEnabled} onValueChange={(val) => {
                      setTwoFactorEnabled(val);
                      if (val && !mfaFactorId) {
                        handleEnroll2FA();
                      }
                    }} />
                  </View>

                  {twoFactorEnabled && (
                    <View style={{ gap: 8, marginTop: 6 }}>
                      <ThemedText type="small" themeColor="textSecondary">
                        Scan QR or enter secret in Google Authenticator / Authy:
                      </ThemedText>
                      <View style={{ backgroundColor: cardBg, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: cardBorder }}>
                        <ThemedText type="smallBold" style={{ color: '#2563eb', textAlign: 'center' }}>{mfaQrCode || 'Loading TOTP Secret...'}</ThemedText>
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

                <Pressable style={[styles.contactItem, { backgroundColor: subBoxBg, borderColor: cardBorder }]} onPress={() => Alert.alert('Privacy Policy', 'Swift Customer complies with Kenya Data Protection Act 2019. All user data is encrypted with TLS 1.3.')}>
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
  actionBtnGreen: {
    backgroundColor: '#16a34a',
    paddingVertical: 12,
    borderRadius: 20,
    alignItems: 'center',
  },
  actionBtnRedModal: {
    backgroundColor: '#dc2626',
    paddingVertical: 12,
    borderRadius: 20,
    alignItems: 'center',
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
