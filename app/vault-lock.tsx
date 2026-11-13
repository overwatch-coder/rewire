import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  PanResponder,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Line } from 'react-native-svg';
import {
  Fingerprint,
  ScanFace,
  Grid,
  KeyRound,
  Check,
  Delete,
  RotateCcw,
  ArrowLeft,
} from 'lucide-react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
  FadeIn,
  FadeInDown,
} from 'react-native-reanimated';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Palette, useResolveTheme } from '@/constants/Theme';
import {
  DisguiseSelector,
  getActiveDisguiseInfo,
} from '@/components/DisguiseSelector';
import { VaultService, LockMethod, VaultState } from '@/services/vault';

// Explicit 3x3 rows so flex-wrap / border widths never clip column 3
const PATTERN_ROWS = [
  [1, 2, 3],
  [4, 5, 6],
  [7, 8, 9],
];
const KEYPAD_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
];
const GRID_SIZE = 228;
const CELL_SIZE = GRID_SIZE / 3; // 76px per cell

const JUMP_NODES: Record<string, number> = {
  '1-3': 2, '3-1': 2,
  '4-6': 5, '6-4': 5,
  '7-9': 8, '9-7': 8,
  '1-7': 4, '7-1': 4,
  '2-8': 5, '8-2': 5,
  '3-9': 6, '9-3': 6,
  '1-9': 5, '9-1': 5,
  '3-7': 5, '7-3': 5,
};

function getNodeCenter(node: number) {
  const idx = node - 1;
  const row = Math.floor(idx / 3);
  const col = idx % 3;
  return {
    x: col * CELL_SIZE + CELL_SIZE / 2,
    y: row * CELL_SIZE + CELL_SIZE / 2,
  };
}

function getHitNode(x: number, y: number): number | null {
  if (x < -10 || x > GRID_SIZE + 10 || y < -10 || y > GRID_SIZE + 10) return null;
  for (let node = 1; node <= 9; node++) {
    const center = getNodeCenter(node);
    const dist = Math.hypot(x - center.x, y - center.y);
    if (dist <= 34) {
      return node;
    }
  }
  return null;
}

