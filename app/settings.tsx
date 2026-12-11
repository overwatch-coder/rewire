import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  Platform,
  Switch,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Line } from 'react-native-svg';
import {
  Sun,
  Moon,
  Fingerprint,
  Grid,
  KeyRound,
  Lock,
  Check,
  ChevronDown,
  ChevronUp,
  Sliders,
  RotateCcw,
  Award,
  ChevronRight,
  ExternalLink,
} from '@/components/icons';
import { useRouter } from 'expo-router';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { TopNav } from '@/components/TopNav';
import { GuideSettings } from '@/components/GuideSettings';
import { TrustedPeople } from '@/components/TrustedPeople';
import { SecurityQuestionForm } from '@/components/SecurityQuestion';
import { DisguiseSelector } from '@/components/DisguiseSelector';
import { isPredictablePin, LockService } from '@/services/lock';
import { confirmAndEraseEverything } from '@/services/eraseData';
import { VaultService, LockMethod, VaultState } from '@/services/vault';
import { PRIVACY_URL, RULES_URL, TERMS_URL } from '@/constants/links';

const PATTERN_ROWS = [
  [1, 2, 3],
  [4, 5, 6],
  [7, 8, 9],
];
const INLINE_GRID_SIZE = 198;
const INLINE_CELL_SIZE = INLINE_GRID_SIZE / 3; // 66px

function getInlineNodeCenter(node: number) {
  const idx = node - 1;
  const row = Math.floor(idx / 3);
  const col = idx % 3;
  return {
    x: col * INLINE_CELL_SIZE + INLINE_CELL_SIZE / 2,
    y: row * INLINE_CELL_SIZE + INLINE_CELL_SIZE / 2,
  };
}

const GOAL_OPTIONS = [
  'Mental Clarity',
  'Energy & Drive',
  'Real Intimacy',
  'Self-Respect',
  'Deep Sleep',
  'Focus & Work',
];

const TRIGGER_OPTIONS = [
  { id: 'Bed Curfew', label: 'Late Night in Bed' },
  { id: 'Stress SOS', label: 'Stress & Exhaustion' },
  { id: 'Social Detox', label: 'Algorithmic Feeds' },
  { id: 'Evening Plan', label: 'Unstructured Alone Time' },
  { id: 'Weekend Guard', label: 'Weekend Boredom' },
  { id: 'Work Break', label: 'Work Pressure' },
];

