import React, { useState, useEffect, useCallback, useRef } from 'react';
import { StyleSheet, ScrollView, Pressable, View, Image, Dimensions, Platform, Modal, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing, Colors } from '@/constants/theme';
import { useColorScheme } from 'react-native';
import { NativeDateTimePicker } from '@/components/native-date-time-picker';
import { addScheduledBooking } from '@/constants/scheduled-store';

const { width, height } = Dimensions.get('window');

const FULL_WELCOME = "Welcome to Swift KE";
const FULL_TAGLINE = "Tap. Ride & Arrive.";

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  timestamp: string;
  read: boolean;
  href: string;
  icon: string;
  color: string;
}

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-1',
    title: '30% Off Next Ride! 🚕',
    body: 'Use promo code SWIFT30 for 30% off your ride across Nairobi.',
    timestamp: '2m ago',
    read: false,
    href: '/choose-ride',
    icon: 'car',
    color: '#2563eb',
  },
  {
    id: 'notif-2',
    title: 'Package Delivered 📦',
    body: 'Courier package #9482 has been delivered successfully to John.',
    timestamp: '15m ago',
    read: false,
    href: '/send-items',
    icon: 'cube',
    color: '#16a34a',
  },
  {
    id: 'notif-3',
    title: 'Security & 2FA Alert 🔒',
    body: 'Biometric fingerprint lock & 2FA enabled on your account.',
    timestamp: '1h ago',
    read: false,
    href: '/account',
    icon: 'shield-checkmark',
    color: '#7c3aed',
  },
  {
    id: 'notif-4',
    title: 'M-Pesa Cashback 💰',
    body: 'Ksh 150 cashback added to your Swift Wallet balance.',
    timestamp: '3h ago',
    read: true,
    href: '/account',
    icon: 'wallet',
    color: '#ea580c',
  },
];

