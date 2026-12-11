import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Check,
  Award,
  Plus,
  Sparkles,
  Moon,
  Zap,
  Smartphone,
  Flame,
} from '@/components/icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  FadeInDown,
  FadeOutUp,
  LinearTransition,
} from 'react-native-reanimated';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { TopNav } from '@/components/TopNav';
import { GlassCard } from '@/components/GlassCard';
import { Sheet } from '@/components/Sheet';
import { toggleHabit as toggleHabitIn } from '@/services/habits';
import { VaultService, HabitItem, VaultState } from '@/services/vault';
import { Dialog } from '@/services/dialog';

type FilterType = 'all' | 'daily' | 'detox';

const MILESTONES_ROADMAP = [
  { days: 1, label: 'Day 1', note: 'Start' },
  { days: 3, label: 'Day 3', note: 'Check-in' },
  { days: 7, label: 'Day 7', note: 'Reflect' },
  { days: 14, label: 'Day 14', note: 'Review' },
  { days: 30, label: 'Day 30', note: 'Next goal' },
];

function getCategoryIcon(id: string, title: string) {
  const lower = (id + ' ' + title).toLowerCase();
  if (lower.includes('curfew') || lower.includes('bed') || lower.includes('sleep')) {
    return Moon;
  }
  if (lower.includes('walk') || lower.includes('physical') || lower.includes('reset')) {
    return Zap;
  }
  if (lower.includes('feed') || lower.includes('social') || lower.includes('screen')) {
    return Smartphone;
  }
  return Sparkles;
}

