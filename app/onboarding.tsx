import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  Pressable,
  Modal,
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
  },
  {
    id: 'Self-Respect',
    title: 'Self-Respect',
    desc: 'Keep promises to yourself',
  },
  {
    id: 'Bedtime Peace',
    title: 'Bedtime Peace',
    desc: 'Sleep without phone scrolling',
  },
  {
    id: 'Real Connection',
    title: 'Real Presence',
    desc: 'Calm attention around others',
  },
  {
    id: 'Physical Energy',
    title: 'Physical Drive',
    desc: 'Make space for activities that feel energizing',
  },
  {
    id: 'Inner Calm',
    title: 'Inner Composure',
    desc: 'Steady under work stress',
  },
];

const TRIGGERS = [
  {
    id: 'Bed Curfew',
    title: 'Late Night in Bed',
    window: '11 PM – 2 AM',
    desc: 'Alone in a dark room with phone within reach',
    supportTitle: '10:30 PM Bedroom Curfew',
    supportAction: 'Charge phone outside the bedroom overnight',
  },
  {
    id: 'Boredom Shield',
    title: 'Unstructured Downtime',
    window: 'Weekends',
    desc: 'Home alone with no structured plan',
    supportTitle: '5-Minute Physical Reset',
    supportAction: 'Step outside for a walk or 20 pushups when restless',
  },
  {
    id: 'Stress SOS',
    title: 'Work & Study Burnout',
    window: 'Evenings',
    desc: 'Turning to a screen when work or study feels stressful',
    supportTitle: 'Pause and breathe',
    supportAction: 'Try a few guided breathing cycles before choosing what to do next',
  },
  {
    id: 'Feed Boundary',
    title: 'Algorithmic Video Feeds',
    window: 'Anytime',
    desc: 'Short-form feeds triggering automatic loops',
    supportTitle: 'Evening Feed Cutoff',
    supportAction: 'Close short-form social feeds after 8:00 PM',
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

const CURFEW_TIMES = Array.from({ length: 25 }, (_, index) => 20 * 60 + index * 15);

function formatCurfewTime(minutes: number) {
  const dayMinutes = minutes % (24 * 60);
  const hour24 = Math.floor(dayMinutes / 60);
  const minute = dayMinutes % 60;
  const hour12 = hour24 % 12 || 12;
  return `${hour12}:${minute.toString().padStart(2, '0')} ${hour24 >= 12 ? 'PM' : 'AM'}`;
}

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
          { backgroundColor: Palette.primaryPurple },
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
}: {
  item: (typeof GOALS)[number];
  active: boolean;
  onPress: () => void;
  theme: any;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: active }}
      onPress={onPress}
      style={[
        styles.goalRow,
        { backgroundColor: active ? theme.bgSurfaceRaised : 'transparent' },
      ]}
    >
      <View style={styles.goalText}>
        <Text
          style={[
            styles.goalTitle,
            { color: theme.textPrimary, fontWeight: active ? '700' : '600' },
          ]}
        >
          {item.title}
        </Text>
        <Text style={[styles.goalDescription, { color: theme.textSecondary }]}>
          {item.desc}
        </Text>
      </View>
      <View
        style={[
          styles.goalCheck,
          {
            backgroundColor: active ? Palette.primaryPurple : 'transparent',
            borderColor: active ? Palette.primaryPurple : theme.borderStrong,
          },
        ]}
      >
        {active && <Check size={13} color="#FFFFFF" strokeWidth={2.8} />}
      </View>
    </Pressable>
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
  const [curfewTime, setCurfewTime] = useState(22 * 60 + 30);
  const [showCurfewTimePicker, setShowCurfewTimePicker] = useState(false);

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
      if (router.canGoBack()) router.back();
      else router.replace('/welcome');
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
          desc: `Leave phone charging outside bedroom at ${formatCurfewTime(curfewTime)}`,
          progressDays: 0,
          targetDays: selectedMilestone,
          doneToday: false,
        },
        {
          id: 'walk',
          category: 'daily',
          title: 'Evening physical reset',
          desc: '10-minute walk, stretch, or 20 pushups before sleep',
          progressDays: 0,
          targetDays: selectedMilestone,
          doneToday: false,
        },
        {
          id: 'cold',
          category: 'daily',
          title: 'Morning screen delay',
          desc: 'Wait 20 minutes after waking before checking phone',
          progressDays: 0,
          targetDays: selectedMilestone,
          doneToday: false,
        },
        {
          id: 'social',
          category: 'detox',
          title: 'Short-form feed boundary',
          desc: 'Close algorithmic video feeds after 8:00 PM',
          progressDays: 0,
          targetDays: Math.max(14, selectedMilestone),
          doneToday: false,
        },
      ];

      await VaultService.saveState({
        userState: 'returning',
        goals: selectedGoals,
        triggers: selectedTriggers,
        milestoneDays: selectedMilestone,
        habits: curfewEnabled ? generatedHabits : generatedHabits.filter((habit) => habit.id !== 'curfew'),
        streakStartTimestamp: Date.now(),
      });

      // The root layout now requires a lock; the start screen routes to it.
      router.replace('/');
    }
  };

  const animatedBtnStyle = useAnimatedStyle(() => ({
    transform: [{ scale: btnScale.value }],
  }));

  const activeSupports = TRIGGERS.filter((t) => selectedTriggers.includes(t.id));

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
                Choose what you want to work toward
              </Text>
              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                Select the recovery goals you want on your dashboard.
              </Text>
            </View>

            {/* Simple list: one selection control, no nested tile decorations. */}
            <View style={styles.bentoGrid}>
              {GOALS.map((g) => (
                <GoalBentoTile
                  key={g.id}
                  item={g}
                  active={selectedGoals.includes(g.id)}
                  onPress={() => toggleGoal(g.id)}
                  theme={theme}
                />
              ))}
            </View>

            <View style={styles.momentumCard}>
              <View style={styles.momentumTopRow}>
                <Text style={[styles.momentumCount, { color: theme.textPrimary }]}>
                  {selectedGoals.length} {selectedGoals.length === 1 ? 'goal' : 'goals'} selected
                </Text>
                <Text
                  style={[styles.momentumLabel, { color: theme.textMuted }]}
                >
                  You can change these later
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
                Select situations where a planned routine could make the next step easier.
              </Text>
            </View>

            {/* Trigger Cards */}
            <View style={styles.triggerList}>
              {TRIGGERS.map((t) => {
                const active = selectedTriggers.includes(t.id);
                return (
                  <Pressable
                    key={t.id}
                    onPress={() => toggleTrigger(t.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: active }}
                    style={[
                      styles.triggerCard,
                      {
                        backgroundColor: active
                          ? theme.bgSurfaceRaised
                          : theme.bgSurface,
                        borderColor: active
                          ? Palette.primaryPurple
                          : theme.borderSubtle,
                      },
                    ]}
                  >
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
                      </View>
                      <Text
                        style={[
                          styles.triggerDesc,
                          { color: theme.textSecondary },
                        ]}
                      >
                        {t.window} · {t.desc}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.goalCheck,
                        {
                          backgroundColor: active ? Palette.primaryPurple : 'transparent',
                          borderColor: active ? Palette.primaryPurple : theme.borderStrong,
                        },
                      ]}
                    >
                      {active && <Check size={13} color="#FFFFFF" strokeWidth={2.8} />}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            <Animated.View
              layout={LinearTransition.springify().damping(18).stiffness(200)}
              style={styles.supportPlan}
            >
              <Text style={[styles.supportPlanTitle, { color: theme.textPrimary }]}>Your support plan</Text>
              {activeSupports.map((s, index) => (
                <View
                  key={s.id}
                  style={[
                    styles.supportPlanRow,
                    index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.borderSubtle },
                  ]}
                >
                  <Text style={[styles.defenseTitle, { color: theme.textPrimary }]}>{s.supportTitle}</Text>
                  <Text style={[styles.defenseItemText, { color: theme.textSecondary }]}>{s.supportAction}</Text>
                </View>
              ))}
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
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      VaultService.triggerLightHaptic();
                      setSelectedMilestone(m.days);
                    }}
                    style={[
                      styles.milestoneColCard,
                      {
                        backgroundColor: active
                          ? Palette.primaryPurpleSoft
                          : theme.bgSurface,
                      },
                    ]}
                  >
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
                            ? Palette.primaryPurple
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

            <Text style={[styles.milestoneDescription, { color: theme.textSecondary }]}>
              {MILESTONES.find((m) => m.days === selectedMilestone)?.desc}
            </Text>

            {/* Bedroom Curfew Toggle */}
            <View
              style={[
                styles.curfewCard,
                {
                  backgroundColor: theme.bgSurface,
                  borderColor: theme.borderSubtle,
                },
              ]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.curfewTitle, { color: theme.textPrimary }]}>
                  {formatCurfewTime(curfewTime)} Bedroom Curfew
                </Text>
                <Text
                  style={[styles.curfewSub, { color: theme.textSecondary }]}
                >
                  Charge phone outside the bedroom overnight
                </Text>
              </View>

              <View style={styles.curfewActions}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Choose curfew time. Currently ${formatCurfewTime(curfewTime)}`}
                  onPress={() => setShowCurfewTimePicker(true)}
                  style={[styles.curfewTimeButton, { backgroundColor: Palette.primaryPurpleSoft }]}
                >
                  <Text style={[styles.curfewTimeText, { color: Palette.primaryPurple }]}>Change</Text>
                </Pressable>
                <Pressable
                  onPress={async () => {
                    await VaultService.triggerLightHaptic();
                    setCurfewEnabled(!curfewEnabled);
                  }}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: curfewEnabled }}
                  accessibilityLabel="Enable bedroom curfew routine"
                  style={[
                    styles.checkCircle,
                    {
                      backgroundColor: curfewEnabled ? Palette.primaryPurple : 'transparent',
                      borderColor: curfewEnabled ? Palette.primaryPurple : theme.borderStrong,
                    },
                  ]}
                >
                  {curfewEnabled && <Check size={13} color="#FFFFFF" strokeWidth={2.8} />}
                </Pressable>
              </View>
            </View>
          </View>
        </ScrollView>
      </Animated.ScrollView>

      {/* Keep the next step fixed above the system navigation area. */}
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
      <Modal
        visible={showCurfewTimePicker}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowCurfewTimePicker(false)}
      >
        <View style={styles.timePickerScrim}>
          <View style={[styles.timePickerDialog, { backgroundColor: theme.bgSurface }]}>
            <Text style={[styles.timePickerTitle, { color: theme.textPrimary }]}>Choose a curfew time</Text>
            <Text style={[styles.timePickerHint, { color: theme.textSecondary }]}>Select a time from 8:00 PM to 2:00 AM.</Text>
            <ScrollView style={styles.timeOptionsScroll} contentContainerStyle={styles.timeOptions}>
              {CURFEW_TIMES.map((minutes) => {
                const selected = curfewTime === minutes;
                return (
                  <Pressable
                    key={minutes}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    onPress={() => setCurfewTime(minutes)}
                    style={[
                      styles.timeOption,
                      {
                        backgroundColor: selected ? Palette.primaryPurpleSoft : theme.bgCanvas,
                        borderColor: selected ? Palette.primaryPurple : theme.borderSubtle,
                      },
                    ]}
                  >
                    <Text style={[styles.timeOptionText, { color: selected ? Palette.primaryPurple : theme.textPrimary }]}>
                      {formatCurfewTime(minutes)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <Pressable
              accessibilityRole="button"
              onPress={() => setShowCurfewTimePicker(false)}
              style={[styles.timeDoneButton, { backgroundColor: Palette.primaryPurple }]}
            >
              <Text style={styles.timeDoneText}>Use {formatCurfewTime(curfewTime)}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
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
    gap: 4,
  },
  goalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    minHeight: 76,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
  },
  goalText: {
    flex: 1,
    gap: 3,
  },
  goalCheck: {
    width: 22,
    height: 22,
    borderRadius: 10,
    borderWidth: 1.4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalTitle: {
    fontSize: 15,
  },
  goalDescription: {
    fontSize: 13,
    lineHeight: 18,
  },
  momentumCard: {
    paddingHorizontal: 2,
    paddingTop: 2,
    gap: 7,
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
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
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
  triggerDesc: {
    fontSize: 13,
    lineHeight: 19,
  },
  supportPlan: {
    gap: 2,
  },
  supportPlanTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  supportPlanRow: {
    paddingVertical: 11,
    gap: 3,
  },
  defenseTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  defenseItemText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  milestoneColumns: {
    flexDirection: 'row',
    gap: 10,
  },
  milestoneColCard: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 4,
  },
  milestoneDaysNum: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
    marginTop: 0,
  },
  milestoneTierName: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  milestoneDescription: {
    fontSize: 14,
    lineHeight: 20,
  },
  curfewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 15,
    borderRadius: 15,
    borderWidth: 1,
  },
  curfewTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  curfewSub: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  curfewActions: { alignItems: 'center', gap: 10 },
  curfewTimeButton: { minHeight: 40, paddingHorizontal: 12, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  curfewTimeText: { fontSize: 13, fontWeight: '700' },
  timePickerScrim: { flex: 1, justifyContent: 'center', paddingHorizontal: 22, backgroundColor: 'rgba(0,0,0,0.58)' },
  timePickerDialog: { width: '100%', maxWidth: 420, maxHeight: '82%', alignSelf: 'center', padding: 20, borderRadius: 16, gap: 8 },
  timePickerTitle: { fontSize: 19, lineHeight: 25, fontWeight: '700' },
  timePickerHint: { fontSize: 14, lineHeight: 20 },
  timeOptionsScroll: { flexGrow: 0, marginVertical: 8 },
  timeOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 2 },
  timeOption: { width: '31%', minHeight: 46, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  timeOptionText: { fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  timeDoneButton: { minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  timeDoneText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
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