export default function SettingsScreen() {
  const router = useRouter();
  const { isDark, theme, toggleTheme } = useResolveTheme();
  const [vaultState, setVaultState] = useState<VaultState | null>(null);

  // Inline Pattern / PIN editor inside Settings (never leaves Settings)
  const [showLockEditor, setShowLockEditor] = useState(false);
  const [editorTab, setEditorTab] = useState<'pattern' | 'pin'>('pattern');
  const [draftPattern, setDraftPattern] = useState<number[]>([]);
  const [draftPin, setDraftPin] = useState('');
  const [lockSavedBanner, setLockSavedBanner] = useState('');

  const [showQuestionEditor, setShowQuestionEditor] = useState(false);
  const [questionSaved, setQuestionSaved] = useState(false);

  // Inline Recovery Plan editor inside Settings (never goes back to Onboarding)
  const [showPlanEditor, setShowPlanEditor] = useState(true);
  const [planSavedBanner, setPlanSavedBanner] = useState('');

  useEffect(() => {
    const unsub = VaultService.subscribe((s) => {
      setVaultState(s);
    });
    return unsub;
  }, []);

  const currentLock: LockMethod = vaultState?.lockMethod ?? 'biometric';
  const milestoneDays = vaultState?.milestoneDays ?? 7;
  const activeGoals = vaultState?.goals ?? ['Mental Clarity', 'Self-Respect'];
  const activeTriggers = vaultState?.triggers ?? ['Bed Curfew', 'Stress SOS'];

  const handleSelectLockMethod = async (method: LockMethod) => {
    void VaultService.triggerLightHaptic();
    const ready = method === 'pattern' ? LockService.hasPattern() : true;
    if (!ready) {
      setEditorTab('pattern');
      setShowLockEditor(true);
      setLockSavedBanner('Create a pattern first');
      return;
    }
    if (method === 'biometric' && !(await VaultService.authenticateBiometrics('Turn on biometric unlock'))) {
      setLockSavedBanner('Biometrics could not be verified on this device');
      setShowLockEditor(true);
      return;
    }
    await VaultService.saveState({
      lockMethod: method,
      ...(method === 'biometric' ? { biometricsEnabled: true } : {}),
    });
    if (method === 'pattern') {
      setEditorTab('pattern');
    } else if (method === 'pin') {
      setEditorTab('pin');
    }
  };

  const handleToggleInlineNode = async (node: number) => {
    void VaultService.triggerLightHaptic();
    setLockSavedBanner('');
    setDraftPattern((prev) =>
      prev.includes(node) ? prev : [...prev, node]
    );
  };

  const handleSaveNewPattern = async () => {
    if (draftPattern.length < 4) {
      setLockSavedBanner('Tap at least 4 dots to save your new pattern');
      return;
    }
    try {
      await LockService.setCredentials({ pattern: draftPattern });
      await VaultService.saveState({ lockMethod: 'pattern' });
    } catch {
      setLockSavedBanner('That could not be saved. Try again.');
      return;
    }
    void VaultService.triggerSuccessHaptic();
    setDraftPattern([]);
    setLockSavedBanner('Pattern saved');
  };

  const handleSaveNewPin = async () => {
    const cleanPin = draftPin.replace(/[^0-9]/g, '');
    if (cleanPin.length !== 4) {
      setLockSavedBanner('Enter a 4-digit numeric passcode');
      return;
    }
    if (isPredictablePin(cleanPin)) {
      setLockSavedBanner('Choose a less predictable 4-digit passcode');
      return;
    }
    try {
      await LockService.setCredentials({ pin: cleanPin });
    } catch {
      setLockSavedBanner('That could not be saved. Try again.');
      return;
    }
    void VaultService.triggerSuccessHaptic();
    setDraftPin('');
    setLockSavedBanner('Fallback passcode updated');
  };

  const [erasing, setErasing] = useState(false);
  const handleErase = async () => {
    setErasing(true);
    if (await confirmAndEraseEverything()) router.replace('/');
    else setErasing(false);
  };

  const handleSetMilestone = async (days: number) => {
    void VaultService.triggerLightHaptic();
    await VaultService.saveState({ milestoneDays: days });
    setPlanSavedBanner(`Target horizon updated to ${days} clean days`);
  };

  const handleToggleGoal = async (goal: string) => {
    void VaultService.triggerLightHaptic();
    const exists = activeGoals.includes(goal);
    if (exists && activeGoals.length <= 1) return;
    const next = exists
      ? activeGoals.filter((g) => g !== goal)
      : [...activeGoals, goal];
    await VaultService.saveState({ goals: next });
    setPlanSavedBanner('Recovery goals updated in your vault');
  };

  const handleToggleTrigger = async (triggerId: string) => {
    void VaultService.triggerLightHaptic();
    const exists = activeTriggers.includes(triggerId);
    if (exists && activeTriggers.length <= 1) return;
    const next = exists
      ? activeTriggers.filter((t) => t !== triggerId)
      : [...activeTriggers, triggerId];
    await VaultService.saveState({ triggers: next });
    setPlanSavedBanner('Watched triggers updated in your vault');
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}
    >
      <TopNav leftType="back" title="Settings" rightType="done" />

      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* 1. Appearance (Dark / Light Theme) */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Appearance
          </Text>

          <View
            style={[
              styles.groupCard,
              {
                backgroundColor: theme.bgSurface,
                borderColor: theme.borderSubtle,
              },
            ]}
          >
            <View style={styles.themeRow}>
              <Pressable
                onPress={() => {
                  if (!isDark) {
                    VaultService.triggerLightHaptic();
                    toggleTheme();
                  }
                }}
                style={[
                  styles.themeChoice,
                  {
                    backgroundColor: isDark
                      ? Palette.primaryPurpleSoft
                      : theme.bgSurfaceRaised,
                    borderColor: isDark
                      ? Palette.primaryPurple
                      : theme.borderSubtle,
                  },
                ]}
              >
                <Moon
                  size={17}
                  color={isDark ? Palette.primaryPurple : theme.textSecondary}
                  strokeWidth={2}
                />
                <Text
                  style={[
                    styles.themeChoiceLabel,
                    {
                      color: isDark ? Palette.primaryPurple : theme.textSecondary,
                    },
                  ]}
                >
                  Dark Mode
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  if (isDark) {
                    VaultService.triggerLightHaptic();
                    toggleTheme();
                  }
                }}
                style={[
                  styles.themeChoice,
                  {
                    backgroundColor: !isDark
                      ? Palette.primaryPurpleSoft
                      : theme.bgSurfaceRaised,
                    borderColor: !isDark
                      ? Palette.primaryPurple
                      : theme.borderSubtle,
                  },
                ]}
              >
                <Sun
                  size={17}
                  color={!isDark ? Palette.primaryPurple : theme.textSecondary}
                  strokeWidth={2}
                />
                <Text
                  style={[
                    styles.themeChoiceLabel,
                    {
                      color: !isDark
                        ? Palette.primaryPurple
                        : theme.textSecondary,
                    },
                  ]}
                >
                  Light Mode
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>Feedback</Text>
          <View
            style={[
              styles.groupCard,
              { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle },
            ]}
          >
            <View style={styles.preferenceRow}>
              <View style={styles.preferenceCopy}>
                <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>Haptic feedback</Text>
                <Text style={[styles.rowSub, { color: theme.textSecondary }]}>
                  Vibrate on taps and results
                </Text>
              </View>
              <Switch
                value={vaultState?.hapticsEnabled ?? false}
                onValueChange={(enabled) => {
                  VaultService.saveState({ hapticsEnabled: enabled }).catch(() => {});
                }}
                trackColor={{ false: theme.borderStrong, true: Palette.primaryPurple }}
                thumbColor="#FFFFFF"
                accessibilityLabel="Touch feedback"
                accessibilityHint="Vibrates for taps and results when enabled"
              />
            </View>
          </View>
        </View>

        {/* 2. Vault Lock & Security (Change Pattern / PIN Right Inside Settings) */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Vault Lock & Security
          </Text>

          <View
            style={[
              styles.groupCard,
              {
                backgroundColor: theme.bgSurface,
                borderColor: theme.borderSubtle,
              },
            ]}
          >
            {(
              [
                {
                  id: 'biometric',
                  title: 'Face ID & Fingerprint',
                  sub: 'Primary unlock using device hardware biometrics',
                  Icon: Fingerprint,
                },
                {
                  id: 'pattern',
                  title: 'Pattern Lock',
                  sub: 'Primary unlock using 3×3 security pattern grid',
                  Icon: Grid,
                },
                {
                  id: 'pin',
                  title: '4-Digit Passcode',
                  sub: 'Emergency fallback PIN · Always active if primary fails',
                  Icon: KeyRound,
                },
              ] as const
            ).map((item, idx) => {
              const active = currentLock === item.id;
              const IconComp = item.Icon;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => handleSelectLockMethod(item.id)}
                  style={[
                    styles.listRow,
                    idx < 2 && {
                      borderBottomWidth: 1,
                      borderBottomColor: theme.borderSubtle,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.rowIconWrap,
                      {
                        backgroundColor: active
                          ? Palette.primaryPurpleSoft
                          : theme.bgSurfaceRaised,
                      },
                    ]}
                  >
                    <IconComp
                      size={18}
                      color={active ? Palette.primaryPurple : theme.textSecondary}
                      strokeWidth={2}
                    />
                  </View>

                  <View style={{ flex: 1, gap: 2 }}>
                    <Text
                      style={[styles.rowTitle, { color: theme.textPrimary }]}
                    >
                      {item.title}
                    </Text>
                    <Text
                      style={[styles.rowSub, { color: theme.textSecondary }]}
                    >
                      {item.sub}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.checkCircle,
                      {
                        backgroundColor: active
                          ? Palette.primaryPurple
                          : 'transparent',
                        borderColor: active
                          ? Palette.primaryPurple
                          : theme.borderStrong,
                      },
                    ]}
                  >
                    {active && (
                      <Check size={12} color="#FFFFFF" strokeWidth={2.8} />
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.lockActionsRow}>
            <Pressable
              onPress={() => {
                VaultService.triggerLightHaptic();
                setShowLockEditor((prev) => !prev);
                setLockSavedBanner('');
              }}
              style={[
                styles.secondaryBtn,
                {
                  backgroundColor: showLockEditor
                    ? Palette.primaryPurpleSoft
                    : theme.bgSurface,
                  borderColor: showLockEditor
                    ? Palette.primaryPurple
                    : theme.borderSubtle,
                },
              ]}
            >
              <Text
                style={[
                  styles.secondaryBtnText,
                  {
                    color: showLockEditor
                      ? Palette.primaryPurple
                      : theme.textPrimary,
                  },
                ]}
              >
                {showLockEditor ? 'Close Pattern / PIN Editor' : 'Change Pattern / PIN'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                VaultService.triggerMediumHaptic();
                LockService.lock();
                router.replace('/');
              }}
              style={[
                styles.lockNowBtn,
                { backgroundColor: Palette.primaryPurple },
              ]}
            >
              <Lock size={15} color="#FFFFFF" strokeWidth={2.3} />
              <Text style={styles.lockNowBtnText}>Lock Vault Now</Text>
            </Pressable>
          </View>

          {/* Inline Change Pattern / PIN Editor (Stays right in Settings!) */}
          {showLockEditor && (
            <View
              style={[
                styles.inlineEditorCard,
                {
                  backgroundColor: theme.bgSurface,
                  borderColor: Palette.primaryPurpleBorder,
                },
              ]}
            >
              <View
                style={[
                  styles.inlineTabs,
                  {
                    backgroundColor: theme.bgSurfaceRaised,
                    borderColor: theme.borderSubtle,
                  },
                ]}
              >
                <Pressable
                  onPress={() => {
                    VaultService.triggerLightHaptic();
                    setEditorTab('pattern');
                    setLockSavedBanner('');
                  }}
                  style={[
                    styles.inlineTabBtn,
                    editorTab === 'pattern' && {
                      backgroundColor: theme.bgSurface,
                    },
                  ]}
                >
                  <Grid
                    size={14}
                    color={
                      editorTab === 'pattern'
                        ? Palette.primaryPurple
                        : theme.textMuted
                    }
                    strokeWidth={2}
                  />
                  <Text
                    style={[
                      styles.inlineTabText,
                      {
                        color:
                          editorTab === 'pattern'
                            ? theme.textPrimary
                            : theme.textMuted,
                      },
                    ]}
                  >
                    New 3×3 Pattern
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    VaultService.triggerLightHaptic();
                    setEditorTab('pin');
                    setLockSavedBanner('');
                  }}
                  style={[
                    styles.inlineTabBtn,
                    editorTab === 'pin' && {
                      backgroundColor: theme.bgSurface,
                    },
                  ]}
                >
                  <KeyRound
                    size={14}
                    color={
                      editorTab === 'pin'
                        ? Palette.primaryPurple
                        : theme.textMuted
                    }
                    strokeWidth={2}
                  />
                  <Text
                    style={[
                      styles.inlineTabText,
                      {
                        color:
                          editorTab === 'pin'
                            ? theme.textPrimary
                            : theme.textMuted,
                      },
                    ]}
                  >
                    New 4-Digit PIN
                  </Text>
                </Pressable>
              </View>

              {editorTab === 'pattern' ? (
                <View style={styles.inlinePatternWrap}>
                  <Text
                    style={[
                      styles.inlineHelperText,
                      { color: theme.textSecondary },
                    ]}
                  >
                    Tap 4 or more dots in order on the 3×3 grid below:
                  </Text>

                  <View
                    style={[
                      styles.inlinePatternFrame,
                      {
                        backgroundColor: theme.bgSurfaceRaised,
                        borderColor: theme.borderSubtle,
                      },
                    ]}
                  >
                    <View style={styles.inlinePatternCanvas}>
                      <Svg
                        width={INLINE_GRID_SIZE}
                        height={INLINE_GRID_SIZE}
                        style={StyleSheet.absoluteFill}
                        pointerEvents="none"
                      >
                        {draftPattern.map((node, i) => {
                          if (i === 0) return null;
                          const prev = getInlineNodeCenter(draftPattern[i - 1]);
                          const curr = getInlineNodeCenter(node);
                          return (
                            <Line
                              key={`${draftPattern[i - 1]}-${node}`}
                              x1={prev.x}
                              y1={prev.y}
                              x2={curr.x}
                              y2={curr.y}
                              stroke={Palette.primaryPurple}
                              strokeWidth={3}
                              strokeLinecap="round"
                            />
                          );
                        })}
                      </Svg>

                      {PATTERN_ROWS.map((rowNodes, rIdx) => (
                        <View key={`inrow-${rIdx}`} style={styles.inlinePatternRow}>
                          {rowNodes.map((node) => {
                            const activeIdx = draftPattern.indexOf(node);
                            const isSelected = activeIdx !== -1;
                            return (
                              <Pressable
                                key={node}
                                onPress={() => handleToggleInlineNode(node)}
                                style={styles.inlinePatternCell}
                              >
                                <View
                                  style={[
                                    styles.inlineDotOuter,
                                    {
                                      backgroundColor: isSelected
                                        ? Palette.primaryPurpleSoft
                                        : theme.bgSurface,
                                      borderColor: isSelected
                                        ? Palette.primaryPurple
                                        : theme.borderStrong,
                                    },
                                  ]}
                                >
                                  {isSelected ? (
                                    <Text style={styles.inlineStepNum}>
                                      {activeIdx + 1}
                                    </Text>
                                  ) : (
                                    <View
                                      style={[
                                        styles.inlineDotInner,
                                        { backgroundColor: theme.textMuted },
                                      ]}
                                    />
                                  )}
                                </View>
                              </Pressable>
                            );
                          })}
                        </View>
                      ))}
                    </View>
                  </View>

                  <View style={styles.inlinePatternActions}>
                    <Pressable
                      onPress={() => {
                        VaultService.triggerLightHaptic();
                        setDraftPattern([]);
                        setLockSavedBanner('');
                      }}
                      style={[
                        styles.clearInlineBtn,
                        {
                          backgroundColor: theme.bgSurfaceRaised,
                          borderColor: theme.borderSubtle,
                        },
                      ]}
                    >
                      <RotateCcw
                        size={14}
                        color={theme.textSecondary}
                        strokeWidth={2}
                      />
                      <Text
                        style={[
                          styles.clearInlineText,
                          { color: theme.textSecondary },
                        ]}
                      >
                        Clear
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={handleSaveNewPattern}
                      style={[
                        styles.saveInlineBtn,
                        { backgroundColor: Palette.primaryPurple },
                      ]}
                    >
                      <Check size={15} color="#FFFFFF" strokeWidth={2.6} />
                      <Text style={styles.saveInlineText}>
                        Save New Pattern
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <View style={styles.inlinePinWrap}>
                  <Text
                    style={[
                      styles.inlineHelperText,
                      { color: theme.textSecondary },
                    ]}
                  >
                    Enter a new 4-digit numeric passcode:
                  </Text>

                  {/* 4 Obscured PIN Slot Bullets */}
                  <View style={styles.pinIndicatorRow}>
                    {[0, 1, 2, 3].map((idx) => {
                      const hasDigit = draftPin.length > idx;
                      return (
                        <View
                          key={idx}
                          style={[
                            styles.pinSlotCircle,
                            {
                              backgroundColor: hasDigit
                                ? Palette.primaryPurple
                                : 'transparent',
                              borderColor: hasDigit
                                ? Palette.primaryPurple
                                : theme.borderStrong,
                            },
                          ]}
                        />
                      );
                    })}
                  </View>

                  {/* Clean Masked Input */}
                  <TextInput
                    value={draftPin}
                    onChangeText={(txt) =>
                      setDraftPin(txt.replace(/[^0-9]/g, '').slice(0, 4))
                    }
                    keyboardType="number-pad"
                    maxLength={4}
                    secureTextEntry={true}
                    placeholder="Type 4 digits"
                    placeholderTextColor={theme.textMuted}
                    style={[
                      styles.inlinePinInput,
                      {
                        backgroundColor: theme.bgSurfaceRaised,
                        borderColor: theme.borderSubtle,
                        color: theme.textPrimary,
                      },
                    ]}
                  />

                  {/* Action Buttons Row */}
                  <View style={styles.inlinePinActions}>
                    <Pressable
                      onPress={() => {
                        VaultService.triggerLightHaptic();
                        setDraftPin('');
                        setLockSavedBanner('');
                      }}
                      style={[
                        styles.clearInlineBtn,
                        {
                          backgroundColor: theme.bgSurfaceRaised,
                          borderColor: theme.borderSubtle,
                        },
                      ]}
                    >
                      <RotateCcw
                        size={14}
                        color={theme.textSecondary}
                        strokeWidth={2}
                      />
                      <Text
                        style={[
                          styles.clearInlineText,
                          { color: theme.textSecondary },
                        ]}
                      >
                        Clear
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={handleSaveNewPin}
                      style={[
                        styles.saveInlineBtn,
                        {
                          backgroundColor:
                            draftPin.length === 4
                              ? Palette.primaryPurple
                              : theme.bgSurfaceRaised,
                        },
                      ]}
                    >
                      <Check
                        size={15}
                        color={
                          draftPin.length === 4 ? '#FFFFFF' : theme.textMuted
                        }
                        strokeWidth={2.6}
                      />
                      <Text
                        style={[
                          styles.saveInlineText,
                          {
                            color:
                              draftPin.length === 4
                                ? '#FFFFFF'
                                : theme.textMuted,
                          },
                        ]}
                      >
                        Save New PIN
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )}

              {lockSavedBanner ? (
                <Text
                  style={[
                    styles.savedBannerText,
                    { color: Palette.primaryPurple },
                  ]}
                >
                  {lockSavedBanner}
                </Text>
              ) : null}
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>Security question</Text>
          <View
            style={[
              styles.groupCard,
              { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle, padding: 14, gap: 12 },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: showQuestionEditor }}
              onPress={() => {
                void VaultService.triggerLightHaptic();
                setShowQuestionEditor((open) => !open);
                setQuestionSaved(false);
              }}
              style={styles.questionRow}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>
                  {questionSaved ? 'Security question saved' : 'Change your question and answer'}
                </Text>
                <Text style={[styles.rowSub, { color: theme.textSecondary }]}>
                  The only way back in if you forget your passcode
                </Text>
              </View>
              {showQuestionEditor
                ? <ChevronUp size={18} color={theme.textMuted} />
                : <ChevronDown size={18} color={theme.textMuted} />}
            </Pressable>
            {showQuestionEditor && (
              <SecurityQuestionForm
                onSaved={() => {
                  setShowQuestionEditor(false);
                  setQuestionSaved(true);
                }}
              />
            )}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>AI guide</Text>
          <GuideSettings vaultState={vaultState} />
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>People you trust</Text>
          <TrustedPeople />
        </View>

        {/* 3. Discreet Vault Disguise (Presets + Custom Name & Icon Picker) */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Discreet Vault Disguise
          </Text>

          <View
            style={[
              styles.groupCard,
              {
                backgroundColor: theme.bgSurface,
                borderColor: theme.borderSubtle,
                padding: 14,
              },
            ]}
          >
            <DisguiseSelector vaultState={vaultState} />

            <View
              style={[
                styles.disguiseDivider,
                { backgroundColor: theme.borderSubtle },
              ]}
            />

            <Pressable
              onPress={async () => {
                void VaultService.triggerLightHaptic();
                await VaultService.saveState({
                  inAppDisguiseHeader: !vaultState?.inAppDisguiseHeader,
                });
              }}
              style={styles.disguiseToggleRow}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text
                  style={[
                    styles.disguiseToggleTitle,
                    { color: theme.textPrimary },
                  ]}
                >
                  Apply disguise in-app header
                </Text>
                <Text
                  style={[
                    styles.disguiseToggleSub,
                    { color: theme.textSecondary },
                  ]}
                >
                  {Platform.OS === 'android'
                    ? 'Add a disguised shortcut above. Remove the original Rewire shortcut from your home screen yourself if you want; the app drawer entry stays Rewire.'
                    : 'iPhone uses the selected built-in disguise icon. The installed app name stays Rewire; custom names apply only inside the app.'}
                </Text>
              </View>

              <View
                style={[
                  styles.checkCircle,
                  {
                    backgroundColor: vaultState?.inAppDisguiseHeader
                      ? Palette.primaryPurple
                      : 'transparent',
                    borderColor: vaultState?.inAppDisguiseHeader
                      ? Palette.primaryPurple
                      : theme.borderStrong,
                  },
                ]}
              >
                {vaultState?.inAppDisguiseHeader && (
                  <Check size={12} color="#FFFFFF" strokeWidth={2.8} />
                )}
              </View>
            </Pressable>
          </View>
        </View>

        {/* 4. Recovery Plan (Goals, Triggers & Horizon Updated Directly Here — Never Sends to Onboarding!) */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              Recovery Plan · Goals & Triggers
            </Text>
            {planSavedBanner ? (
              <Text
                style={[styles.inlineSavedBadge, { color: Palette.primaryPurple }]}
              >
                ✓ Saved
              </Text>
            ) : null}
          </View>

          <View
            style={[
              styles.groupCard,
              {
                backgroundColor: theme.bgSurface,
                borderColor: theme.borderSubtle,
              },
            ]}
          >
            <Pressable
              onPress={() => {
                VaultService.triggerLightHaptic();
                setShowPlanEditor((prev) => !prev);
              }}
              style={styles.listRow}
            >
              <View
                style={[
                  styles.rowIconWrap,
                  { backgroundColor: Palette.primaryPurpleSoft },
                ]}
              >
                <Sliders
                  size={17}
                  color={Palette.primaryPurple}
                  strokeWidth={2}
                />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>
                  Edit Goals, Triggers & Target Horizon
                </Text>
                <Text style={[styles.rowSub, { color: theme.textSecondary }]}>
                  Target: {milestoneDays} clean days · {activeGoals.length} goals ·{' '}
                  {activeTriggers.length} triggers
                </Text>
              </View>
              {showPlanEditor ? (
                <ChevronUp size={18} color={theme.textMuted} strokeWidth={2} />
              ) : (
                <ChevronDown size={18} color={theme.textMuted} strokeWidth={2} />
              )}
            </Pressable>

            {showPlanEditor && (
              <View
                style={[
                  styles.planEditorBody,
                  { borderTopColor: theme.borderSubtle },
                ]}
              >
                {/* Target Horizon */}
                <View style={styles.planBlock}>
                  <Text
                    style={[styles.planSubHeading, { color: theme.textSecondary }]}
                  >
                    Target Milestone Horizon
                  </Text>
                  <View style={styles.horizonRow}>
                    {[
                      { d: 7, tag: 'First week' },
                      { d: 14, tag: 'Two weeks' },
                      { d: 30, tag: 'One month' },
                    ].map((h) => {
                      const active = milestoneDays === h.d;
                      return (
                        <Pressable
                          key={h.d}
                          onPress={() => handleSetMilestone(h.d)}
                          style={[
                            styles.horizonChip,
                            {
                              backgroundColor: active
                                ? Palette.primaryPurpleSoft
                                : theme.bgSurfaceRaised,
                              borderColor: active
                                ? Palette.primaryPurple
                                : theme.borderSubtle,
                            },
                          ]}
                        >
                          <Award
                            size={14}
                            color={
                              active ? Palette.primaryPurple : theme.textSecondary
                            }
                            strokeWidth={2}
                          />
                          <Text
                            style={[
                              styles.horizonChipDays,
                              {
                                color: active
                                  ? Palette.primaryPurple
                                  : theme.textPrimary,
                              },
                            ]}
                          >
                            {h.d} Days
                          </Text>
                          <Text
                            style={[
                              styles.horizonChipTag,
                              { color: theme.textSecondary },
                            ]}
                          >
                            {h.tag}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* Recovery Goals */}
                <View style={styles.planBlock}>
                  <Text
                    style={[styles.planSubHeading, { color: theme.textSecondary }]}
                  >
                    Active Focus Goals (Tap to toggle)
                  </Text>
                  <View style={styles.chipsWrap}>
                    {GOAL_OPTIONS.map((goal) => {
                      const active = activeGoals.includes(goal);
                      return (
                        <Pressable
                          key={goal}
                          onPress={() => handleToggleGoal(goal)}
                          style={[
                            styles.planToggleChip,
                            {
                              backgroundColor: active
                                ? Palette.primaryPurpleSoft
                                : theme.bgSurfaceRaised,
                              borderColor: active
                                ? Palette.primaryPurple
                                : theme.borderSubtle,
                            },
                          ]}
                        >
                          {active && (
                            <Check
                              size={12}
                              color={Palette.primaryPurple}
                              strokeWidth={2.6}
                            />
                          )}
                          <Text
                            style={[
                              styles.planToggleText,
                              {
                                color: active
                                  ? Palette.primaryPurple
                                  : theme.textSecondary,
                              },
                            ]}
                          >
                            {goal}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* Watched Triggers */}
                <View style={styles.planBlock}>
                  <Text
                    style={[styles.planSubHeading, { color: theme.textSecondary }]}
                  >
                    Watched High-Risk Triggers (Tap to toggle)
                  </Text>
                  <View style={styles.chipsWrap}>
                    {TRIGGER_OPTIONS.map((trig) => {
                      const active = activeTriggers.includes(trig.id);
                      return (
                        <Pressable
                          key={trig.id}
                          onPress={() => handleToggleTrigger(trig.id)}
                          style={[
                            styles.planToggleChip,
                            {
                              backgroundColor: active
                                ? Palette.primaryPurpleSoft
                                : theme.bgSurfaceRaised,
                              borderColor: active
                                ? Palette.primaryPurple
                                : theme.borderSubtle,
                            },
                          ]}
                        >
                          {active && (
                            <Check
                              size={12}
                              color={Palette.primaryPurple}
                              strokeWidth={2.6}
                            />
                          )}
                          <Text
                            style={[
                              styles.planToggleText,
                              {
                                color: active
                                  ? Palette.primaryPurple
                                  : theme.textSecondary,
                              },
                            ]}
                          >
                            {trig.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </View>
            )}
          </View>
        </View>

        {/* 5. Help, policies and data */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>Help & privacy</Text>
          <View style={[styles.groupCard, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
            {([
              { title: 'Get help', onPress: () => router.push('/support') },
              { title: 'Blocked people', onPress: () => router.push('/blocked') },
              { title: 'Privacy policy', url: PRIVACY_URL },
              { title: 'Community rules', url: RULES_URL },
              { title: 'Terms', url: TERMS_URL },
            ] as { title: string; url?: string; onPress?: () => void }[]).map((item, index) => {
              const Icon = item.url ? ExternalLink : ChevronRight;
              return (
                <Pressable
                  key={item.title}
                  accessibilityRole={item.url ? 'link' : 'button'}
                  onPress={item.onPress ?? (() => void Linking.openURL(item.url!).catch(() => {}))}
                  style={[styles.listRow, index > 0 && { borderTopWidth: 1, borderTopColor: theme.borderSubtle }]}
                >
                  <Text style={[styles.rowTitle, { flex: 1, color: theme.textPrimary }]}>{item.title}</Text>
                  <Icon size={17} color={theme.textMuted} strokeWidth={2} />
                </Pressable>
              );
            })}
          </View>
          <Pressable
            accessibilityRole="button"
            disabled={erasing}
            onPress={handleErase}
            style={[styles.eraseBtn, { borderColor: Palette.accentDangerBorder, backgroundColor: Palette.accentDangerSoft }]}
          >
            <Text style={styles.eraseText}>{erasing ? 'Erasing…' : 'Erase all my data'}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  questionRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 38,
    gap: 22,
  },
  section: {
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  inlineSavedBadge: {
    fontSize: 12,
    fontWeight: '700',
  },
  groupCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  themeRow: {
    flexDirection: 'row',
    gap: 10,
    padding: 14,
  },
  themeChoice: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  themeChoiceLabel: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  preferenceRow: {
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  preferenceCopy: {
    flex: 1,
    gap: 2,
  },
  rowIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eraseBtn: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eraseText: {
    color: Palette.accentDanger,
    fontSize: 15,
    fontWeight: '700',
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  rowSub: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  lockNowBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  lockNowBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  inlineEditorCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  inlineTabs: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 11,
    borderWidth: 1,
  },
  inlineTabBtn: {
    flex: 1,
    height: 34,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  inlineTabText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  inlinePatternWrap: {
    alignItems: 'center',
    gap: 12,
  },
  inlineHelperText: {
    fontSize: 12.5,
    fontWeight: '500',
    textAlign: 'center',
  },
  inlinePatternFrame: {
    padding: 6,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlinePatternCanvas: {
    width: INLINE_GRID_SIZE,
    height: INLINE_GRID_SIZE,
    flexDirection: 'column',
  },
  inlinePatternRow: {
    width: INLINE_GRID_SIZE,
    height: INLINE_CELL_SIZE,
    flexDirection: 'row',
  },
  inlinePatternCell: {
    width: INLINE_CELL_SIZE,
    height: INLINE_CELL_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineDotOuter: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineDotInner: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  inlineStepNum: {
    fontSize: 11.5,
    fontWeight: '800',
    color: Palette.primaryPurple,
  },
  inlinePatternActions: {
    width: '100%',
    flexDirection: 'row',
    gap: 10,
  },
  clearInlineBtn: {
    height: 42,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  clearInlineText: {
    fontSize: 13,
    fontWeight: '600',
  },
  saveInlineBtn: {
    flex: 1,
    height: 42,
    paddingHorizontal: 14,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  saveInlineText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  inlinePinWrap: {
    gap: 12,
    alignItems: 'center',
    paddingVertical: 4,
  },
  pinIndicatorRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 6,
  },
  pinSlotCircle: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.5,
  },
  inlinePinInput: {
    width: '100%',
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    letterSpacing: 6,
  },
  inlinePinActions: {
    width: '100%',
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  disguiseDivider: {
    height: 1,
    marginVertical: 12,
  },
  disguiseToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  disguiseToggleTitle: {
    fontSize: 13,
    fontWeight: '600',
  },
  disguiseToggleSub: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  savedBannerText: {
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  planEditorBody: {
    borderTopWidth: 1,
    padding: 16,
    gap: 16,
  },
  planBlock: {
    gap: 9,
  },
  planSubHeading: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  horizonRow: {
    flexDirection: 'row',
    gap: 8,
  },
  horizonChip: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    gap: 3,
  },
  horizonChipDays: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  horizonChipTag: {
    fontSize: 10.5,
    fontWeight: '500',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  planToggleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: 1,
  },
  planToggleText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
});