function ChallengeCard({
  item,
  onToggle,
  theme,
}: {
  item: HabitItem;
  onToggle: () => void;
  theme: any;
}) {
  const cardScale = useSharedValue(1);
  const checkScale = useSharedValue(item.doneToday ? 1 : 0.88);
  const IconComp = getCategoryIcon(item.id, item.title);

  useEffect(() => {
    checkScale.value = withSpring(item.doneToday ? 1 : 0.88, {
      damping: 14,
      stiffness: 260,
    });
  }, [item.doneToday]);

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: cardScale.value }],
  }));

  const checkStyle = useAnimatedStyle(() => ({
    transform: [{ scale: checkScale.value }],
  }));

  const progressPercent = Math.min(
    100,
    Math.round((item.progressDays / item.targetDays) * 100)
  );

  return (
    <Animated.View
      entering={FadeInDown.duration(240)}
      exiting={FadeOutUp.duration(160)}
      layout={LinearTransition.springify().damping(18).stiffness(200)}
    >
      <Animated.View
        style={[
          styles.challengeCard,
          cardStyle,
          {
            backgroundColor: theme.bgSurface,
            borderColor: theme.borderSubtle,
          },
        ]}
      >
        <View style={styles.cardTopRow}>
          <View style={styles.cardIconAndTitle}>
            <View
              style={[
                styles.categoryIconWrap,
                {
                  backgroundColor: item.doneToday
                    ? Palette.primaryPurple
                    : theme.bgSurfaceRaised,
                },
              ]}
            >
              <IconComp
                size={17}
                color={item.doneToday ? '#FFFFFF' : theme.textSecondary}
                strokeWidth={2.2}
              />
            </View>

            <View style={{ flex: 1, gap: 2 }}>
              <View style={styles.titleLine}>
                <Text
                  style={[
                    styles.cardTitle,
                    {
                      color: item.doneToday
                        ? theme.textSecondary
                        : theme.textPrimary,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {item.title}
                </Text>
                <View
                  style={[
                    styles.tierPill,
                    {
                      backgroundColor:
                        item.category === 'detox'
                          ? 'rgba(239, 68, 68, 0.12)'
                          : Palette.primaryPurpleSoft,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.tierPillText,
                      {
                        color:
                          item.category === 'detox'
                            ? '#EF4444'
                            : Palette.primaryPurple,
                      },
                    ]}
                  >
                    {item.category === 'detox' ? 'Boundary' : 'Routine'}
                  </Text>
                </View>
              </View>

              <Text
                style={[styles.cardDesc, { color: theme.textMuted }]}
                numberOfLines={2}
              >
                {item.desc}
              </Text>
            </View>
          </View>

          <Pressable
            accessibilityRole="checkbox"
            accessibilityLabel={`${item.doneToday ? 'Undo' : 'Mark'} ${item.title} ${item.doneToday ? 'check-in' : 'complete today'}`}
            accessibilityHint="Opens a confirmation before changing today's check-in. This is self-reported."
            accessibilityState={{ checked: item.doneToday }}
            onPressIn={() => {
              cardScale.value = withSpring(0.99, { damping: 18, stiffness: 300 });
            }}
            onPressOut={() => {
              cardScale.value = withSpring(1, { damping: 16, stiffness: 260 });
            }}
            onPress={onToggle}
            style={styles.checkControl}
          >
            <Animated.View
              style={[
                styles.checkCircle,
                {
                  backgroundColor: item.doneToday
                    ? Palette.primaryPurple
                    : 'transparent',
                  borderColor: item.doneToday
                    ? Palette.primaryPurple
                    : theme.borderStrong,
                },
                checkStyle,
              ]}
            >
              {item.doneToday && (
                <Check size={12} color="#FFFFFF" strokeWidth={3} />
              )}
            </Animated.View>
          </Pressable>
        </View>

        {/* Progress Bar & Day Counter */}
        <View style={styles.cardFooter}>
          <View
            style={[
              styles.cardProgressTrack,
              { backgroundColor: theme.bgSurfaceRaised },
            ]}
          >
            <View
              style={[
                styles.cardProgressFill,
                {
                  width: `${progressPercent}%`,
                  backgroundColor: item.doneToday
                    ? Palette.primaryPurple
                    : Palette.accentSuccess,
                },
              ]}
            />
          </View>

          <View style={styles.cardStatsRow}>
            <Text style={[styles.cardStatText, { color: theme.textMuted }]}>
              {item.progressDays} of {item.targetDays} clean days
            </Text>
            <Text
              style={[
                styles.cardPercentText,
                {
                  color: item.doneToday
                    ? Palette.primaryPurple
                    : theme.textSecondary,
                },
              ]}
            >
              {progressPercent}%
            </Text>
          </View>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

export default function ChallengesScreen() {
  const { theme } = useResolveTheme();
  const [filter, setFilter] = useState<FilterType>('all');
  const [vaultState, setVaultState] = useState<VaultState | null>(null);
  const [showAddBox, setShowAddBox] = useState(false);

  useEffect(() => {
    const unsub = VaultService.subscribe((s) => {
      setVaultState(s);
    });
    return unsub;
  }, []);

  const habits = vaultState?.habits ?? [];
  const daysClean = vaultState
    ? Math.max(
        0,
        Math.floor((Date.now() - vaultState.streakStartTimestamp) / 86400000)
      )
    : 0;
  const milestoneDays = vaultState?.milestoneDays ?? 7;

  const toggleHabit = async (id: string) => {
    if (!vaultState) return;
    const habit = vaultState.habits.find((item) => item.id === id);
    if (!habit) return;

    const undoing = habit.doneToday;
    Dialog.alert(
      undoing ? "Undo today's check-in?" : 'Did you complete this today?',
      undoing
        ? `This removes one day from ${habit.title}'s progress. You can check it in again later.`
        : `This records a self-reported check-in for ${habit.title}. Rewire cannot verify the activity; you can undo the check-in later.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: undoing ? 'Undo check-in' : 'Yes, mark complete',
          onPress: () => {
            void (async () => {
              try {
                void VaultService.triggerLightHaptic();
                await VaultService.saveState((current) => ({ habits: toggleHabitIn(current.habits, id) }));
              } catch {
                Dialog.alert(
                  'Check-in not saved',
                  'Your progress could not be updated. Please try again.'
                );
              }
            })();
          },
        },
      ]
    );
  };


  const visible = habits.filter(
    (h) => filter === 'all' || h.category === filter
  );

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}
    >
      <TopNav title="Challenges" leftType="brand" rightType="lock" />

      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Milestone Horizon Roadmap Card (Clean Frosted Glass) */}
        <Animated.View
          entering={FadeInDown.duration(300)}
          style={{ marginVertical: 4 }}
        >
          <GlassCard
            borderRadius={22}
            style={styles.roadmapCard}
          >
            <View style={styles.roadmapHeader}>
              <View style={styles.roadmapTitleBlock}>
                <View
                  style={[
                    styles.roadmapIconWrap,
                    { backgroundColor: Palette.primaryPurpleSoft },
                  ]}
                >
                  <Award size={18} color={Palette.primaryPurple} strokeWidth={2.4} />
                </View>
                <View>
                  <Text style={[styles.roadmapTitle, { color: theme.textPrimary }]}>
                    Recovery Horizon
                  </Text>
                  <Text style={[styles.roadmapSub, { color: theme.textSecondary }]}>
                    {daysClean} days tracked · Goal: {milestoneDays} days
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.consistencyBadge,
                  { backgroundColor: Palette.accentSuccessSoft },
                ]}
              >
                <Flame size={12} color={Palette.accentSuccess} strokeWidth={2.6} />
                <Text
                  style={[
                    styles.consistencyBadgeText,
                    { color: Palette.accentSuccess },
                  ]}
                >
                  100%
                </Text>
              </View>
            </View>

            {/* 5-Node Roadmap Stepper */}
            <View style={styles.timelineRow}>
              {MILESTONES_ROADMAP.map((m, idx) => {
                const reached = daysClean >= m.days;
                const isTarget = milestoneDays === m.days;
                return (
                  <View key={m.days} style={styles.timelineStepCol}>
                    <View
                      style={[
                        styles.stepNodeCircle,
                        {
                          backgroundColor: reached
                            ? Palette.primaryPurple
                            : isTarget
                              ? Palette.primaryPurpleSoft
                              : theme.bgSurfaceRaised,
                          borderColor: reached || isTarget
                            ? Palette.primaryPurple
                            : theme.borderStrong,
                        },
                      ]}
                    >
                      {reached ? (
                        <Check size={11} color="#FFFFFF" strokeWidth={3} />
                      ) : isTarget ? (
                        <Sparkles
                          size={10}
                          color={Palette.primaryPurple}
                          strokeWidth={2.4}
                        />
                      ) : (
                        <Text
                          style={[
                            styles.stepNodeText,
                            { color: theme.textMuted },
                          ]}
                        >
                          {m.days}
                        </Text>
                      )}
                    </View>
                    <Text
                      style={[
                        styles.stepLabel,
                        {
                          color: reached
                            ? theme.textPrimary
                            : isTarget
                              ? Palette.primaryPurple
                              : theme.textMuted,
                          fontWeight: reached || isTarget ? '700' : '500',
                        },
                      ]}
                    >
                      {m.label}
                    </Text>
                    <Text
                      style={[styles.stepNote, { color: theme.textMuted }]}
                      numberOfLines={1}
                    >
                      {m.note}
                    </Text>
                  </View>
                );
              })}
            </View>
          </GlassCard>
        </Animated.View>

        {/* 2. Filter Segmented Bar */}
        <Animated.View
          entering={FadeInDown.delay(60).duration(300)}
          style={[
            styles.segmentedBar,
            {
              backgroundColor: theme.bgSurface,
              borderColor: theme.borderSubtle,
            },
          ]}
        >
          {(
            [
              { key: 'all', label: 'All Challenges' },
              { key: 'daily', label: 'Routines' },
              { key: 'detox', label: 'Boundaries' },
            ] as const
          ).map((item) => {
            const active = filter === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => {
                  VaultService.triggerLightHaptic();
                  setFilter(item.key);
                }}
                style={[
                  styles.segmentBtn,
                  active && {
                    backgroundColor: theme.bgSurfaceRaised,
                    borderColor: theme.borderSubtle,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.segmentLabel,
                    {
                      color: active ? Palette.primaryPurple : theme.textMuted,
                      fontWeight: active ? '700' : '500',
                    },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </Animated.View>

        {/* 3. Challenge List */}
        <View style={styles.cardList}>
          {visible.map((h) => (
            <ChallengeCard
              key={h.id}
              item={h}
              onToggle={() => toggleHabit(h.id)}
              theme={theme}
            />
          ))}
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            VaultService.triggerLightHaptic();
            setShowAddBox(true);
          }}
          style={[
            styles.openAddBtn,
            {
              backgroundColor: theme.bgSurface,
              borderColor: theme.borderSubtle,
            },
          ]}
        >
          <Plus size={16} color={Palette.primaryPurple} strokeWidth={2.4} />
          <Text
            style={[styles.openAddText, { color: Palette.primaryPurple }]}
          >
            Add Personal Challenge or Boundary
          </Text>
        </Pressable>
      </ScrollView>
      {showAddBox && (
        <AddChallenge
          kind={filter === 'detox' ? 'detox' : 'daily'}
          days={milestoneDays}
          onClose={() => setShowAddBox(false)}
        />
      )}
    </SafeAreaView>
  );
}

const KINDS = [
  { key: 'daily', label: 'Routine', hint: 'Something to do each day', example: 'e.g. Read for 15 minutes before sleep' },
  { key: 'detox', label: 'Boundary', hint: 'Something to stay away from', example: 'e.g. No phone in the bathroom' },
] as const;
const LENGTHS = [7, 14, 30];

/** Adds a challenge of someone's own. */
function AddChallenge({ kind: initialKind, days, onClose }: {
  kind: HabitItem['category'];
  days: number;
  onClose: () => void;
}) {
  const { theme } = useResolveTheme();
  const [kind, setKind] = useState(initialKind);
  const [title, setTitle] = useState('');
  const [length, setLength] = useState(LENGTHS.includes(days) ? days : 7);
  const [saving, setSaving] = useState(false);

  const chosen = KINDS.find((item) => item.key === kind)!;
  const ready = title.trim().length >= 3 && !saving;

  const save = async () => {
    if (!ready) return;
    setSaving(true);
    try {
      const added: HabitItem = {
        id: `custom-${Date.now()}`,
        category: kind,
        title: title.trim(),
        desc: kind === 'detox' ? 'A boundary you set yourself' : 'A routine you set yourself',
        progressDays: 0,
        targetDays: length,
        doneToday: false,
      };
      await VaultService.saveState((current) => ({ habits: [added, ...current.habits] }));
      void VaultService.triggerSuccessHaptic();
      onClose();
    } catch {
      Dialog.alert('Not saved', 'Your challenge could not be saved on this device. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const choice = (selected: boolean) => [
    styles.sheetChoice,
    {
      backgroundColor: selected ? Palette.primaryPurpleSoft : theme.bgSurface,
      borderColor: selected ? Palette.primaryPurple : theme.borderSubtle,
    },
  ];

  return (
    <Sheet visible title="New challenge" description="Small and clear works best. You check it off each day you keep it." onClose={onClose}>
      <View accessibilityRole="radiogroup" style={styles.sheetRow}>
        {KINDS.map((item) => {
          const selected = kind === item.key;
          return (
            <Pressable
              key={item.key}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => {
                VaultService.triggerLightHaptic();
                setKind(item.key);
              }}
              style={[choice(selected), styles.sheetKind]}
            >
              <Text style={[styles.sheetKindTitle, { color: selected ? Palette.primaryPurple : theme.textPrimary }]}>{item.label}</Text>
              <Text style={[styles.sheetKindHint, { color: theme.textSecondary }]}>{item.hint}</Text>
            </Pressable>
          );
        })}
      </View>
      <TextInput
        value={title}
        onChangeText={setTitle}
        placeholder={chosen.example}
        placeholderTextColor={theme.textMuted}
        accessibilityLabel={`Your ${chosen.label.toLowerCase()}`}
        maxLength={70}
        returnKeyType="done"
        onSubmitEditing={() => void save()}
        style={[styles.addInput, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle, color: theme.textPrimary }]}
      />
      <Text style={[styles.sheetLabel, { color: theme.textSecondary }]}>How many days?</Text>
      <View accessibilityRole="radiogroup" style={styles.sheetRow}>
        {LENGTHS.map((value) => {
          const selected = length === value;
          return (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={`${value} days`}
              onPress={() => {
                VaultService.triggerLightHaptic();
                setLength(value);
              }}
              style={[choice(selected), styles.sheetDays]}
            >
              <Text style={[styles.sheetKindTitle, { color: selected ? Palette.primaryPurple : theme.textPrimary }]}>{value} days</Text>
            </Pressable>
          );
        })}
      </View>
      <Pressable
        accessibilityRole="button"
        disabled={!ready}
        onPress={() => void save()}
        style={[styles.sheetPrimary, { opacity: ready ? 1 : 0.5 }]}
      >
        <Plus size={17} color="#FFFFFF" strokeWidth={2.4} />
        <Text style={styles.sheetPrimaryText}>{saving ? 'Adding…' : `Add ${chosen.label.toLowerCase()}`}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onClose} style={styles.sheetCancel}>
        <Text style={[styles.sheetCancelText, { color: theme.textSecondary }]}>Cancel</Text>
      </Pressable>
    </Sheet>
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
    gap: 16,
  },
  roadmapCard: {
    borderRadius: 22,
    padding: 18,
    gap: 16,
  },
  roadmapHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  roadmapTitleBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  roadmapIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roadmapTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  roadmapSub: {
    fontSize: 12,
  },
  consistencyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
  },
  consistencyBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  timelineStepCol: {
    alignItems: 'center',
    gap: 4,
    flex: 1,
  },
  stepNodeCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNodeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  stepLabel: {
    fontSize: 11,
  },
  stepNote: {
    fontSize: 9.5,
  },
  segmentedBar: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 13,
    borderWidth: 1,
  },
  segmentBtn: {
    flex: 1,
    height: 36,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentLabel: {
    fontSize: 13,
  },
  cardList: {
    gap: 12,
  },
  challengeCard: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    gap: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  cardIconAndTitle: {
    flex: 1,
    flexDirection: 'row',
    gap: 12,
  },
  categoryIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  tierPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
  },
  tierPillText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  cardDesc: {
    fontSize: 12,
    lineHeight: 16,
  },
  checkCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkControl: {
    width: 44,
    height: 44,
    margin: -9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardFooter: {
    gap: 6,
    paddingTop: 2,
  },
  cardProgressTrack: {
    height: 4,
    borderRadius: 99,
    overflow: 'hidden',
  },
  cardProgressFill: {
    height: '100%',
    borderRadius: 99,
  },
  cardStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardStatText: {
    fontSize: 11,
    fontWeight: '500',
  },
  cardPercentText: {
    fontSize: 11,
    fontWeight: '700',
  },
  openAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
  },
  openAddText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  addInput: {
    height: 50,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 16,
  },
  sheetRow: { flexDirection: 'row', gap: 10 },
  sheetChoice: { borderRadius: 14, borderWidth: 1 },
  sheetKind: { flex: 1, padding: 14, gap: 4 },
  sheetKindTitle: { fontSize: 15, fontWeight: '700' },
  sheetKindHint: { fontSize: 13, lineHeight: 18 },
  sheetDays: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center' },
  sheetLabel: { fontSize: 14, fontWeight: '600', marginBottom: -4 },
  sheetPrimary: { minHeight: 52, marginTop: 4, borderRadius: 14, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: Palette.primaryPurple },
  sheetPrimaryText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  sheetCancel: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  sheetCancelText: { fontSize: 15, fontWeight: '600' },
});
