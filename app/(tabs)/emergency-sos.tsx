import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, ShieldCheck, Play, Pause } from 'lucide-react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  Easing,
  FadeIn,
  FadeInDown,
} from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { TopNav } from '@/components/TopNav';
import { ConfirmationSheet } from '@/components/ConfirmationSheet';
import VaultService, { VaultState } from '@/services/vault';

const PHASES = [
  { label: 'Inhale', detail: '4 seconds', scale: 1.22, haloOpacity: 0.45, durationMs: 4000 },
  { label: 'Hold', detail: '7 seconds', scale: 1.22, haloOpacity: 0.25, durationMs: 4500 },
  { label: 'Exhale', detail: '8 seconds', scale: 0.86, haloOpacity: 0.08, durationMs: 5000 },
];

const INITIAL_STEPS = [
  { id: '1', text: 'Stand up and step away from your screen', done: true },
  { id: '2', text: 'Drink a full glass of cold water', done: false },
  { id: '3', text: 'Stay with this rhythm for 4 full cycles', done: false },
];

function GroundingRow({
  step,
  isLast,
  onToggle,
  theme,
}: {
  step: (typeof INITIAL_STEPS)[number];
  isLast: boolean;
  onToggle: () => void;
  theme: any;
}) {
  const rowScale = useSharedValue(1);
  const checkScale = useSharedValue(step.done ? 1 : 0.85);

  useEffect(() => {
    checkScale.value = withSpring(step.done ? 1 : 0.85, {
      damping: 12,
      stiffness: 240,
    });
  }, [step.done]);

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
        styles.stepRow,
        !isLast && {
          borderBottomWidth: 1,
          borderBottomColor: theme.borderSubtle,
        },
      ]}
    >
      <Animated.View style={[styles.stepInner, rowStyle]}>
        <Text
          style={[
            styles.stepText,
            {
              color: step.done ? theme.textSecondary : theme.textPrimary,
            },
          ]}
        >
          {step.text}
        </Text>

        <Animated.View
          style={[
            styles.checkCircle,
            {
              backgroundColor: step.done ? Palette.primaryTeal : 'transparent',
              borderColor: step.done ? Palette.primaryTeal : theme.borderStrong,
            },
            checkStyle,
          ]}
        >
          {step.done && <Check size={12} color="#FFFFFF" strokeWidth={2.8} />}
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