export default function VaultLockScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    mode?: string;
    from?: string;
    tab?: string;
  }>();
  const { theme } = useResolveTheme();

  const [vaultState, setVaultState] = useState<VaultState | null>(null);
  const [method, setMethod] = useState<LockMethod>(
    (params.tab as LockMethod) || 'biometric'
  );
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [statusError, setStatusError] = useState(false);
  const [unlocked, setUnlocked] = useState(false);

  // Biometric state
  const [bioScanning, setBioScanning] = useState(false);

  // PIN state
  const [pinInput, setPinInput] = useState('');

  // Pattern state
  const [patternInput, setPatternInput] = useState<number[]>([]);
  const patternRef = useRef<number[]>([]);
  const [fingerPos, setFingerPos] = useState<{ x: number; y: number } | null>(null);
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const canvasViewRef = useRef<React.ElementRef<typeof View>>(null);
  const canvasLayoutRef = useRef<{
    x: number;
    y: number;
    width: number;
    height: number;
  }>({
    x: 0,
    y: 0,
    width: GRID_SIZE,
    height: GRID_SIZE,
  });

  const isFromSettings =
    params.from === 'settings' || params.mode === 'change';
  const isSetupFlow =
    params.mode === 'setup' ||
    params.mode === 'change' ||
    (vaultState !== null && (!vaultState.lockConfigured || !vaultState.passcodeConfigured));
  const isUnlockMode = !isFromSettings && !isSetupFlow;

  const [setupStep, setSetupStep] = useState<'primary' | 'fallback_pin'>('primary');
  const [pendingPrimaryMethod, setPendingPrimaryMethod] = useState<LockMethod>('biometric');
  const [pendingPattern, setPendingPattern] = useState<number[] | null>(null);

  const hasPattern = Boolean(
    vaultState?.patternConfigured ||
    (vaultState?.vaultPattern && vaultState.vaultPattern.length >= 4)
  );
  const hasBiometrics = Boolean(vaultState?.biometricsEnabled);
  const hasPasscode = Boolean(
    vaultState?.passcodeConfigured ||
    (vaultState?.vaultPin && vaultState.vaultPin.length === 4)
  );

  const pulseScale = useSharedValue(1);
  const pulseOpacity = useSharedValue(0.35);

  useEffect(() => {
    const unsub = VaultService.subscribe((s) => {
      setVaultState(s);
      if (!params.tab) {
        setMethod(s.lockMethod || 'biometric');
      }
    });

    pulseScale.value = withRepeat(
      withSequence(
        withTiming(1.16, { duration: 1400, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
    pulseOpacity.value = withRepeat(
      withSequence(
        withTiming(0.5, { duration: 1400, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.15, { duration: 1400, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );

    return unsub;
  }, []);

  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
    opacity: pulseOpacity.value,
  }));

  const completeUnlockAndProceed = async (patch?: Partial<VaultState>) => {
    await VaultService.saveState({
      lockConfigured: true,
      lockMethod: method,
      ...patch,
    });
    VaultService.setSessionUnlocked(true);
    setUnlocked(true);
    setStatusError(false);
    setStatusMsg(
      isFromSettings
        ? 'Lock updated · Returning to Settings...'
        : 'Vault verified · Entering Rewire...'
    );
    await VaultService.triggerSuccessHaptic();
    setTimeout(() => {
      if (isFromSettings) {
        router.replace('/settings' as any);
      } else {
        router.replace('/(tabs)/dashboard' as any);
      }
    }, 350);
  };

  // 1. Biometric handler
  const handleBiometricVerify = async () => {
    if (bioScanning || unlocked) return;
    setBioScanning(true);
    setStatusError(false);
    setStatusMsg('Scanning Face ID / Fingerprint...');
    await VaultService.triggerMediumHaptic();

    const ok = await VaultService.authenticateBiometrics(
      'Verify Biometric Lock for Rewire Vault'
    );

    setTimeout(async () => {
      setBioScanning(false);
      if (ok) {
        if (isSetupFlow && setupStep === 'primary') {
          setPendingPrimaryMethod('biometric');
          setSetupStep('fallback_pin');
          setMethod('pin');
          setPinInput('');
          setStatusMsg('Face ID / Fingerprint verified! Now set your 4-digit fallback passcode.');
          setStatusError(false);
          return;
        }
        await completeUnlockAndProceed({ biometricsEnabled: true });
      } else {
        setStatusError(true);
        setStatusMsg('Biometric scan canceled. Try again or use PIN/Pattern.');
      }
    }, 420);
  };

  // 2. PIN handler
  const handlePinDigit = async (digit: string) => {
    if (unlocked || pinInput.length >= 4) return;
    const lockedUntil = vaultState?.pinLockedUntil ?? 0;
    if (lockedUntil > Date.now()) {
      setStatusError(true);
      setStatusMsg(`Too many attempts. Try again in ${Math.ceil((lockedUntil - Date.now()) / 1000)} seconds.`);
      return;
    }
    await VaultService.triggerLightHaptic();
    const next = pinInput + digit;
    setPinInput(next);
    setStatusError(false);

    if (next.length === 4) {
      if (isSetupFlow) {
        if (/^(\d)\1{3}$/.test(next) || /^(0123|1234|2345|3456|4567|5678|6789|9876|8765|7654|6543|5432|4321|3210)$/.test(next)) {
          setStatusError(true);
          setStatusMsg('Choose a less predictable 4-digit passcode.');
          setTimeout(() => setPinInput(''), 450);
          return;
        }
        await completeUnlockAndProceed({
          vaultPin: next,
          passcodeConfigured: true,
          lockMethod: pendingPrimaryMethod,
          vaultPattern: pendingPattern ?? vaultState?.vaultPattern ?? [],
          patternConfigured: pendingPrimaryMethod === 'pattern' || Boolean(vaultState?.patternConfigured),
          biometricsEnabled: pendingPrimaryMethod === 'biometric' || Boolean(vaultState?.biometricsEnabled),
          lockConfigured: true,
        });
      } else {
        const savedPin = vaultState?.vaultPin || '';
        if (next === savedPin) {
          await VaultService.resetPinFailures();
          await completeUnlockAndProceed();
        } else {
          const failure = await VaultService.recordPinFailure();
          setStatusError(true);
          setStatusMsg(failure.lockedUntil > Date.now()
            ? 'Too many attempts. Passcode entry is locked for 60 seconds.'
            : 'Incorrect passcode. Try again or use your other configured unlock method.');
          setTimeout(() => setPinInput(''), 450);
        }
      }
    }
  };

  const handlePinBackspace = async () => {
    await VaultService.triggerLightHaptic();
    setPinInput((prev) => prev.slice(0, -1));
  };

  // 3. Fluid Pattern Swiping & Drawing System (Continuous Drag + Instant Hit + Live Rubber-Band Line)
  const handleTouchPoint = (pageX: number, pageY: number) => {
    if (unlocked) return;
    const relX = pageX - canvasLayoutRef.current.x;
    const relY = pageY - canvasLayoutRef.current.y;
    setFingerPos({ x: relX, y: relY });

    const hit = getHitNode(relX, relY);
    if (hit !== null && !patternRef.current.includes(hit)) {
      const last = patternRef.current[patternRef.current.length - 1];
      if (last) {
        const jump = JUMP_NODES[`${last}-${hit}`];
        if (jump && !patternRef.current.includes(jump)) {
          patternRef.current.push(jump);
        }
      }
      patternRef.current.push(hit);
      const next = [...patternRef.current];
      setPatternInput(next);
      setStatusError(false);
      VaultService.triggerLightHaptic();

      if (next.length >= 4) {
        setStatusMsg(
          isSetupFlow
            ? `${next.length} dots connected · Tap Confirm Pattern`
            : `${next.length} dots connected · Tap Unlock Pattern`
        );
      } else {
        setStatusMsg(`Connect at least ${4 - next.length} more dot(s)`);
      }
    }
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderGrant: (evt) => {
        canvasViewRef.current?.measureInWindow(
          (x: number, y: number, width: number, height: number) => {
            if (width > 0) {
              canvasLayoutRef.current = { x, y, width, height };
            }
          }
        );
        setScrollEnabled(false);
        handleTouchPoint(evt.nativeEvent.pageX, evt.nativeEvent.pageY);
      },
      onPanResponderMove: (evt) => {
        handleTouchPoint(evt.nativeEvent.pageX, evt.nativeEvent.pageY);
      },
      onPanResponderRelease: () => {
        setScrollEnabled(true);
        setFingerPos(null);
      },
      onPanResponderTerminate: () => {
        setScrollEnabled(true);
        setFingerPos(null);
      },
    })
  ).current;

  const handleConfirmPattern = async () => {
    if (patternInput.length < 4) {
      setStatusError(true);
      setStatusMsg('Connect at least 4 dots to secure your pattern.');
      return;
    }

    if (isSetupFlow) {
      if (setupStep === 'primary') {
        await VaultService.triggerLightHaptic();
        setPendingPrimaryMethod('pattern');
        setPendingPattern(patternInput);
        setSetupStep('fallback_pin');
        setMethod('pin');
        setPinInput('');
        setStatusMsg('Pattern saved! Now create your 4-digit fallback passcode.');
        setStatusError(false);
        return;
      }
      await completeUnlockAndProceed({ vaultPattern: patternInput });
    } else {
      if ((vaultState?.pinLockedUntil ?? 0) > Date.now()) {
        setStatusError(true);
        setStatusMsg(`Too many attempts. Try again in ${Math.ceil(((vaultState?.pinLockedUntil ?? 0) - Date.now()) / 1000)} seconds.`);
        return;
      }
      const saved = vaultState?.vaultPattern ?? [];
      const matches =
        saved.length === patternInput.length &&
        saved.every((val, i) => val === patternInput[i]);
      if (matches) {
        await VaultService.resetPinFailures();
        await completeUnlockAndProceed();
      } else {
        const failure = await VaultService.recordPinFailure();
        patternRef.current = [];
        setPatternInput([]);
        setStatusError(true);
        setStatusMsg(failure.lockedUntil > Date.now()
          ? 'Too many attempts. Unlock is paused for 60 seconds.'
          : 'Incorrect pattern. Try again or use another configured unlock method.');
      }
    }
  };

  const disguise = getActiveDisguiseInfo(vaultState);
  const DisguiseBadgeIcon = disguise.Icon;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}>
      <ScrollView
        scrollEnabled={scrollEnabled}
        contentContainerStyle={[
          styles.scrollContent,
          isUnlockMode && styles.unlockScrollContent,
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Optional Back to Settings header when opened from Settings */}
        {isFromSettings && (
          <Pressable
            onPress={() => {
              VaultService.triggerLightHaptic();
              router.replace('/settings' as any);
            }}
            style={[
              styles.backToSettingsBtn,
              {
                backgroundColor: theme.bgSurface,
                borderColor: theme.borderSubtle,
              },
            ]}
          >
            <ArrowLeft size={16} color={theme.textPrimary} strokeWidth={2} />
            <Text
              style={[styles.backToSettingsText, { color: theme.textPrimary }]}
            >
              Back to Settings
            </Text>
          </Pressable>
        )}

        {/* Top Heading */}
        <Animated.View
          entering={FadeInDown.duration(280)}
          style={[styles.headerBlock, isUnlockMode && styles.unlockHeaderBlock]}
        >
          {isUnlockMode && (
            <View
              style={[
                styles.unlockIconBadge,
                {
                  backgroundColor: Palette.primaryPurpleSoft,
                  borderColor: Palette.primaryPurpleBorder,
                },
              ]}
            >
              <DisguiseBadgeIcon
                size={26}
                color={Palette.primaryPurple}
                strokeWidth={2.2}
              />
            </View>
          )}

          <Text
            style={[
              styles.title,
              { color: theme.textPrimary },
              isUnlockMode && { textAlign: 'center' },
            ]}
          >
            {isFromSettings
              ? 'Update your vault lock.'
              : isSetupFlow
                ? setupStep === 'fallback_pin'
                  ? 'Set fallback passcode.'
                  : 'Set up your vault lock.'
                : `Unlock ${disguise.name}.`}
          </Text>
          <Text
            style={[
              styles.subtitle,
              { color: theme.textSecondary },
              isUnlockMode && { textAlign: 'center' },
            ]}
          >
            {isFromSettings
              ? 'Update your preferred lock method to protect your local data.'
              : isSetupFlow
                ? setupStep === 'fallback_pin'
                  ? 'Passcode is your safe backup if Face ID, Fingerprint, or Pattern is unavailable.'
                  : 'Choose Face ID/Fingerprint or Pattern as your primary lock.'
                : method === 'biometric'
                  ? 'Verify Face ID or Fingerprint to access your vault.'
                  : method === 'pattern'
                    ? 'Draw your pattern to unlock your vault.'
                    : 'Enter your 4-digit passcode to unlock your vault.'}
          </Text>
        </Animated.View>

        {/* Method Switcher — in Setup (primary method selection) or Settings */}
        {!isUnlockMode && !(isSetupFlow && setupStep === 'fallback_pin') && (
          <View
            style={[
              styles.methodTabs,
              {
                backgroundColor: theme.bgSurface,
                borderColor: theme.borderSubtle,
              },
            ]}
          >
            {(isSetupFlow
              ? ([
                  { key: 'biometric', label: 'Biometric', Icon: Fingerprint },
                  { key: 'pattern', label: 'Pattern', Icon: Grid },
                ] as const)
              : ([
                  { key: 'biometric', label: 'Biometric', Icon: Fingerprint },
                  { key: 'pattern', label: 'Pattern', Icon: Grid },
                  { key: 'pin', label: 'Passcode', Icon: KeyRound },
                ] as const)
            ).map((tab) => {
              const active = method === tab.key;
              const IconComp = tab.Icon;
              return (
                <Pressable
                  key={tab.key}
                  onPress={async () => {
                    await VaultService.triggerLightHaptic();
                    setMethod(tab.key);
                    setStatusMsg('');
                    setStatusError(false);
                  }}
                  style={[
                    styles.methodTabBtn,
                    active && { backgroundColor: theme.bgSurfaceRaised },
                  ]}
                >
                  <IconComp
                    size={15}
                    color={active ? Palette.primaryPurple : theme.textMuted}
                    strokeWidth={2.1}
                  />
                  <Text
                    style={[
                      styles.methodTabLabel,
                      {
                        color: active ? theme.textPrimary : theme.textMuted,
                        fontWeight: active ? '700' : '500',
                      },
                    ]}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Interactive Lock Stage */}
        <Animated.View
          key={method}
          entering={FadeIn.duration(220)}
          style={styles.interactiveStage}
        >
          {/* MODE 1: BIOMETRIC (FACE ID & FINGERPRINT) */}
          {method === 'biometric' && (
            <View style={styles.bioStage}>
              <View style={styles.scannerRingWrap}>
                <Animated.View
                  style={[
                    styles.scannerHalo,
                    { borderColor: Palette.primaryPurple },
                    haloStyle,
                  ]}
                />
                <Pressable
                  onPress={handleBiometricVerify}
                  style={[
                    styles.scannerBtn,
                    {
                      backgroundColor: unlocked
                        ? Palette.primaryPurple
                        : theme.bgSurface,
                      borderColor: Palette.primaryPurple,
                    },
                  ]}
                >
                  {unlocked ? (
                    <Check size={40} color="#FFFFFF" strokeWidth={3} />
                  ) : (
                    <Fingerprint
                      size={42}
                      color={Palette.primaryPurple}
                      strokeWidth={1.9}
                    />
                  )}
                </Pressable>
              </View>

              <Text style={[styles.stageInstruction, { color: theme.textPrimary }]}>
                {unlocked
                  ? 'Biometric Lock Verified'
                  : bioScanning
                    ? 'Scanning Biometric ID...'
                    : 'Tap sensor to verify Face ID or Fingerprint'}
              </Text>

              <Pressable
                onPress={handleBiometricVerify}
                style={[
                  styles.primaryActionBtn,
                  { backgroundColor: Palette.primaryPurple },
                ]}
              >
                <ScanFace size={18} color="#FFFFFF" strokeWidth={2.3} />
                <Text style={styles.primaryActionText}>
                  {isFromSettings
                    ? 'Save Biometric Lock & Return'
                    : isSetupFlow
                      ? 'Verify Biometrics & Continue'
                      : 'Unlock with Face ID / Fingerprint'}
                </Text>
              </Pressable>

              {/* Fallback to Passcode if in Unlock Mode */}
              {isUnlockMode && hasPasscode && (
                <Pressable
                  onPress={() => {
                    VaultService.triggerLightHaptic();
                    setMethod('pin');
                    setStatusMsg('');
                    setStatusError(false);
                  }}
                  style={styles.fallbackOptionBtn}
                >
                  <KeyRound
                    size={15}
                    color={Palette.primaryPurple}
                    strokeWidth={2.2}
                  />
                  <Text style={styles.fallbackOptionText}>
                    Unlock with passcode instead
                  </Text>
                </Pressable>
              )}
            </View>
          )}

          {/* MODE 2: PATTERN LOCK (EXPLICIT 3x3 ROWS — ALL 9 DOTS ALWAYS SHOWN) */}
          {method === 'pattern' && (
            <View style={styles.patternStage}>
              <Text style={[styles.stageInstruction, { color: theme.textSecondary }]}>
                Swipe or tap 4 or more dots across the 3×3 grid
              </Text>

              {/* Outer Frame so borderWidth never reduces inner 228x228 canvas */}
              <View
                style={[
                  styles.patternBoardFrame,
                  {
                    backgroundColor: theme.bgSurface,
                    borderColor: theme.borderSubtle,
                  },
                ]}
              >
                <View
                  ref={canvasViewRef}
                  onLayout={() => {
                    canvasViewRef.current?.measureInWindow(
                      (x: number, y: number, width: number, height: number) => {
                        if (width > 0) {
                          canvasLayoutRef.current = { x, y, width, height };
                        }
                      }
                    );
                  }}
                  style={styles.patternCanvas}
                  {...panResponder.panHandlers}
                >
                  {/* SVG Connecting Lines */}
                  <Svg
                    width={GRID_SIZE}
                    height={GRID_SIZE}
                    style={StyleSheet.absoluteFill}
                    pointerEvents="none"
                  >
                    {patternInput.map((node, i) => {
                      if (i === 0) return null;
                      const prev = getNodeCenter(patternInput[i - 1]);
                      const curr = getNodeCenter(node);
                      return (
                        <Line
                          key={`${patternInput[i - 1]}-${node}`}
                          x1={prev.x}
                          y1={prev.y}
                          x2={curr.x}
                          y2={curr.y}
                          stroke={Palette.primaryPurple}
                          strokeWidth={3.8}
                          strokeLinecap="round"
                        />
                      );
                    })}

                    {/* Active Rubber-Band Trailing Line to Current Drag Position */}
                    {fingerPos && patternInput.length > 0 && (
                      <Line
                        x1={getNodeCenter(patternInput[patternInput.length - 1]).x}
                        y1={getNodeCenter(patternInput[patternInput.length - 1]).y}
                        x2={Math.max(0, Math.min(GRID_SIZE, fingerPos.x))}
                        y2={Math.max(0, Math.min(GRID_SIZE, fingerPos.y))}
                        stroke={Palette.primaryPurple}
                        strokeWidth={3.2}
                        strokeLinecap="round"
                        strokeDasharray="4 4"
                      />
                    )}
                  </Svg>

                  {/* 3 Explicit Rows × 3 Explicit Columns = All 9 Dots Guaranteed */}
                  {PATTERN_ROWS.map((rowNodes, rowIdx) => (
                    <View key={`prow-${rowIdx}`} style={styles.patternRow}>
                      {rowNodes.map((node) => {
                        const activeIdx = patternInput.indexOf(node);
                        const isSelected = activeIdx !== -1;
                        return (
                          <View
                            key={node}
                            style={styles.patternCell}
                          >
                            <View
                              style={[
                                styles.patternDotOuter,
                                {
                                  backgroundColor: isSelected
                                    ? Palette.primaryPurpleSoft
                                    : theme.bgSurfaceRaised,
                                  borderColor: isSelected
                                    ? Palette.primaryPurple
                                    : theme.borderStrong,
                                },
                              ]}
                            >
                              {isSelected ? (
                                <Text style={styles.patternStepNum}>
                                  {activeIdx + 1}
                                </Text>
                              ) : (
                                <View
                                  style={[
                                    styles.patternDotInner,
                                    { backgroundColor: theme.textMuted },
                                  ]}
                                />
                              )}
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  ))}
                </View>
              </View>

              <View style={styles.patternActionsRow}>
                <Pressable
                  onPress={() => {
                    VaultService.triggerLightHaptic();
                    patternRef.current = [];
                    setPatternInput([]);
                    setStatusMsg('');
                  }}
                  style={[
                    styles.resetPatternBtn,
                    {
                      backgroundColor: theme.bgSurface,
                      borderColor: theme.borderSubtle,
                    },
                  ]}
                >
                  <RotateCcw size={15} color={theme.textSecondary} strokeWidth={2} />
                  <Text
                    style={[
                      styles.resetPatternText,
                      { color: theme.textSecondary },
                    ]}
                  >
                    Clear
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleConfirmPattern}
                  style={[
                    styles.confirmPatternBtn,
                    {
                      backgroundColor:
                        patternInput.length >= 4
                          ? Palette.primaryPurple
                          : theme.bgSurfaceRaised,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.confirmPatternText,
                      {
                        color:
                          patternInput.length >= 4
                            ? '#FFFFFF'
                            : theme.textMuted,
                      },
                    ]}
                  >
                    {isFromSettings
                      ? 'Save Pattern & Return'
                      : isSetupFlow
                        ? 'Confirm Pattern & Continue'
                        : 'Unlock with Pattern'}
                  </Text>
                </Pressable>
              </View>

              {/* Fallback to Passcode if in Unlock Mode */}
              {isUnlockMode && hasPasscode && (
                <Pressable
                  onPress={() => {
                    VaultService.triggerLightHaptic();
                    setMethod('pin');
                    setStatusMsg('');
                    setStatusError(false);
                  }}
                  style={styles.fallbackOptionBtn}
                >
                  <KeyRound
                    size={15}
                    color={Palette.primaryPurple}
                    strokeWidth={2.2}
                  />
                  <Text style={styles.fallbackOptionText}>
                    Unlock with passcode instead
                  </Text>
                </Pressable>
              )}
            </View>
          )}

          {/* MODE 3: 4-DIGIT PASSCODE / PIN */}
          {method === 'pin' && (
            <View style={styles.pinStage}>
              <Text style={[styles.stageInstruction, { color: theme.textSecondary }]}>
                {isSetupFlow
                  ? 'Enter a 4-digit fallback passcode'
                  : 'Enter your 4-digit passcode'}
              </Text>

              {/* 4 Dots */}
              <View style={styles.pinDotsRow}>
                {[0, 1, 2, 3].map((i) => {
                  const filled = pinInput.length > i;
                  return (
                    <View
                      key={i}
                      style={[
                        styles.pinDot,
                        {
                          backgroundColor: filled
                            ? Palette.primaryPurple
                            : 'transparent',
                          borderColor: filled
                            ? Palette.primaryPurple
                            : theme.borderStrong,
                        },
                      ]}
                    />
                  );
                })}
              </View>

              {/* Explicit 3-Column Keypad Rows */}
              <View style={styles.keypadMatrix}>
                {KEYPAD_ROWS.map((rowDigits, rIdx) => (
                  <View key={`krow-${rIdx}`} style={styles.keypadRow}>
                    {rowDigits.map((digit) => (
                      <Pressable
                        key={digit}
                        onPress={() => handlePinDigit(digit)}
                        style={[
                          styles.keyBtn,
                          {
                            backgroundColor: theme.bgSurface,
                            borderColor: theme.borderSubtle,
                          },
                        ]}
                      >
                        <Text
                          style={[styles.keyText, { color: theme.textPrimary }]}
                        >
                          {digit}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ))}

                <View style={styles.keypadRow}>
                  <Pressable
                    onPress={() => setPinInput('')}
                    style={[
                      styles.keyBtn,
                      {
                        backgroundColor: theme.bgSurface,
                        borderColor: theme.borderSubtle,
                      },
                    ]}
                  >
                    <Text style={[styles.keySubText, { color: theme.textMuted }]}>
                      Clear
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => handlePinDigit('0')}
                    style={[
                      styles.keyBtn,
                      {
                        backgroundColor: theme.bgSurface,
                        borderColor: theme.borderSubtle,
                      },
                    ]}
                  >
                    <Text style={[styles.keyText, { color: theme.textPrimary }]}>
                      0
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={handlePinBackspace}
                    style={[
                      styles.keyBtn,
                      {
                        backgroundColor: theme.bgSurface,
                        borderColor: theme.borderSubtle,
                      },
                    ]}
                  >
                    <Delete
                      size={18}
                      color={theme.textSecondary}
                      strokeWidth={2}
                    />
                  </Pressable>
                </View>
              </View>

              {/* Return to primary lock if in Unlock Mode */}
              {isUnlockMode && (
                <>
                  {vaultState?.lockMethod === 'pattern' ? (
                    hasPattern && (
                      <Pressable
                        onPress={() => {
                          VaultService.triggerLightHaptic();
                          setMethod('pattern');
                          setStatusMsg('');
                          setStatusError(false);
                        }}
                        style={styles.fallbackOptionBtn}
                      >
                        <Grid
                          size={15}
                          color={Palette.primaryPurple}
                          strokeWidth={2.2}
                        />
                        <Text style={styles.fallbackOptionText}>
                          Unlock with Pattern instead
                        </Text>
                      </Pressable>
                    )
                  ) : (
                    hasBiometrics && (
                      <Pressable
                        onPress={() => {
                          VaultService.triggerLightHaptic();
                          setMethod('biometric');
                          setStatusMsg('');
                          setStatusError(false);
                        }}
                        style={styles.fallbackOptionBtn}
                      >
                        <Fingerprint
                          size={15}
                          color={Palette.primaryPurple}
                          strokeWidth={2.2}
                        />
                        <Text style={styles.fallbackOptionText}>
                          Unlock with Face ID / Fingerprint instead
                        </Text>
                      </Pressable>
                    )
                  )}
                </>
              )}

              {/* In Setup Mode step 2: button to go back and change primary */}
              {isSetupFlow && setupStep === 'fallback_pin' && (
                <Pressable
                  onPress={() => {
                    VaultService.triggerLightHaptic();
                    setSetupStep('primary');
                    setMethod(pendingPrimaryMethod);
                    setPinInput('');
                    setStatusMsg('');
                  }}
                  style={styles.backToPrimaryBtn}
                >
                  <ArrowLeft size={14} color={theme.textSecondary} strokeWidth={2} />
                  <Text
                    style={[
                      styles.backToPrimaryText,
                      { color: theme.textSecondary },
                    ]}
                  >
                    Change primary lock ({pendingPrimaryMethod === 'biometric' ? 'Biometrics' : 'Pattern'})
                  </Text>
                </Pressable>
              )}
            </View>
          )}

          {statusMsg ? (
            <Text
              style={[
                styles.statusBannerText,
                {
                  color: statusError
                    ? Palette.accentDanger
                    : Palette.primaryPurple,
                },
              ]}
            >
              {statusMsg}
            </Text>
          ) : null}
        </Animated.View>

        {/* Discreet Vault Disguise Selector with Custom Name & Icon Picker (ONLY in Setup or Settings) */}
        {!isUnlockMode && (
          <View
            style={[
              styles.disguiseCard,
              {
                backgroundColor: theme.bgSurface,
                borderColor: theme.borderSubtle,
              },
            ]}
          >
            <DisguiseSelector vaultState={vaultState} />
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
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 36,
    gap: 16,
  },
  unlockScrollContent: {
    justifyContent: 'center',
    flexGrow: 1,
    paddingBottom: 40,
  },
  backToSettingsBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  backToSettingsText: {
    fontSize: 13,
    fontWeight: '600',
  },
  headerBlock: {
    gap: 7,
  },
  unlockHeaderBlock: {
    alignItems: 'center',
    paddingBottom: 10,
  },
  unlockIconBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  compulsoryBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 99,
    borderWidth: 1,
  },
  compulsoryText: {
    fontSize: 12,
    fontWeight: '700',
  },
  title: {
    fontSize: 27,
    fontWeight: '700',
    letterSpacing: -0.8,
    lineHeight: 33,
  },
  subtitle: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  methodTabs: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 13,
    borderWidth: 1,
  },
  methodTabBtn: {
    flex: 1,
    height: 38,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  methodTabLabel: {
    fontSize: 13,
  },
  interactiveStage: {
    alignItems: 'center',
    gap: 12,
  },
  bioStage: {
    width: '100%',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 16,
  },
  scannerRingWrap: {
    width: 116,
    height: 116,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scannerHalo: {
    position: 'absolute',
    width: 108,
    height: 108,
    borderRadius: 54,
    borderWidth: 1.5,
  },
  scannerBtn: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageInstruction: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
  },
  primaryActionBtn: {
    width: '100%',
    height: 48,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryActionText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  patternStage: {
    width: '100%',
    alignItems: 'center',
    gap: 12,
  },
  patternBoardFrame: {
    padding: 8,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  patternCanvas: {
    width: GRID_SIZE,
    height: GRID_SIZE,
    flexDirection: 'column',
  },
  patternRow: {
    width: GRID_SIZE,
    height: CELL_SIZE,
    flexDirection: 'row',
  },
  patternCell: {
    width: CELL_SIZE,
    height: CELL_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  patternDotOuter: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  patternDotInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  patternStepNum: {
    fontSize: 12,
    fontWeight: '800',
    color: Palette.primaryPurple,
  },
  patternActionsRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 10,
  },
  resetPatternBtn: {
    height: 46,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  resetPatternText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  confirmPatternBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmPatternText: {
    fontSize: 14,
    fontWeight: '700',
  },
  pinStage: {
    width: '100%',
    alignItems: 'center',
    gap: 12,
  },
  pinDotsRow: {
    flexDirection: 'row',
    gap: 14,
    marginVertical: 4,
  },
  pinDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
  },
  keypadMatrix: {
    width: 248,
    gap: 10,
  },
  keypadRow: {
    flexDirection: 'row',
    gap: 10,
  },
  keyBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyText: {
    fontSize: 19,
    fontWeight: '700',
  },
  keySubText: {
    fontSize: 12,
    fontWeight: '600',
  },
  statusBannerText: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  disguiseCard: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  fallbackActionsContainer: {
    width: '100%',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  fallbackOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  fallbackOptionText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: Palette.primaryPurple,
  },
  backToPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    marginTop: 8,
  },
  backToPrimaryText: {
    fontSize: 13,
    fontWeight: '600',
  },
  fallbackLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    marginTop: 6,
  },
  fallbackLinkText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
});
