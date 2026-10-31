import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { GlassCard } from '@/components/GlassCard';
import {
  Check,
  Zap,
  ShieldCheck,
  Clock,
  ArrowRight,
  Sparkles,
  Heart,
  Moon,
  TrendingUp,
  Award,
  Target,
  CheckCircle2,
} from 'lucide-react-native';
import Animated, {
  useSharedValue,
  useAnimatedProps,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withSequence,
  Easing,
  FadeInDown,
} from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { TopNav } from '@/components/TopNav';
import { ConfirmationSheet } from '@/components/ConfirmationSheet';
import VaultService, { HabitItem, VaultState } from '@/services/vault';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

function AnimatedHabitRow({
  habit,
  isLast,
  onToggle,
  theme,
}: {
  habit: HabitItem;
  isLast: boolean;
  onToggle: () => void;
  theme: any;
}) {
  const rowScale = useSharedValue(1);
  const checkScale = useSharedValue(habit.doneToday ? 1 : 0.85);

  useEffect(() => {
    checkScale.value = withSpring(habit.doneToday ? 1 : 0.85, {
      damping: 12,
      stiffness: 240,
    });
  }, [habit.doneToday]);

  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ scale: rowScale.value }],
  }));

  const checkStyle = useAnimatedStyle(() => ({
    transform: [{ scale: checkScale.value }],
  }));

  return (
    <Pressable
      onPressIn={() => {
        rowScale.value = withSpring(0.985, { damping: 18, stiffness: 300 });
      }}
      onPressOut={() => {
        rowScale.value = withSpring(1, { damping: 16, stiffness: 260 });
      }}
      onPress={onToggle}
      style={[
        styles.habitRow,
        !isLast && {
          borderBottomWidth: 1,
          borderBottomColor: theme.borderSubtle,
        },
      ]}
    >
      <Animated.View style={[styles.habitInner, rowStyle]}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            style={[
              styles.habitTitle,
              {
                color: habit.doneToday
                  ? theme.textSecondary
                  : theme.textPrimary,
              },
            ]}
          >
            {habit.title}
          </Text>
          <Text style={[styles.habitSub, { color: theme.textMuted }]}>
            {habit.desc}
          </Text>
        </View>

        <Animated.View
          style={[
            styles.checkCircle,
            {
              backgroundColor: habit.doneToday
                ? Palette.primaryPurple
                : 'transparent',
              borderColor: habit.doneToday
                ? Palette.primaryPurple
                : theme.borderStrong,
            },
            checkStyle,
          ]}
        >
          {habit.doneToday && (
            <Check size={12} color="#FFFFFF" strokeWidth={2.8} />
          )}
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

export default function DashboardScreen() {
  const router = useRouter();
  const { theme } = useResolveTheme();

  const [vaultState, setVaultState] = useState<VaultState | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());
  const [showConfirmSheet, setShowConfirmSheet] = useState(false);

  const size = 192;
  const strokeWidth = 6.5;
  const radius = 85;
  const circumference = 2 * Math.PI * radius;

  const arcOffset = useSharedValue(circumference);
  const ringScale = useSharedValue(0.94);
  const pledgeScale = useSharedValue(1);

  useEffect(() => {
    ringScale.value = withSpring(1, { damping: 14, stiffness: 140 });

    const unsub = VaultService.subscribe((s) => {
      setVaultState(s);
      const elapsedSec = Math.max(
        0,
        Math.floor((Date.now() - s.streakStartTimestamp) / 1000)
      );
      const days = Math.max(1, Math.floor(elapsedSec / 86400));
      const target = s.milestoneDays || 7;
      const progressRatio = Math.min(1, Math.max(0.12, days / target));
      arcOffset.value = withTiming(circumference * (1 - progressRatio), {
        duration: 900,
        easing: Easing.out(Easing.cubic),
      });
    });

    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);

    return () => {
      unsub();
      clearInterval(interval);
    };
  }, []);

  const animatedCircleProps = useAnimatedProps(() => ({
    strokeDashoffset: arcOffset.value,
  }));

  const animatedRingStyle = useAnimatedStyle(() => ({
    transform: [{ scale: ringScale.value }],
  }));

  const animatedPledgeStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pledgeScale.value }],
  }));

  const startTs =
    vaultState?.streakStartTimestamp ??
    Date.now() - (7 * 86400 + 14 * 3600 + 32 * 60) * 1000;
  const totalElapsedSeconds = Math.max(0, Math.floor((nowMs - startTs) / 1000));
  const daysClean = Math.max(1, Math.floor(totalElapsedSeconds / 86400));
  const hours = Math.floor((totalElapsedSeconds % 86400) / 3600);
  const minutes = Math.floor((totalElapsedSeconds % 3600) / 60);
  const seconds = totalElapsedSeconds % 60;
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  const tickerString = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;

  const todayStr = new Date().toISOString().slice(0, 10);
  const pledged = vaultState?.lastPledgeDate === todayStr;
  const milestoneDays = vaultState?.milestoneDays ?? 7;
  const daysRemaining = Math.max(0, milestoneDays - daysClean);

  const reclaimedHours = (daysClean * 3.1).toFixed(1);
  const urgesPassed = vaultState?.urgesPassed ?? 14;
  const slipCount = vaultState?.slipDays?.length ?? 0;
  const cleanRate = Math.max(0, Math.round(((28 - slipCount) / 28) * 100));
  const habits = (vaultState?.habits ?? []).slice(0, 3);

  const handleTogglePledge = async () => {
    await VaultService.triggerMediumHaptic();
    pledgeScale.value = withSequence(
      withSpring(0.95, { damping: 14, stiffness: 320 }),
      withSpring(1, { damping: 12, stiffness: 220 })
    );
    const nextPledged = !pledged;
    await VaultService.saveState({
      lastPledgeDate: nextPledged ? todayStr : null,
    });
    if (nextPledged) {
      setShowConfirmSheet(true);
    }
  };

  const toggleHabit = async (id: string) => {
    await VaultService.triggerLightHaptic();
    if (!vaultState) return;
    const nextHabits = vaultState.habits.map((h) => {
      if (h.id !== id) return h;
      const nextDone = !h.doneToday;
      return {
        ...h,
        doneToday: nextDone,
        progressDays: nextDone
          ? Math.min(h.targetDays, h.progressDays + 1)
          : Math.max(0, h.progressDays - 1),
      };
    });
    await VaultService.saveState({ habits: nextHabits });
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}
    >
      <TopNav title="Rewire" leftType="brand" rightType="lock" />

      <ScrollView
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Hero Focus Card with Radial Streak Progress Ring */}
        <Animated.View entering={FadeInDown.duration(320)}>
          <GlassCard
            borderRadius={26}
            style={styles.heroGlassCard}
          >
            {/* Top Horizon Unified Bar */}
            <View style={styles.heroTopRow}>
              <View
                style={[
                  styles.horizonUnifiedCapsule,
                  {
                    backgroundColor: theme.bgSurfaceSoft,
                    borderColor: theme.borderSubtle,
                  },
                ]}
              >
                <View style={styles.horizonPillSection}>
                  <Target size={13} color={Palette.primaryPurple} strokeWidth={2.4} />
                  <Text style={[styles.horizonTargetText, { color: theme.textPrimary }]}>
                    Target: {milestoneDays} Days
                  </Text>
                </View>

                <View
                  style={[
                    styles.horizonDivider,
                    { backgroundColor: theme.borderMedium },
                  ]}
                />

                <View style={styles.horizonPillSection}>
                  {daysRemaining <= 0 ? (
                    <>
                      <CheckCircle2 size={13} color={Palette.accentSuccess} strokeWidth={2.4} />
                      <Text
                        style={[
                          styles.horizonStatusText,
                          { color: Palette.accentSuccess, fontWeight: '700' },
                        ]}
                      >
                        Milestone Achieved
                      </Text>
                    </>
                  ) : (
                    <>
                      <Clock size={13} color={theme.textSecondary} strokeWidth={2} />
                      <Text
                        style={[
                          styles.horizonStatusText,
                          { color: theme.textSecondary, fontWeight: '600' },
                        ]}
                      >
                        {daysRemaining}d to Milestone
                      </Text>
                    </>
                  )}
                </View>
              </View>
            </View>

            {/* Liquid Radial Progress Ring */}
            <Animated.View style={[styles.ringWrapper, animatedRingStyle]}>
              <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
                <Defs>
                  {/* Glowing Liquid Gradient for Streak Ring */}
                  <LinearGradient id="liquidProgressGrad" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0%" stopColor="#7C5CFC" />
                    <Stop offset="55%" stopColor="#A855F7" />
                    <Stop offset="100%" stopColor="#22C55E" />
                  </LinearGradient>
                  {/* Underglow Gradient */}
                  <LinearGradient id="liquidProgressGlow" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0%" stopColor="#7C5CFC" stopOpacity="0.45" />
                    <Stop offset="100%" stopColor="#22C55E" stopOpacity="0.45" />
                  </LinearGradient>
                </Defs>

                {/* Background Track */}
                <Circle
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  stroke={theme.borderSubtle}
                  strokeWidth={strokeWidth}
                  fill="none"
                />

                {/* Liquid Glowing Understroke */}
                <AnimatedCircle
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  stroke="url(#liquidProgressGlow)"
                  strokeWidth={14}
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray={`${circumference} ${circumference}`}
                  animatedProps={animatedCircleProps}
                />

                {/* Sharp Core Liquid Stream */}
                <AnimatedCircle
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  stroke="url(#liquidProgressGrad)"
                  strokeWidth={strokeWidth}
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray={`${circumference} ${circumference}`}
                  animatedProps={animatedCircleProps}
                />
              </Svg>

              {/* Frosted Center Glass Medallion */}
              <View
                style={[
                  styles.ringCenter,
                  styles.ringCenterMedallion,
                  {
                    backgroundColor: theme.bgSurfaceSoft,
                    borderColor: theme.borderMedium,
                  },
                ]}
              >
                <Text style={[styles.dayCount, { color: theme.textPrimary }]}>
                  {daysClean}
                </Text>
                <Text style={[styles.dayUnit, { color: theme.textSecondary }]}>
                  DAYS CLEAN
                </Text>
                <Text style={[styles.ticker, { color: Palette.primaryPurple }]}>
                  {tickerString}
                </Text>
              </View>
            </Animated.View>

            {/* Full-Width Primary Action Button */}
            <Animated.View style={[styles.pledgeWrap, animatedPledgeStyle]}>
              <Pressable
                onPressIn={() => {
                  pledgeScale.value = withSpring(0.97, {
                    damping: 16,
                    stiffness: 280,
                  });
                }}
                onPressOut={() => {
                  pledgeScale.value = withSpring(1, {
                    damping: 14,
                    stiffness: 220,
                  });
                }}
                onPress={handleTogglePledge}
                style={[
                  styles.pledgeBtn,
                  {
                    backgroundColor: pledged
                      ? Palette.accentSuccessSoft
                      : Palette.primaryPurple,
                    borderColor: pledged
                      ? Palette.accentSuccessBorder
                      : Palette.primaryPurple,
                  },
                ]}
              >
                {pledged ? (
                  <>
                    <Check
                      size={16}
                      color={Palette.accentSuccess}
                      strokeWidth={2.8}
                    />
                    <Text
                      style={[
                        styles.pledgeBtnText,
                        { color: Palette.accentSuccess },
                      ]}
                    >
                      Committed for Today · Shield Armed
                    </Text>
                  </>
                ) : (
                  <>
                    <Sparkles size={16} color="#FFFFFF" strokeWidth={2.4} />
                    <Text style={[styles.pledgeBtnText, { color: '#FFFFFF' }]}>
                      Commit to Next 24 Clean Hours
                    </Text>
                  </>
                )}
              </Pressable>
            </Animated.View>
          </GlassCard>
        </Animated.View>

        {/* 2. Key Metrics Bento Strip (Liquid Glass 3 Columns) */}
        <Animated.View
          entering={FadeInDown.delay(60).duration(320)}
          style={{ marginVertical: 4 }}
        >
          <GlassCard borderRadius={20} contentStyle={styles.metricsBand}>
            <View style={styles.metricCell}>
              <Text style={[styles.metricValue, { color: theme.textPrimary }]}>
                {reclaimedHours}h
              </Text>
              <Text style={[styles.metricLabel, { color: theme.textMuted }]}>
                Reclaimed
              </Text>
            </View>

            <View
              style={[
                styles.metricRule,
                { backgroundColor: theme.borderSubtle },
              ]}
            />

            <View style={styles.metricCell}>
              <View style={styles.metricValRow}>
                <Text style={[styles.metricValue, { color: theme.textPrimary }]}>
                  {urgesPassed}
                </Text>
                <View
                  style={[
                    styles.miniGreenPill,
                    { backgroundColor: Palette.accentSuccessSoft },
                  ]}
                >
                  <Text
                    style={[
                      styles.miniGreenPillText,
                      { color: Palette.accentSuccess },
                    ]}
                  >
                    passed
                  </Text>
                </View>
              </View>
              <Text style={[styles.metricLabel, { color: theme.textMuted }]}>
                Urges Defeated
              </Text>
            </View>

            <View
              style={[
                styles.metricRule,
                { backgroundColor: theme.borderSubtle },
              ]}
            />

            <View style={styles.metricCell}>
              <Text style={[styles.metricValue, { color: theme.textPrimary }]}>
                {cleanRate}%
              </Text>
              <Text style={[styles.metricLabel, { color: theme.textMuted }]}>
                Clean Rate
              </Text>
            </View>
          </GlassCard>
        </Animated.View>

        {/* 3. Fast Urge SOS Reset Shortcut (Clean Frosted Glass) */}
        <Animated.View
          entering={FadeInDown.delay(120).duration(320)}
          style={{ marginVertical: 4 }}
        >
          <GlassCard
            borderRadius={20}
            contentStyle={styles.sosCard}
          >
            <View style={styles.sosLeftBlock}>
              <View style={styles.sosIconWrap}>
                <Zap size={18} color="#FFFFFF" strokeWidth={2.4} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.sosCardTitle, { color: theme.textPrimary }]}>
                  Urge Surfer · 4-7-8 Breathing
                </Text>
                <Text style={[styles.sosCardSub, { color: theme.textSecondary }]}>
                  Reset your nervous system before reacting. Urges fade in minutes.
                </Text>
              </View>
            </View>

            <Pressable
              onPress={() => {
                VaultService.triggerMediumHaptic();
                router.replace('/(tabs)/emergency-sos' as any);
              }}
              style={[
                styles.sosActionBtn,
                { backgroundColor: Palette.primaryTealSoft },
              ]}
            >
              <Text
                style={[
                  styles.sosActionText,
                  { color: Palette.primaryPurple },
                ]}
              >
                Start Reset
              </Text>
              <ArrowRight size={13} color={Palette.primaryPurple} strokeWidth={2.4} />
            </Pressable>
          </GlassCard>
        </Animated.View>

        {/* 4. Daily Neuro-Routines (Synced with VaultService) */}
        <Animated.View
          entering={FadeInDown.delay(180).duration(320)}
          style={styles.section}
        >
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              Daily routines
            </Text>
            <Pressable
              onPress={() => {
                VaultService.triggerLightHaptic();
                router.replace('/(tabs)/challenges' as any);
              }}
              hitSlop={8}
            >
              <Text style={[styles.sectionLink, { color: Palette.primaryPurple }]}>
                See all
              </Text>
            </Pressable>
          </View>

          <GlassCard borderRadius={22} contentStyle={styles.insetGroup}>
            {habits.map((h, idx) => (
              <AnimatedHabitRow
                key={h.id}
                habit={h}
                isLast={idx === habits.length - 1}
                onToggle={() => toggleHabit(h.id)}
                theme={theme}
              />
            ))}
          </GlassCard>
        </Animated.View>

        {/* 5. Anonymous Community Pulse */}
        <Animated.View
          entering={FadeInDown.delay(240).duration(320)}
          style={styles.section}
        >
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              Community
            </Text>
            <View style={styles.liveCountRow}>
              <View style={styles.liveDot} />
              <Text
                style={[
                  styles.liveCountText,
                  { color: Palette.accentSuccess },
                ]}
              >
                42 clean right now
              </Text>
            </View>
          </View>

          <Pressable
            onPress={() => {
              VaultService.triggerLightHaptic();
              router.push('/community' as any);
            }}
            style={[
              styles.communityPreviewCard,
              {
                backgroundColor: theme.bgSurface,
                borderColor: theme.borderSubtle,
              },
            ]}
          >
            <View style={styles.commTopRow}>
              <View style={styles.commAuthorRow}>
                <View
                  style={[
                    styles.commAvatar,
                    { backgroundColor: Palette.primaryTealSoft },
                  ]}
                >
                  <Text
                    style={[
                      styles.commAvatarText,
                      { color: Palette.primaryPurple },
                    ]}
                  >
                    CS
                  </Text>
                </View>
                <View>
                  <Text style={[styles.commName, { color: theme.textPrimary }]}>
                    CleanSlate_21
                  </Text>
                  <Text style={[styles.commMeta, { color: theme.textMuted }]}>
                    Day 21 · Milestone passed
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.commPill,
                  { backgroundColor: Palette.accentSuccessSoft },
                ]}
              >
                <Text
                  style={[
                    styles.commPillText,
                    { color: Palette.accentSuccess },
                  ]}
                >
                  +88 Strength
                </Text>
              </View>
            </View>

            <Text
              numberOfLines={2}
              style={[styles.commBodyText, { color: theme.textSecondary }]}
            >
              "Three weeks in. The morning brain fog is gone and sleep is deeper.
              Leaving my phone outside the bedroom overnight was the game changer."
            </Text>

            <View style={styles.commBottomLinkRow}>
              <Text
                style={[
                  styles.commEnterVaultLink,
                  { color: Palette.primaryPurple },
                ]}
              >
                Open anonymous peer vault
              </Text>
              <ArrowRight size={13} color={Palette.primaryPurple} strokeWidth={2.4} />
            </View>
          </Pressable>
        </Animated.View>
      </ScrollView>

      {/* Confirmation Sheet when committing to 24h */}
      <ConfirmationSheet
        visible={showConfirmSheet}
        title="Commitment Locked"
        subtitle={`Your focus commitment for today is secured in your on-device vault. Target: ${milestoneDays} clean days.`}
        primaryLabel="Done"
        secondaryLabel="Dismiss"
        onPrimaryPress={() => setShowConfirmSheet(false)}
        onSecondaryPress={() => setShowConfirmSheet(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 110,
    gap: 18,
  },
  heroCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
    gap: 16,
  },
  heroGlassCard: {
    padding: 20,
    alignItems: 'center',
    gap: 16,
  },
  heroTopRow: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  horizonUnifiedCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    gap: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  horizonPillSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  horizonTargetText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  horizonDivider: {
    width: 1,
    height: 12,
    borderRadius: 1,
  },
  horizonStatusText: {
    fontSize: 12,
    letterSpacing: -0.1,
  },
  ringWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  ringCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  ringCenterMedallion: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  dayCount: {
    fontSize: 48,
    fontWeight: '800',
    letterSpacing: -1.5,
    lineHeight: 52,
  },
  dayUnit: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  ticker: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  pledgeWrap: {
    width: '100%',
  },
  pledgeBtn: {
    width: '100%',
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pledgeBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  metricsBand: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 14,
    paddingHorizontal: 8,
  },
  metricCell: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  metricValRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metricValue: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  metricLabel: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  metricRule: {
    width: 1,
    height: 26,
  },
  miniGreenPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 99,
  },
  miniGreenPillText: {
    fontSize: 9.5,
    fontWeight: '700',
  },
  sosCard: {
    padding: 16,
    gap: 12,
  },
  sosLeftBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sosIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F43F5E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosCardTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  sosCardSub: {
    fontSize: 12,
    lineHeight: 16,
  },
  sosActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 38,
    borderRadius: 10,
  },
  sosActionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  sectionLink: {
    fontSize: 13,
    fontWeight: '600',
  },
  insetGroup: {
    overflow: 'hidden',
  },
  habitRow: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  habitInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  habitTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  habitSub: {
    fontSize: 12,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#22C55E',
  },
  liveCountText: {
    fontSize: 12,
    fontWeight: '600',
  },
  communityPreviewCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  commTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  commAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  commAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  commAvatarText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  commName: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  commMeta: {
    fontSize: 11,
  },
  commPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
  },
  commPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  commBodyText: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  commBottomLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingTop: 2,
  },
  commEnterVaultLink: {
    fontSize: 12.5,
    fontWeight: '700',
  },
});
