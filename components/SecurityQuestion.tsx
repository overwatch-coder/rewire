import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check } from '@/components/icons';
import { PinPad } from '@/components/PinPad';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { answerProblem, isPredictablePin, LockService } from '@/services/lock';
import { VaultService } from '@/services/vault';
import { Dialog } from '@/services/dialog';

// Chosen so that a partner or parent is unlikely to know the answer.
const QUESTIONS = [
  'What phrase would only you think of?',
  'What did you secretly want to be as a child?',
  'Which place do you daydream about?',
  'What name would you have picked for yourself?',
];

/** "1:05" until the given time. Null once it has passed. */
export function useCountdown(until: number): string | null {
  const [now, setNow] = useState(() => Date.now());
  const seconds = Math.max(0, Math.ceil((until - now) / 1000));
  const waiting = seconds > 0;
  useEffect(() => {
    if (until <= Date.now()) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [until]);
  return waiting ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : null;
}

/** Picks a question and an answer. Used when setting up and in Settings. */
export function SecurityQuestionForm({ onSaved }: { onSaved?: () => void }) {
  const { theme } = useResolveTheme();
  const current = LockService.question();
  const [choice, setChoice] = useState(() => {
    const known = QUESTIONS.indexOf(current);
    return known >= 0 ? known : current ? QUESTIONS.length : 0;
  });
  const [custom, setCustom] = useState(QUESTIONS.includes(current) ? '' : current);
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const isCustom = choice === QUESTIONS.length;
  const question = isCustom ? custom.trim() : QUESTIONS[choice];

  const save = async () => {
    if (saving) return;
    const problem = question.length < 8 ? 'Write your question first.' : answerProblem(question, answer);
    if (problem) {
      setError(problem);
      AccessibilityInfo.announceForAccessibility(problem);
      return;
    }
    setSaving(true);
    try {
      await LockService.setQuestion(question, answer);
      void VaultService.triggerSuccessHaptic();
      setAnswer('');
      onSaved?.();
    } catch {
      setError('That could not be saved on this device. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const inputStyle = [
    styles.input,
    { backgroundColor: theme.bgSurfaceRaised, borderColor: theme.borderSubtle, color: theme.textPrimary },
  ];

  return (
    <View style={styles.form}>
      <View accessibilityRole="radiogroup" style={[styles.list, { borderColor: theme.borderSubtle }]}>
        {[...QUESTIONS, 'Write my own question'].map((label, index) => {
          const selected = choice === index;
          return (
            <Pressable
              key={label}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => {
                void VaultService.triggerLightHaptic();
                setChoice(index);
                setError('');
              }}
              style={[styles.option, index > 0 && { borderTopWidth: 1, borderTopColor: theme.borderSubtle }]}
            >
              <Text style={[styles.optionText, { color: theme.textPrimary, fontWeight: selected ? '600' : '400' }]}>
                {label}
              </Text>
              {selected && <Check size={18} color={Palette.primaryPurple} strokeWidth={2.6} />}
            </Pressable>
          );
        })}
      </View>

      {isCustom && (
        <TextInput
          value={custom}
          onChangeText={(text) => { setCustom(text); setError(''); }}
          placeholder="Your question"
          placeholderTextColor={theme.textMuted}
          accessibilityLabel="Your question"
          maxLength={90}
          style={inputStyle}
        />
      )}
      <TextInput
        value={answer}
        onChangeText={(text) => { setAnswer(text); setError(''); }}
        placeholder="Your answer"
        placeholderTextColor={theme.textMuted}
        accessibilityLabel="Your answer"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        spellCheck={false}
        maxLength={60}
        returnKeyType="done"
        onSubmitEditing={() => void save()}
        style={inputStyle}
      />
      {error ? (
        <Text style={[styles.error, { color: theme.dangerText }]}>{error}</Text>
      ) : (
        <Text style={[styles.hint, { color: theme.textSecondary }]}>
          Capitals and spaces don’t matter. Pick something that nobody close to you could guess.
        </Text>
      )}
      <Pressable
        accessibilityRole="button"
        disabled={saving}
        onPress={() => void save()}
        style={[styles.primary, saving && { opacity: 0.6 }]}
      >
        <Text style={styles.primaryText}>{saving ? 'Saving…' : 'Save'}</Text>
      </Pressable>
    </View>
  );
}

/** The last step of setting up a lock. */
export function SecurityQuestionSetup() {
  const { theme } = useResolveTheme();
  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text accessibilityRole="header" style={[styles.title, { color: theme.textPrimary }]}>
          Choose a security question
        </Text>
        <Text style={[styles.body, { color: theme.textSecondary }]}>
          If you forget your passcode, this answer is the only way back to your data. It stays on this phone, and we can’t
          look it up for you.
        </Text>
        <SecurityQuestionForm />
      </ScrollView>
    </SafeAreaView>
  );
}

/** Answer the question, then choose a new passcode. Nothing stored is lost. */
export function ForgotPasscode({ onBack, onStartAgain }: { onBack: () => void; onStartAgain: () => void }) {
  const { theme } = useResolveTheme();
  const { height } = useWindowDimensions();
  const [step, setStep] = useState<'answer' | 'passcode'>('answer');
  const [answer, setAnswer] = useState('');
  const [pin, setPin] = useState('');
  const pinRef = useRef('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [lockedUntil, setLockedUntil] = useState(() => LockService.answerLockedUntil());
  const wait = useCountdown(lockedUntil);

  // Leaving for any reason takes back the permission to set a new passcode.
  useEffect(() => () => LockService.cancelReset(), []);

  const enterPin = (value: string) => {
    pinRef.current = value;
    setPin(value);
  };

  const check = async () => {
    if (busy || wait || !answer.trim()) return;
    setBusy(true);
    try {
      const result = await LockService.verifyAnswer(answer);
      if (result.ok) {
        setError('');
        setStep('passcode');
      } else {
        setLockedUntil(result.lockedUntil);
        setError('That is not the answer you saved.');
        AccessibilityInfo.announceForAccessibility('That is not the answer you saved.');
        void VaultService.triggerErrorHaptic();
      }
    } catch {
      setError('That could not be checked. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const addDigit = async (digit: string) => {
    if (busy || pinRef.current.length >= 4) return;
    void VaultService.triggerLightHaptic();
    const next = pinRef.current + digit;
    enterPin(next);
    setError('');
    if (next.length < 4) return;
    if (isPredictablePin(next)) {
      setError('That is too easy to guess. Try another.');
      setTimeout(() => enterPin(''), 450);
      return;
    }
    setBusy(true);
    const eraseWasPending = LockService.eraseReadyAt() > 0;
    try {
      await LockService.setCredentials({ pin: next });
    } catch {
      setError('That could not be saved. Go back and answer your question again.');
      enterPin('');
      setBusy(false);
      return;
    }
    LockService.unlock();
    // The old pattern was dropped, so it can no longer be the way in.
    VaultService.saveState((state) => (state.lockMethod === 'pattern' ? { lockMethod: 'pin' } : {})).catch(() => {});
    Dialog.alert(
      'Passcode changed',
      eraseWasPending
        ? 'You are back in, with all your data. The erase someone asked for has been cancelled.'
        : 'You are back in, with all your data. You can set a new pattern in Settings.'
    );
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[styles.content, styles.grow]}
        keyboardShouldPersistTaps="handled"
      >
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: theme.textPrimary, textAlign: step === 'passcode' ? 'center' : 'left' }]}
        >
          {step === 'answer' ? 'Answer your question' : 'Choose a new passcode'}
        </Text>
        {step === 'answer' ? (
          <View style={styles.form}>
            <Text style={[styles.question, { color: theme.textPrimary }]}>{LockService.question()}</Text>
            <TextInput
              value={answer}
              onChangeText={(text) => { setAnswer(text); setError(''); }}
              placeholder="Your answer"
              placeholderTextColor={theme.textMuted}
              accessibilityLabel="Your answer"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
              spellCheck={false}
              maxLength={60}
              returnKeyType="done"
              onSubmitEditing={() => void check()}
              style={[
                styles.input,
                { backgroundColor: theme.bgSurfaceRaised, borderColor: theme.borderSubtle, color: theme.textPrimary },
              ]}
            />
            {(wait || error) && (
              <Text accessibilityLiveRegion="polite" style={[styles.error, { color: theme.dangerText }]}>
                {wait ? `Too many tries. Try again in ${wait}` : error}
              </Text>
            )}
            <Pressable
              accessibilityRole="button"
              disabled={busy || Boolean(wait) || !answer.trim()}
              onPress={() => void check()}
              style={[styles.primary, (busy || Boolean(wait) || !answer.trim()) && { opacity: 0.5 }]}
            >
              <Text style={styles.primaryText}>{busy ? 'Checking…' : 'Continue'}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={onStartAgain} style={styles.link}>
              <Text style={[styles.linkText, { color: theme.textSecondary }]}>I don’t remember the answer</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.pinStage}>
            <Text style={[styles.body, { color: error ? theme.dangerText : theme.textSecondary, textAlign: 'center' }]}>
              {error || 'Four digits. Your data stays as it is.'}
            </Text>
            <PinPad
              entered={pin.length}
              keySize={height < 720 ? 58 : 74}
              onDigit={(digit) => void addDigit(digit)}
              onDelete={() => enterPin(pinRef.current.slice(0, -1))}
              onClear={() => enterPin('')}
            />
          </View>
        )}
        <Pressable accessibilityRole="button" onPress={onBack} style={styles.link}>
          <Text style={[styles.linkText, { color: Palette.primaryPurple }]}>Back to unlock</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  content: { paddingHorizontal: 24, paddingTop: 28, paddingBottom: 32, gap: 14 },
  grow: { flexGrow: 1 },
  title: { fontSize: 28, fontWeight: '700', letterSpacing: -0.7 },
  body: { fontSize: 16, lineHeight: 23 },
  question: { fontSize: 18, lineHeight: 25, fontWeight: '500' },
  form: { gap: 12 },
  list: { borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  option: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  optionText: { flex: 1, fontSize: 16, lineHeight: 21 },
  input: { minHeight: 50, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, fontSize: 16 },
  hint: { fontSize: 14, lineHeight: 20 },
  error: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  primary: {
    minHeight: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.primaryPurple,
  },
  primaryText: { color: Palette.onPrimary, fontSize: 16, fontWeight: '600' },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  linkText: { fontSize: 16, fontWeight: '600' },
  pinStage: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 20 },
});
