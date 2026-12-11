import React, { useState, useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Fingerprint,
  ScanFace,
  Grid,
  Check,
  ArrowLeft,
} from '@/components/icons';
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
import { useRouter } from 'expo-router';
import { Palette, useResolveTheme } from '@/constants/Theme';
import {
  DisguiseSelector,
  getActiveDisguiseInfo,
} from '@/components/DisguiseSelector';
import { PatternPad, PatternPadHandle } from '@/components/PatternPad';
import { PinPad } from '@/components/PinPad';
import { ForgotPasscode, SecurityQuestionSetup, useCountdown } from '@/components/SecurityQuestion';
import { confirmAndEraseEverything } from '@/services/eraseData';
import { isPredictablePin, LockService } from '@/services/lock';
import { VaultService, LockMethod, VaultState } from '@/services/vault';
import { Dialog } from '@/services/dialog';

const PATTERN_MINIMUM = 4;

function warnEraseCancelled() {
  Dialog.alert(
    'Erase cancelled',
    'Someone asked to erase Rewire from the lock screen. Unlocking it stopped that. If it was not you, someone else has been using your phone.'
  );
}

function timeUntil(time: number): string {
  const minutes = Math.max(1, Math.ceil((time - Date.now()) / 60_000));
  if (minutes < 60) return `in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
  const hours = Math.ceil(minutes / 60);
  return `in ${hours} ${hours === 1 ? 'hour' : 'hours'}`;
}

export default function VaultLockScreen() {
  const router = useRouter();
  const [unlocked, setUnlocked] = useState(() => LockService.isUnlocked());
  const [forgot, setForgot] = useState(false);

  useEffect(() => LockService.subscribe(() => {
    setUnlocked(LockService.isUnlocked());
    if (LockService.isUnlocked()) setForgot(false);
  }), []);

  // Erasing never reveals anything, but it must not be something a stranger
  // holding the phone can do on a whim: it takes the phone's own lock and a wait.
  const startEraseWait = async () => {
    if (!(await VaultService.confirmPhoneOwner('Confirm this is your phone'))) return;
    try {
      await LockService.requestErase();
      setForgot(false);
    } catch {
      Dialog.alert('That did not work', 'Please try again.');
    }
  };

  const eraseNow = async () => {
    if (!(await VaultService.confirmPhoneOwner('Confirm this is your phone'))) return;
    if (await confirmAndEraseEverything()) router.replace('/');
  };

  const startAgain = () => {
    const readyAt = LockService.eraseReadyAt();
    if (!readyAt) {
      Dialog.alert(
        'Start again as someone new?',
        'Nobody can get back in without the passcode or the answer, not even us. You can start again with a new anonymous account, which erases everything here.\n\nSo that nobody else can do that to you, you confirm this is your phone and then wait 24 hours. Unlocking Rewire before then cancels it.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Start 24-hour wait', style: 'destructive', onPress: () => void startEraseWait() },
        ]
      );
    } else if (readyAt > Date.now()) {
      Dialog.alert(
        `You can start again ${timeUntil(readyAt)}`,
        'Remembered it? Unlocking Rewire cancels this.',
        [
          { text: 'Keep waiting', style: 'cancel' },
          { text: 'Cancel the erase', onPress: () => LockService.cancelErase().catch(() => {}) },
        ]
      );
    } else {
      Dialog.alert('The wait is over', 'You can now erase everything in Rewire and start again as someone new.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Cancel the erase', onPress: () => LockService.cancelErase().catch(() => {}) },
        { text: 'Erase', style: 'destructive', onPress: () => void eraseNow() },
      ]);
    }
  };

  // The question itself is private, so it is only shown to the phone's owner.
  const handleForgot = async () => {
    if (!LockService.hasQuestion()) startAgain();
    else if (await VaultService.confirmPhoneOwner('Confirm this is your phone')) setForgot(true);
  };

  if (unlocked && LockService.hasPin() && !LockService.hasQuestion()) return <SecurityQuestionSetup />;
  if (forgot) return <ForgotPasscode onBack={() => setForgot(false)} onStartAgain={startAgain} />;
  return <LockScreen onForgot={() => void handleForgot()} />;
}

function LockScreen({ onForgot }: { onForgot: () => void }) {
  const router = useRouter();
  const { theme } = useResolveTheme();
  const { width, height } = useWindowDimensions();
  // The pad, buttons and links share one column, so their edges line up.
  const columnWidth = Math.min(300, width - 48);
  const compact = height < 720;
  const keySize = compact ? 58 : 74;

  const [vaultState, setVaultState] = useState<VaultState | null>(null);
  const [method, setMethod] = useState<LockMethod>('biometric');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [statusError, setStatusError] = useState(false);
  const [unlocked, setUnlocked] = useState(false);

  // Biometric state
  const [bioScanning, setBioScanning] = useState(false);

  // PIN state
  const [pinInput, setPinState] = useState('');
  // Taps can arrive faster than renders, so the ref is what they build on.
  const pinRef = useRef('');
  const setPinInput = (value: string) => {
    pinRef.current = value;
    setPinState(value);
  };

  // Pattern state
  const [patternInput, setPatternInput] = useState<number[]>([]);
  const patternPadRef = useRef<PatternPadHandle>(null);
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const [failed, setFailed] = useState(false);
  const [checking, setChecking] = useState(false);
  const failTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const [eraseReadyAt, setEraseReadyAt] = useState(() => LockService.eraseReadyAt());
  useEffect(() => LockService.subscribe(() => setEraseReadyAt(LockService.eraseReadyAt())), []);

  const [lockedUntil, setLockedUntil] = useState(() => LockService.lockedUntil());
  const wait = useCountdown(lockedUntil);
  const waiting = wait !== null;

  // Derived from stored state only. A link or route param must never be able to
  // put a configured vault back into setup.
  const isSetupFlow = vaultState !== null && !LockService.hasPin();
  const isUnlockMode = !isSetupFlow;
  const busyRef = useRef(false);

  const [setupStep, setSetupStep] = useState<'primary' | 'fallback_pin'>('primary');
  const [pendingPrimaryMethod, setPendingPrimaryMethod] = useState<LockMethod>('biometric');
  const [pendingPattern, setPendingPattern] = useState<number[] | null>(null);

  const hasPattern = LockService.hasPattern();
  const hasBiometrics = Boolean(vaultState?.biometricsEnabled);
  const hasPasscode = LockService.hasPin();

  const pulseScale = useSharedValue(1);
  const pulseOpacity = useSharedValue(0.35);

  useEffect(() => {
    const unsub = VaultService.subscribe((s) => {
      setVaultState(s);
    });
    VaultService.loadState().then((s) => setMethod(s.lockMethod || 'biometric')).catch(() => {});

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

  useEffect(() => () => clearTimeout(failTimer.current), []);

  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
    opacity: pulseOpacity.value,
  }));

  const finishSetup = async (pin: string) => {
    await LockService.setCredentials({ pin, pattern: pendingPattern ?? undefined });
    setUnlocked(true);
    setStatusError(false);
    setStatusMsg('Vault lock saved. Opening Rewire...');
    void VaultService.triggerSuccessHaptic();
    // Unlock first: the root layout leaves this screen once both are true.
    LockService.unlock();
    await VaultService.saveState({
      lockConfigured: true,
      lockMethod: pendingPrimaryMethod,
      biometricsEnabled: pendingPrimaryMethod === 'biometric',
    });
  };

  const showLockout = (until: number) => {
    setStatusMsg('');
    setLockedUntil(until);
    AccessibilityInfo.announceForAccessibility('Too many tries. Wait before trying again.');
  };

  /** Shows a wrong entry, then empties it. */
  const reject = (message: string, clear: () => void) => {
    setFailed(true);
    setStatusError(true);
    setStatusMsg(message);
    void VaultService.triggerMediumHaptic();
    AccessibilityInfo.announceForAccessibility(message);
    clearTimeout(failTimer.current);
    failTimer.current = setTimeout(() => {
      clear();
      setFailed(false);
    }, 650);
  };

  const switchMethod = (next: LockMethod) => {
    VaultService.triggerLightHaptic();
    clearTimeout(failTimer.current);
    busyRef.current = false;
    setFailed(false);
    setPinInput('');
    setPatternInput([]);
    setStatusMsg('');
    setStatusError(false);
    setMethod(next);
  };

  // 1. Biometric handler
  const handleBiometricVerify = async () => {
    if (bioScanning || unlocked) return;
    setBioScanning(true);
    setStatusError(false);
    setStatusMsg('Checking…');
    void VaultService.triggerMediumHaptic();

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
        setUnlocked(true);
        void VaultService.triggerSuccessHaptic();
        if (LockService.eraseReadyAt()) warnEraseCancelled();
        LockService.unlock();
      } else {
        setStatusError(true);
        setStatusMsg(isSetupFlow ? 'That did not work. Try again or choose a pattern.' : 'That did not work. Try again or use your passcode.');
      }
    }, 420);
  };

  // 2. PIN handler
  const handlePinDigit = async (digit: string) => {
    if (unlocked || waiting || busyRef.current || pinRef.current.length >= 4) return;
    void VaultService.triggerLightHaptic();
    const next = pinRef.current + digit;
    setPinInput(next);
    setStatusError(false);
    if (isUnlockMode) setStatusMsg('');
    if (next.length < 4) return;

    busyRef.current = true;
    try {
      if (isSetupFlow) {
        if (isPredictablePin(next)) {
          setStatusError(true);
          setStatusMsg('Choose a less predictable 4-digit passcode.');
        } else {
          await finishSetup(next);
          busyRef.current = false;
          return;
        }
      } else {
        const erasePending = LockService.eraseReadyAt() > 0;
        const result = await LockService.verifyPin(next);
        if (result.ok) {
          if (erasePending) warnEraseCancelled();
          setUnlocked(true);
          busyRef.current = false;
          return;
        }
        if (result.lockedUntil > Date.now()) showLockout(result.lockedUntil);
        else {
          reject('Wrong passcode. Try again.', () => {
            setPinInput('');
            busyRef.current = false;
          });
          return;
        }
      }
    } catch {
      setStatusError(true);
      setStatusMsg('That could not be saved on this device. Try again.');
    }
    // Stay busy until the dots clear, so the next try starts empty.
    setTimeout(() => {
      setPinInput('');
      busyRef.current = false;
    }, 450);
  };

  const handlePinBackspace = () => {
    if (busyRef.current) return;
    void VaultService.triggerLightHaptic();
    setPinInput(pinRef.current.slice(0, -1));
  };

  // 3. Pattern handlers
  const handlePatternStart = () => {
    clearTimeout(failTimer.current);
    setFailed(false);
    setStatusError(false);
    if (statusMsg) setStatusMsg('');
  };

  const clearPattern = () => {
    patternPadRef.current?.clear();
    setPatternInput([]);
  };

  const handlePatternEnd = (nodes: number[], swiped: boolean) => {
    setPatternInput(nodes);
    // Setup asks for confirmation. So does tapping, which has no clear end.
    if (isSetupFlow || !swiped) return;
    void checkPattern(nodes);
  };

  const checkPattern = async (nodes: number[]) => {
    if (busyRef.current) return;
    if (nodes.length < PATTERN_MINIMUM) {
      reject(`Connect at least ${PATTERN_MINIMUM} dots.`, clearPattern);
      return;
    }
    busyRef.current = true;
    setChecking(true);
    try {
      const erasePending = LockService.eraseReadyAt() > 0;
      const result = await LockService.verifyPattern(nodes);
      if (result.ok) {
        if (erasePending) warnEraseCancelled();
        setUnlocked(true);
        return;
      }
      if (result.lockedUntil > Date.now()) {
        showLockout(result.lockedUntil);
        clearPattern();
      } else reject('Wrong pattern. Try again.', clearPattern);
    } catch {
      reject('The vault could not be checked. Try again.', clearPattern);
    } finally {
      busyRef.current = false;
      setChecking(false);
    }
  };

  const confirmNewPattern = () => {
    if (patternInput.length < PATTERN_MINIMUM) {
      setStatusError(true);
      setStatusMsg(`Connect at least ${PATTERN_MINIMUM} dots to set your pattern.`);
      return;
    }
    void VaultService.triggerLightHaptic();
    setPendingPrimaryMethod('pattern');
    setPendingPattern(patternInput);
    setPatternInput([]);
    setSetupStep('fallback_pin');
    setMethod('pin');
    setPinInput('');
    setStatusMsg('Pattern saved. Now create your 4-digit backup passcode.');
    setStatusError(false);
  };

  const disguise = getActiveDisguiseInfo(vaultState);
  const DisguiseBadgeIcon = disguise.Icon;

  if (isUnlockMode) {
    const prompt = method === 'pattern'
      ? 'Draw your pattern'
      : method === 'pin'
        ? 'Enter your passcode'
        : 'Use Face ID or your fingerprint';
    const message = waiting
      ? `Too many tries. Try again in ${wait}`
      : statusMsg || prompt;
    const primaryMethod: LockMethod | null =
      vaultState?.lockMethod === 'pattern'
        ? hasPattern ? 'pattern' : null
        : hasBiometrics ? 'biometric' : null;
    const otherMethod = method !== 'pin' ? (hasPasscode ? 'pin' : null) : primaryMethod;
    const tapping = method === 'pattern' && patternInput.length > 0 && !checking && !failed && !unlocked;

    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}>
        <ScrollView
          scrollEnabled={scrollEnabled}
          alwaysBounceVertical={false}
          contentContainerStyle={[styles.unlockContent, compact && { paddingTop: 20 }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.unlockHeader}>
            {!compact && (
              <View style={[styles.unlockBadge, { backgroundColor: Palette.primaryPurpleSoft }]}>
                <DisguiseBadgeIcon size={28} color={Palette.primaryPurple} strokeWidth={2} />
              </View>
            )}
            <Text
              accessibilityRole="header"
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[styles.unlockTitle, { color: theme.textPrimary }]}
            >
              Unlock {disguise.name}
            </Text>
            <Text
              accessibilityLiveRegion="polite"
              style={[
                styles.unlockMessage,
                waiting || (statusMsg && statusError)
                  ? { color: theme.dangerText, fontWeight: '600' }
                  : { color: theme.textSecondary },
              ]}
            >
              {message}
            </Text>
          </View>

          <View style={[styles.unlockStage, compact && { paddingVertical: 12 }]}>
            {vaultState && (
              <>
                {method === 'pattern' && (
                  <PatternPad
                    ref={patternPadRef}
                    size={columnWidth}
                    failed={failed}
                    disabled={waiting || checking || unlocked}
                    dimmed={waiting}
                    onStart={handlePatternStart}
                    onEnd={handlePatternEnd}
                    onDraggingChange={(dragging) => setScrollEnabled(!dragging)}
                  />
                )}
                {method === 'pin' && (
                  <PinPad
                    entered={pinInput.length}
                    keySize={keySize}
                    failed={failed}
                    disabled={waiting}
                    onDigit={handlePinDigit}
                    onDelete={handlePinBackspace}
                    onClear={() => setPinInput('')}
                  />
                )}
                {method === 'biometric' && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={handleBiometricVerify}
                    style={({ pressed }) => [styles.bioUnlock, { opacity: pressed || bioScanning ? 0.6 : 1 }]}
                  >
                    <View style={[styles.bioUnlockCircle, { backgroundColor: Palette.primaryPurpleSoft }]}>
                      <Fingerprint size={60} color={Palette.primaryPurple} strokeWidth={1.6} />
                    </View>
                    <Text style={[styles.bioUnlockLabel, { color: theme.textPrimary }]}>Tap to unlock</Text>
                  </Pressable>
                )}
              </>
            )}
          </View>

          <View style={[styles.unlockFooter, { width: columnWidth }]}>
            {tapping ? (
              <View style={styles.tapActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={clearPattern}
                  style={[styles.tapButton, { backgroundColor: theme.bgSurfaceSoft }]}
                >
                  <Text style={[styles.tapButtonText, { color: theme.textPrimary }]}>Clear</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void checkPattern(patternInput)}
                  style={[styles.tapButton, { backgroundColor: Palette.primaryPurple }]}
                >
                  <Text style={[styles.tapButtonText, { color: Palette.onPrimary }]}>Unlock</Text>
                </Pressable>
              </View>
            ) : otherMethod && (
              <Pressable
                accessibilityRole="button"
                onPress={() => switchMethod(otherMethod)}
                style={styles.switchButton}
              >
                <Text style={styles.switchText}>
                  {otherMethod === 'pin'
                    ? 'Use passcode'
                    : otherMethod === 'pattern'
                      ? 'Use pattern'
                      : 'Use Face ID or fingerprint'}
                </Text>
              </Pressable>
            )}
            {eraseReadyAt > 0 && (
              <Text style={[styles.eraseNotice, { color: theme.textSecondary }]}>
                {eraseReadyAt > Date.now()
                  ? `An erase was requested. It can happen ${timeUntil(eraseReadyAt)}. Unlock to stop it.`
                  : 'An erase was requested and is now allowed. Unlock to stop it.'}
              </Text>
            )}
            <View style={styles.unlockLinks}>
              <Pressable accessibilityRole="button" onPress={onForgot} style={styles.unlockLink}>
                <Text style={[styles.unlockLinkText, { color: theme.textSecondary }]}>Forgot passcode?</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => router.push('/support')} style={styles.unlockLink}>
                <Text style={[styles.unlockLinkText, { color: theme.textSecondary }]}>Get help</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}>
      <ScrollView
        scrollEnabled={scrollEnabled}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Top Heading */}
        <Animated.View
          entering={FadeInDown.duration(280)}
          style={styles.headerBlock}
        >
          <Text
            style={[
              styles.title,
              { color: theme.textPrimary },
            ]}
          >
            {setupStep === 'fallback_pin' ? 'Set fallback passcode.' : 'Set up your vault lock.'}
          </Text>
          <Text
            style={[
              styles.subtitle,
              { color: theme.textSecondary },
            ]}
          >
            {setupStep === 'fallback_pin'
              ? 'Passcode is your safe backup if Face ID, Fingerprint, or Pattern is unavailable.'
              : 'Choose Face ID/Fingerprint or Pattern as your primary lock.'}
          </Text>
        </Animated.View>

        {/* Method Switcher — in Setup (primary method selection) or Settings */}
        {setupStep !== 'fallback_pin' && (
          <View
            style={[
              styles.methodTabs,
              {
                backgroundColor: theme.bgSurface,
                borderColor: theme.borderSubtle,
              },
            ]}
          >
            {([
              { key: 'biometric', label: 'Biometric', Icon: Fingerprint },
              { key: 'pattern', label: 'Pattern', Icon: Grid },
            ] as const).map((tab) => {
              const active = method === tab.key;
              const IconComp = tab.Icon;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => switchMethod(tab.key)}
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
                  Verify Biometrics & Continue
                </Text>
              </Pressable>
            </View>
          )}

          {/* MODE 2: PATTERN */}
          {method === 'pattern' && (
            <View style={styles.patternStage}>
              <Text style={[styles.stageInstruction, { color: theme.textSecondary }]}>
                Connect 4 or more dots
              </Text>

              <PatternPad
                ref={patternPadRef}
                size={columnWidth}
                onStart={handlePatternStart}
                onEnd={handlePatternEnd}
                onDraggingChange={(dragging) => setScrollEnabled(!dragging)}
              />

              <View style={[styles.tapActions, { width: columnWidth }]}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    VaultService.triggerLightHaptic();
                    clearPattern();
                    setStatusMsg('');
                  }}
                  style={[styles.tapButton, { backgroundColor: theme.bgSurfaceSoft }]}
                >
                  <Text style={[styles.tapButtonText, { color: theme.textPrimary }]}>Clear</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={confirmNewPattern}
                  style={[
                    styles.tapButton,
                    {
                      backgroundColor: Palette.primaryPurple,
                      opacity: patternInput.length >= PATTERN_MINIMUM ? 1 : 0.45,
                    },
                  ]}
                >
                  <Text style={[styles.tapButtonText, { color: Palette.onPrimary }]}>Continue</Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* MODE 3: 4-DIGIT PASSCODE / PIN */}
          {method === 'pin' && (
            <View style={styles.pinStage}>
              <Text style={[styles.stageInstruction, { color: theme.textSecondary }]}>
                Enter a 4-digit fallback passcode
              </Text>

              <PinPad
                entered={pinInput.length}
                keySize={keySize}
                onDigit={handlePinDigit}
                onDelete={handlePinBackspace}
                onClear={() => setPinInput('')}
              />

              {/* In Setup Mode step 2: button to go back and change primary */}
              {setupStep === 'fallback_pin' && (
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

        {/* Disguise name and icon */}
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
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  unlockContent: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 48,
    paddingBottom: 8,
  },
  unlockHeader: {
    width: '100%',
    alignItems: 'center',
  },
  unlockBadge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  unlockTitle: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.7,
  },
  unlockMessage: {
    fontSize: 16,
    lineHeight: 22,
    minHeight: 22,
    marginTop: 6,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  unlockStage: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
  },
  bioUnlock: {
    alignItems: 'center',
    gap: 18,
  },
  bioUnlockCircle: {
    width: 128,
    height: 128,
    borderRadius: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bioUnlockLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  unlockFooter: {
    gap: 4,
  },
  switchButton: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchText: {
    fontSize: 16,
    fontWeight: '600',
    color: Palette.primaryPurple,
  },
  tapActions: {
    flexDirection: 'row',
    gap: 12,
  },
  tapButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tapButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  eraseNotice: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    paddingVertical: 4,
  },
  unlockLinks: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 28,
  },
  unlockLink: {
    minHeight: 44,
    justifyContent: 'center',
  },
  unlockLinkText: {
    fontSize: 14,
    fontWeight: '500',
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 36,
    gap: 16,
  },
  headerBlock: {
    gap: 7,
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
  pinStage: {
    width: '100%',
    alignItems: 'center',
    gap: 12,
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
});
