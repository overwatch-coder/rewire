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
import { Check, ShieldCheck, AlertCircle, RotateCcw } from 'lucide-react-native';
import Animated, {
  FadeInDown,
  LinearTransition,
} from 'react-native-reanimated';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { TopNav } from '@/components/TopNav';
import { GlassCard } from '@/components/GlassCard';
import { LiquidGraph } from '@/components/LiquidGraph';
import VaultService, { SlipLogEntry, VaultState } from '@/services/vault';

const STATES = [
  { id: 'Calm', label: 'Calm', emoji: '😌' },
  { id: 'Focused', label: 'Focused', emoji: '🎯' },
  { id: 'Restless', label: 'Restless', emoji: '⚡' },
  { id: 'Tired', label: 'Tired', emoji: '😴' },
  { id: 'Strong', label: 'Strong', emoji: '💪' },
];
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const SLIP_TRIGGERS = [
  'Late Night in Bed',
  'Work Stress',
  'Social Feeds',
  'Unstructured Time',
];

// 5 rows of 7 cells (days 1..30 + 5 trailing null cells) so columns align 100% with M T W T F S S
const CALENDAR_ROWS: Array<Array<number | null>> = [
  [1, 2, 3, 4, 5, 6, 7],
  [8, 9, 10, 11, 12, 13, 14],
  [15, 16, 17, 18, 19, 20, 21],
  [22, 23, 24, 25, 26, 27, 28],
  [29, 30, null, null, null, null, null],
];

