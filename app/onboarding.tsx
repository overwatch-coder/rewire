import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Check,
  Sparkles,
  ShieldCheck,
  Moon,
  Heart,
  Zap,
  Compass,
  Clock,
  Smartphone,
  Award,
  Lock,
} from 'lucide-react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedScrollHandler,
  withSpring,
  interpolate,
  Extrapolation,
  FadeInDown,
  LinearTransition,
  SharedValue,
} from 'react-native-reanimated';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { VaultService, HabitItem } from '@/services/vault';

const GOALS = [
  {
    id: 'Mental Clarity',
    title: 'Mental Clarity',
    desc: 'Build routines that support the focus you want',
    tag: 'Focus',
    Icon: Sparkles,
  },
  {
    id: 'Self-Respect',
    title: 'Self-Respect',
    desc: 'Keep promises to yourself',
    tag: 'Integrity',
    Icon: ShieldCheck,
  },
  {
    id: 'Bedtime Peace',
    title: 'Bedtime Peace',
    desc: 'Sleep without phone scrolling',
    tag: 'Rest',
    Icon: Moon,
  },
  {
    id: 'Real Connection',
    title: 'Real Presence',
    desc: 'Calm attention around others',
    tag: 'Connection',
    Icon: Heart,
  },
  {
    id: 'Physical Energy',
    title: 'Physical Drive',
    desc: 'Make space for activities that feel energizing',
    tag: 'Vitality',
    Icon: Zap,
  },
  {
    id: 'Inner Calm',
    title: 'Inner Composure',
    desc: 'Steady under work stress',
    tag: 'Balance',
    Icon: Compass,
  },
];

const TRIGGERS = [
  {
    id: 'Bed Curfew',
    title: 'Late Night in Bed',
    window: '11 PM – 2 AM',
    desc: 'Alone in a dark room with phone within reach',
    shieldTitle: '10:30 PM Bedroom Curfew',
    shieldRule: 'Charge phone outside the bedroom overnight',
    Icon: Moon,
  },
  {
    id: 'Boredom Shield',
    title: 'Unstructured Downtime',
    window: 'Weekends',
    desc: 'Home alone with no structured plan',
    shieldTitle: '5-Minute Physical Reset',
    shieldRule: 'Step outside for a walk or 20 pushups when restless',
    Icon: Clock,
  },
  {
    id: 'Stress SOS',
    title: 'Work & Study Burnout',
    window: 'Evenings',
    desc: 'Turning to a screen when work or study feels stressful',
    shieldTitle: 'Pause and breathe',
    shieldRule: 'Try a few guided breathing cycles before choosing what to do next',
    Icon: Zap,
  },
  {
    id: 'Feed Boundary',
    title: 'Algorithmic Video Feeds',
    window: 'Anytime',
    desc: 'Short-form feeds triggering automatic loops',
    shieldTitle: 'Evening Feed Cutoff',
    shieldRule: 'Close short-form social feeds after 8:00 PM',
    Icon: Smartphone,
  },
];

const MILESTONES = [
  {
    days: 7,
    label: '7 Days',
    tier: 'First Week',
    desc: 'Track your routine and notice what supports your goals',
  },
  {
    days: 14,
    label: '14 Days',
    tier: 'Two Weeks',
    desc: 'Keep practicing routines that fit your life and goals',
  },
  {
    days: 30,
    label: '30 Days',
    tier: 'One Month',
    desc: 'Review your progress and decide what you want to focus on next',
  },
];

function AnimatedSegment({
  index,
  scrollX,
  width,
  inactiveColor,
}: {
  index: number;
  scrollX: SharedValue<number>;
  width: number;
  inactiveColor: string;
}) {
  const fillStyle = useAnimatedStyle(() => {
    const progress = interpolate(
      scrollX.value,
      [(index - 1) * width, index * width],
      [index === 0 ? 1 : 0, 1],
      Extrapolation.CLAMP
    );
    return {
      width: `${Math.round(progress * 100)}%`,
    };
  });

  return (
    <View style={[styles.segmentTrack, { backgroundColor: inactiveColor }]}>
      <Animated.View
        style={[
          styles.segmentFill,
          { backgroundColor: Palette.primaryTeal },
          fillStyle,
        ]}
      />
    </View>
  );
}

