import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  TextInput,
  Pressable,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/utils/supabase/client';
import { formatKsh } from '@/utils/maps';

function normalizeKenyanPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (/^254(7|1)\d{8}$/.test(digits)) return digits;
  if (/^0(7|1)\d{8}$/.test(digits)) return `254${digits.slice(1)}`;
  if (/^(7|1)\d{8}$/.test(digits)) return `254${digits}`;
  return null;
}

type PaymentPhase = 'input' | 'sending' | 'waiting_pin' | 'failed' | 'paid';

export default function PaymentScreen() {
  const params = useLocalSearchParams();
  const { profile } = useAuth();

  const rideId = String(params.rideId || '');
  const amount = Number(params.amount || 0);
  const rideName = String(params.rideName || 'Swift Ride');
  const pickup = String(params.pickup || '');
  const destination = String(params.destination || '');

  const [phone, setPhone] = useState(profile?.phone || '');
  const [phase, setPhase] = useState<PaymentPhase>('input');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [receiptNumber, setReceiptNumber] = useState<string | null>(null);

  const navigateToTracking = useCallback(() => {
    router.replace({
      pathname: '/live-tracking',
      params: { rideId },
    });
  }, [rideId]);

  const handleRidePaymentRow = useCallback(
    (row: any) => {
      if (!row) return;
      if (row.payment_status === 'paid') {
        setReceiptNumber(row.mpesa_receipt || null);
        setPhase('paid');
        setErrorMessage(null);
        navigateToTracking();
      } else if (row.payment_status === 'failed') {
        setPhase('failed');
        setErrorMessage('M-Pesa payment was cancelled or failed. You can try again.');
      }
    },
    [navigateToTracking]
  );

  // Subscribe to real payment_status updates on Supabase Realtime + poll fallback while waiting for PIN
  useEffect(() => {
    if (!rideId) return;

    const channel = supabase
      .channel(`payment-ride-${rideId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'rides',
          filter: `id=eq.${rideId}`,
        },
        (payload) => {
          handleRidePaymentRow(payload.new);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [rideId, handleRidePaymentRow]);

  useEffect(() => {
    if (!rideId || phase !== 'waiting_pin') return;

    const interval = setInterval(async () => {
      const { data } = await supabase
        .from('rides')
        .select('payment_status, mpesa_receipt')
        .eq('id', rideId)
        .single();
      if (data) handleRidePaymentRow(data);
    }, 4000);

    return () => clearInterval(interval);
  }, [rideId, phase, handleRidePaymentRow]);

  const handleSendStkPush = async () => {
    if (!rideId) {
      Alert.alert('Missing Ride', 'Please select your ride and destination again.');
      return;
    }

    const normalized = normalizeKenyanPhone(phone);
    if (!normalized) {
      setErrorMessage('Enter a valid Kenyan M-Pesa number (e.g. 0712345678 or 254712345678).');
      return;
    }

    if (!Number.isFinite(amount) || amount < 1) {
      setErrorMessage('Invalid fare amount.');
      return;
    }

    setErrorMessage(null);
    setPhase('sending');

    try {
      const { data, error } = await supabase.functions.invoke('mpesa-stk-push', {
        body: {
          phone: normalized,
          amount: Math.round(amount),
          rideId,
        },
      });

      if (error) {
        let detailed = error.message;
        try {
          const ctx = (error as any)?.context;
          if (ctx && typeof ctx.json === 'function') {
            const body = await ctx.json();
            if (body?.error) detailed = body.error;
          }
        } catch {
          // Keep original error message
        }
        setPhase('failed');
        setErrorMessage(detailed || 'Could not initiate M-Pesa STK Push.');
        return;
      }

      if (data?.error) {
        setPhase('failed');
        setErrorMessage(String(data.error));
        return;
      }

      setPhase('waiting_pin');
    } catch (err: any) {
      setPhase('failed');
      setErrorMessage(err?.message || 'Unexpected error while starting M-Pesa payment.');
    }
  };

  const handleCancelRide = () => {
    Alert.alert(
      'Cancel Ride?',
      'Are you sure you want to cancel this ride?',
      [
        { text: 'Keep Waiting', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            if (rideId) {
              await supabase
                .from('rides')
                .update({ status: 'cancelled' })
                .eq('id', rideId);
            }
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/map-picker');
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <Pressable style={styles.iconBtn} onPress={handleCancelRide}>
            <Ionicons name="close" size={22} color="#111827" />
          </Pressable>
          <ThemedText type="defaultSemiBold" style={styles.headerTitle}>
            M-Pesa Checkout
          </ThemedText>
          <View style={{ width: 38 }} />
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {/* Amount Summary Card */}
          <View style={styles.summaryCard}>
            <View style={styles.mpesaBadge}>
              <MaterialCommunityIcons name="cellphone-check" size={18} color="#15803d" />
              <ThemedText style={styles.mpesaBadgeText}>Lipa Na M-Pesa</ThemedText>
            </View>

            <ThemedText style={styles.amountText}>{formatKsh(amount)}</ThemedText>
            <ThemedText style={styles.rideTypeText}>{rideName}</ThemedText>

            <View style={styles.routeDivider} />

            <View style={styles.routeRow}>
              <View style={[styles.dot, { backgroundColor: '#2563eb' }]} />
              <ThemedText type="small" numberOfLines={2} style={{ flex: 1 }}>
                {pickup || 'Pickup location'}
              </ThemedText>
            </View>
            <View style={styles.routeRow}>
              <View style={[styles.dot, { backgroundColor: '#dc2626' }]} />
              <ThemedText type="small" numberOfLines={2} style={{ flex: 1 }}>
                {destination || 'Destination'}
              </ThemedText>
            </View>
          </View>

          {/* Status / Input Area */}
          {phase === 'waiting_pin' ? (
            <View style={styles.statusCard}>
              <ActivityIndicator size="large" color="#16a34a" />
              <ThemedText type="defaultSemiBold" style={styles.statusTitle}>
                Check your phone
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary" style={styles.statusDesc}>
                An M-Pesa STK Push prompt has been sent to {phone}. Enter your M-Pesa PIN to confirm {formatKsh(amount)}.
              </ThemedText>
              <ThemedText type="small" style={styles.waitingHint}>
                Waiting for Safaricom confirmation... Live tracking opens automatically once paid.
              </ThemedText>

              <Pressable style={styles.secondaryBtn} onPress={handleSendStkPush}>
                <ThemedText type="smallBold" style={{ color: '#15803d' }}>
                  Resend STK Prompt
                </ThemedText>
              </Pressable>
            </View>
          ) : phase === 'paid' ? (
            <View style={styles.statusCard}>
              <Ionicons name="checkmark-circle" size={56} color="#16a34a" />
              <ThemedText type="defaultSemiBold" style={styles.statusTitle}>
                Payment Confirmed
              </ThemedText>
              {receiptNumber && (
                <ThemedText type="small" themeColor="textSecondary">
                  Receipt: {receiptNumber}
                </ThemedText>
              )}
              <Pressable style={styles.payBtn} onPress={navigateToTracking}>
                <ThemedText style={styles.payBtnText}>Open Live Tracking</ThemedText>
              </Pressable>
            </View>
          ) : (
            <View style={styles.inputCard}>
              <ThemedText type="smallBold">M-Pesa Phone Number</ThemedText>
              <TextInput
                style={styles.phoneInput}
                placeholder="0712345678 or 254712345678"
                placeholderTextColor="#9ca3af"
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
                editable={phase !== 'sending'}
              />

              {errorMessage && (
                <View style={styles.errorBox}>
                  <Ionicons name="alert-circle" size={18} color="#dc2626" />
                  <ThemedText style={styles.errorText}>{errorMessage}</ThemedText>
                </View>
              )}

              <Pressable
                style={[styles.payBtn, phase === 'sending' && { opacity: 0.7 }]}
                disabled={phase === 'sending'}
                onPress={handleSendStkPush}>
                {phase === 'sending' ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <MaterialCommunityIcons name="shield-check" size={20} color="#fff" />
                )}
                <ThemedText style={styles.payBtnText}>
                  {phase === 'sending' ? 'Sending STK Push...' : `Pay ${formatKsh(amount)} with M-Pesa`}
                </ThemedText>
              </Pressable>

              <Pressable style={styles.cancelLink} onPress={handleCancelRide}>
                <ThemedText type="smallBold" style={{ color: '#dc2626' }}>
                  Cancel Ride
                </ThemedText>
              </Pressable>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  content: {
    padding: Spacing.four,
    gap: 16,
  },
  summaryCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    gap: 8,
  },
  mpesaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#dcfce7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    gap: 6,
  },
  mpesaBadgeText: {
    color: '#15803d',
    fontSize: 12,
    fontWeight: '700',
  },
  amountText: {
    fontSize: 32,
    fontWeight: '800',
    color: '#111827',
    marginTop: 4,
  },
  rideTypeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4b5563',
  },
  routeDivider: {
    height: 1,
    backgroundColor: '#f3f4f6',
    marginVertical: 6,
  },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  inputCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    gap: 12,
  },
  phoneInput: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 16,
    color: '#111827',
    backgroundColor: '#f9fafb',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 12,
    padding: 12,
  },
  errorText: {
    color: '#b91c1c',
    fontSize: 13,
    flex: 1,
    lineHeight: 18,
  },
  payBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#16a34a',
    paddingVertical: 16,
    borderRadius: 16,
    gap: 8,
    marginTop: 4,
  },
  payBtnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryBtn: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
    marginTop: 8,
  },
  cancelLink: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  statusCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    alignItems: 'center',
    gap: 10,
  },
  statusTitle: {
    fontSize: 19,
    textAlign: 'center',
  },
  statusDesc: {
    textAlign: 'center',
    lineHeight: 20,
  },
  waitingHint: {
    color: '#15803d',
    textAlign: 'center',
    fontWeight: '600',
  },
});
