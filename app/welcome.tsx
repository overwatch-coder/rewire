import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Lock, Sun, Moon } from 'lucide-react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedScrollHandler,
  interpolate,
  Extrapolation,
  withSpring,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
  SharedValue,
} from 'react-native-reanimated';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { OnboardingArtwork } from '@/components/RewireMark';
import { VaultService } from '@/services/vault';

const SLIDES = [
  {
    title: 'Break the loop.\nReclaim your focus.',
    body: 'Track clean days, recognize high-risk hours, and\nbuild steady momentum without noise.',
  },
  {
    title: 'Ride out cravings\nin real time',
    body: 'An urge can change over time.\nGuided breathing gives you a moment to pause and choose what to do next.',
  },
  {
    title: 'Private vault locked\non your device',
    body: 'Your reflections stay on this device. Community posts are shared publicly only when you choose to post them.',
  },
];

function TopProgressDash({
  index,
  width,
  scrollX,
  isDark,
  onPress,
}: {
  index: number;
  width: number;
  scrollX: SharedValue<number>;
  isDark: boolean;
  onPress: () => void;
}) {
  const dashStyle = useAnimatedStyle(() => {
    const inputRange = [(index - 1) * width, index * width, (index + 1) * width];
    const dashWidth = interpolate(
      scrollX.value,
      inputRange,
      [18, 30, 18],
      Extrapolation.CLAMP
    );
    const opacity = interpolate(
      scrollX.value,
      inputRange,
      [isDark ? 0.22 : 0.2, 1, isDark ? 0.22 : 0.2],
      Extrapolation.CLAMP
    );
    return {
      width: dashWidth,
      opacity,
    };
  });

  return (
    <Pressable onPress={onPress} hitSlop={12}>
      <Animated.View
        style={[
          styles.topDash,
          {
            backgroundColor: isDark ? '#FFFFFF' : '#111827',
          },
          dashStyle,
        ]}
      />
    </Pressable>
  );
}

function SlidePage({
  item,
  index,
  width,
  scrollX,
  floatY,
  theme,
  isDark,
}: {
  item: (typeof SLIDES)[number];
  index: number;
  width: number;
  scrollX: SharedValue<number>;
  floatY: SharedValue<number>;
  theme: any;
  isDark: boolean;
}) {
  const copyAnimStyle = useAnimatedStyle(() => {
    const inputRange = [(index - 1) * width, index * width, (index + 1) * width];
    const opacity = interpolate(
      scrollX.value,
      inputRange,
      [0, 1, 0],
      Extrapolation.CLAMP
    );
    const translateY = interpolate(
      scrollX.value,
      inputRange,
      [14, 0, 14],
      Extrapolation.CLAMP
    );
    return {
      opacity,
      transform: [{ translateY }],
    };
  });

  const artworkAnimStyle = useAnimatedStyle(() => {
    const inputRange = [(index - 1) * width, index * width, (index + 1) * width];
    const scale = interpolate(
      scrollX.value,
      inputRange,
      [0.86, 1, 0.86],
      Extrapolation.CLAMP
    );
    const opacity = interpolate(
      scrollX.value,
      inputRange,
      [0.2, 1, 0.2],
      Extrapolation.CLAMP
    );
    return {
      opacity,
      transform: [{ translateY: floatY.value }, { scale }],
    };
  });

  return (
    <View style={[styles.slidePage, { width }]}>
      {/* Top Centered Headline + Subtitle (Dynamic Theme Hierarchy) */}
      <Animated.View style={[styles.copyGroup, copyAnimStyle]}>
        <Text style={[styles.headline, { color: theme.textPrimary }]}>
          {item.title}
        </Text>
        <Text style={[styles.body, { color: theme.textSecondary }]}>
          {item.body}
        </Text>
      </Animated.View>

      {/* Center Editorial Illustration Stage */}
      <Animated.View style={[styles.canvasStage, artworkAnimStyle]}>
        {/* Soft Ambient Framing Halo on Light Canvas */}
        {!isDark && (
          <View
            style={[
              styles.characterStageHalo,
              {
                backgroundColor: 'rgba(124, 92, 252, 0.05)',
                borderColor: 'rgba(124, 92, 252, 0.10)',
              },
            ]}
          />
        )}
        <OnboardingArtwork slideIndex={index} />
      </Animated.View>
    </View>
  );
}

