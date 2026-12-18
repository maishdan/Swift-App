import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { Tabs } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { Colors } from '@/constants/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <RootNavigator />
    </SafeAreaProvider>
  );
}

function RootNavigator() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme === 'dark' ? 'dark' : 'light'];
  const insets = useSafeAreaInsets();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            backgroundColor: colors.background,
            borderTopColor: colors.backgroundElement,
            height: 54 + (insets.bottom > 0 ? insets.bottom : 10),
            paddingBottom: insets.bottom > 0 ? insets.bottom : 6,
            paddingTop: 6,
          },
          tabBarActiveTintColor: '#2563eb',
          tabBarInactiveTintColor: colors.textSecondary,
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
          name="ride"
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
          name="store-pickup"
          options={{
            href: null,
            headerShown: false,
          }}
        />
      </Tabs>
    </ThemeProvider>
  );
}
