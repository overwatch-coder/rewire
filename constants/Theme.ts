import React, { createContext, useContext, useState, useEffect } from 'react';
import { Appearance } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export const Palette = {
  // Rewire's primary action color. Use red only for urgent SOS actions and errors.
  primaryPurple: '#7C5CFC',
  primaryPurpleHover: '#6946F5',
  primaryPurpleSoft: 'rgba(124, 92, 252, 0.11)',
  primaryPurpleBorder: 'rgba(124, 92, 252, 0.28)',
  onPrimary: '#FFFFFF',

  // Outcome and recovery-state color.
  accentSuccess: '#22C55E',
  accentSuccessSoft: 'rgba(34, 197, 94, 0.14)',
  accentSuccessBorder: 'rgba(34, 197, 94, 0.28)',

  accentGold: '#F59E0B',
  accentGoldSoft: 'rgba(245, 158, 11, 0.12)',
  accentGoldBorder: 'rgba(245, 158, 11, 0.28)',

  accentDanger: '#EF4444',
  accentDangerSoft: 'rgba(239, 68, 68, 0.11)',
  accentDangerBorder: 'rgba(239, 68, 68, 0.26)',

  accentBlue: '#3B82F6',
  accentBlueSoft: 'rgba(59, 130, 246, 0.10)',
  accentBlueBorder: 'rgba(59, 130, 246, 0.28)',

  accentCyan: '#06B6D4',
  accentCyanSoft: 'rgba(6, 182, 212, 0.10)',

  accentPurple: '#7C5CFC',
  accentPurpleSoft: 'rgba(124, 92, 252, 0.11)',

  accentIndigo: '#6366F1',
  accentIndigoSoft: 'rgba(99, 102, 241, 0.10)',
  accentIndigoBorder: 'rgba(99, 102, 241, 0.28)',
  accentLink: '#2E78B7',
  overlayScrim: 'rgba(0, 0, 0, 0.58)',
  vaultOverlay: 'rgba(9, 9, 11, 0.96)',

  // Dark Mode (Obsidian & Soft Violet-Charcoal surfaces)
  dark: {
    bgCanvas: '#0D0D12',
    bgSurface: '#16161E',
    bgSurfaceSoft: '#1B1B25',
    bgSurfaceRaised: '#22222E',
    bgSurfaceElevated: '#2C2C3A',

    borderSubtle: '#232330',
    borderMedium: '#2E2E3E',
    borderStrong: '#45455A',

    textPrimary: '#FFFFFF',
    textSecondary: '#A1A1B5',
    textMuted: '#6E6E82',
    textInverse: '#0D0D12',
    dangerText: '#F87171',
  },

  // Light appearance: white canvas with quiet, tinted surfaces.
  light: {
    bgCanvas: '#FFFFFF',
    bgSurface: '#F7F7FA',
    bgSurfaceSoft: '#F3F2F8',
    bgSurfaceRaised: '#ECEBF3',
    bgSurfaceElevated: '#E2E0EC',

    borderSubtle: '#ECEBF2',
    borderMedium: '#DFDDE8',
    borderStrong: '#9CA3AF',

    textPrimary: '#111827',
    textSecondary: '#6B7280',
    textMuted: '#9CA3AF',
    textInverse: '#FFFFFF',
    dangerText: '#DC2626',
  },
};

export const Radius = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  full: 9999,
};

export type ThemeMode = 'dark' | 'light';
export type ThemeColors = typeof Palette.light;

interface ResolveThemeContextValue {
  mode: ThemeMode;
  isDark: boolean;
  theme: ThemeColors;
  toggleTheme: () => void;
  setMode: (mode: ThemeMode) => void;
}

const THEME_STORAGE_KEY = 'rewire_theme_cartwise_v1';

const ResolveThemeContext = createContext<ResolveThemeContextValue>({
  mode: 'light',
  isDark: false,
  theme: Palette.light,
  toggleTheme: () => {},
  setMode: () => {},
});

export function ResolveThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>('light');

  useEffect(() => {
    SecureStore.getItemAsync(THEME_STORAGE_KEY)
      .then((saved) => {
        if (saved === 'light' || saved === 'dark') {
          setModeState(saved);
        }
      })
      .catch(() => {});
  }, []);

  // Keeps the keyboard, alerts and pickers in the same mode as the app.
  useEffect(() => Appearance.setColorScheme(mode), [mode]);

  const setMode = (nextMode: ThemeMode) => {
    setModeState(nextMode);
    SecureStore.setItemAsync(THEME_STORAGE_KEY, nextMode).catch(() => {});
  };

  const toggleTheme = () => {
    setMode(mode === 'dark' ? 'light' : 'dark');
  };

  const value: ResolveThemeContextValue = {
    mode,
    isDark: mode === 'dark',
    theme: mode === 'dark' ? Palette.dark : Palette.light,
    toggleTheme,
    setMode,
  };

  return React.createElement(ResolveThemeContext.Provider, { value }, children);
}

export function useResolveTheme(): ResolveThemeContextValue {
  return useContext(ResolveThemeContext);
}

export default Palette;
