import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import { ArrowLeft, Headphones } from 'lucide-react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Palette, useResolveTheme } from '@/constants/Theme';

const runningInExpoGo = Constants.expoGoConfig != null;

export default function CommunityRoomScreen() {
  const { roomId } = useLocalSearchParams<{ roomId: string }>();
  const { theme } = useResolveTheme();

  if (runningInExpoGo || Platform.OS === 'web') {
    return (
      <RoomUnavailableScreen
        title="Live rooms need a development build"
        message={
          runningInExpoGo
            ? 'Expo Go does not include Rewire’s audio-room module. Install the Rewire development build to join spaces. The rest of the app remains available in Expo Go.'
            : 'Audio rooms are available in the Rewire iOS and Android app.'
        }
        theme={theme}
      />
    );
  }

  let nativeRoomModule: { CommunityRoomNative?: React.ComponentType<{ roomId: string }> } | null = null;
  try {
    // Load the native WebRTC package only when this route is opened in a build
    // that can contain its native module. Expo Go can then load other routes.
    nativeRoomModule = require('@/components/CommunityRoomNative');
  } catch {
    nativeRoomModule = null;
  }

  const NativeRoom = nativeRoomModule?.CommunityRoomNative;
  if (!NativeRoom) {
    return (
      <RoomUnavailableScreen
        title="This build cannot open the room"
        message="Install the current Rewire development build with RealtimeKit support, then try again."
        theme={theme}
      />
    );
  }
  return React.createElement(NativeRoom, { roomId });
}

function RoomUnavailableScreen({
  title,
  message,
  theme,
}: {
  title: string;
  message: string;
  theme: ReturnType<typeof useResolveTheme>['theme'];
}) {
  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}>
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to community"
          onPress={() => router.back()}
          style={[styles.backButton, { backgroundColor: theme.bgSurface }]}
        >
          <ArrowLeft size={19} color={theme.textPrimary} />
        </Pressable>
        <Text style={[styles.navTitle, { color: theme.textPrimary }]}>Community space</Text>
      </View>

      <View style={styles.content}>
        <View style={[styles.iconCircle, { backgroundColor: Palette.primaryPurpleSoft }]}>
          <Headphones size={25} color={Palette.primaryPurple} />
        </View>
        <Text style={[styles.title, { color: theme.textPrimary }]}>{title}</Text>
        <Text style={[styles.message, { color: theme.textSecondary }]}>{message}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={styles.backLink}
        >
          <Text style={styles.backLinkText}>Back to community</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  topBar: { minHeight: 58, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  backButton: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  navTitle: { flex: 1, fontSize: 17, fontWeight: '700' },
  content: { flex: 1, paddingHorizontal: 28, justifyContent: 'center', alignItems: 'center', gap: 16 },
  iconCircle: { width: 56, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  title: { maxWidth: 340, fontSize: 23, fontWeight: '700', textAlign: 'center' },
  message: { maxWidth: 360, fontSize: 15, lineHeight: 22, textAlign: 'center' },
  backLink: { minHeight: 48, paddingHorizontal: 16, justifyContent: 'center' },
  backLinkText: { color: Palette.primaryPurple, fontSize: 15, fontWeight: '700' },
});
