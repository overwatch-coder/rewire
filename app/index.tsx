import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withDelay,
  Easing,
} from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { RewireMark } from '@/components/RewireMark';
import { VaultService } from '@/services/vault';

export default function SplashScreenPage() {
  const router = useRouter();
  const { theme } = useResolveTheme();

  const markScale = useSharedValue(0.82);
  const markOpacity = useSharedValue(0);
  const textOpacity = useSharedValue(0);
  const textTranslateY = useSharedValue(10);
  const progress = useSharedValue(0);

  useEffect(() => {
    markOpacity.value = withTiming(1, {
      duration: 400,
      easing: Easing.out(Easing.cubic),
    });
    markScale.value = withSpring(1, {
      damping: 14,
      stiffness: 120,
    });

    textOpacity.value = withDelay(
      160,
      withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) })
    );
    textTranslateY.value = withDelay(
      160,
      withTiming(0, { duration: 420, easing: Easing.out(Easing.cubic) })
    );

    progress.value = withTiming(100, {
      duration: 1500,
      easing: Easing.inOut(Easing.cubic),
    });

    const timer = setTimeout(async () => {
      try {
        const state = await VaultService.loadState();
        if (
          state.userState === 'returning' &&
          (!state.lockConfigured || !state.passcodeConfigured)
        ) {
          router.replace('/vault-lock?mode=setup' as any);
        } else if (state.userState === 'returning' && state.lockConfigured) {
          router.replace('/vault-lock' as any);
        } else if (state.userState === 'returning') {
          router.replace('/(tabs)/dashboard' as any);
        } else {
          router.replace('/welcome' as any);
        }
      } catch {
        router.replace('/welcome' as any);
      }
    }, 1600);

    return () => clearTimeout(timer);
  }, []);

  const markStyle = useAnimatedStyle(() => ({
    opacity: markOpacity.value,
    transform: [{ scale: markScale.value }],
  }));

  const textStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
    transform: [{ translateY: textTranslateY.value }],
  }));

  const barStyle = useAnimatedStyle(() => ({
    width: `${progress.value}%`,
  }));

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.bgCanvas }]}>
      <Pressable
        style={styles.center}
        onPress={() => router.replace('/welcome' as any)}
      >
        <View style={styles.brandWrap}>
          <Animated.View style={markStyle}>
            <RewireMark size={68} />
          </Animated.View>

          <Animated.View style={[styles.textGroup, textStyle]}>
            <Text style={[styles.title, { color: theme.textPrimary }]}>
              Rewire
            </Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              Reset your habits. Reclaim your focus.
            </Text>
          </Animated.View>
        </View>
      </Pressable>

      <View style={styles.footer}>
        <View
          style={[
            styles.track,
            { backgroundColor: theme.bgSurfaceRaised },
          ]}
        >
          <Animated.View
            style={[
              styles.fill,
              { backgroundColor: Palette.primaryPurple },
              barStyle,
            ]}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 28,
    paddingBottom: 42,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandWrap: {
    alignItems: 'center',
  },
  textGroup: {
    alignItems: 'center',
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: -1,
    marginTop: 18,
  },
  subtitle: {
    fontSize: 14.5,
    fontWeight: '400',
    marginTop: 6,
    textAlign: 'center',
  },
  footer: {
    alignItems: 'center',
  },
  track: {
    width: 100,
    height: 2.5,
    borderRadius: 99,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 99,
  },
});