function GoalBentoTile({
  item,
  active,
  onPress,
  theme,
  tileWidth,
}: {
  item: (typeof GOALS)[number];
  active: boolean;
  onPress: () => void;
  theme: any;
  tileWidth: number;
}) {
  const scale = useSharedValue(1);
  const IconComp = item.Icon;

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={[{ width: tileWidth, flexShrink: 0 }, animStyle]}>
      <Pressable
        onPressIn={() => {
          scale.value = withSpring(0.96, { damping: 16, stiffness: 300 });
        }}
        onPressOut={() => {
          scale.value = withSpring(1, { damping: 14, stiffness: 240 });
        }}
        onPress={onPress}
        style={[
          styles.bentoCard,
          {
            backgroundColor: active
              ? 'rgba(124, 92, 252, 0.12)'
              : theme.bgSurfaceSoft || '#F7F7FA',
            borderColor: active
              ? Palette.primaryPurple
              : theme.borderMedium || '#DFDDE8',
          },
        ]}
      >
        <View style={styles.bentoTopRow}>
          <View
            style={[
              styles.tileTag,
              {
                backgroundColor: active
                  ? Palette.primaryPurple
                  : theme.bgSurfaceRaised,
              },
            ]}
          >
            <Text
              style={[
                styles.tileTagText,
                { color: active ? '#FFFFFF' : theme.textMuted },
              ]}
            >
              {item.tag}
            </Text>
          </View>

          <View
            style={[
              styles.bentoCheck,
              {
                backgroundColor: active ? Palette.primaryPurple : 'transparent',
                borderColor: active
                  ? Palette.primaryPurple
                  : theme.borderStrong,
              },
            ]}
          >
            {active && <Check size={11} color="#FFFFFF" strokeWidth={3} />}
          </View>
        </View>

        <View style={styles.tileBody}>
          <IconComp
            size={24}
            color={active ? Palette.primaryPurple : theme.textSecondary}
            strokeWidth={2.1}
          />
          <View style={styles.tileTextWrap}>
            <Text
              style={[
                styles.bentoTitle,
                {
                  color: theme.textPrimary,
                  fontWeight: active ? '700' : '600',
                },
              ]}
            >
              {item.title}
            </Text>
            <Text
              style={[styles.bentoDesc, { color: theme.textSecondary }]}
              numberOfLines={2}
            >
              {item.desc}
            </Text>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default function PersonalSetupScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ initialStep?: string }>();
  const parsedStep = params.initialStep ? parseInt(params.initialStep, 10) : 1;
  const initialStep = (parsedStep >= 1 && parsedStep <= 3 ? parsedStep : 1) as 1 | 2 | 3;
  const { theme } = useResolveTheme();
  const { width: rawWidth } = useWindowDimensions();
  const width = rawWidth > 100 ? rawWidth : 393;
  const tileWidth = Math.floor((width - 44 - 12) / 2);
  const pagerRef = useRef<Animated.ScrollView>(null);

  const [step, setStep] = useState<1 | 2 | 3>(initialStep);
  const [selectedGoals, setSelectedGoals] = useState<string[]>([
    'Mental Clarity',
    'Self-Respect',
  ]);
  const [selectedTriggers, setSelectedTriggers] = useState<string[]>([
    'Bed Curfew',
    'Stress SOS',
  ]);
  const [selectedMilestone, setSelectedMilestone] = useState<number>(7);
  const [curfewEnabled, setCurfewEnabled] = useState(true);

  const scrollX = useSharedValue((initialStep - 1) * (width || 390));
  const btnScale = useSharedValue(1);
  const momentumFill = useSharedValue(0.45);

  useEffect(() => {
    const ratio = Math.min(1, Math.max(0.2, selectedGoals.length / 4));
    momentumFill.value = withSpring(ratio, { damping: 16, stiffness: 180 });
  }, [selectedGoals.length]);

  const momentumBarStyle = useAnimatedStyle(() => ({
    width: `${Math.round(momentumFill.value * 100)}%`,
  }));

  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollX.value = event.contentOffset.x;
    },
  });

  const handleMomentumScrollEnd = (
    e: NativeSyntheticEvent<NativeScrollEvent>
  ) => {
    const newIndex = Math.round(e.nativeEvent.contentOffset.x / width);
    const nextStep = Math.min(Math.max(newIndex + 1, 1), 3) as 1 | 2 | 3;
    if (nextStep !== step) {
      setStep(nextStep);
      VaultService.triggerLightHaptic();
    }
  };

  const toggleGoal = async (id: string) => {
    await VaultService.triggerLightHaptic();
    if (selectedGoals.includes(id)) {
      if (selectedGoals.length > 1) {
        setSelectedGoals(selectedGoals.filter((item) => item !== id));
      }
    } else {
      setSelectedGoals([...selectedGoals, id]);
    }
  };

  const toggleTrigger = async (id: string) => {
    await VaultService.triggerLightHaptic();
    if (selectedTriggers.includes(id)) {
      if (selectedTriggers.length > 1) {
        setSelectedTriggers(selectedTriggers.filter((item) => item !== id));
      }
    } else {
      setSelectedTriggers([...selectedTriggers, id]);
    }
  };

  const handleBack = async () => {
    await VaultService.triggerLightHaptic();
    if (step > 1) {
      const prevStep = (step - 1) as 1 | 2 | 3;
      setStep(prevStep);
      pagerRef.current?.scrollTo({
        x: (prevStep - 1) * width,
        animated: true,
      });
    } else {
      router.back();
    }
  };

  const handleContinue = async () => {
    await VaultService.triggerLightHaptic();
    if (step < 3) {
      const nextStep = (step + 1) as 1 | 2 | 3;
      setStep(nextStep);
      pagerRef.current?.scrollTo({
        x: (nextStep - 1) * width,
        animated: true,
      });
    } else {
      await VaultService.triggerMediumHaptic();

      const generatedHabits: HabitItem[] = [
        {
          id: 'curfew',
          category: 'daily',
          title: 'Bedroom phone curfew',
          desc: 'Leave phone charging outside bedroom at 10:30 PM',
          progressDays: 7,
          targetDays: selectedMilestone,
          doneToday: curfewEnabled,
        },
        {
          id: 'walk',
          category: 'daily',
          title: 'Evening physical reset',
          desc: '10-minute walk, stretch, or 20 pushups before sleep',
          progressDays: 5,
          targetDays: selectedMilestone,
          doneToday: false,
        },
        {
          id: 'cold',
          category: 'daily',
          title: 'Morning screen delay',
          desc: 'Wait 20 minutes after waking before checking phone',
          progressDays: 6,
          targetDays: selectedMilestone,
          doneToday: true,
        },
        {
          id: 'social',
          category: 'detox',
          title: 'Short-form feed boundary',
          desc: 'Close algorithmic video feeds after 8:00 PM',
          progressDays: 7,
          targetDays: Math.max(14, selectedMilestone),
          doneToday: true,
        },
      ];

      await VaultService.saveState({
        userState: 'returning',
        goals: selectedGoals,
        triggers: selectedTriggers,
        milestoneDays: selectedMilestone,
        habits: generatedHabits,
      });

      // Compulsory Vault Lock Setup before entering the Dashboard!
      router.replace('/vault-lock?mode=setup' as any);
    }
  };

  const animatedBtnStyle = useAnimatedStyle(() => ({
    transform: [{ scale: btnScale.value }],
  }));

  const momentumStatus =
    selectedGoals.length >= 4
      ? 'Unbreakable Foundation'
      : selectedGoals.length >= 2
        ? 'Resilient Stance Armed'
        : 'Building Momentum';

  const activeShields = TRIGGERS.filter((t) => selectedTriggers.includes(t.id));

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.bgCanvas }]}>
      {/* Top Navigation & Animated Progress Track */}
      <View style={styles.topBar}>
        <Pressable
          onPress={handleBack}
          hitSlop={8}
          style={[
            styles.backBtn,
            {
              backgroundColor: theme.bgSurface,
              borderColor: theme.borderSubtle,
            },
          ]}
        >
          <ArrowLeft size={18} color={theme.textPrimary} strokeWidth={2} />
        </Pressable>

        <View style={styles.segments}>
          {[0, 1, 2].map((idx) => (
            <AnimatedSegment
              key={idx}
              index={idx}
              scrollX={scrollX}
              width={width}
              inactiveColor={theme.bgSurfaceElevated}
            />
          ))}
        </View>

        <Text style={[styles.stepBadge, { color: theme.textMuted }]}>
          {step} / 3
        </Text>
      </View>

      {/* Horizontal Swipeable Step Pager */}
      <Animated.ScrollView
        ref={pagerRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        contentOffset={{ x: (initialStep - 1) * width, y: 0 }}
        bounces={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        style={{ flex: 1 }}
      >
        {/* ============================================================
            STEP 1: 2x3 Interactive Bento Grid + Live Momentum Bar
            ============================================================ */}
        <ScrollView
          style={{ width }}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.section}>
            <View style={styles.headingGroup}>
              <Text style={[styles.title, { color: theme.textPrimary }]}>
                Build Your Armor.
              </Text>
              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                Tap each recovery anchor you want armed on your dashboard.
              </Text>
            </View>

            {/* 2x3 Bento Grid */}
            <View style={styles.bentoGrid}>
              {GOALS.map((g) => (
                <GoalBentoTile
                  key={g.id}
                  item={g}
                  active={selectedGoals.includes(g.id)}
                  onPress={() => toggleGoal(g.id)}
                  theme={theme}
                  tileWidth={tileWidth}
                />
              ))}
            </View>

            {/* Live Momentum Meter */}
            <View
              style={[
                styles.momentumCard,
                {
                  backgroundColor: theme.bgSurface,
                  borderColor: theme.borderSubtle,
                },
              ]}
            >
              <View style={styles.momentumTopRow}>
                <Text style={[styles.momentumCount, { color: theme.textPrimary }]}>
                  {selectedGoals.length}{' '}
                  {selectedGoals.length === 1 ? 'Anchor' : 'Anchors'} Locked
                </Text>
                <Text
                  style={[styles.momentumLabel, { color: Palette.primaryPurple }]}
                >
                  {momentumStatus}
                </Text>
              </View>
              <View
                style={[
                  styles.momentumTrack,
                  { backgroundColor: theme.bgSurfaceRaised },
                ]}
              >
                <Animated.View
                  style={[
                    styles.momentumFill,
                    { backgroundColor: Palette.primaryPurple },
                    momentumBarStyle,
                  ]}
                />
              </View>
            </View>
          </View>
        </ScrollView>

        {/* ============================================================
            STEP 2: Trigger Radar Cards + Auto-Generated Defense Plan
            ============================================================ */}
        <ScrollView
          style={{ width }}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.section}>
            <View style={styles.headingGroup}>
              <Text style={[styles.title, { color: theme.textPrimary }]}>
                When are urges strongest?
              </Text>
              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                Select your vulnerable windows so Rewire can arm automatic safeguards.
              </Text>
            </View>

            {/* Trigger Cards */}
            <View style={styles.triggerList}>
              {TRIGGERS.map((t) => {
                const active = selectedTriggers.includes(t.id);
                const IconComp = t.Icon;
                return (
                  <Pressable
                    key={t.id}
                    onPress={() => toggleTrigger(t.id)}
                    style={[
                      styles.triggerCard,
                      {
                        backgroundColor: active
                          ? Palette.primaryTealSoft
                          : theme.bgSurface,
                        borderColor: active
                          ? Palette.primaryTeal
                          : theme.borderSubtle,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.triggerIconBox,
                        {
                          backgroundColor: active
                            ? Palette.primaryTeal
                            : theme.bgSurfaceRaised,
                        },
                      ]}
                    >
                      <IconComp
                        size={18}
                        color={active ? '#FFFFFF' : theme.textSecondary}
                        strokeWidth={2.1}
                      />
                    </View>

                    <View style={{ flex: 1, gap: 2 }}>
                      <View style={styles.triggerTitleRow}>
                        <Text
                          style={[
                            styles.triggerTitle,
                            { color: theme.textPrimary },
                          ]}
                        >
                          {t.title}
                        </Text>
                        <View
                          style={[
                            styles.windowBadge,
                            {
                              backgroundColor: active
                                ? Palette.primaryTeal
                                : theme.bgSurfaceRaised,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.windowBadgeText,
                              {
                                color: active ? '#FFFFFF' : theme.textMuted,
                              },
                            ]}
                          >
                            {t.window}
                          </Text>
                        </View>
                      </View>
                      <Text
                        style={[
                          styles.triggerDesc,
                          { color: theme.textSecondary },
                        ]}
                      >
                        {t.desc}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* Auto-Generated Defense Plan */}
            <Animated.View
              layout={LinearTransition.springify().damping(18).stiffness(200)}
              style={[
                styles.defensePanel,
                {
                  backgroundColor: theme.bgSurface,
                  borderColor: Palette.primaryTealBorder,
                },
              ]}
            >
              <View style={styles.defenseHeader}>
                <View style={styles.defenseTitleRow}>
                  <ShieldCheck
                    size={16}
                    color={Palette.primaryTeal}
                    strokeWidth={2.2}
                  />
                  <Text
                    style={[
                      styles.defenseTitle,
                      { color: Palette.primaryTeal },
                    ]}
                  >
                    Tailored Defense Plan
                  </Text>
                </View>
                <Text style={[styles.defenseCount, { color: theme.textMuted }]}>
                  {activeShields.length}{' '}
                  {activeShields.length === 1 ? 'Shield' : 'Shields'} Armed
                </Text>
              </View>

              <View style={styles.defenseItems}>
                {activeShields.map((s) => (
                  <Animated.View
                    key={s.id}
                    entering={FadeInDown.duration(200)}
                    style={[
                      styles.defenseItem,
                      { backgroundColor: theme.bgSurfaceRaised },
                    ]}
                  >
                    <Check
                      size={14}
                      color={Palette.primaryTeal}
                      strokeWidth={2.6}
                    />
                    <Text
                      style={[
                        styles.defenseItemText,
                        { color: theme.textPrimary },
                      ]}
                    >
                      <Text style={{ fontWeight: '700' }}>
                        {s.shieldTitle}:{' '}
                      </Text>
                      <Text style={{ color: theme.textSecondary }}>
                        {s.shieldRule}
                      </Text>
                    </Text>
                  </Animated.View>
                ))}
              </View>
            </Animated.View>
          </View>
        </ScrollView>

        {/* ============================================================
            STEP 3: Milestone Horizon + Recovery Timeline + Curfew Pledge
            ============================================================ */}
        <ScrollView
          style={{ width }}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.section}>
            <View style={styles.headingGroup}>
              <Text style={[styles.title, { color: theme.textPrimary }]}>
                Choose your first horizon.
              </Text>
              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                Start with a realistic target. Next, you will lock your private vault before entering the dashboard.
              </Text>
            </View>

            {/* 3-Column Milestone Tier Selector */}
            <View style={styles.milestoneColumns}>
              {MILESTONES.map((m) => {
                const active = selectedMilestone === m.days;
                return (
                  <Pressable
                    key={m.days}
                    onPress={() => {
                      VaultService.triggerLightHaptic();
                      setSelectedMilestone(m.days);
                    }}
                    style={[
                      styles.milestoneColCard,
                      {
                        backgroundColor: active
                          ? Palette.primaryTealSoft
                          : theme.bgSurface,
                        borderColor: active
                          ? Palette.primaryTeal
                          : theme.borderSubtle,
                      },
                    ]}
                  >
                    <Award
                      size={18}
                      color={active ? Palette.primaryTeal : theme.textMuted}
                      strokeWidth={2.1}
                    />
                    <Text
                      style={[
                        styles.milestoneDaysNum,
                        { color: theme.textPrimary },
                      ]}
                    >
                      {m.label}
                    </Text>
                    <Text
                      style={[
                        styles.milestoneTierName,
                        {
                          color: active
                            ? Palette.primaryTeal
                            : theme.textSecondary,
                        },
                      ]}
                    >
                      {m.tier}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Interactive Journey Timeline Preview */}
            <View
              style={[
                styles.timelineCard,
                {
                  backgroundColor: theme.bgSurface,
                  borderColor: theme.borderSubtle,
                },
              ]}
            >
              <View style={styles.timelineTopRow}>
                <Text
                  style={[styles.timelineHeading, { color: theme.textPrimary }]}
                >
                  Recovery Horizon
                </Text>
                <Text
                  style={[
                    styles.timelineTargetTag,
                    { color: Palette.primaryTeal },
                  ]}
                >
                  Target: {selectedMilestone} Clean Days
                </Text>
              </View>

              <View style={styles.timelineTrackWrap}>
                <View
                  style={[
                    styles.timelineLine,
                    { backgroundColor: theme.borderStrong },
                  ]}
                />
                <View style={styles.timelineNodesRow}>
                  <View style={styles.timelineNodeCol}>
                    <View
                      style={[
                        styles.timelineDot,
                        {
                          backgroundColor: Palette.primaryTeal,
                          borderColor: Palette.primaryTeal,
                        },
                      ]}
                    >
                      <Text style={styles.timelineDotTextActive}>1</Text>
                    </View>
                    <Text
                      style={[styles.timelineCaption, { color: theme.textPrimary }]}
                    >
                      Day 1
                    </Text>
                  </View>

                  <View style={styles.timelineNodeCol}>
                    <View
                      style={[
                        styles.timelineDot,
                        {
                          backgroundColor: theme.bgSurfaceRaised,
                          borderColor: theme.borderStrong,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.timelineDotText,
                          { color: theme.textSecondary },
                        ]}
                      >
                        3
                      </Text>
                    </View>
                    <Text
                      style={[styles.timelineCaption, { color: theme.textMuted }]}
                    >
                      Check-in
                    </Text>
                  </View>

                  <View style={styles.timelineNodeCol}>
                    <View
                      style={[
                        styles.timelineDot,
                        {
                          backgroundColor: Palette.primaryTealSoft,
                          borderColor: Palette.primaryTeal,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.timelineDotText,
                          { color: Palette.primaryTeal },
                        ]}
                      >
                        {selectedMilestone}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.timelineCaption,
                        { color: Palette.primaryTeal },
                      ]}
                    >
                      Milestone
                    </Text>
                  </View>
                </View>
              </View>

              <Text
                style={[styles.timelineDesc, { color: theme.textSecondary }]}
              >
                {MILESTONES.find((m) => m.days === selectedMilestone)?.desc}
              </Text>
            </View>

            {/* Bedroom Curfew Toggle */}
            <Pressable
              onPress={async () => {
                await VaultService.triggerLightHaptic();
                setCurfewEnabled(!curfewEnabled);
              }}
              style={[
                styles.curfewCard,
                {
                  backgroundColor: theme.bgSurface,
                  borderColor: theme.borderSubtle,
                },
              ]}
            >
              <View
                style={[
                  styles.curfewIconWrap,
                  { backgroundColor: Palette.primaryTealSoft },
                ]}
              >
                <Moon size={19} color={Palette.primaryTeal} strokeWidth={2} />
              </View>

              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.curfewTitle, { color: theme.textPrimary }]}>
                  10:30 PM Bedroom Curfew
                </Text>
                <Text
                  style={[styles.curfewSub, { color: theme.textSecondary }]}
                >
                  Charge phone outside the bedroom overnight
                </Text>
              </View>

              <View
                style={[
                  styles.checkCircle,
                  {
                    backgroundColor: curfewEnabled
                      ? Palette.primaryTeal
                      : 'transparent',
                    borderColor: curfewEnabled
                      ? Palette.primaryTeal
                      : theme.borderStrong,
                  },
                ]}
              >
                {curfewEnabled && (
                  <Check size={13} color="#FFFFFF" strokeWidth={2.8} />
                )}
              </View>
            </Pressable>
          </View>
        </ScrollView>
      </Animated.ScrollView>

      {/* Bottom Action (Vibrant Royal Purple Button like Cartwise Screen 3) */}
      <View style={styles.footer}>
        <Animated.View style={[styles.btnWrapper, animatedBtnStyle]}>
          <Pressable
            onPressIn={() => {
              btnScale.value = withSpring(0.97, { damping: 16, stiffness: 260 });
            }}
            onPressOut={() => {
              btnScale.value = withSpring(1, { damping: 14, stiffness: 220 });
            }}
            onPress={handleContinue}
            style={[
              styles.primaryBtn,
              {
                backgroundColor: Palette.primaryPurple,
              },
            ]}
          >
            {step === 3 && (
              <Lock size={16} color="#FFFFFF" strokeWidth={2.4} />
            )}
            <Text
              style={[
                styles.primaryBtnText,
                { color: '#FFFFFF' },
              ]}
            >
              {step === 1
                ? 'Next: High-Risk Windows'
                : step === 2
                  ? 'Next: Target Horizon'
                  : 'Continue to Vault Lock Setup'}
            </Text>
          </Pressable>
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 24,
    paddingRight: 72,
    paddingVertical: 10,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segments: {
    flexDirection: 'row',
    gap: 6,
    width: 120,
  },
  segmentTrack: {
    flex: 1,
    height: 4,
    borderRadius: 99,
    overflow: 'hidden',
  },
  segmentFill: {
    height: '100%',
    borderRadius: 99,
  },
  stepBadge: {
    fontSize: 12.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 28,
  },
  section: {
    gap: 18,
  },
  headingGroup: {
    gap: 6,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.8,
    lineHeight: 34,
  },
  subtitle: {
    fontSize: 14.5,
    lineHeight: 21,
  },
  bentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  bentoCellWrap: {
    // Width set dynamically via tileWidth
  },
  bentoCard: {
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 14,
    minHeight: 132,
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  bentoTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tileTag: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  tileTagText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  tileBody: {
    gap: 8,
  },
  tileTextWrap: {
    gap: 2,
  },
  bentoCheck: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bentoTitle: {
    fontSize: 14,
    letterSpacing: -0.2,
  },
  bentoDesc: {
    fontSize: 12,
    lineHeight: 16,
  },
  momentumCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  momentumTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  momentumCount: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  momentumLabel: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  momentumTrack: {
    height: 6,
    borderRadius: 99,
    overflow: 'hidden',
  },
  momentumFill: {
    height: '100%',
    borderRadius: 99,
  },
  triggerList: {
    gap: 10,
  },
  triggerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 15,
    borderWidth: 1.5,
  },
  triggerIconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  triggerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  triggerTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  windowBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
  },
  windowBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  triggerDesc: {
    fontSize: 12.5,
    lineHeight: 17.5,
  },
  defensePanel: {
    borderRadius: 15,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  defenseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  defenseTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  defenseTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  defenseCount: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  defenseItems: {
    gap: 6,
  },
  defenseItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
  },
  defenseItemText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 17,
  },
  milestoneColumns: {
    flexDirection: 'row',
    gap: 10,
  },
  milestoneColCard: {
    flex: 1,
    borderRadius: 15,
    borderWidth: 1.5,
    paddingVertical: 15,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 5,
  },
  milestoneDaysNum: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
    marginTop: 2,
  },
  milestoneTierName: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  timelineCard: {
    borderRadius: 15,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  timelineTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timelineHeading: {
    fontSize: 14,
    fontWeight: '700',
  },
  timelineTargetTag: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  timelineTrackWrap: {
    position: 'relative',
    justifyContent: 'center',
  },
  timelineLine: {
    position: 'absolute',
    top: 14,
    left: 24,
    right: 24,
    height: 2,
  },
  timelineNodesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timelineNodeCol: {
    alignItems: 'center',
    gap: 5,
  },
  timelineDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineDotTextActive: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  timelineDotText: {
    fontSize: 12,
    fontWeight: '700',
  },
  timelineCaption: {
    fontSize: 11,
    fontWeight: '600',
  },
  timelineDesc: {
    fontSize: 13,
    lineHeight: 18.5,
  },
  curfewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 15,
    borderRadius: 15,
    borderWidth: 1,
  },
  curfewIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  curfewTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  curfewSub: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    paddingHorizontal: 22,
    paddingBottom: 14,
    paddingTop: 6,
  },
  btnWrapper: {
    width: '100%',
  },
  primaryBtn: {
    width: '100%',
    height: 52,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
});
