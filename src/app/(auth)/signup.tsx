import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert, ScrollView, StyleSheet, ImageBackground, Pressable, Modal } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { Ionicons } from '@expo/vector-icons';

export const COUNTRY_CODES = [
  { name: 'Kenya', code: '+254', flag: '🇰🇪' },
  { name: 'Uganda', code: '+256', flag: '🇺🇬' },
  { name: 'Tanzania', code: '+255', flag: '🇹🇿' },
  { name: 'Rwanda', code: '+250', flag: '🇷🇼' },
  { name: 'Nigeria', code: '+234', flag: '🇳🇬' },
  { name: 'South Africa', code: '+27', flag: '🇿🇦' },
  { name: 'Ghana', code: '+233', flag: '🇬🇭' },
  { name: 'United States', code: '+1', flag: '🇺🇸' },
  { name: 'China', code: '+86', flag: '🇨🇳' },
  { name: 'Japan', code: '+81', flag: '🇯🇵' },
  { name: 'India', code: '+91', flag: '🇮🇳' },
  { name: 'Thailand', code: '+66', flag: '🇹🇭' },
  { name: 'Turkey', code: '+90', flag: '🇹🇷' },
  { name: 'Germany', code: '+49', flag: '🇩🇪' },
  { name: 'Russia', code: '+7', flag: '🇷🇺' },
  { name: 'North Korea', code: '+850', flag: '🇰🇵' },
  { name: 'Ethiopia', code: '+251', flag: '🇪🇹' },
  { name: 'Egypt', code: '+20', flag: '🇪🇬' },
  { name: 'Somalia', code: '+252', flag: '🇸🇴' },
  { name: 'Sudan', code: '+249', flag: '🇸🇩' },
  { name: 'Cameroon', code: '+237', flag: '🇨🇲' },
  { name: 'Zambia', code: '+260', flag: '🇿🇲' },
  { name: 'Zimbabwe', code: '+263', flag: '🇿🇼' },
];

