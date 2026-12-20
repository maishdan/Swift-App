import React, { useEffect } from 'react';
import { Tabs, Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFonts } from 'expo-font';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { View, ActivityIndicator } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { ThemeProvider as AppThemeProvider, useAppTheme } from '@/theme/ThemeContext';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ToastProvider } from '@/components/Toast';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  useFonts({
    ...Ionicons.font,
    ...MaterialCommunityIcons.font,
  });

  return (
    <AppThemeProvider>
      <AuthProvider>
        <ToastProvider>
          <SafeAreaProvider>
            <AnimatedSplashOverlay />
            <RootNavigator />
          </SafeAreaProvider>
        </ToastProvider>
      </AuthProvider>
    </AppThemeProvider>
  );
}

function RootNavigator() {
  const { colors, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { session, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    const inAuthGroup = segments[0] === '(auth)';

    if (!session && !inAuthGroup) {
      router.replace('/(auth)/login' as any);
    } else if (session && inAuthGroup) {
      router.replace('/' as any);
    }
  }, [session, loading]);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const inAuthGroup = segments[0] === '(auth)';

  if (!session || inAuthGroup) {
    return (
      <>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        </Stack>
      </>
    );
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            backgroundColor: colors.tabBar,
            borderTopColor: colors.border,
            height: 54 + (insets.bottom > 0 ? insets.bottom : 10),
            paddingBottom: insets.bottom > 0 ? insets.bottom : 6,
            paddingTop: 6,
          },
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.tabBarInactive,
          tabBarLabelStyle: {
            fontSize: 10,
            fontWeight: '600',
          },
        }}>
        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
            tabBarIcon: ({ color }) => (
              <Ionicons name="home-outline" size={20} color={String(color ?? '#000')} />
            ),
          }}
        />
        <Tabs.Screen
          name="plan-ride"
          options={{
            title: 'Book Ride',
            tabBarIcon: ({ color }) => (
              <Ionicons name="car-outline" size={20} color={String(color ?? '#000')} />
            ),
          }}
        />
        <Tabs.Screen
          name="airport"
          options={{
            title: 'Airport',
            tabBarIcon: ({ color }) => (
              <Ionicons name="airplane-outline" size={20} color={String(color ?? '#000')} />
            ),
          }}
        />
        <Tabs.Screen
          name="reserve"
          options={{
            title: 'Scheduled',
            tabBarIcon: ({ color }) => (
              <Ionicons name="calendar-outline" size={20} color={String(color ?? '#000')} />
            ),
          }}
        />
        <Tabs.Screen
          name="medical"
          options={{
            title: 'Medical',
            tabBarIcon: ({ color }) => (
              <Ionicons name="medical-outline" size={20} color={String(color ?? '#000')} />
            ),
          }}
        />
        <Tabs.Screen
          name="account"
          options={{
            title: 'Profile',
            tabBarIcon: ({ color }) => (
              <Ionicons name="person-outline" size={20} color={String(color ?? '#000')} />
            ),
          }}
        />
        <Tabs.Screen
          name="(auth)"
          options={{
            href: null,
            headerShown: false,
          }}
        />
        <Tabs.Screen
          name="services"
          options={{
            href: null,
            headerShown: false,
          }}
        />
        <Tabs.Screen
          name="activity"
          options={{
            href: null,
            headerShown: false,
          }}
        />
        <Tabs.Screen
          name="choose-ride"
          options={{
            href: null,
            headerShown: false,
          }}
        />
        <Tabs.Screen
          name="map-picker"
          options={{
            href: null,
            headerShown: false,
          }}
        />
        <Tabs.Screen
          name="store-pickup"
          options={{
            href: null,
            headerShown: false,
          }}
        />
        <Tabs.Screen
          name="send-items"
          options={{
            href: null,
            headerShown: false,
          }}
        />
        <Tabs.Screen
          name="navigate"
          options={{
            href: null,
            headerShown: false,
          }}
        />
        <Tabs.Screen
          name="payment"
          options={{
            href: null,
            headerShown: false,
          }}
        />
        <Tabs.Screen
          name="car-sales"
          options={{
            href: null,
            headerShown: false,
          }}
        />
        <Tabs.Screen
          name="live-tracking"
          options={{
            href: null,
            headerShown: false,
          }}
        />
      </Tabs>
    </>
  );
}
