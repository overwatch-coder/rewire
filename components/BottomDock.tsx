import React from 'react';
import { View, Text, Pressable, StyleSheet, Platform } from 'react-native';
import Svg, { Path, Polyline, Circle, Polygon, Rect, Line } from 'react-native-svg';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { useRouter, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { VaultService } from '@/services/vault';

export type DockTab =
  | 'dashboard'
  | 'challenges'
  | 'emergency-sos'
  | 'ai-coach'
  | 'progress'
  | 'community';

interface BottomDockProps {
  activeTab?: DockTab;
}

function AnimatedTabButton({
  active,
  label,
  onPress,
  color,
  children,
}: {
  active: boolean;
  label: string;
  onPress: () => void;
  color: string;
  children: React.ReactNode;
}) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Pressable
      style={styles.dockItem}
      hitSlop={8}
      onPressIn={() => {
        scale.value = withSpring(0.90, { damping: 16, stiffness: 320 });
      }}
      onPressOut={() => {
        scale.value = withSpring(1, { damping: 12, stiffness: 240 });
      }}
      onPress={onPress}
    >
      <Animated.View style={[styles.tabInner, animatedStyle]}>
        {children}
        <Text
          style={[
            styles.dockLabel,
            {
              color,
              fontWeight: active ? '700' : '600',
            },
          ]}
        >
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

export function BottomDock({ activeTab }: BottomDockProps) {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { isDark } = useResolveTheme();
  const sosScale = useSharedValue(1);

  const currentTab: DockTab =
    activeTab ??
    (pathname.includes('challenges')
      ? 'challenges'
      : pathname.includes('emergency-sos')
        ? 'emergency-sos'
        : pathname.includes('ai-coach')
          ? 'ai-coach'
          : pathname.includes('progress')
            ? 'progress'
            : pathname.includes('community')
              ? 'community'
              : 'dashboard');

  const navigateTo = (route: string) => {
    VaultService.triggerLightHaptic();
    router.replace(route as any);
  };

  const activeColor = Palette.primaryPurple;
  const inactiveColor = isDark ? '#9CA3AF' : '#4B5563';

  const getColor = (tab: DockTab) =>
    currentTab === tab ? activeColor : inactiveColor;

  const sosAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: sosScale.value }],
  }));

  const bottomPadding = Math.max(insets.bottom, 16);

  return (
    <View style={styles.dockOuter}>
      {/* Frosted Glass Background with Hairline Top Border */}
      <View
        style={[
          styles.dockBgContainer,
          {
            backgroundColor: isDark
              ? 'rgba(18, 18, 26, 0.94)'
              : 'rgba(255, 255, 255, 0.96)',
            borderTopColor: isDark
              ? 'rgba(255, 255, 255, 0.10)'
              : 'rgba(0, 0, 0, 0.08)',
          },
        ]}
      >
        <BlurView
          intensity={Platform.OS === 'ios' ? 70 : 40}
          tint={isDark ? 'dark' : 'light'}
          style={StyleSheet.absoluteFill}
        />
      </View>

      <View style={[styles.dockContent, { paddingBottom: bottomPadding }]}>
        {/* 1. Home */}
        <AnimatedTabButton
          active={currentTab === 'dashboard'}
          label="Home"
          color={getColor('dashboard')}
          onPress={() => navigateTo('/(tabs)/dashboard')}
        >
          <Svg
            width={21}
            height={21}
            viewBox="0 0 24 24"
            fill="none"
            stroke={getColor('dashboard')}
            strokeWidth={currentTab === 'dashboard' ? 2.4 : 2}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <Path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <Polyline points="9 22 9 12 15 12 15 22" />
          </Svg>
        </AnimatedTabButton>

        {/* 2. Challenges */}
        <AnimatedTabButton
          active={currentTab === 'challenges'}
          label="Challenges"
          color={getColor('challenges')}
          onPress={() => navigateTo('/(tabs)/challenges')}
        >
          <Svg
            width={21}
            height={21}
            viewBox="0 0 24 24"
            fill="none"
            stroke={getColor('challenges')}
            strokeWidth={currentTab === 'challenges' ? 2.4 : 2}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <Circle cx="12" cy="12" r="10" />
            <Polyline points="12 6 12 12 16 14" />
          </Svg>
        </AnimatedTabButton>

        {/* 3. Center Elevated SOS Button */}
        <View style={styles.sosWrapper}>
          <Pressable
            hitSlop={10}
            onPressIn={() => {
              sosScale.value = withSpring(0.92, { damping: 14, stiffness: 320 });
            }}
            onPressOut={() => {
              sosScale.value = withSpring(1, { damping: 12, stiffness: 220 });
            }}
            onPress={() => navigateTo('/(tabs)/emergency-sos')}
            style={styles.sosPressable}
          >
            <Animated.View style={[styles.dockSosBtn, sosAnimatedStyle]}>
              <LinearGradient
                colors={['#EF4444', '#DC2626']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.sosGradientOrb}
              >
                <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
                  <Polygon
                    points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"
                    fill="#FFFFFF"
                  />
                </Svg>
              </LinearGradient>
            </Animated.View>
          </Pressable>
          <Text
            style={[
              styles.sosLabel,
              {
                color:
                  currentTab === 'emergency-sos'
                    ? Palette.accentDanger
                    : isDark
                      ? '#E2E8F0'
                      : '#374151',
              },
            ]}
          >
            SOS
          </Text>
        </View>

        {/* 4. Reflect */}
        <AnimatedTabButton
          active={currentTab === 'ai-coach'}
          label="Reflect"
          color={getColor('ai-coach')}
          onPress={() => navigateTo('/(tabs)/ai-coach')}
        >
          <Svg
            width={21}
            height={21}
            viewBox="0 0 24 24"
            fill="none"
            stroke={getColor('ai-coach')}
            strokeWidth={currentTab === 'ai-coach' ? 2.4 : 2}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <Path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
            <Path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
          </Svg>
        </AnimatedTabButton>

        {/* 5. Progress */}
        <AnimatedTabButton
          active={currentTab === 'progress'}
          label="Progress"
          color={getColor('progress')}
          onPress={() => navigateTo('/(tabs)/progress')}
        >
          <Svg
            width={21}
            height={21}
            viewBox="0 0 24 24"
            fill="none"
            stroke={getColor('progress')}
            strokeWidth={currentTab === 'progress' ? 2.4 : 2}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <Rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
            <Line x1="16" y1="2" x2="16" y2="6" />
            <Line x1="8" y1="2" x2="8" y2="6" />
            <Line x1="3" y1="10" x2="21" y2="10" />
          </Svg>
        </AnimatedTabButton>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dockOuter: {
    position: 'relative',
    overflow: 'visible',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 8,
  },
  dockBgContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  dockContent: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    paddingTop: 8,
    paddingHorizontal: 8,
    position: 'relative',
    zIndex: 2,
  },
  dockItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  tabInner: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  dockLabel: {
    fontSize: 11,
    letterSpacing: -0.1,
  },
  sosWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 4,
  },
  sosPressable: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  dockSosBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    marginTop: -18,
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  sosGradientOrb: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  sosLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
    marginTop: 2,
  },
});

export default BottomDock;
