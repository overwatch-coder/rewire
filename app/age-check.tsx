import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { PRIVACY_URL, RULES_URL, TERMS_URL } from '@/constants/links';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { confirmAndEraseEverything } from '@/services/eraseData';
import { isAdult, isPlausibleBirth } from '@/services/age';
import { VaultService, VaultState } from '@/services/vault';

export default function AgeCheckScreen() {
  const router = useRouter();
  const { theme } = useResolveTheme();
  const [vaultState, setVaultState] = useState<VaultState | null>(null);
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [error, setError] = useState('');
  const monthRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const yearRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  useEffect(() => VaultService.subscribe(setVaultState), []);

  const handleMonthChange = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, 2);
    const grew = digits.length > month.length;
    if (grew && digits.length === 1 && Number(digits) >= 2) {
      setMonth(`0${digits}`);
      yearRef.current?.focus();
      return;
    }
    setMonth(digits);
    if (grew && digits.length === 2) yearRef.current?.focus();
  };

  const submit = async () => {
    const today = new Date();
    if (!isPlausibleBirth(Number(year), Number(month), today)) {
      setError('Enter a valid month and year, like 04 and 1995.');
      return;
    }
    setError('');
    const adult = isAdult(Number(year), Number(month), today);
    const onboarded = vaultState?.userState === 'returning';
    try {
      // Only the answer is kept. The birth date is never saved.
      await VaultService.saveState({ ageCheck: adult ? 'adult' : 'minor' });
    } catch {
      setError('That could not be saved on this device. Try again.');
      return;
    }
    if (adult) router.replace(onboarded ? '/' : '/onboarding');
  };

  // Secure storage outlives uninstalling on iPhone, so this is also the only
  // way back for an adult who mistyped their year.
  const eraseAll = async () => {
    if (await confirmAndEraseEverything()) router.replace('/');
  };

  const inputStyle = [
    styles.input,
    { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle, color: theme.textPrimary },
  ];

  if (vaultState?.ageCheck === 'minor') {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}>
        <View style={styles.content}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>Rewire is for adults</Text>
          <Text style={[styles.body, { color: theme.textSecondary }]}>
            You need to be 18 or older to use Rewire. If something is worrying you, you can still talk to someone
            free and in confidence.
          </Text>
          <Pressable accessibilityRole="button" onPress={() => router.push('/support')} style={styles.primary}>
            <Text style={styles.primaryText}>Get help</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={eraseAll} style={styles.secondary}>
            <Text style={styles.secondaryText}>Erase my data</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={[styles.title, { color: theme.textPrimary }]}>When were you born?</Text>
          <Text style={[styles.body, { color: theme.textSecondary }]}>
            We check your age once. Your birth date is not saved or sent anywhere.
          </Text>
          <View style={styles.inputs}>
            <TextInput
              ref={monthRef}
              accessibilityLabel="Birth month"
              value={month}
              onChangeText={handleMonthChange}
              placeholder="MM"
              placeholderTextColor={theme.textMuted}
              keyboardType="number-pad"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => yearRef.current?.focus()}
              maxLength={2}
              style={[inputStyle, styles.month]}
            />
            <TextInput
              ref={yearRef}
              accessibilityLabel="Birth year"
              value={year}
              onChangeText={(text) => setYear(text.replace(/\D/g, ''))}
              onKeyPress={({ nativeEvent }) => {
                if (nativeEvent.key === 'Backspace' && year === '') monthRef.current?.focus();
              }}
              placeholder="YYYY"
              placeholderTextColor={theme.textMuted}
              keyboardType="number-pad"
              returnKeyType="done"
              onSubmitEditing={() => void submit()}
              maxLength={4}
              style={[inputStyle, styles.flex]}
            />
          </View>
          {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
          <Pressable accessibilityRole="button" onPress={submit} style={styles.primary}>
            <Text style={styles.primaryText}>Continue</Text>
          </Pressable>
          <Text style={[styles.legal, { color: theme.textMuted }]}>
            By continuing you agree to the{' '}
            <Text accessibilityRole="link" style={styles.link} onPress={() => void Linking.openURL(TERMS_URL)}>Terms</Text>
            {' '}and{' '}
            <Text accessibilityRole="link" style={styles.link} onPress={() => void Linking.openURL(RULES_URL)}>Community rules</Text>
            , and have read the{' '}
            <Text accessibilityRole="link" style={styles.link} onPress={() => void Linking.openURL(PRIVACY_URL)}>Privacy policy</Text>.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  flex: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 24, gap: 14 },
  title: { fontSize: 27, fontWeight: '700', letterSpacing: -0.8 },
  body: { fontSize: 15, lineHeight: 22 },
  inputs: { flexDirection: 'row', gap: 10, marginTop: 6 },
  input: { height: 56, borderRadius: 14, borderWidth: 1, paddingHorizontal: 16, fontSize: 18, fontWeight: '600' },
  month: { width: 92 },
  error: { color: Palette.accentDanger, fontSize: 13.5, fontWeight: '600' },
  primary: { minHeight: 52, marginTop: 4, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: Palette.primaryPurple },
  secondary: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: Palette.accentDanger, fontSize: 15, fontWeight: '600' },
  primaryText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  legal: { fontSize: 12.5, lineHeight: 18 },
  link: { color: Palette.primaryPurple, fontWeight: '600' },
});
