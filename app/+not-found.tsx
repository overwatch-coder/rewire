import { Link, Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Palette, useResolveTheme } from '@/constants/Theme';

export default function NotFoundScreen() {
  const { theme } = useResolveTheme();
  return (
    <>
      <Stack.Screen options={{ title: 'Not found' }} />
      <View style={[styles.container, { backgroundColor: theme.bgCanvas }]}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>This screen doesn&apos;t exist.</Text>
        <Link href="/" style={styles.link}>
          <Text style={styles.linkText}>Go to the home screen</Text>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  title: { fontSize: 20, fontWeight: '700' },
  link: { marginTop: 8, paddingVertical: 14 },
  linkText: { fontSize: 15, fontWeight: '600', color: Palette.primaryPurple },
});
