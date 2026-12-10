import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { VaultService } from '@/services/vault';

/** Shown instead of the app when private data cannot be read. Nothing is overwritten. */
export function VaultUnavailable({ onRetry }: { onRetry: () => void }) {
  const { theme } = useResolveTheme();
  const [erasing, setErasing] = useState(false);

  const erase = async () => {
    setErasing(true);
    try {
      await VaultService.eraseAll();
      onRetry();
    } catch {
      Alert.alert('Could not erase data', 'Restart your phone and try again.');
    } finally {
      setErasing(false);
    }
  };

  const confirmErase = () => {
    Alert.alert(
      'Erase everything on this device?',
      'Your streak, reflections and settings will be permanently deleted. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Erase everything', style: 'destructive', onPress: () => void erase() },
      ]
    );
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}>
      <View style={styles.content}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>Your private data can&apos;t be opened</Text>
        <Text style={[styles.body, { color: theme.textSecondary }]}>
          Nothing has been deleted. Try again, or restart your phone first. If it keeps happening, you can erase
          this device&apos;s data and start over.
        </Text>
        <Pressable accessibilityRole="button" onPress={onRetry} style={styles.primary}>
          <Text style={styles.primaryText}>Try again</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={erasing} onPress={confirmErase} style={styles.secondary}>
          <Text style={styles.secondaryText}>Erase and start over</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  content: { flex: 1, justifyContent: 'center', paddingHorizontal: 24, gap: 14 },
  title: { fontSize: 24, fontWeight: '700' },
  body: { fontSize: 15, lineHeight: 22, marginBottom: 8 },
  primary: { minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: Palette.primaryPurple },
  primaryText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  secondary: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: Palette.accentDanger, fontSize: 15, fontWeight: '600' },
});
