import React, { createContext, useContext, useState, useCallback } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  runOnJS,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

type ToastType = 'success' | 'error' | 'info';

type ToastItem = {
  id: number;
  type: ToastType;
  title: string;
  message?: string;
};

type ToastContextType = {
  showToast: (type: ToastType, title: string, message?: string) => void;
};

const ToastContext = createContext<ToastContextType | undefined>(undefined);

const { width } = Dimensions.get('window');

const COLORS = {
  success: { bg: '#16A34A', border: '#15803D', icon: 'checkmark-circle' },
  error: { bg: '#DC2626', border: '#B91C1C', icon: 'close-circle' },
  info: { bg: '#2563EB', border: '#1D4ED8', icon: 'information-circle' },
} as const;

function ToastCard({ item, onDone }: { item: ToastItem; onDone: (id: number) => void }) {
  const translateY = useSharedValue(-120);
  const opacity = useSharedValue(0);
  const translateX = useSharedValue(0);

  React.useEffect(() => {
    translateY.value = withSpring(0, { damping: 16, stiffness: 180 });
    opacity.value = withTiming(1, { duration: 220 });

    const timer = setTimeout(() => {
      opacity.value = withTiming(0, { duration: 220 });
      translateX.value = withTiming(width * 0.5, { duration: 220 }, (finished) => {
        if (finished) runOnJS(onDone)(item.id);
      });
    }, 2800);

    return () => clearTimeout(timer);
  }, []);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }, { translateX: translateX.value }],
    opacity: opacity.value,
  }));

  const c = COLORS[item.type];

  return (
    <Animated.View style={[styles.toast, { backgroundColor: c.bg, borderColor: c.border }, style]}>
      <Ionicons name={c.icon as any} size={22} color="#fff" />
      <View style={{ flex: 1, marginLeft: 10 }}>
        <Text style={styles.title}>{item.title}</Text>
        {!!item.message && <Text style={styles.message}>{item.message}</Text>}
      </View>
    </Animated.View>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((type: ToastType, title: string, message?: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, type, title, message }]);
  }, []);

  const removeToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <View pointerEvents="box-none" style={styles.overlay}>
        {toasts.map((t) => (
          <ToastCard key={t.id} item={t} onDone={removeToast} />
        ))}
      </View>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 50,
    left: 0,
    right: 0,
    alignItems: 'flex-end',
    paddingRight: 12,
    zIndex: 9999,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    width: Math.min(width * 0.82, 340),
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 8,
  },
  title: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  message: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 12,
    marginTop: 2,
  },
});
