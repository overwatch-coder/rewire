import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TopNav } from '@/components/TopNav';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { BlockedPerson, CommunityApi } from '@/services/communityApi';

export default function BlockedScreen() {
  const { theme } = useResolveTheme();
  const [people, setPeople] = useState<BlockedPerson[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setPeople(await CommunityApi.getBlocks());
    } catch {
      setError('Blocked people could not be loaded.');
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const unblock = async (id: string) => {
    setError('');
    try {
      await CommunityApi.unblock(id);
      setPeople((current) => current?.filter((person) => person.id !== id) ?? null);
    } catch {
      setError('That did not go through. Please try again.');
    }
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}>
      <TopNav leftType="back" title="Blocked people" rightType="done" />
      <ScrollView contentContainerStyle={styles.content}>
        {error ? (
          <View style={styles.notice}>
            <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
            <Pressable accessibilityRole="button" onPress={load} style={styles.button}>
              <Text style={styles.buttonText}>Try again</Text>
            </Pressable>
          </View>
        ) : null}
        {!people && !error && <ActivityIndicator color={Palette.primaryPurple} />}
        {people?.length === 0 && (
          <Text style={[styles.empty, { color: theme.textSecondary }]}>You haven’t blocked anyone.</Text>
        )}
        {people?.map((person) => (
          <View key={person.id} style={[styles.row, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
            <View style={styles.rowText}>
              <Text style={[styles.handle, { color: theme.textPrimary }]}>{person.handle}</Text>
              <Text style={[styles.date, { color: theme.textMuted }]}>
                Blocked {new Date(person.createdAt).toLocaleDateString()}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Unblock ${person.handle}`}
              onPress={() => void unblock(person.id)}
              style={styles.button}
            >
              <Text style={styles.buttonText}>Unblock</Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  content: { padding: 22, gap: 10 },
  notice: { alignItems: 'flex-start', gap: 8 },
  error: { color: Palette.accentDanger, fontSize: 14 },
  empty: { fontSize: 15, textAlign: 'center', marginTop: 32 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, borderWidth: 1, paddingLeft: 16, paddingRight: 6, paddingVertical: 8 },
  rowText: { flex: 1, gap: 2 },
  handle: { fontSize: 15, fontWeight: '600' },
  date: { fontSize: 12.5 },
  button: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  buttonText: { color: Palette.primaryPurple, fontSize: 15, fontWeight: '700' },
});
