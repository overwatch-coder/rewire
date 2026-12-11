import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GlassCard } from '@/components/GlassCard';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { findPatterns, hasWeek, weekOf, weekSummary } from '@/services/guide/insights';
import type { VaultState } from '@/services/vault';

/** The last seven days and any patterns, worked out on the phone. */
export function WeekCard({ vaultState }: { vaultState: VaultState }) {
  const { theme } = useResolveTheme();
  const patterns = findPatterns(vaultState);
  const active = hasWeek(weekOf(vaultState));
  if (!active && !patterns.length) return null;

  return (
    <GlassCard borderRadius={20} contentStyle={styles.card}>
      {active && (
        <>
          <Text style={[styles.title, { color: theme.textPrimary }]}>Your last 7 days</Text>
          <Text style={[styles.body, { color: theme.textSecondary }]}>{weekSummary(vaultState)}</Text>
        </>
      )}
      {patterns.length > 0 && (
        <>
          <Text style={[styles.title, active && styles.next, { color: theme.textPrimary }]}>Patterns in what you’ve logged</Text>
          {patterns.map((pattern) => (
            <View key={pattern} style={styles.row}>
              <View style={styles.dot} />
              <Text style={[styles.body, styles.rowText, { color: theme.textSecondary }]}>{pattern}</Text>
            </View>
          ))}
        </>
      )}
      <Text style={[styles.note, { color: theme.textMuted }]}>Worked out on your phone. Nobody else can see this.</Text>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: 18, gap: 6 },
  title: { fontSize: 16, fontWeight: '700' },
  next: { marginTop: 10 },
  body: { fontSize: 14.5, lineHeight: 21 },
  row: { flexDirection: 'row', gap: 10 },
  rowText: { flex: 1 },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 8, backgroundColor: Palette.primaryPurple },
  note: { fontSize: 12, lineHeight: 17, marginTop: 6 },
});
