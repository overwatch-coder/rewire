import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, KeyboardAvoidingView, LogBox, Platform, StyleSheet } from 'react-native';
import 'react-native-reanimated';

import { ResolveThemeProvider, useResolveTheme } from '@/constants/Theme';
import { DialogHost } from '@/components/DialogHost';
import { VaultUnavailable } from '@/components/VaultUnavailable';
import { useAppStatus } from '@/services/appStatus';
import { LockService } from '@/services/lock';
import { enablePrivacyShield } from '@/services/privacyShield';
import { VaultService } from '@/services/vault';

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
  const { status, isAdult, retry } = useAppStatus();

  useEffect(() => {
    void enablePrivacyShield();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'background') LockService.handleBackground();
      if (next === 'active') {
        LockService.handleForeground();
        VaultService.refreshForToday().catch(() => {});
      }
    });
    return () => subscription.remove();
  }, []);

  if (status === 'damaged') return <VaultUnavailable onRetry={retry} />;

  return (
    <ThemeProvider value={isDark ? DarkTheme : DefaultTheme}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {/* Android draws behind the keyboard, so make room for it here. iPhone screens do their own. */}
      <KeyboardAvoidingView behavior="padding" enabled={Platform.OS === 'android'} style={styles.flex}>
      <Stack
        screenOptions={{
          headerShown: false,
          // On iPhone each screen owns the status bar, and <StatusBar> is ignored.
          statusBarStyle: isDark ? 'light' : 'dark',
          animation: 'slide_from_right',
          gestureEnabled: true,
          fullScreenGestureEnabled: true,
        }}
      >
        <Stack.Screen
          name="index"
          options={{ headerShown: false, animation: 'fade', gestureEnabled: false }}
        />
        <Stack.Protected guard={status === 'new'}>
          <Stack.Screen
            name="welcome"
            options={{
              headerShown: false,
              animation: 'fade',
              animationDuration: 350,
              gestureEnabled: false,
            }}
          />
        </Stack.Protected>
        <Stack.Protected guard={status === 'new' && isAdult}>
          <Stack.Screen
            name="onboarding"
            options={{
              headerShown: false,
              animation: 'slide_from_right',
              gestureEnabled: true,
              fullScreenGestureEnabled: true,
            }}
          />
        </Stack.Protected>
        <Stack.Protected guard={status === 'new' || status === 'age-check'}>
          <Stack.Screen name="age-check" />
        </Stack.Protected>
        <Stack.Protected guard={status === 'needs-setup' || status === 'needs-question' || status === 'locked'}>
          <Stack.Screen
            name="vault-lock"
            options={{
              headerShown: false,
              animation: 'fade',
              animationDuration: 300,
              gestureEnabled: false,
            }}
          />
        </Stack.Protected>
        <Stack.Protected guard={status === 'unlocked'}>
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
          <Stack.Screen name="blocked" />
          <Stack.Screen
            name="settings"
            options={{
              headerShown: false,
              animation: 'slide_from_right',
              gestureEnabled: true,
              fullScreenGestureEnabled: true,
            }}
          />
        </Stack.Protected>
        {/* Never guarded: anyone may need help, locked out or not. */}
        <Stack.Screen name="support" />
        {/* Policies can be read before unlocking, e.g. from the age check. */}
        <Stack.Screen name="privacy" />
        <Stack.Screen name="rules" />
        <Stack.Screen name="terms" />
      </Stack>
      </KeyboardAvoidingView>
      <DialogHost />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 } });
