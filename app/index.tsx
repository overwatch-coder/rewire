import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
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
import { useAppStatus } from '@/services/appStatus';

// The splash plays once per launch. Locking again later returns here silently.
let splashPlayed = false;

export default function SplashScreenPage() {
  const router = useRouter();
  const { theme } = useResolveTheme();
  const { status } = useAppStatus();
  const [showSplash] = useState(!splashPlayed);
  const [ready, setReady] = useState(splashPlayed);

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

    const timer = setTimeout(() => {
      splashPlayed = true;
      setReady(true);
    }, 1600);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (status === 'new') router.replace('/welcome');
    else if (status === 'age-check') router.replace('/age-check');
    else if (status === 'needs-setup' || status === 'needs-question' || status === 'locked') router.replace('/vault-lock');
    else if (status === 'unlocked') router.replace('/(tabs)/dashboard');
  }, [ready, router, status]);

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

  if (!showSplash) {
    return <View style={[styles.container, { backgroundColor: theme.bgCanvas }]} />;
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.bgCanvas }]}>
      <View style={styles.center}>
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
      </View>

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
