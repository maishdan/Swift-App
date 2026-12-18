import React from 'react';
import { Tabs } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { ThemeProvider as AppThemeProvider, useAppTheme } from '@/theme/ThemeContext';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <AppThemeProvider>
      <SafeAreaProvider>
        <AnimatedSplashOverlay />
        <RootNavigator />
      </SafeAreaProvider>
    </AppThemeProvider>
  );
}

function RootNavigator() {
  const { colors, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();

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
      </Tabs>
    </>
  );
}