export default function BreatheResetScreen() {
  const router = useRouter();
  const { theme } = useResolveTheme();

  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [cycle, setCycle] = useState(1);
  const [steps, setSteps] = useState(INITIAL_STEPS);
  const [vaultState, setVaultState] = useState<VaultState | null>(null);
  const [loggedUrge, setLoggedUrge] = useState(false);

  const scale = useSharedValue(1);
  const haloOpacity = useSharedValue(0.18);

  useEffect(() => {
    const unsub = VaultService.subscribe((s) => setVaultState(s));
    return unsub;
  }, []);

  useEffect(() => {
    if (!started || paused) return;

    const current = PHASES[phaseIdx];
    scale.value = withTiming(current.scale, {
      duration: current.durationMs,
      easing: Easing.inOut(Easing.ease),
    });
    haloOpacity.value = withTiming(current.haloOpacity, {
      duration: current.durationMs,
      easing: Easing.inOut(Easing.ease),
    });

    const t = setTimeout(() => {
      const next = (phaseIdx + 1) % PHASES.length;
      setPhaseIdx(next);
      if (next === 0) {
        setCycle((c) => (c < 4 ? c + 1 : 1));
      }
    }, current.durationMs);

    return () => clearTimeout(t);
  }, [started, phaseIdx, paused]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const animatedHaloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value * 1.14 }],
    opacity: haloOpacity.value,
  }));

  const currentPhase = PHASES[phaseIdx];

  const handleToggleStartOrPause = async () => {
    await VaultService.triggerMediumHaptic();
    if (!started) {
      setPhaseIdx(0);
      setCycle(1);
      setPaused(false);
      setStarted(true);
    } else {
      setPaused(!paused);
    }
  };

  const toggleStep = async (id: string) => {
    await VaultService.triggerLightHaptic();
    setSteps((prev) =>
      prev.map((s) => (s.id === id ? { ...s, done: !s.done } : s))
    );
  };

  const handleUrgeDefeated = async () => {
    await VaultService.triggerSuccessHaptic();
    if (!loggedUrge) {
      const currentCount = vaultState?.urgesPassed ?? 14;
      await VaultService.saveState({ urgesPassed: currentCount + 1 });
    }
    setLoggedUrge(true);
  };

  const mainLabel = !started
    ? 'Start'
    : paused
      ? 'Paused'
      : currentPhase.label;

  const subLabel = !started
    ? '4-7-8 Breathing'
    : paused
      ? 'Tap resume'
      : currentPhase.detail;

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}
    >
      <TopNav leftType="back" title="Urge SOS" rightType="done" />

      <ScrollView
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Open-Canvas Breathing Stage */}
        <Animated.View
          entering={FadeInDown.duration(340)}
          style={styles.openBreathStage}
        >
          <Pressable
            onPress={handleToggleStartOrPause}
            style={styles.ringStage}
          >
            <View
              style={[
                styles.outerGuideRing,
                { borderColor: theme.borderSubtle },
              ]}
            />
            <Animated.View
              style={[
                styles.pulseHaloRing,
                { borderColor: Palette.primaryTeal },
                animatedHaloStyle,
              ]}
            />
            <Animated.View
              style={[
                styles.innerCircle,
                {
                  backgroundColor: theme.bgSurface,
                  borderColor: Palette.primaryTeal,
                },
                animatedStyle,
              ]}
            >
              <Animated.View
                key={mainLabel}
                entering={FadeIn.duration(220)}
                style={styles.phaseTextWrap}
              >
                <Text style={[styles.phaseTitle, { color: theme.textPrimary }]}>
                  {mainLabel}
                </Text>
                <Text
                  style={[styles.phaseDetail, { color: theme.textSecondary }]}
                >
                  {subLabel}
                </Text>
              </Animated.View>
            </Animated.View>
          </Pressable>

          <View style={styles.controlsRow}>
            <Text style={[styles.cycleCaption, { color: theme.textMuted }]}>
              {started ? `Cycle ${cycle} of 4` : 'Ready · 4 cycles'}
            </Text>

            <Pressable
              onPress={handleToggleStartOrPause}
              style={[
                styles.controlBtn,
                {
                  backgroundColor: !started
                    ? Palette.primaryTeal
                    : theme.bgSurface,
                  borderColor: !started
                    ? Palette.primaryTeal
                    : theme.borderSubtle,
                },
              ]}
            >
              {!started || paused ? (
                <Play
                  size={13}
                  color={!started ? '#FFFFFF' : theme.textPrimary}
                  strokeWidth={2.4}
                />
              ) : (
                <Pause
                  size={13}
                  color={theme.textPrimary}
                  strokeWidth={2.4}
                />
              )}
              <Text
                style={[
                  styles.controlBtnText,
                  { color: !started ? '#FFFFFF' : theme.textPrimary },
                ]}
              >
                {!started ? 'Start Breathing' : paused ? 'Resume' : 'Pause'}
              </Text>
            </Pressable>
          </View>
        </Animated.View>

        {/* Grounding Checklist (iOS Inset Grouped List) */}
        <Animated.View
          entering={FadeInDown.delay(100).duration(340)}
          style={styles.stepsSection}
        >
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Physical grounding
          </Text>

          <View
            style={[
              styles.stepsCard,
              {
                backgroundColor: theme.bgSurface,
                borderColor: theme.borderSubtle,
              },
            ]}
          >
            {steps.map((s, idx) => (
              <GroundingRow
                key={s.id}
                step={s}
                isLast={idx === steps.length - 1}
                onToggle={() => toggleStep(s.id)}
                theme={theme}
              />
            ))}
          </View>

          <Pressable
            onPress={handleUrgeDefeated}
            style={[
              styles.urgeVictoryBtn,
              {
                backgroundColor: Palette.primaryPurple,
              },
            ]}
          >
            <ShieldCheck
              size={17}
              color="#FFFFFF"
              strokeWidth={2.3}
            />
            <Text
              style={[
                styles.urgeVictoryText,
                { color: '#FFFFFF' },
              ]}
            >
              {loggedUrge
                ? `Urge Passed Logged (${vaultState?.urgesPassed ?? 15} total)`
                : 'I rode out the urge · Log +1 Urge Passed'}
            </Text>
          </Pressable>
        </Animated.View>
      </ScrollView>

      <ConfirmationSheet
        visible={loggedUrge}
        title="Urge Defeated & Logged"
        subtitle="You rode out the wave. +1 urge passed has been saved to your streak."
        primaryLabel="See Details"
        secondaryLabel="Back to Home"
        onPrimaryPress={() => {
          setLoggedUrge(false);
          router.replace('/(tabs)/progress' as any);
        }}
        onSecondaryPress={() => {
          setLoggedUrge(false);
          router.replace('/(tabs)/dashboard' as any);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 110,
  },
  openBreathStage: {
    alignItems: 'center',
    paddingVertical: 14,
    gap: 16,
  },
  ringStage: {
    width: 204,
    height: 204,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerGuideRing: {
    position: 'absolute',
    width: 198,
    height: 198,
    borderRadius: 99,
    borderWidth: 1,
  },
  pulseHaloRing: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 1.5,
  },
  innerCircle: {
    width: 132,
    height: 132,
    borderRadius: 66,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phaseTextWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  phaseTitle: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  phaseDetail: {
    fontSize: 13,
    fontWeight: '500',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  cycleCaption: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  controlBtn: {
    paddingHorizontal: 16,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  controlBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  stepsSection: {
    marginTop: 20,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  stepsCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  stepRow: {
    paddingHorizontal: 18,
    paddingVertical: 15,
    minHeight: 56,
    justifyContent: 'center',
  },
  stepInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  stepText: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '500',
    lineHeight: 20,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  urgeVictoryBtn: {
    marginTop: 4,
    height: 48,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  urgeVictoryText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