export default function LogCalendarScreen() {
  const { theme } = useResolveTheme();
  const [vaultState, setVaultState] = useState<VaultState | null>(null);
  const [selectedDay, setSelectedDay] = useState<number>(28);

  // Slip description composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [slipTrigger, setSlipTrigger] = useState(SLIP_TRIGGERS[0]);
  const [slipNote, setSlipNote] = useState('');

  useEffect(() => {
    const unsub = VaultService.subscribe((s) => setVaultState(s));
    return unsub;
  }, []);

  const selectedState = vaultState?.selectedMood ?? 'Focused';
  const slipDays = vaultState?.slipDays ?? [];
  const slipLogs = vaultState?.slipLogs ?? [];
  const graceShields = vaultState?.graceShields ?? 2;
  const moodByDay = vaultState?.moodByDay ?? { 28: 'Focused' };

  // Calculate clean count
  const cleanDaysCount = 28 - slipDays.filter((d) => d <= 28).length;
  const consistencyPct = Math.max(0, Math.round((cleanDaysCount / 28) * 100));

  // Today's check-in handler (Day 28 · Today)
  const handleSelectTodayMood = async (mood: string) => {
    await VaultService.triggerLightHaptic();
    await VaultService.saveState({
      selectedMood: mood,
      moodByDay: { ...moodByDay, 28: mood },
    });
  };

  // Safe inspection click: ONLY selects the day to view, NEVER removes progress or mutates slipDays!
  const handleInspectDay = async (day: number) => {
    if (day > 28) return;
    await VaultService.triggerLightHaptic();
    setSelectedDay(day);
  };

  // Explicit action to restore a day to clean if it was marked as a slip
  const handleMarkDayClean = async (day: number) => {
    await VaultService.triggerSuccessHaptic();
    const nextSlips = slipDays.filter((d) => d !== day);
    const nextLogs = slipLogs.filter((l) => l.day !== day);
    await VaultService.saveState({
      slipDays: nextSlips,
      slipLogs: nextLogs,
    });
  };

  // Explicit Save Slip Note from the Composer
  const handleSaveSlipLog = async () => {
    await VaultService.triggerMediumHaptic();
    const targetDay = selectedDay <= 28 ? selectedDay : 28;
    const noteText =
      slipNote.trim() ||
      `Triggered during ${slipTrigger.toLowerCase()}. Resetting focus for the next 24 hours.`;

    const newEntry: SlipLogEntry = {
      id: `slip-${Date.now()}`,
      day: targetDay,
      dateLabel: `Oct ${targetDay} · Logged`,
      trigger: slipTrigger,
      note: noteText,
    };

    const nextSlipDays = slipDays.includes(targetDay)
      ? slipDays
      : [...slipDays, targetDay];

    await VaultService.saveState({
      slipDays: nextSlipDays,
      slipLogs: [newEntry, ...slipLogs],
      graceShields: Math.max(0, graceShields - 1),
    });

    setSlipNote('');
    setComposerOpen(false);
  };

  const isSelectedDaySlip = slipDays.includes(selectedDay);
  const selectedDayLog = slipLogs.find((l) => l.day === selectedDay);

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}
    >
      <TopNav
        leftType="brand"
        title="Log"
        subtitle={`October · ${consistencyPct}% consistency`}
        rightType="lock"
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Today's Check-In (Fixed to Today: Day 28) */}
        <Animated.View
          entering={FadeInDown.duration(320)}
          style={styles.section}
        >
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
              Today's state (Day 28 · Today)
            </Text>
            <Text style={[styles.sectionMeta, { color: theme.textMuted }]}>
              Logged:{' '}
              {(() => {
                const raw = moodByDay[28] ?? selectedState;
                const match = STATES.find((s) => s.id === raw || s.label === raw);
                return match ? `${match.emoji} ${match.label}` : raw;
              })()}
            </Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.stateScrollRow}
          >
            {STATES.map((s) => {
              const currentMood = moodByDay[28] ?? selectedState;
              const active = currentMood === s.id;
              return (
                <Pressable
                  key={s.id}
                  onPress={() => handleSelectTodayMood(s.id)}
                  style={[
                    styles.stateChip,
                    {
                      backgroundColor: active
                        ? Palette.primaryPurple
                        : theme.bgSurface,
                      borderColor: active
                        ? Palette.primaryPurple
                        : theme.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.stateChipText,
                      {
                        color: active ? '#FFFFFF' : theme.textPrimary,
                        fontWeight: active ? '700' : '500',
                      },
                    ]}
                  >
                    {s.emoji} {s.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </Animated.View>

        {/* 2. Apple Liquid Graph Glass (Recovery Momentum Curve) */}
        <Animated.View entering={FadeInDown.delay(50).duration(340)}>
          <LiquidGraph />
        </Animated.View>

        {/* 3. Calendar Grid (Tap Selects Day for Viewing — NEVER Removes Progress) */}
        <Animated.View
          entering={FadeInDown.delay(80).duration(340)}
          style={{ marginVertical: 8 }}
        >
          <GlassCard borderRadius={22} contentStyle={styles.calendarGlassCard}>
            <View style={styles.calendarHeaderBlock}>
            <View style={styles.calendarTitleRow}>
              <Text style={[styles.calendarMonth, { color: theme.textPrimary }]}>
                {cleanDaysCount} / 28 Clean Days
              </Text>
              <View
                style={[
                  styles.cleanRatePill,
                  { backgroundColor: Palette.accentSuccessSoft },
                ]}
              >
                <Text
                  style={[
                    styles.cleanRatePillText,
                    { color: Palette.accentSuccess },
                  ]}
                >
                  {consistencyPct}% clean
                </Text>
              </View>
            </View>
            <Text style={[styles.calendarHint, { color: theme.textMuted }]}>
              Tap any date to inspect details · Slips are only logged with notes below
            </Text>
          </View>

          <View style={styles.weekdayRow}>
            {WEEKDAYS.map((w, i) => (
              <View key={i} style={styles.weekdayCell}>
                <Text style={[styles.weekdayLabel, { color: theme.textMuted }]}>
                  {w}
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.rowsContainer}>
            {CALENDAR_ROWS.map((row, rIdx) => (
              <View key={rIdx} style={styles.weekRow}>
                {row.map((day, cIdx) => {
                  if (day === null) {
                    return <View key={`empty-${cIdx}`} style={styles.dayCellEmpty} />;
                  }
                  const isFuture = day > 28;
                  const isSlip = slipDays.includes(day);
                  const isClean = !isFuture && !isSlip;
                  const isSelected = selectedDay === day;

                  return (
                    <Pressable
                      key={day}
                      disabled={isFuture}
                      onPress={() => handleInspectDay(day)}
                      style={[
                        styles.dayCell,
                        {
                          backgroundColor: isClean
                            ? Palette.primaryTealSoft
                            : isSlip
                              ? Palette.accentDangerSoft
                              : theme.bgSurfaceSoft,
                          borderColor: isSelected
                            ? Palette.primaryPurple
                            : 'transparent',
                          borderWidth: isSelected ? 2 : 0,
                          opacity: isFuture ? 0.35 : 1,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayNum,
                          {
                            color: isClean
                              ? Palette.primaryPurple
                              : isSlip
                                ? Palette.accentDanger
                                : theme.textMuted,
                            fontWeight: isSelected ? '700' : '600',
                          },
                        ]}
                      >
                        {day}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </GlassCard>
      </Animated.View>

        {/* 4. Selected Day Overview & Inspection Card */}
        <Animated.View
          key={`inspect-${selectedDay}-${isSelectedDaySlip}`}
          entering={FadeInDown.duration(240)}
          style={{ marginVertical: 6 }}
        >
          <GlassCard
            borderRadius={20}
            glowColor={isSelectedDaySlip ? Palette.accentDanger : Palette.primaryPurple}
            glowOpacity={0.12}
            contentStyle={{ padding: 18 }}
          >
            <View style={styles.inspectTopRow}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.inspectTitle, { color: theme.textPrimary }]}>
                Oct {selectedDay} {selectedDay === 28 ? '(Today)' : ''}
              </Text>
              <Text style={[styles.inspectSub, { color: theme.textSecondary }]}>
                {isSelectedDaySlip
                  ? `Slip logged: ${selectedDayLog?.trigger || 'Urge encounter'}`
                  : 'Clean streak maintained · No urges or slips recorded'}
              </Text>
            </View>

            <View
              style={[
                styles.statusPill,
                {
                  backgroundColor: isSelectedDaySlip
                    ? Palette.accentDangerSoft
                    : Palette.accentSuccessSoft,
                  borderColor: isSelectedDaySlip
                    ? Palette.accentDangerBorder
                    : Palette.accentSuccessBorder,
                },
              ]}
            >
              {isSelectedDaySlip ? (
                <AlertCircle size={13} color={Palette.accentDanger} strokeWidth={2.4} />
              ) : (
                <Check size={13} color={Palette.accentSuccess} strokeWidth={2.6} />
              )}
              <Text
                style={[
                  styles.statusPillText,
                  {
                    color: isSelectedDaySlip
                      ? Palette.accentDanger
                      : Palette.accentSuccess,
                  },
                ]}
              >
                {isSelectedDaySlip ? 'Slip-up Logged' : 'Clean Day ✓'}
              </Text>
            </View>
          </View>

          {isSelectedDaySlip && (
            <View style={styles.inspectSlipDetail}>
              {selectedDayLog?.note && (
                <Text
                  style={[styles.inspectNoteText, { color: theme.textSecondary }]}
                >
                  "{selectedDayLog.note}"
                </Text>
              )}
              <Pressable
                onPress={() => handleMarkDayClean(selectedDay)}
                style={[
                  styles.restoreCleanBtn,
                  {
                    backgroundColor: theme.bgSurfaceRaised,
                    borderColor: theme.borderSubtle,
                  },
                ]}
              >
                <RotateCcw size={14} color={Palette.accentSuccess} strokeWidth={2.2} />
                <Text
                  style={[styles.restoreCleanText, { color: Palette.accentSuccess }]}
                >
                  Restore Oct {selectedDay} as Clean Day
                </Text>
              </Pressable>
            </View>
          )}
        </GlassCard>
      </Animated.View>

        {/* 5. Intentional Slip-Up Logger (With Confirmation & Description Note) */}
        <Animated.View
          entering={FadeInDown.delay(120).duration(340)}
          layout={LinearTransition.springify().damping(18).stiffness(200)}
          style={{ marginVertical: 6 }}
        >
          <GlassCard borderRadius={20} contentStyle={{ padding: 18 }}>
            <View style={styles.resetTopRow}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.resetTitle, { color: theme.textPrimary }]}>
                Had a slip-up?
              </Text>
              <Text style={[styles.resetSub, { color: theme.textMuted }]}>
                Log honestly without judgment · {graceShields} Grace Shields left
              </Text>
            </View>

            <Pressable
              onPress={() => {
                VaultService.triggerLightHaptic();
                setComposerOpen(!composerOpen);
              }}
              style={[
                styles.resetBtn,
                {
                  backgroundColor: composerOpen
                    ? theme.bgSurfaceSoft
                    : Palette.primaryPurple,
                  borderColor: composerOpen
                    ? theme.borderMedium
                    : Palette.primaryPurple,
                },
              ]}
            >
              <Text
                style={[
                  styles.resetBtnText,
                  { color: composerOpen ? theme.textPrimary : '#FFFFFF' },
                ]}
              >
                {composerOpen ? 'Cancel' : 'Log slip'}
              </Text>
            </Pressable>
          </View>

          {composerOpen && (
            <View
              style={[
                styles.slipComposer,
                { borderTopColor: theme.borderSubtle },
              ]}
            >
              <Text
                style={[styles.composerLabel, { color: theme.textSecondary }]}
              >
                What triggered the urge on Day {selectedDay}?
              </Text>

              <View style={styles.triggerChipsRow}>
                {SLIP_TRIGGERS.map((t) => {
                  const active = slipTrigger === t;
                  return (
                    <Pressable
                      key={t}
                      onPress={() => {
                        VaultService.triggerLightHaptic();
                        setSlipTrigger(t);
                      }}
                      style={[
                        styles.triggerChip,
                        {
                          backgroundColor: active
                            ? Palette.primaryPurple
                            : theme.bgSurfaceRaised,
                          borderColor: active
                            ? Palette.primaryPurple
                            : theme.borderSubtle,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.triggerChipText,
                          {
                            color: active ? '#FFFFFF' : theme.textSecondary,
                          },
                        ]}
                      >
                        {t}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <TextInput
                value={slipNote}
                onChangeText={setSlipNote}
                placeholder="Write a short reflection on what happened & what you'll adjust..."
                placeholderTextColor={theme.textMuted}
                multiline
                enterKeyHint="done"
                style={[
                  styles.slipTextInput,
                  {
                    backgroundColor: theme.bgSurfaceRaised,
                    borderColor: theme.borderSubtle,
                    color: theme.textPrimary,
                  },
                ]}
              />

              <Pressable
                onPress={handleSaveSlipLog}
                style={[
                  styles.saveSlipBtn,
                  { backgroundColor: Palette.primaryPurple },
                ]}
              >
                <Text style={styles.saveSlipBtnText}>
                  Save Slip Note for Oct {selectedDay}
                </Text>
              </Pressable>
            </View>
          )}
        </GlassCard>
      </Animated.View>

        {/* 6. Logged Slip Notes History */}
        {slipLogs.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
              Slip Notes & Pattern Log
            </Text>

            <GlassCard borderRadius={20} style={{ padding: 14 }}>
              {slipLogs.map((entry, idx) => (
                <View
                  key={entry.id}
                  style={[
                    styles.slipLogRow,
                    idx < slipLogs.length - 1 && {
                      borderBottomWidth: 1,
                      borderBottomColor: theme.borderSubtle,
                    },
                  ]}
                >
                  <View style={styles.slipLogHeader}>
                    <Text
                      style={[styles.slipLogDate, { color: theme.textPrimary }]}
                    >
                      {entry.dateLabel}
                    </Text>
                    <Text
                      style={[
                        styles.slipLogTrigger,
                        { color: Palette.accentGold },
                      ]}
                    >
                      {entry.trigger}
                    </Text>
                  </View>
                  <Text
                    style={[styles.slipLogNote, { color: theme.textSecondary }]}
                  >
                    {entry.note}
                  </Text>
                </View>
              ))}
            </GlassCard>
          </View>
        )}
      </ScrollView>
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
  section: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  sectionMeta: {
    fontSize: 12.5,
  },
  stateScrollRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  stateChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  stateChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  calendarGlassCard: {
    padding: 16,
    gap: 12,
  },
  calendarGlassWrap: {
    marginVertical: 4,
  },
  inspectGlassWrap: {
    marginVertical: 4,
  },
  inspectGlassCard: {
    padding: 18,
  },
  resetGlassWrap: {
    marginVertical: 4,
  },
  resetGlassCard: {
    padding: 18,
  },
  calendarCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  calendarHeaderBlock: {
    gap: 4,
  },
  calendarTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  calendarMonth: {
    fontSize: 15,
    fontWeight: '700',
  },
  cleanRatePill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 99,
  },
  cleanRatePillText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  calendarHint: {
    fontSize: 12,
    lineHeight: 16,
  },
  weekdayRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 2,
  },
  weekdayCell: {
    flex: 1,
    alignItems: 'center',
  },
  weekdayLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  rowsContainer: {
    gap: 6,
  },
  weekRow: {
    flexDirection: 'row',
    gap: 6,
  },
  dayCell: {
    flex: 1,
    height: 38,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellEmpty: {
    flex: 1,
    height: 38,
  },
  dayNum: {
    fontSize: 12.5,
    fontVariant: ['tabular-nums'],
  },
  inspectCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  inspectTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  inspectTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  inspectSub: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
    borderWidth: 1,
  },
  statusPillText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  inspectSlipDetail: {
    gap: 8,
    marginTop: 4,
  },
  inspectNoteText: {
    fontSize: 12.5,
    fontStyle: 'italic',
    lineHeight: 17,
  },
  restoreCleanBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
  },
  restoreCleanText: {
    fontSize: 12,
    fontWeight: '700',
  },
  resetCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  resetTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  resetTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  resetSub: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  resetBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  resetBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  slipComposer: {
    borderTopWidth: 1,
    paddingTop: 14,
    gap: 10,
  },
  composerLabel: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  triggerChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  triggerChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  triggerChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  slipTextInput: {
    minHeight: 72,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    textAlignVertical: 'top',
  },
  saveSlipBtn: {
    height: 44,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveSlipBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  slipLogsGroup: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  slipLogRow: {
    padding: 15,
    gap: 5,
  },
  slipLogHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  slipLogDate: {
    fontSize: 13,
    fontWeight: '700',
  },
  slipLogTrigger: {
    fontSize: 12,
    fontWeight: '600',
  },
  slipLogNote: {
    fontSize: 13,
    lineHeight: 19,
  },
});
