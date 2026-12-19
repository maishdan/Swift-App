import * as SplashScreen from 'expo-splash-screen';
import React, { useState, useEffect } from 'react';
import { Dimensions, StyleSheet, View, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

const { width, height } = Dimensions.get('window');

const FULL_WELCOME = "Welcome to Swift Customer App";
const FULL_TAGLINE = "Tap. Ride & Arrive.";

export function AnimatedSplashOverlay() {
  const [visible, setVisible] = useState(true);
  const [progress, setProgress] = useState(0);

  // Typewriter text state
  const [typedWelcome, setTypedWelcome] = useState("");
  const [typedTagline, setTypedTagline] = useState("");

  const spinRotation = useSharedValue(0);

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

  // 2. Progress counter (0 to 100%) over 10 seconds (100ms per 1%)
  useEffect(() => {
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          setTimeout(() => {
            SplashScreen.hideAsync().catch(() => {});
            setVisible(false);
          }, 500);
          return 100;
        }
        return prev + 1;
      });
    }, 100); // 100ms * 100 = 10,000ms = 10 seconds total

    return () => clearInterval(interval);
  }, []);

  // 3. Typewriter effect for Welcome & Tagline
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
        }, 100);
      }
    }, 100);

    return () => clearInterval(welcomeTimer);
  }, []);

  if (!visible) return null;

  return (
    <View style={styles.splashOverlay}>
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

              {/* Swift Customer App Title & Typewriter Welcome */}
              <View style={styles.welcomeContainer}>
                <ThemedText style={styles.brandTitleText}>
                  Swift Customer App
                </ThemedText>
                <ThemedText style={styles.welcomeText}>
                  {typedWelcome}
                </ThemedText>
                <ThemedText style={styles.taglineText}>
                  {typedTagline}
                </ThemedText>
                <ThemedText style={styles.italicSubText}>
                  Get your ride with a one tap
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

const styles = StyleSheet.create({
  splashOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 9999,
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
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 22,
    maxWidth: 360,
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
    fontSize: 26,
    fontWeight: '900',
    color: '#ffffff',
    textAlign: 'center',
    letterSpacing: 1.2,
    marginBottom: 2,
  },
  welcomeText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#ffffff',
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  taglineText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#38bdf8',
    textAlign: 'center',
    letterSpacing: 1,
  },
  italicSubText: {
    fontSize: 13,
    fontStyle: 'italic',
    color: '#cbd5e1',
    textAlign: 'center',
    marginTop: 4,
  },
  spinnerContainer: {
    width: 140,
    height: 140,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  outerHudRing: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 3,
    borderColor: '#0284c7',
    borderStyle: 'dashed',
  },
  middleRing: {
    position: 'absolute',
    width: 108,
    height: 108,
    borderRadius: 54,
    borderWidth: 2,
    borderColor: '#38bdf8',
    borderTopColor: 'transparent',
    borderRightColor: 'transparent',
  },
  centerCounterBox: {
    width: 72,
    height: 72,
    borderWidth: 1.5,
    borderColor: '#0284c7',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(7, 11, 20, 0.85)',
    borderRadius: 14,
  },
  percentText: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  percentUnderline: {
    width: 22,
    height: 3,
    backgroundColor: '#38bdf8',
    marginTop: 4,
    borderRadius: 2,
  },
  footerContainer: {
    alignItems: 'center',
    paddingBottom: Spacing.two,
  },
  footerText: {
    fontSize: 13,
    fontStyle: 'italic',
    color: '#e2e8f0',
    letterSpacing: 0.5,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
});
