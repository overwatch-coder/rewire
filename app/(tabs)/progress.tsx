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
import { Check, AlertCircle, RotateCcw } from 'lucide-react-native';
import Animated, {
  FadeInDown,
  LinearTransition,
} from 'react-native-reanimated';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { TopNav } from '@/components/TopNav';
import { GlassCard } from '@/components/GlassCard';
import { LiquidGraph } from '@/components/LiquidGraph';
import { WeekCard } from '@/components/WeekCard';
import { VaultService, SlipLogEntry, VaultState } from '@/services/vault';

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

function makeDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function makeCalendarRows(date: Date): (number | null)[][] {
  const firstDayOffset = (new Date(date.getFullYear(), date.getMonth(), 1).getDay() + 6) % 7;
  const daysInMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const days: (number | null)[] = [
    ...Array.from({ length: firstDayOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  while (days.length % 7) days.push(null);
  return Array.from({ length: days.length / 7 }, (_, index) => days.slice(index * 7, index * 7 + 7));
}

export default function LogCalendarScreen() {
  const { theme } = useResolveTheme();
  const [vaultState, setVaultState] = useState<VaultState | null>(null);
  const [selectedDay, setSelectedDay] = useState<number>(() => new Date().getDate());
  const today = new Date();
  const currentDay = today.getDate();
  const monthLabel = today.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const todayDateKey = makeDateKey(today);
  const selectedDateKey = makeDateKey(new Date(today.getFullYear(), today.getMonth(), selectedDay));
  const calendarRows = makeCalendarRows(today);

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
  const moodByDay = vaultState?.moodByDay ?? {};

  const slipDatesThisMonth = slipDays.filter((entry): entry is string =>
    typeof entry === 'string' && entry.startsWith(todayDateKey.slice(0, 7))
  );
  const daysWithoutSlipLog = Math.max(0, currentDay - slipDatesThisMonth.length);

  // Store check-ins against the full local date so monthly dates do not collide.
  const handleSelectTodayMood = async (mood: string) => {
    void VaultService.triggerLightHaptic();
    await VaultService.saveState((current) => ({
      selectedMood: mood,
      moodByDay: { ...current.moodByDay, [todayDateKey]: mood },
    }));
  };

  // Safe inspection click: ONLY selects the day to view, NEVER removes progress or mutates slipDays!
  const handleInspectDay = async (day: number) => {
    if (day > currentDay) return;
    void VaultService.triggerLightHaptic();
    setSelectedDay(day);
  };

  // Explicit action to restore a day to clean if it was marked as a slip
  const handleMarkDayClean = async () => {
    void VaultService.triggerSuccessHaptic();
    await VaultService.saveState((current) => ({
      slipDays: current.slipDays.filter((entry) => entry !== selectedDateKey),
      slipLogs: current.slipLogs.filter((entry) => entry.dateKey !== selectedDateKey),
    }));
  };

  // Explicit Save Slip Note from the Composer
  const handleSaveSlipLog = async () => {
    void VaultService.triggerMediumHaptic();
    const targetDay = selectedDay <= currentDay ? selectedDay : currentDay;
    const targetDate = new Date(today.getFullYear(), today.getMonth(), targetDay);
    const targetDateKey = makeDateKey(targetDate);
    const noteText =
      slipNote.trim() ||
      `Triggered during ${slipTrigger.toLowerCase()}. Take a moment to choose a helpful next step.`;

    const newEntry: SlipLogEntry = {
      id: `slip-${Date.now()}`,
      day: targetDay,
      dateKey: targetDateKey,
      dateLabel: `${targetDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })} · Logged`,
      trigger: slipTrigger,
      note: noteText,
    };

    await VaultService.saveState((current) => ({
      slipDays: current.slipDays.includes(targetDateKey)
        ? current.slipDays
        : [...current.slipDays, targetDateKey],
      slipLogs: [newEntry, ...current.slipLogs],
      graceShields: Math.max(0, current.graceShields - 1),
    }));

    setSlipNote('');
    setComposerOpen(false);
  };

  const isSelectedDaySlip = slipDays.includes(selectedDateKey);
  const selectedDayLog = slipLogs.find((entry) => entry.dateKey === selectedDateKey);

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}
    >
      <TopNav
        leftType="brand"
        title="Log"
        rightType="lock"
      />

      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Today's Check-In */}
        <Animated.View
          entering={FadeInDown.duration(320)}
          style={styles.section}
        >
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
              Today&apos;s state
            </Text>
            <Text style={[styles.sectionMeta, { color: theme.textMuted }]}>
              Logged:{' '}
              {(() => {
                const raw = moodByDay[todayDateKey] ?? (selectedState || 'No check-in');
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
              const currentMood = moodByDay[todayDateKey] ?? selectedState;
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

        {vaultState && <WeekCard vaultState={vaultState} />}

        {/* 2. Apple Liquid Graph Glass (Recovery Momentum Curve) */}
        <Animated.View entering={FadeInDown.delay(50).duration(340)}>
          <LiquidGraph moodByDay={moodByDay} />
        </Animated.View>

        {/* 3. Calendar Grid (Tap Selects Day for Viewing — NEVER Removes Progress) */}
        <Animated.View
          entering={FadeInDown.delay(80).duration(340)}
          style={{ marginVertical: 8 }}
        >
          <GlassCard borderRadius={22} contentStyle={styles.calendarGlassCard}>
            <View style={styles.calendarHeaderBlock}>
              <Text style={[styles.calendarMonthLabel, { color: theme.textMuted }]}>
                {monthLabel}
              </Text>
              <Text style={[styles.calendarMonth, { color: theme.textPrimary }]}>
                {daysWithoutSlipLog} of {currentDay} days without a logged slip
              </Text>
              <Text style={[styles.calendarHint, { color: theme.textMuted }]}>
                Tap a date to inspect it. Log a slip with a note below.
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
            {calendarRows.map((row, rIdx) => (
              <View key={rIdx} style={styles.weekRow}>
                {row.map((day, cIdx) => {
                  if (day === null) {
                    return <View key={`empty-${cIdx}`} style={styles.dayCellEmpty} />;
                  }
                  const isFuture = day > currentDay;
                  const dayKey = makeDateKey(new Date(today.getFullYear(), today.getMonth(), day));
                  const isSlip = slipDays.includes(dayKey);
                  const isLoggedWithoutSlip = !isFuture && !isSlip;
                  const isSelected = selectedDay === day;

                  return (
                    <Pressable
                      key={day}
                      disabled={isFuture}
                      onPress={() => handleInspectDay(day)}
                      style={[
                        styles.dayCell,
                        {
                          backgroundColor: isLoggedWithoutSlip
                            ? Palette.primaryPurpleSoft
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
                            color: isLoggedWithoutSlip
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
            contentStyle={{ padding: 18 }}
          >
            <View style={styles.inspectTopRow}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.inspectTitle, { color: theme.textPrimary }]}>
                {new Date(today.getFullYear(), today.getMonth(), selectedDay).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })} {selectedDay === currentDay ? '(Today)' : ''}
              </Text>
              <Text style={[styles.inspectSub, { color: theme.textSecondary }]}>
                {isSelectedDaySlip
                  ? `Slip logged: ${selectedDayLog?.trigger || 'Urge encounter'}`
                  : 'No slip is logged for this date.'}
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
                  {isSelectedDaySlip ? 'Slip logged' : 'No slip logged'}
              </Text>
            </View>
          </View>

          {isSelectedDaySlip && (
            <View style={styles.inspectSlipDetail}>
              {selectedDayLog?.note && (
                <Text
                  style={[styles.inspectNoteText, { color: theme.textSecondary }]}
                >
                  &quot;{selectedDayLog.note}&quot;
                </Text>
              )}
              <Pressable
                onPress={handleMarkDayClean}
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
                  Remove slip log for this date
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
                What triggered the urge on {new Date(today.getFullYear(), today.getMonth(), selectedDay).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}?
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
                  Save slip note for {new Date(today.getFullYear(), today.getMonth(), selectedDay).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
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
    gap: 5,
    paddingBottom: 2,
  },
  calendarMonthLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  calendarMonth: {
    fontSize: 16,
    lineHeight: 21,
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