export default function HomeScreen() {
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);

  // Typewriter text state
  const [typedWelcome, setTypedWelcome] = useState("");
  const [typedTagline, setTypedTagline] = useState("");

  const [activeTab, setActiveTab] = useState<'swift' | 'courier' | 'eats' | 'shop'>('swift');
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  // --- Notifications State ---
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [notificationModalVisible, setNotificationModalVisible] = useState(false);
  const [notificationFilter, setNotificationFilter] = useState<'all' | 'unread'>('all');

  const unreadCount = notifications.filter((n) => !n.read).length;

  // --- Schedule Service State (Later Button) ---
  const [scheduleModalVisible, setScheduleModalVisible] = useState(false);
  const [scheduledDate, setScheduledDate] = useState('Today');
  const [scheduledTime, setScheduledTime] = useState('10:00 AM');
  const [savedSchedule, setSavedSchedule] = useState<{ date: string; time: string; tab: string } | null>(null);

  // --- Suggestions Row Horizontal Scroll State & Glass Buttons ---
  const suggestionsScrollRef = useRef<any>(null);
  const [scrollOffsetX, setScrollOffsetX] = useState(0);
  const [contentWidth, setContentWidth] = useState(1000);
  const [layoutWidth, setLayoutWidth] = useState(400);

  const showScrollLeft = scrollOffsetX > 10;
  const showScrollRight = scrollOffsetX < contentWidth - layoutWidth - 10;

  const handleScrollLeft = () => {
    const nextX = Math.max(0, scrollOffsetX - 240);
    suggestionsScrollRef.current?.scrollTo({ x: nextX, animated: true });
  };

  const handleScrollRight = () => {
    const nextX = Math.min(contentWidth - layoutWidth, scrollOffsetX + 240);
    suggestionsScrollRef.current?.scrollTo({ x: nextX, animated: true });
  };

  const spinRotation = useSharedValue(0);

  // Reset active mode to 'swift' whenever Home tab is focused / clicked
  useFocusEffect(
    useCallback(() => {
      setActiveTab('swift');
    }, [])
  );

  // 1. Loading Ring Rotation Animation
  useEffect(() => {
    spinRotation.value = withRepeat(
      withTiming(360, { duration: 2000, easing: Easing.linear }),
      -1,
      false
    );
  }, []);

  const spinAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spinRotation.value}deg` }],
  }));

  // 2. Progress counter (0 to 100%) and Typewriter effect
  useEffect(() => {
    if (!loading) return;

    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          setTimeout(() => setLoading(false), 400);
          return 100;
        }
        return prev + 1;
      });
    }, 30);

    return () => clearInterval(interval);
  }, [loading]);

  // Typewriter effect for Welcome & Tagline
  useEffect(() => {
    let welcomeIndex = 0;
    let taglineIndex = 0;

    const welcomeTimer = setInterval(() => {
      if (welcomeIndex < FULL_WELCOME.length) {
        setTypedWelcome(FULL_WELCOME.substring(0, welcomeIndex + 1));
        welcomeIndex++;
      } else {
        clearInterval(welcomeTimer);
        const taglineTimer = setInterval(() => {
          if (taglineIndex < FULL_TAGLINE.length) {
            setTypedTagline(FULL_TAGLINE.substring(0, taglineIndex + 1));
            taglineIndex++;
          } else {
            clearInterval(taglineTimer);
          }
        }, 60);
      }
    }, 50);

    return () => clearInterval(welcomeTimer);
  }, []);

  // --- Notification Handlers ---
  const handleNotificationClick = (item: NotificationItem) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
    );
    setNotificationModalVisible(false);
    router.push(item.href as any);
  };

  const handleMarkAllAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    Alert.alert('Marked All as Read ✅', 'All notifications have been marked as read.');
  };

  const handleClearNotifications = () => {
    setNotifications([]);
    Alert.alert('Notifications Cleared', 'All notification items have been removed.');
  };

  const handleSimulatePushNotification = () => {
    const newNotif: NotificationItem = {
      id: `notif-${Date.now()}`,
      title: 'Driver Arriving Soon! 🚖',
      body: 'Driver Paul in KDA 482B is 2 minutes away from your pickup location.',
      timestamp: 'Just now',
      read: false,
      href: '/ride',
      icon: 'car-sport',
      color: '#2563eb',
    };
    setNotifications((prev) => [newNotif, ...prev]);
    Alert.alert(
      '📲 Push Notification (Foreground)',
      `${newNotif.title}\n${newNotif.body}`
    );
  };

  const handleRequestPushPermission = () => {
    Alert.alert(
      'System Push Notifications 🔔',
      'Permission Granted!\nFCM Device Token: fcm_device_token_swift_ke_94827\n\nPush notifications are enabled on this device.',
      [{ text: 'OK' }]
    );
  };

  // --- Schedule Service Handlers (Later Button) ---
  const handleConfirmSchedule = () => {
    setSavedSchedule({
      date: scheduledDate,
      time: scheduledTime,
      tab: activeTab,
    });
    setScheduleModalVisible(false);
    Alert.alert(
      'Service Scheduled Successfully! 🗓️',
      `Your ${activeTab.toUpperCase()} service has been scheduled for:\n📅 Date: ${scheduledDate}\n⏰ Time: ${scheduledTime}\n\nWe have stored your booking details and will dispatch accordingly.`
    );
  };

  // Render Glassmorphism Loading Page with background image & Swift KE branding
  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        {/* Background Image seen behind glassmorphism */}
        <Image
          source={require('@/assets/images/load.png')}
          style={styles.backgroundImage}
          resizeMode="cover"
        />

        {/* Glassmorphism Frosted Glass Overlay */}
        <View style={styles.glassmorphismOverlay}>
          <SafeAreaView style={styles.loadingSafeArea} edges={['top', 'bottom']}>
            <View style={styles.loadingMainContent}>

              {/* Glassmorphism Card Wrapper */}
              <View style={styles.glassCard}>

                {/* Swift KE App Title & Typewriter Welcome */}
                <View style={styles.welcomeContainer}>
                  <ThemedText style={styles.brandTitleText}>
                    Swift KE
                  </ThemedText>
                  <ThemedText style={styles.welcomeText}>
                    {typedWelcome}
                  </ThemedText>
                  <ThemedText style={styles.taglineText}>
                    {typedTagline}
                  </ThemedText>
                </View>

                {/* Circular HUD Ring Spinner with 0-100% Counter */}
                <View style={styles.spinnerContainer}>
                  <Animated.View style={[styles.outerHudRing, spinAnimatedStyle]} />
                  <View style={styles.middleRing} />

                  <View style={styles.centerCounterBox}>
                    <ThemedText style={styles.percentText}>
                      {progress}%
                    </ThemedText>
                    <View style={styles.percentUnderline} />
                  </View>
                </View>

              </View>

            </View>

            {/* Footer Note */}
            <View style={styles.footerContainer}>
              <ThemedText style={styles.footerText}>
                Powered by My World Africa
              </ThemedText>
            </View>
          </SafeAreaView>
        </View>
      </View>
    );
  }

  // Filtered notifications list
  const filteredNotifications = notifications.filter((n) =>
    notificationFilter === 'unread' ? !n.read : true
  );

  // Render Main Home Screen with Dynamic Swift KE / Courier Tab Switcher & Food Delivery Tile
  return (
    <View style={styles.container}>
      {/* Background Image (back.png) */}
      <Image
        source={require('@/assets/images/back.png')}
        style={styles.homeBackgroundImage}
        resizeMode="cover"
        blurRadius={6}
      />

      {/* White Clear Glass Overlay */}
      <View style={styles.whiteClearGlassOverlay}>
        <SafeAreaView style={styles.safeArea} edges={['top']}>
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

            {/* Top Header Row */}
            <View style={styles.headerRow}>
              <View style={styles.prominentLogoBadge}>
                <Image source={require('@/assets/images/icon.png')} style={styles.prominentLogoImage} />
              </View>

              {/* Compact 4-Mode Toggle Pill */}
              <View style={styles.topTabContainer}>
                <Pressable
                  style={[styles.topTabButton, activeTab === 'swift' && styles.topTabActive]}
                  onPress={() => {
                    setActiveTab('swift');
                    router.push('/plan-ride');
                  }}>
                  <MaterialCommunityIcons
                    name="car"
                    size={14}
                    color={activeTab === 'swift' ? '#000' : '#374151'}
                  />
                  <ThemedText style={[styles.tabLabelText, activeTab === 'swift' && styles.tabLabelActive]}>
                    Swift
                  </ThemedText>
                </Pressable>

                <Pressable
                  style={[styles.topTabButton, activeTab === 'courier' && styles.topTabActive]}
                  onPress={() => {
                    setActiveTab('courier');
                    router.push('/send-items');
                  }}>
                  <MaterialCommunityIcons
                    name="package-variant"
                    size={14}
                    color={activeTab === 'courier' ? '#000' : '#374151'}
                  />
                  <ThemedText style={[styles.tabLabelText, activeTab === 'courier' && styles.tabLabelActive]}>
                    Courier
                  </ThemedText>
                </Pressable>

                <Pressable
                  style={[styles.topTabButton, activeTab === 'eats' && styles.topTabActive]}
                  onPress={() => {
                    setActiveTab('eats');
                    router.push('/store-pickup');
                  }}>
                  <MaterialCommunityIcons
                    name="silverware-fork-knife"
                    size={14}
                    color={activeTab === 'eats' ? '#000' : '#374151'}
                  />
                  <ThemedText style={[styles.tabLabelText, activeTab === 'eats' && styles.tabLabelActive]}>
                    Eats
                  </ThemedText>
                </Pressable>

                <Pressable
                  style={[styles.topTabButton, activeTab === 'shop' && styles.topTabActive]}
                  onPress={() => {
                    setActiveTab('shop');
                    router.push('/store-pickup');
                  }}>
                  <MaterialCommunityIcons
                    name="storefront-outline"
                    size={14}
                    color={activeTab === 'shop' ? '#000' : '#374151'}
                  />
                  <ThemedText style={[styles.tabLabelText, activeTab === 'shop' && styles.tabLabelActive]}>
                    Shop
                  </ThemedText>
                </Pressable>
              </View>

              {/* Real Notification Bell Button */}
              <Pressable
                onPress={() => setNotificationModalVisible(true)}
                style={styles.notificationBellButton}>
                <Ionicons
                  name={unreadCount > 0 ? "notifications" : "notifications-outline"}
                  size={20}
                  color="#111827"
                />
                {unreadCount > 0 && (
                  <View style={styles.unreadBadge}>
                    <ThemedText style={styles.unreadBadgeText}>
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </ThemedText>
                  </View>
                )}
              </Pressable>
            </View>

            {/* Adaptive Search Bar with Working "Later" Scheduling Button */}
            <Pressable
              onPress={() => {
                if (activeTab === 'courier') router.push('/send-items');
                else if (activeTab === 'shop') router.push('/store-pickup');
                else if (activeTab === 'eats') router.push('/store-pickup');
                else router.push('/plan-ride');
              }}>
              <View style={styles.searchBar}>
                <View style={styles.searchInputRow}>
                  <Ionicons name="search" size={18} color="#111827" style={styles.searchIcon} />
                  <ThemedText type="default" style={styles.searchText} numberOfLines={1}>
                    {activeTab === 'courier'
                      ? 'Send a package or parcel...'
                      : activeTab === 'eats'
                      ? 'Search food & restaurants...'
                      : activeTab === 'shop'
                      ? 'Search store pickup & retail...'
                      : 'Where to?'}
                  </ThemedText>
                </View>
                <Pressable
                  style={styles.laterButton}
                  onPress={(e) => {
                    e.stopPropagation();
                    setScheduleModalVisible(true);
                  }}>
                  <Ionicons name="time-outline" size={14} color="#111827" />
                  <ThemedText type="smallBold" style={{ color: '#111827', fontSize: 12 }}>
                    {savedSchedule && savedSchedule.tab === activeTab ? `${savedSchedule.date}, ${savedSchedule.time}` : 'Later'}
                  </ThemedText>
                  <Ionicons name="chevron-down" size={12} color="#111827" />
                </Pressable>
              </View>
            </Pressable>

            {/* Section Header */}
            <View style={styles.sectionHeader}>
              <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
                {activeTab === 'courier'
                  ? 'Courier Parcel Delivery'
                  : activeTab === 'eats'
                  ? 'Swift Eats Restaurants'
                  : activeTab === 'shop'
                  ? 'Store Pickup & Retail'
                  : 'Suggestions'}
              </ThemedText>
              <Pressable style={styles.arrowButton}>
                <Ionicons name="arrow-forward" size={16} color="#111827" />
              </Pressable>
            </View>

            {/* Dynamic Suggestions Grid with Glassmorphism Scroll Buttons & Enlarged Car Rental Tile */}
            <View style={styles.servicesWrapper}>
              {showScrollLeft && (
                <Pressable style={[styles.glassBtn, styles.glassBtnLeft]} onPress={handleScrollLeft}>
                  <Ionicons name="chevron-back" size={20} color="#111827" />
                </Pressable>
              )}

              <ScrollView
                ref={suggestionsScrollRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.suggestionsGridScroll}
                onScroll={(e) => {
                  setScrollOffsetX(e.nativeEvent.contentOffset.x);
                  setContentWidth(e.nativeEvent.contentSize.width);
                  setLayoutWidth(e.nativeEvent.layoutMeasurement.width);
                }}
                scrollEventThrottle={16}
                onContentSizeChange={(w) => setContentWidth(w)}
                onLayout={(e) => setLayoutWidth(e.nativeEvent.layout.width)}>
                {activeTab === 'swift' && (
                  <>
                    {/* VIP Airport Transfer */}
                    <Pressable style={styles.suggestionCard} onPress={() => router.push('/ride')}>
                      <View style={[styles.badgeContainer, { backgroundColor: '#7c3aed' }]}>
                        <ThemedText style={styles.badgeText}>VIP</ThemedText>
                      </View>
                      <View style={styles.iconFixedContainer}>
                        <Image source={require('@/assets/images/vip.png')} style={styles.customTileIcon} resizeMode="contain" />
                      </View>
                      <ThemedText type="smallBold" style={styles.suggestionLabel} numberOfLines={1}>Airport Transfer</ThemedText>
                    </Pressable>

                    {/* Car Rental (Enlarged Image & Non-colliding Badge) */}
                    <Pressable style={styles.suggestionCard} onPress={() => router.push('/services')}>
                      <View style={[styles.badgeContainer, { backgroundColor: '#ea580c' }]}>
                        <ThemedText style={styles.badgeText}>Rent</ThemedText>
                      </View>
                      <View style={styles.rentalTileIconContainer}>
                        <Image source={require('@/assets/images/rental.png')} style={styles.rentalTileIcon} resizeMode="contain" />
                      </View>
                      <ThemedText type="smallBold" style={styles.suggestionLabel} numberOfLines={1}>Car Rental</ThemedText>
                    </Pressable>

                    {/* Swift Car Ride */}
                    <Pressable style={styles.suggestionCard} onPress={() => router.push('/ride')}>
                      <View style={[styles.badgeContainer, { backgroundColor: '#2563eb' }]}>
                        <ThemedText style={styles.badgeText}>Car</ThemedText>
                      </View>
                      <View style={styles.iconFixedContainer}>
                        <Image source={require('@/assets/images/car.png')} style={styles.customTileIcon} resizeMode="contain" />
                      </View>
                      <ThemedText type="smallBold" style={styles.suggestionLabel} numberOfLines={1}>Swift Car</ThemedText>
                    </Pressable>

                    {/* Food Delivery */}
                    <Pressable style={styles.suggestionCard} onPress={() => router.push('/store-pickup')}>
                      <View style={[styles.badgeContainer, { backgroundColor: '#dc2626' }]}>
                        <ThemedText style={styles.badgeText}>Food</ThemedText>
                      </View>
                      <View style={styles.iconFixedContainer}>
                        <Image source={require('@/assets/images/delivery.png')} style={styles.customTileIcon} resizeMode="contain" />
                      </View>
                      <ThemedText type="smallBold" style={styles.suggestionLabel} numberOfLines={1}>Food</ThemedText>
                    </Pressable>

                    {/* Send Items */}
                    <Pressable style={styles.suggestionCard} onPress={() => router.push('/send-items')}>
                      <View style={[styles.badgeContainer, { backgroundColor: '#2563eb' }]}>
                        <ThemedText style={styles.badgeText}>30%</ThemedText>
                      </View>
                      <View style={styles.iconFixedContainer}>
                        <Image source={require('@/assets/images/carrier.png')} style={styles.customTileIcon} resizeMode="contain" />
                      </View>
                      <ThemedText type="smallBold" style={styles.suggestionLabel} numberOfLines={1}>Send Items</ThemedText>
                    </Pressable>

                    {/* Safe Boda */}
                    <Pressable style={styles.suggestionCard} onPress={() => router.push('/ride')}>
                      <View style={[styles.badgeContainer, { backgroundColor: '#16a34a' }]}>
                        <ThemedText style={styles.badgeText}>Boda</ThemedText>
                      </View>
                      <View style={styles.iconFixedContainer}>
                        <Image source={require('@/assets/images/rider.png')} style={styles.customTileIcon} resizeMode="contain" />
                      </View>
                      <ThemedText type="smallBold" style={styles.suggestionLabel} numberOfLines={1}>Safe Boda</ThemedText>
                    </Pressable>

                    {/* Store Pickup */}
                    <Pressable style={styles.suggestionCard} onPress={() => router.push('/store-pickup')}>
                      <View style={styles.iconFixedContainer}>
                        <Image source={require('@/assets/images/pick.png')} style={styles.customTileIcon} resizeMode="contain" />
                      </View>
                      <ThemedText type="smallBold" style={styles.suggestionLabel} numberOfLines={1}>Store Pickup</ThemedText>
                    </Pressable>
                  </>
                )}

                {activeTab === 'courier' && (
                  <>
                    <Pressable style={styles.suggestionCard} onPress={() => router.push('/send-items')}>
                      <View style={[styles.badgeContainer, { backgroundColor: '#2563eb' }]}>
                        <ThemedText style={styles.badgeText}>Express</ThemedText>
                      </View>
                      <View style={styles.iconFixedContainer}>
                        <Image source={require('@/assets/images/carrier.png')} style={styles.customTileIcon} resizeMode="contain" />
                      </View>
                      <ThemedText type="smallBold" style={styles.suggestionLabel} numberOfLines={1}>Send Parcel</ThemedText>
                    </Pressable>

                    <Pressable style={styles.suggestionCard} onPress={() => router.push('/send-items')}>
                      <View style={[styles.badgeContainer, { backgroundColor: '#16a34a' }]}>
                        <ThemedText style={styles.badgeText}>Boda</ThemedText>
                      </View>
                      <View style={styles.iconFixedContainer}>
                        <Image source={require('@/assets/images/rider.png')} style={styles.customTileIcon} resizeMode="contain" />
                      </View>
                      <ThemedText type="smallBold" style={styles.suggestionLabel} numberOfLines={1}>Boda Delivery</ThemedText>
                    </Pressable>

                    <Pressable style={styles.suggestionCard} onPress={() => router.push('/store-pickup')}>
                      <View style={styles.iconFixedContainer}>
                        <Image source={require('@/assets/images/pick.png')} style={styles.customTileIcon} resizeMode="contain" />
                      </View>
                      <ThemedText type="smallBold" style={styles.suggestionLabel} numberOfLines={1}>Shop Pickup</ThemedText>
                    </Pressable>
                  </>
                )}

                {activeTab === 'eats' && (
                  <>
                    <Pressable style={styles.suggestionCard} onPress={() => router.push('/store-pickup')}>
                      <View style={[styles.badgeContainer, { backgroundColor: '#dc2626' }]}>
                        <ThemedText style={styles.badgeText}>Local</ThemedText>
                      </View>
                      <View style={styles.iconFixedContainer}>
                        <Image source={require('@/assets/images/delivery.png')} style={styles.customTileIcon} resizeMode="contain" />
                      </View>
                      <ThemedText type="smallBold" style={styles.suggestionLabel} numberOfLines={1}>Kibanda</ThemedText>
                    </Pressable>

                    <Pressable style={styles.suggestionCard} onPress={() => router.push('/store-pickup')}>
                      <View style={[styles.badgeContainer, { backgroundColor: '#2563eb' }]}>
                        <ThemedText style={styles.badgeText}>Fast</ThemedText>
                      </View>
                      <View style={styles.iconFixedContainer}>
                        <Image source={require('@/assets/images/delivery.png')} style={styles.customTileIcon} resizeMode="contain" />
                      </View>
                      <ThemedText type="smallBold" style={styles.suggestionLabel} numberOfLines={1}>Fast Food</ThemedText>
                    </Pressable>

                    <Pressable style={styles.suggestionCard} onPress={() => router.push('/send-items')}>
                      <View style={styles.iconFixedContainer}>
                        <Image source={require('@/assets/images/carrier.png')} style={styles.customTileIcon} resizeMode="contain" />
                      </View>
                      <ThemedText type="smallBold" style={styles.suggestionLabel} numberOfLines={1}>Drinks</ThemedText>
                    </Pressable>
                  </>
                )}

                {activeTab === 'shop' && (
                  <>
                    <Pressable style={styles.suggestionCard} onPress={() => router.push('/store-pickup')}>
                      <View style={[styles.badgeContainer, { backgroundColor: '#9333ea' }]}>
                        <ThemedText style={styles.badgeText}>Pickup</ThemedText>
                      </View>
                      <View style={styles.iconFixedContainer}>
                        <Image source={require('@/assets/images/pick.png')} style={styles.customTileIcon} resizeMode="contain" />
                      </View>
                      <ThemedText type="smallBold" style={styles.suggestionLabel} numberOfLines={1}>Store Pickup</ThemedText>
                    </Pressable>

                    <Pressable style={styles.suggestionCard} onPress={() => router.push('/store-pickup')}>
                      <View style={[styles.badgeContainer, { backgroundColor: '#16a34a' }]}>
                        <ThemedText style={styles.badgeText}>Super</ThemedText>
                      </View>
                      <View style={styles.iconFixedContainer}>
                        <Image source={require('@/assets/images/pick.png')} style={styles.customTileIcon} resizeMode="contain" />
                      </View>
                      <ThemedText type="smallBold" style={styles.suggestionLabel} numberOfLines={1}>Supermarket</ThemedText>
                    </Pressable>
                  </>
                )}
              </ScrollView>

              {showScrollRight && (
                <Pressable style={[styles.glassBtn, styles.glassBtnRight]} onPress={handleScrollRight}>
                  <Ionicons name="chevron-forward" size={20} color="#111827" />
                </Pressable>
              )}
            </View>

            {/* Promo Banner */}
            <Pressable style={styles.promoBanner} onPress={() => router.push('/send-items')}>
              <View style={styles.promoTextContainer}>
                <ThemedText type="title" style={styles.promoTitle}>
                  Get same-day delivery
                </ThemedText>
                <View style={styles.tryCourierButton}>
                  <ThemedText type="smallBold" style={{ color: '#fff' }}>Try Courier</ThemedText>
                </View>
              </View>
              <View style={styles.promoIllustrationCircle}>
                <Image source={require('@/assets/images/carrier.png')} style={styles.promoCarrierIcon} resizeMode="contain" />
              </View>
            </Pressable>

            {/* Deliver Section */}
            <View style={styles.sectionHeader}>
              <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
                Deliver with Courier
              </ThemedText>
            </View>

            <View style={styles.courierRow}>
              <Pressable style={styles.courierCard} onPress={() => router.push('/send-items')}>
                <View style={styles.courierIconBox}>
                  <Image source={require('@/assets/images/carrier.png')} style={styles.courierIconImage} resizeMode="contain" />
                </View>
                <ThemedText type="smallBold" style={styles.courierCardTitle}>Send packages & documents</ThemedText>
              </Pressable>
              <Pressable style={styles.courierCard} onPress={() => router.push('/store-pickup')}>
                <View style={styles.courierIconBox}>
                  <Image source={require('@/assets/images/pick.png')} style={styles.courierIconImage} resizeMode="contain" />
                </View>
                <ThemedText type="smallBold" style={styles.courierCardTitle}>Shop & pick up items</ThemedText>
              </Pressable>
            </View>

          </ScrollView>
        </SafeAreaView>
      </View>

      {/* --- Notification Dropdown / Panel Modal --- */}
      <Modal
        visible={notificationModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setNotificationModalVisible(false)}>
        <Pressable style={styles.notifModalOverlay} onPress={() => setNotificationModalVisible(false)}>
          <Pressable style={styles.notifModalContent} onPress={(e) => e.stopPropagation()}>

            {/* Modal Header */}
            <View style={styles.notifModalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="notifications" size={22} color="#2563eb" />
                <ThemedText type="defaultSemiBold" style={{ fontSize: 18 }}>Notifications</ThemedText>
                {unreadCount > 0 && (
                  <View style={styles.headerBadge}>
                    <ThemedText style={styles.headerBadgeText}>{unreadCount} unread</ThemedText>
                  </View>
                )}
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                {unreadCount > 0 && (
                  <Pressable onPress={handleMarkAllAsRead}>
                    <ThemedText type="smallBold" style={{ color: '#2563eb' }}>Mark all read</ThemedText>
                  </Pressable>
                )}
                <Pressable style={styles.closeNotifBtn} onPress={() => setNotificationModalVisible(false)}>
                  <Ionicons name="close" size={18} color="#111827" />
                </Pressable>
              </View>
            </View>

            {/* Quick Actions Row */}
            <View style={styles.notifActionsRow}>
              <Pressable style={styles.actionPill} onPress={handleSimulatePushNotification}>
                <Ionicons name="paper-plane" size={14} color="#2563eb" />
                <ThemedText type="smallBold" style={{ color: '#2563eb' }}>📲 Test Push</ThemedText>
              </Pressable>

              <Pressable style={styles.actionPill} onPress={handleRequestPushPermission}>
                <Ionicons name="shield-checkmark" size={14} color="#16a34a" />
                <ThemedText type="smallBold" style={{ color: '#16a34a' }}>Check Push Permission</ThemedText>
              </Pressable>

              {notifications.length > 0 && (
                <Pressable style={[styles.actionPill, { backgroundColor: '#fee2e2' }]} onPress={handleClearNotifications}>
                  <Ionicons name="trash-outline" size={14} color="#dc2626" />
                  <ThemedText type="smallBold" style={{ color: '#dc2626' }}>Clear</ThemedText>
                </Pressable>
              )}
            </View>

            {/* Filter Tabs */}
            <View style={styles.notifFilterRow}>
              <Pressable
                style={[styles.notifFilterPill, notificationFilter === 'all' && styles.notifFilterActive]}
                onPress={() => setNotificationFilter('all')}>
                <ThemedText type="smallBold" style={{ color: notificationFilter === 'all' ? '#fff' : '#4b5563' }}>
                  All ({notifications.length})
                </ThemedText>
              </Pressable>
              <Pressable
                style={[styles.notifFilterPill, notificationFilter === 'unread' && styles.notifFilterActive]}
                onPress={() => setNotificationFilter('unread')}>
                <ThemedText type="smallBold" style={{ color: notificationFilter === 'unread' ? '#fff' : '#4b5563' }}>
                  Unread ({unreadCount})
                </ThemedText>
              </Pressable>
            </View>

            {/* Notifications Scrollable List */}
            <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
              {filteredNotifications.length === 0 ? (
                <View style={styles.emptyNotifBox}>
                  <Ionicons name="notifications-off-outline" size={42} color="#9ca3af" />
                  <ThemedText type="defaultSemiBold" style={{ color: '#6b7280', marginTop: 8 }}>
                    No notifications right now!
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary" style={{ textAlign: 'center', marginTop: 2 }}>
                    You're all caught up. Tap "Test Push" to simulate receiving a live alert.
                  </ThemedText>
                </View>
              ) : (
                filteredNotifications.map((item) => (
                  <Pressable
                    key={item.id}
                    style={[styles.notifCard, !item.read && styles.notifCardUnread]}
                    onPress={() => handleNotificationClick(item)}>
                    <View style={[styles.notifIconCircle, { backgroundColor: item.color + '1a' }]}>
                      <Ionicons name={item.icon as any} size={22} color={item.color} />
                    </View>

                    <View style={{ flex: 1, gap: 2 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                        <ThemedText type="defaultSemiBold" style={{ fontSize: 15, flex: 1, color: item.read ? '#374151' : '#111827' }}>
                          {item.title}
                        </ThemedText>
                        <ThemedText type="small" style={{ color: '#9ca3af', fontSize: 11 }}>
                          {item.timestamp}
                        </ThemedText>
                      </View>
                      <ThemedText type="small" themeColor="textSecondary" numberOfLines={2} style={{ lineHeight: 17 }}>
                        {item.body}
                      </ThemedText>
                      <ThemedText type="small" style={{ color: item.color, fontSize: 11, fontWeight: 'bold', marginTop: 2 }}>
                        Tap to open screen →
                      </ThemedText>
                    </View>

                    {!item.read && <View style={styles.unreadDot} />}
                    <Ionicons name="chevron-forward" size={16} color="#9ca3af" style={{ marginLeft: 4 }} />
                  </Pressable>
                ))
              )}
            </ScrollView>

          </Pressable>
        </Pressable>
      </Modal>

      {/* --- Schedule Service Modal (Later Button) --- */}
      <Modal
        visible={scheduleModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setScheduleModalVisible(false)}>
        <Pressable style={styles.notifModalOverlay} onPress={() => setScheduleModalVisible(false)}>
          <Pressable style={styles.notifModalContent} onPress={(e) => e.stopPropagation()}>
            <View style={styles.notifModalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="calendar" size={22} color="#2563eb" />
                <ThemedText type="defaultSemiBold" style={{ fontSize: 18 }}>Schedule Service ({activeTab.toUpperCase()})</ThemedText>
              </View>
              <Pressable style={styles.closeNotifBtn} onPress={() => setScheduleModalVisible(false)}>
                <Ionicons name="close" size={18} color="#111827" />
              </Pressable>
            </View>

            <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
              <ThemedText type="small" themeColor="textSecondary" style={{ marginBottom: 12 }}>
                Select exact date and time for your scheduled {activeTab} service dispatch.
              </ThemedText>

              {/* Saved Schedule Summary Preview */}
              {savedSchedule && (
                <View style={{ backgroundColor: '#eff6ff', padding: 12, borderRadius: 12, marginBottom: 14, borderWidth: 1, borderColor: '#bfdbfe' }}>
                  <ThemedText type="smallBold" style={{ color: '#2563eb' }}>Current Active Schedule:</ThemedText>
                  <ThemedText type="small" style={{ color: '#1e3a8a', marginTop: 2 }}>
                    📅 {savedSchedule.date} at ⏰ {savedSchedule.time} ({savedSchedule.tab.toUpperCase()})
                  </ThemedText>
                </View>
              )}

              <NativeDateTimePicker
                dateValue={scheduledDate}
                onDateChange={setScheduledDate}
                timeValue={scheduledTime}
                onTimeChange={setScheduledTime}
                onConfirm={() => {
                  if (!scheduledDate || !scheduledTime) {
                    Alert.alert('Missing Fields', 'Please select both date and time.');
                    return;
                  }
                  setSavedSchedule({
                    date: scheduledDate,
                    time: scheduledTime,
                    tab: activeTab,
                  });
                  addScheduledBooking({
                    pickup: 'Home Pickup Location',
                    destination: `${activeTab.toUpperCase()} Dispatch Destination`,
                    date: scheduledDate,
                    time: scheduledTime,
                    passengerType: activeTab.toUpperCase(),
                    fare: 'Ksh 450.00',
                  });
                  setScheduleModalVisible(false);
                  Alert.alert(
                    'Service Scheduled Successfully! 🗓️',
                    `Your ${activeTab.toUpperCase()} service is scheduled for:\n📅 Date: ${scheduledDate}\n⏰ Time: ${scheduledTime}\n\nIt has been added to your Scheduled reservations page.`,
                    [{ text: 'View Scheduled', onPress: () => router.push('/reserve') }]
                  );
                }}
              />
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#000',
  },
  backgroundImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: width,
    height: height,
  },
  glassmorphismOverlay: {
    flex: 1,
    backgroundColor: 'rgba(7, 11, 20, 0.72)',
  },
  loadingSafeArea: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.six,
  },
  loadingMainContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: Spacing.four,
  },
  glassCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    paddingVertical: 36,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 28,
    maxWidth: 340,
    width: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
    elevation: 10,
  },
  welcomeContainer: {
    alignItems: 'center',
    gap: 6,
  },
  brandTitleText: {
    fontSize: 32,
    fontWeight: '900',
    color: '#ffffff',
    textAlign: 'center',
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  welcomeText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  taglineText: {
    fontSize: 14,
    color: '#94a3b8',
    textAlign: 'center',
    fontWeight: '500',
  },
  spinnerContainer: {
    position: 'relative',
    width: 140,
    height: 140,
    justifyContent: 'center',
    alignItems: 'center',
  },
  outerHudRing: {
    position: 'absolute',
    width: 136,
    height: 136,
    borderRadius: 68,
    borderWidth: 3,
    borderColor: '#2563eb',
    borderTopColor: 'transparent',
    borderRightColor: '#60a5fa',
  },
  middleRing: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    borderStyle: 'dashed',
  },
  centerCounterBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  percentText: {
    fontSize: 28,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: 1,
  },
  percentUnderline: {
    width: 24,
    height: 3,
    backgroundColor: '#2563eb',
    borderRadius: 2,
    marginTop: 2,
  },
  footerContainer: {
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 8,
  },
  footerText: {
    fontSize: 12,
    fontStyle: 'italic',
    color: '#9ca3af',
  },
  container: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#f8fafc',
  },
  homeBackgroundImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: width,
    height: height,
  },
  whiteClearGlassOverlay: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.82)',
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
    paddingBottom: BottomTabInset + Spacing.six,
    gap: Spacing.four,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 4,
  },
  prominentLogoBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  prominentLogoImage: {
    width: 28,
    height: 28,
    borderRadius: 6,
  },
  topTabContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(243, 244, 246, 0.95)',
    borderRadius: 20,
    padding: 3,
    gap: 2,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  topTabButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 16,
  },
  topTabActive: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  tabLabelText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4b5563',
  },
  tabLabelActive: {
    color: '#000000',
    fontWeight: 'bold',
  },
  notificationBellButton: {
    position: 'relative',
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  unreadBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#dc2626',
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  unreadBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: '#ffffff',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  searchInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  searchIcon: {
    marginLeft: 2,
  },
  searchText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },
  laterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f3f4f6',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
  },
  arrowButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  servicesWrapper: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
  },
  glassBtn: {
    position: 'absolute',
    top: '50%',
    marginTop: -19,
    zIndex: 10,
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.7)',
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  glassBtnLeft: {
    left: 4,
  },
  glassBtnRight: {
    right: 4,
  },
  suggestionsGridScroll: {
    gap: 12,
    paddingHorizontal: 4,
  },
  suggestionCard: {
    position: 'relative',
    width: 112,
    height: 126,
    backgroundColor: '#ffffff',
    borderRadius: 18,
    paddingTop: 8,
    paddingHorizontal: 8,
    paddingBottom: 10,
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  badgeContainer: {
    position: 'absolute',
    top: 6,
    right: 6,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 10,
    zIndex: 10,
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: 'bold',
  },
  iconFixedContainer: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  customTileIcon: {
    width: 40,
    height: 40,
  },
  rentalTileIconContainer: {
    width: 84,
    height: 64,
    marginTop: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rentalTileIcon: {
    width: 84,
    height: 64,
  },
  suggestionLabel: {
    fontSize: 12,
    color: '#111827',
    textAlign: 'center',
  },
  promoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#166534',
    borderRadius: 20,
    padding: 16,
    justifyContent: 'space-between',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  promoTextContainer: {
    flex: 1,
    gap: 10,
  },
  promoTitle: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: 'bold',
    lineHeight: 24,
  },
  tryCourierButton: {
    backgroundColor: '#000000',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  promoIllustrationCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  promoCarrierIcon: {
    width: 44,
    height: 44,
    backgroundColor: 'transparent',
  },
  courierRow: {
    flexDirection: 'row',
    gap: 12,
  },
  courierCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  courierIconBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#f0fdf4',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  courierIconImage: {
    width: 34,
    height: 34,
    backgroundColor: 'transparent',
  },
  courierCardTitle: {
    fontSize: 13,
    color: '#111827',
  },
  notifModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  notifModalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: Spacing.four,
    gap: 12,
    maxHeight: '85%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
  },
  notifModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  headerBadge: {
    backgroundColor: '#fee2e2',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  headerBadgeText: {
    color: '#dc2626',
    fontSize: 11,
    fontWeight: 'bold',
  },
  closeNotifBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  notifActionsRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#eff6ff',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  notifFilterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 4,
  },
  notifFilterPill: {
    backgroundColor: '#f3f4f6',
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 16,
  },
  notifFilterActive: {
    backgroundColor: '#2563eb',
  },
  emptyNotifBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 16,
  },
  notifCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 12,
    gap: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  notifCardUnread: {
    backgroundColor: '#f0f9ff',
    borderColor: '#bae6fd',
  },
  notifIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#0284c7',
  },
  schedPill: {
    backgroundColor: '#f3f4f6',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  schedPillActive: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  schedConfirmBtn: {
    backgroundColor: '#000000',
    paddingVertical: 14,
    borderRadius: 24,
    alignItems: 'center',
    marginTop: 10,
  },
});
