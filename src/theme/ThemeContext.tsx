import React, { createContext, useContext, useMemo, useState } from 'react';
import { useColorScheme as useRNColorScheme, Platform } from 'react-native';

export type ThemeMode = 'light' | 'dark' | 'system';

export const lightColors = {
  background: '#F5F7FA',
  surface: '#FFFFFF',
  card: '#FFFFFF',
  text: '#111827',
  textSecondary: '#6B7280',
  border: '#E5E7EB',
  primary: '#2563eb',
  primaryText: '#FFFFFF',
  danger: '#EF4444',
  inputBg: '#FFFFFF',
  tabBar: '#FFFFFF',
  tabBarInactive: '#9CA3AF',
  shadow: '#000000',
  backgroundElement: '#F0F0F3',
  backgroundSelected: '#E0E1E6',
};

export const darkColors = {
  background: '#0B0F1A',
  surface: '#151B2B',
  card: '#151B2B',
  text: '#F9FAFB',
  textSecondary: '#9CA3AF',
  border: '#1F2937',
  primary: '#2563eb',
  primaryText: '#FFFFFF',
  danger: '#F87171',
  inputBg: '#1F2937',
  tabBar: '#111827',
  tabBarInactive: '#6B7280',
  shadow: '#000000',
  backgroundElement: '#212225',
  backgroundSelected: '#2E3135',
};

export type AppColors = typeof lightColors;

type ThemeContextValue = {
  mode: ThemeMode;
  isDark: boolean;
  colors: AppColors;
  setMode: (m: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);
const STORAGE_KEY = 'app_theme_mode';

const getStoredMode = (): ThemeMode => {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        return saved as ThemeMode;
      }
    }
  } catch (e) {
    // fallback
  }
  return 'system';
};

const saveStoredMode = (mode: ThemeMode) => {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, mode);
    }
  } catch (e) {
    // fallback
  }
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useRNColorScheme();
  const [mode, setModeState] = useState<ThemeMode>(getStoredMode);

  const setMode = (m: ThemeMode) => {
    setModeState(m);
    saveStoredMode(m);
  };

  const isDark = mode === 'system' ? systemScheme === 'dark' : mode === 'dark';
  const colors = isDark ? darkColors : lightColors;

  const value = useMemo(
    () => ({ mode, isDark, colors, setMode }),
    [mode, isDark, colors]
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useAppTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    const systemScheme = useRNColorScheme();
    const isDark = systemScheme === 'dark';
    return {
      mode: 'system' as ThemeMode,
      isDark,
      colors: isDark ? darkColors : lightColors,
      setMode: () => {},
    };
  }
  return ctx;
}