export default function OnboardingWalkthroughScreen() {
  const router = useRouter();
  const { theme, isDark, toggleTheme } = useResolveTheme();
  const params = useLocalSearchParams<{ initialSlide?: string }>();
  const parsedSlide = params.initialSlide ? parseInt(params.initialSlide, 10) : 0;
  const initialIndex =
    !isNaN(parsedSlide) && parsedSlide >= 0 && parsedSlide < SLIDES.length
      ? parsedSlide
      : 0;
  const { width } = useWindowDimensions();

  const scrollRef = useRef<Animated.ScrollView>(null);
  const [index, setIndex] = useState(initialIndex);

  const scrollX = useSharedValue(initialIndex * (width || 390));
  const floatY = useSharedValue(0);
  const btnScale = useSharedValue(1);

  useEffect(() => {
    if (initialIndex > 0) {
      setIndex(initialIndex);
      scrollX.value = initialIndex * width;
      const timer = setTimeout(() => {
        scrollRef.current?.scrollTo({ x: initialIndex * width, animated: false });
      }, 80);
      return () => clearTimeout(timer);
    }
  }, [initialIndex, width]);

  useEffect(() => {
    floatY.value = withRepeat(
      withSequence(
        withTiming(-4, { duration: 2200, easing: Easing.inOut(Easing.ease) }),
        withTiming(4, { duration: 2200, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, []);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollX.value = event.contentOffset.x;
    },
  });

  const handleMomentumScrollEnd = (
    e: NativeSyntheticEvent<NativeScrollEvent>
  ) => {
    const nextIdx = Math.round(e.nativeEvent.contentOffset.x / width);
    if (nextIdx !== index && nextIdx >= 0 && nextIdx < SLIDES.length) {
      VaultService.triggerLightHaptic();
      setIndex(nextIdx);
    }
  };

  const scrollToSlide = async (targetIdx: number) => {
    await VaultService.triggerLightHaptic();
    setIndex(targetIdx);
    scrollRef.current?.scrollTo({ x: targetIdx * width, animated: true });
  };

  const handleNext = async () => {
    if (index < SLIDES.length - 1) {
      await scrollToSlide(index + 1);
    } else {
      await VaultService.triggerMediumHaptic();
      router.push('/onboarding' as any);
    }
  };

  const btnAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: btnScale.value }],
  }));

  return (
    <SafeAreaView
      style={[
        styles.container,
        {
          backgroundColor: theme.bgCanvas,
        },
      ]}
    >
      {/* Top Header Row: Theme Switcher on Left & Centered Dashes */}
      <View style={styles.topHeaderRow}>
        {/* Quick Theme Switcher (Sun / Moon) on top left so it never overlaps Expo Go */}
        <Pressable
          accessibilityLabel={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          onPress={() => {
            VaultService.triggerLightHaptic();
            toggleTheme();
          }}
          hitSlop={10}
          style={[
            styles.themeToggleBtn,
            {
              backgroundColor: theme.bgSurface,
              borderColor: theme.borderSubtle,
            },
          ]}
        >
          {isDark ? (
            <Sun size={15} color={Palette.accentGold} strokeWidth={2.4} />
          ) : (
            <Moon size={15} color={Palette.primaryPurple} strokeWidth={2.4} />
          )}
        </Pressable>

        <View style={styles.topDashesRow}>
          {SLIDES.map((_, i) => (
            <TopProgressDash
              key={i}
              index={i}
              width={width}
              scrollX={scrollX}
              isDark={isDark}
              onPress={() => scrollToSlide(i)}
            />
          ))}
        </View>

        <View style={styles.topHeaderSpacer} />
      </View>

      {/* Horizontal Swipeable Pager */}
      <Animated.ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        contentOffset={{ x: initialIndex * width, y: 0 }}
        bounces={true}
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        style={styles.pager}
      >
        {SLIDES.map((item, i) => (
          <SlidePage
            key={i}
            item={item}
            index={i}
            width={width}
            scrollX={scrollX}
            floatY={floatY}
            theme={theme}
            isDark={isDark}
          />
        ))}
      </Animated.ScrollView>

      {/* Bottom Action Footer (Cartwise High-Craft Button Alignment) */}
      <View style={styles.footerBlock}>
        <Animated.View style={btnAnimStyle}>
          <Pressable
            onPressIn={() => {
              btnScale.value = withSpring(0.97, { damping: 15, stiffness: 300 });
            }}
            onPressOut={() => {
              btnScale.value = withSpring(1, { damping: 15, stiffness: 300 });
            }}
            onPress={handleNext}
            style={[
              styles.continueBtn,
              {
                backgroundColor: isDark
                  ? '#FFFFFF'
                  : Palette.primaryPurple,
                shadowColor: isDark ? '#000000' : Palette.primaryPurple,
                shadowOpacity: isDark ? 0.15 : 0.35,
              },
            ]}
          >
            <Text
              style={[
                styles.continueBtnText,
                {
                  color: isDark ? '#111827' : '#FFFFFF',
                },
              ]}
            >
              Continue
            </Text>
          </Pressable>
        </Animated.View>

        <Pressable
          onPress={async () => {
            await VaultService.triggerLightHaptic();
            router.push('/vault-lock' as any);
          }}
          style={styles.unlockLinkRow}
        >
          <Lock size={13} color={theme.textMuted} strokeWidth={2} />
          <Text style={[styles.unlockLinkText, { color: theme.textSecondary }]}>
            Already set up? Unlock Vault
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 8,
    paddingBottom: 14,
  },
  topHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  topHeaderSpacer: {
    width: 36,
  },
  topDashesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  topDash: {
    height: 3.5,
    borderRadius: 99,
  },
  themeToggleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pager: {
    flex: 1,
  },
  slidePage: {
    flex: 1,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    paddingBottom: 8,
  },
  copyGroup: {
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 8,
  },
  headline: {
    fontSize: 28,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: -0.7,
    lineHeight: 35,
  },
  body: {
    fontSize: 13.5,
    lineHeight: 20,
    fontWeight: '400',
    textAlign: 'center',
  },
  canvasStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  characterStageHalo: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    borderWidth: 1,
  },
  footerBlock: {
    paddingHorizontal: 24,
    gap: 12,
    paddingTop: 4,
  },
  continueBtn: {
    width: '100%',
    height: 54,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 4,
  },
  continueBtnText: {
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  unlockLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  unlockLinkText: {
    fontSize: 12.5,
    fontWeight: '500',
  },
});
