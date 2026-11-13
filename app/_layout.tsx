import '../global.css';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Redirect, Stack, ThemeProvider, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { LogBox } from 'react-native';
import 'react-native-reanimated';

import { ResolveThemeProvider, useResolveTheme } from '@/constants/Theme';
import { BiometricVaultModal } from '@/components/BiometricVaultModal';
import { VaultService, VaultState } from '@/services/vault';

LogBox.ignoreLogs(['ImageBackground is deprecated']);

export {
  ErrorBoundary,
} from 'expo-router';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return (
    <ResolveThemeProvider>
      <RootLayoutNav />
    </ResolveThemeProvider>
  );
}

function RootLayoutNav() {
  const { isDark } = useResolveTheme();
  const segments = useSegments();
  const [vaultState, setVaultState] = useState<VaultState | null>(null);

  useEffect(() => VaultService.subscribe(setVaultState), []);

  const isProtectedRoute =
    segments[0] === '(tabs)' || segments[0] === 'community' || segments[0] === 'settings';
  const requiresLock = vaultState?.userState === 'returning';
  const needsSetup =
    requiresLock && (!vaultState?.lockConfigured || !vaultState?.passcodeConfigured);

  if (isProtectedRoute && (!vaultState || (requiresLock && !VaultService.hasSessionAccess()))) {
    return vaultState ? (
      <Redirect href={needsSetup ? '/vault-lock?mode=setup' : '/vault-lock'} />
    ) : null;
  }

  return (
    <ThemeProvider value={isDark ? DarkTheme : DefaultTheme}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          gestureEnabled: true,
          fullScreenGestureEnabled: true,
        }}
      >
        <Stack.Screen
          name="index"
          options={{ headerShown: false, animation: 'fade', gestureEnabled: false }}
        />
        <Stack.Screen
          name="welcome"
          options={{
            headerShown: false,
            animation: 'fade',
            animationDuration: 350,
            gestureEnabled: false,
          }}
        />
        <Stack.Screen
          name="onboarding"
          options={{
            headerShown: false,
            animation: 'slide_from_right',
            gestureEnabled: true,
            fullScreenGestureEnabled: true,
          }}
        />
        <Stack.Screen
          name="vault-lock"
          options={{
            headerShown: false,
            animation: 'fade',
            animationDuration: 300,
            gestureEnabled: false,
          }}
        />
        <Stack.Screen
          name="(tabs)"
          options={{
            headerShown: false,
            animation: 'fade',
            animationDuration: 300,
            gestureEnabled: false,
          }}
        />
        <Stack.Screen
          name="community"
          options={{
            headerShown: false,
            animation: 'slide_from_right',
            gestureEnabled: true,
            fullScreenGestureEnabled: true,
          }}
        />
        <Stack.Screen
          name="community/[roomId]"
          options={{
            headerShown: false,
            animation: 'slide_from_right',
            gestureEnabled: true,
            fullScreenGestureEnabled: true,
          }}
        />
        <Stack.Screen
          name="settings"
          options={{
            headerShown: false,
            animation: 'slide_from_right',
            gestureEnabled: true,
            fullScreenGestureEnabled: true,
          }}
        />
      </Stack>
      <BiometricVaultModal />
    </ThemeProvider>
  );
}
