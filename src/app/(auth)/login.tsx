import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert, StyleSheet, Modal, Pressable, ImageBackground, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Linking from 'expo-linking';
import { supabase } from '@/utils/supabase/client';
import { useToast } from '@/components/Toast';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const router = useRouter();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [emailNotConfirmed, setEmailNotConfirmed] = useState(false);

  // Forgot password modal state
  const [forgotModalVisible, setForgotModalVisible] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  const openGmail = async () => {
    try {
      const gmailUrl = 'googlegmail://';
      const supported = await Linking.canOpenURL(gmailUrl);
      if (supported) {
        await Linking.openURL(gmailUrl);
      } else {
        await Linking.openURL('https://mail.google.com');
      }
    } catch (e) {
      await Linking.openURL('https://mail.google.com');
    }
  };

  const onLogin = async () => {
    if (!email || !password) {
      showToast('error', 'Missing fields', 'Enter your email and password.');
      return;
    }
    setBusy(true);
    setEmailNotConfirmed(false);
    const { error } = await signIn(email.trim(), password);
    setBusy(false);

    if (error) {
      if (error.message?.toLowerCase().includes('email not confirmed')) {
        setEmailNotConfirmed(true);
        showToast('success', 'Email verification needed', 'Please check your inbox to confirm your email.');
      } else {
        showToast('error', 'Invalid credentials', error.message || 'Email or password is incorrect.');
      }
      return;
    }

    showToast('success', 'Welcome back!', 'Login successful.');
    // Wait 1.5s to allow Google Password Manager save prompt opportunity
    await new Promise((resolve) => setTimeout(resolve, 1500));
    router.replace('/');
  };

  const handleFingerprintLogin = async () => {
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();

      if (!hasHardware || !isEnrolled) {
        showToast('error', 'Fingerprint Unavailable', 'No fingerprint hardware or enrolled fingerprints found.');
        return;
      }

      const auth = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Sign in to Swift Customer with Fingerprint',
        fallbackLabel: 'Use Password',
        disableDeviceFallback: false,
      });

      if (auth.success) {
        showToast('success', 'Fingerprint Success 🔓', 'Authenticated successfully as Swift Customer!');
        router.replace('/');
      } else {
        showToast('error', 'Authentication Cancelled', 'Fingerprint verification was not completed.');
      }
    } catch (err: any) {
      showToast('error', 'Error', err?.message || 'Fingerprint authentication failed.');
    }
  };

  const handleForgotPassword = async () => {
    if (!resetEmail.trim()) {
      showToast('error', 'Email Required', 'Please enter your registered email address.');
      return;
    }
    setResetBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(resetEmail.trim(), {
      redirectTo: 'swiftke://reset-password',
    });
    setResetBusy(false);
    if (error) {
      showToast('error', 'Reset Failed', error.message);
    } else {
      showToast('success', 'Password Reset Email Sent 📧', 'Check your inbox for password reset instructions.');
      setForgotModalVisible(false);
      setResetEmail('');
    }
  };

  return (
    <ImageBackground
      source={require('@/assets/images/back.png')}
      style={styles.backgroundImage}
      resizeMode="cover">
      <View style={styles.darkOverlay}>
        <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
          <View style={[styles.card, { backgroundColor: 'rgba(17, 24, 39, 0.9)', borderColor: 'rgba(255, 255, 255, 0.15)' }]}>
            <View style={styles.headerBox}>
              <View style={styles.logoBadge}>
                <Ionicons name="car-sport" size={28} color="#2563eb" />
              </View>
              <Text style={[styles.title, { color: '#ffffff' }]}>Swift Customer</Text>
              <Text style={[styles.subtitle, { color: '#9ca3af' }]}>Sign in with email, password, or fingerprint</Text>
            </View>

            {/* Email Not Confirmed Banner with Gmail Link */}
            {emailNotConfirmed && (
              <View style={styles.emailWarningBox}>
                <Ionicons name="mail-unread" size={20} color="#16a34a" />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={{ color: '#16a34a', fontWeight: 'bold', fontSize: 13 }}>Email Verification Required</Text>
                  <Text style={{ color: '#d1d5db', fontSize: 12 }}>Check your email inbox to verify your account.</Text>
                  <TouchableOpacity onPress={openGmail} style={styles.gmailBtn}>
                    <Ionicons name="logo-google" size={14} color="#fff" />
                    <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 12 }}>Open Gmail to Verify</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Email */}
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

            {/* Password with Reveal */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Password</Text>
              <View style={styles.passwordContainer}>
                <TextInput
                  placeholder="Enter password"
                  placeholderTextColor="#9ca3af"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoComplete="password"
                  importantForAutofill="yes"
                  style={[styles.input, { flex: 1, marginBottom: 0, borderWidth: 0 }]}
                />
                <Pressable onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
                  <Ionicons name={showPassword ? 'eye-off' : 'eye'} size={20} color="#9ca3af" />
                </Pressable>
              </View>
            </View>

            <TouchableOpacity
              onPress={onLogin}
              disabled={busy}
              style={styles.primaryButton}
            >
              <Text style={styles.primaryButtonText}>{busy ? 'Signing in...' : 'Sign In'}</Text>
            </TouchableOpacity>

            {/* Fingerprint Only Sign In */}
            <TouchableOpacity
              onPress={handleFingerprintLogin}
              style={styles.fingerprintButton}
            >
              <Ionicons name="finger-print" size={20} color="#38bdf8" />
              <Text style={styles.fingerprintText}>Sign in with Fingerprint</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => setForgotModalVisible(true)} style={{ marginTop: 12, alignItems: 'center' }}>
              <Text style={{ color: '#9ca3af', fontSize: 13, fontWeight: '500' }}>Forgot Password?</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => router.push('/(auth)/signup')} style={styles.linkContainer}>
              <Text style={{ color: '#38bdf8', fontWeight: '600' }}>Don't have an account? Sign up</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>

        {/* Forgot Password Modal */}
        <Modal visible={forgotModalVisible} transparent={true} animationType="slide" onRequestClose={() => setForgotModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: '#111827', borderColor: '#374151' }]}>
              <View style={styles.modalHeader}>
                <Text style={[styles.title, { fontSize: 18, color: '#fff' }]}>Reset Password</Text>
                <Pressable onPress={() => setForgotModalVisible(false)}>
                  <Ionicons name="close" size={20} color="#fff" />
                </Pressable>
              </View>

              <Text style={[styles.subtitle, { color: '#9ca3af', textAlign: 'left', marginBottom: 12 }]}>
                Enter your registered email address and we'll send you a password reset link.
              </Text>

              <TextInput
                placeholder="Registered email"
                placeholderTextColor="#9ca3af"
                value={resetEmail}
                onChangeText={setResetEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
                importantForAutofill="yes"
                style={[styles.input, { marginBottom: 12 }]}
              />

              <TouchableOpacity
                onPress={handleForgotPassword}
                disabled={resetBusy}
                style={styles.primaryButton}
              >
                <Text style={styles.primaryButtonText}>{resetBusy ? 'Sending...' : 'Send Reset Link'}</Text>
              </TouchableOpacity>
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
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#2563eb',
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
  emailWarningBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(22, 163, 74, 0.15)',
    borderRadius: 14,
    padding: 12,
    gap: 10,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#16a34a',
  },
  gmailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#16a34a',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
    gap: 6,
    marginTop: 4,
    alignSelf: 'flex-start',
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
  fingerprintButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#38bdf8',
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    paddingVertical: 12,
    borderRadius: 14,
    marginTop: 10,
  },
  fingerprintText: {
    color: '#38bdf8',
    fontWeight: '700',
    fontSize: 14,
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
});