export default function SignupScreen() {
  const { signUp } = useAuth();
  const router = useRouter();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [selectedCountry, setSelectedCountry] = useState(COUNTRY_CODES[0]); // Default Kenya +254
  const [localPhone, setLocalPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [countryModalVisible, setCountryModalVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [busy, setBusy] = useState(false);

  // Password strength calculation
  const getPasswordStrength = (pass: string) => {
    if (!pass) return { label: '', color: '#d1d5db', percent: '0%' };
    let score = 0;
    if (pass.length >= 6) score++;
    if (pass.length >= 10) score++;
    if (/[A-Z]/.test(pass)) score++;
    if (/[0-9]/.test(pass)) score++;
    if (/[^A-Za-z0-9]/.test(pass)) score++;

    if (score <= 2) return { label: 'Weak 🔴', color: '#dc2626', percent: '33%' };
    if (score <= 4) return { label: 'Medium 🟡', color: '#eab308', percent: '66%' };
    return { label: 'Strong 🟢', color: '#16a34a', percent: '100%' };
  };

  const strength = getPasswordStrength(password);
  const passwordsMatch = password.length > 0 && confirmPassword.length > 0 && password === confirmPassword;

  const filteredCountries = COUNTRY_CODES.filter(c =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.code.includes(searchQuery)
  );

  const onSignup = async () => {
    if (!fullName.trim() || !email.trim() || !localPhone.trim() || !password || !confirmPassword) {
      return Alert.alert('Missing Fields', 'Please fill in all required fields.');
    }
    if (password.length < 6) {
      return Alert.alert('Weak Password', 'Password must be at least 6 characters long.');
    }
    if (password !== confirmPassword) {
      return Alert.alert('Password Mismatch', 'Passwords do not match. Please check and re-enter.');
    }

    const fullPhoneNumber = `${selectedCountry.code} ${localPhone.trim()}`;

    setBusy(true);
    const { error } = await signUp(email.trim(), password, fullName.trim(), fullPhoneNumber);
    setBusy(false);

    if (error) return Alert.alert('Signup Failed', error.message);

    Alert.alert(
      'Account Created Successfully! 🎉',
      'Your Swift Customer account is ready. Please sign in.',
      [{ text: 'Sign In', onPress: () => router.replace('/(auth)/login') }]
    );
  };

  return (
    <ImageBackground
      source={require('@/assets/images/back.png')}
      style={styles.backgroundImage}
      resizeMode="cover">
      <View style={styles.darkOverlay}>
        <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={true}>
          <View style={[styles.card, { backgroundColor: 'rgba(17, 24, 39, 0.92)', borderColor: 'rgba(255, 255, 255, 0.15)' }]}>
            <View style={styles.headerBox}>
              <View style={styles.logoBadge}>
                <Ionicons name="person-add" size={26} color="#16a34a" />
              </View>
              <Text style={[styles.title, { color: '#ffffff' }]}>Swift Customer</Text>
              <Text style={[styles.subtitle, { color: '#9ca3af' }]}>Create a new customer account</Text>
            </View>

            {/* Full Name */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Customer Name</Text>
              <TextInput
                placeholder="Full Name"
                placeholderTextColor="#9ca3af"
                value={fullName}
                onChangeText={setFullName}
                autoComplete="name"
                importantForAutofill="yes"
                style={styles.input}
              />
            </View>

            {/* Email Address */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Email Address</Text>
              <TextInput
                placeholder="name@example.com"
                placeholderTextColor="#9ca3af"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="username"
                importantForAutofill="yes"
                style={styles.input}
              />
            </View>

            {/* Contact / Phone with Country Code Dropdown */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Contact (Phone Number)</Text>
              <View style={styles.phoneRow}>
                <Pressable style={styles.countryCodeBtn} onPress={() => setCountryModalVisible(true)}>
                  <Text style={styles.countryCodeText}>{selectedCountry.flag} {selectedCountry.code}</Text>
                  <Ionicons name="chevron-down" size={14} color="#9ca3af" />
                </Pressable>
                <TextInput
                  placeholder="712 345 678"
                  placeholderTextColor="#9ca3af"
                  value={localPhone}
                  onChangeText={setLocalPhone}
                  keyboardType="phone-pad"
                  autoComplete="tel"
                  importantForAutofill="yes"
                  style={[styles.input, { flex: 1, marginBottom: 0 }]}
                />
              </View>
            </View>

            {/* Password with Strength & Reveal */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Strong Password</Text>
              <View style={styles.passwordContainer}>
                <TextInput
                  placeholder="At least 6 characters"
                  placeholderTextColor="#9ca3af"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoComplete="new-password"
                  importantForAutofill="yes"
                  style={[styles.input, { flex: 1, marginBottom: 0, borderWidth: 0 }]}
                />
                <Pressable onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
                  <Ionicons name={showPassword ? 'eye-off' : 'eye'} size={20} color="#9ca3af" />
                </Pressable>
              </View>
              {password.length > 0 && (
                <View style={styles.strengthBox}>
                  <Text style={[styles.strengthText, { color: strength.color }]}>Strength: {strength.label}</Text>
                  <View style={styles.strengthBarBg}>
                    <View style={[styles.strengthBarFill, { width: strength.percent as any, backgroundColor: strength.color }]} />
                  </View>
                </View>
              )}
            </View>

            {/* Confirm Password with Reveal & Match Checker */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Confirm Password</Text>
              <View style={styles.passwordContainer}>
                <TextInput
                  placeholder="Re-enter password"
                  placeholderTextColor="#9ca3af"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry={!showConfirmPassword}
                  autoComplete="new-password"
                  importantForAutofill="yes"
                  style={[styles.input, { flex: 1, marginBottom: 0, borderWidth: 0 }]}
                />
                <Pressable onPress={() => setShowConfirmPassword(!showConfirmPassword)} style={styles.eyeBtn}>
                  <Ionicons name={showConfirmPassword ? 'eye-off' : 'eye'} size={20} color="#9ca3af" />
                </Pressable>
              </View>
              {confirmPassword.length > 0 && (
                <Text style={[styles.matchText, { color: passwordsMatch ? '#16a34a' : '#dc2626' }]}>
                  {passwordsMatch ? 'Passwords match ✅' : 'Passwords do not match ❌'}
                </Text>
              )}
            </View>

            <TouchableOpacity
              onPress={onSignup}
              disabled={busy}
              style={styles.primaryButton}
            >
              <Text style={styles.primaryButtonText}>{busy ? 'Creating Account...' : 'Sign Up'}</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => router.replace('/(auth)/login')} style={styles.linkContainer}>
              <Text style={{ color: '#38bdf8', fontWeight: '600' }}>Already have an account? Sign in</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>

        {/* Country Code Selection Modal */}
        <Modal visible={countryModalVisible} transparent={true} animationType="slide" onRequestClose={() => setCountryModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: '#111827', borderColor: '#374151' }]}>
              <View style={styles.modalHeader}>
                <Text style={[styles.title, { fontSize: 18, color: '#fff' }]}>Select Country Code</Text>
                <Pressable onPress={() => setCountryModalVisible(false)}>
                  <Ionicons name="close" size={20} color="#fff" />
                </Pressable>
              </View>

              <TextInput
                placeholder="Search country or code (+254)..."
                placeholderTextColor="#9ca3af"
                value={searchQuery}
                onChangeText={setSearchQuery}
                style={[styles.input, { marginBottom: 12 }]}
              />

              <ScrollView style={{ maxHeight: 300 }} showsVerticalScrollIndicator={false}>
                {filteredCountries.map((c) => (
                  <Pressable
                    key={c.code + c.name}
                    style={styles.countryItem}
                    onPress={() => {
                      setSelectedCountry(c);
                      setCountryModalVisible(false);
                      setSearchQuery('');
                    }}>
                    <Text style={{ fontSize: 16, color: '#fff' }}>{c.flag} {c.name}</Text>
                    <Text style={{ fontSize: 14, color: '#38bdf8', fontWeight: 'bold' }}>{c.code}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  backgroundImage: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  darkOverlay: {
    flex: 1,
    backgroundColor: 'rgba(3, 7, 18, 0.75)',
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  headerBox: {
    alignItems: 'center',
    marginBottom: 16,
  },
  logoBadge: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#052e16',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#16a34a',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 13,
    textAlign: 'center',
  },
  inputGroup: {
    marginBottom: 12,
    gap: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#e2e8f0',
    marginLeft: 4,
  },
  input: {
    backgroundColor: 'rgba(31, 41, 55, 0.8)',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 15,
    color: '#ffffff',
  },
  phoneRow: {
    flexDirection: 'row',
    gap: 8,
  },
  countryCodeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(31, 41, 55, 0.8)',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 48,
    gap: 6,
  },
  countryCodeText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(31, 41, 55, 0.8)',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 14,
    height: 48,
    overflow: 'hidden',
  },
  eyeBtn: {
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  strengthBox: {
    marginTop: 4,
    gap: 4,
  },
  strengthText: {
    fontSize: 11,
    fontWeight: '700',
    marginLeft: 4,
  },
  strengthBarBg: {
    height: 4,
    backgroundColor: '#374151',
    borderRadius: 2,
    overflow: 'hidden',
    marginLeft: 4,
  },
  strengthBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  matchText: {
    fontSize: 11,
    fontWeight: '700',
    marginLeft: 4,
    marginTop: 2,
  },
  primaryButton: {
    backgroundColor: '#16A34A',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 10,
  },
  primaryButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  linkContainer: {
    marginTop: 18,
    alignItems: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  countryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#1f2937',
  },
});
