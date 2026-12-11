import React from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, type Href } from 'expo-router';
import { ArrowLeft } from '@/components/icons';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { SUPPORT_EMAIL } from '@/constants/links';
import { Dialog } from '@/services/dialog';
import {
  POLICIES,
  POLICY_NAMES,
  POLICY_UPDATED,
  spans,
  type PolicyBlock,
  type PolicyName,
} from '@/cloudflare-worker/src/policies';

/** Text with **bold** and [links](href). */
function Rich({ text, style, follow }: { text: string; style: object; follow: (href: string) => void }) {
  return (
    <Text style={style}>
      {spans(text).map((part, index) =>
        part.href ? (
          <Text key={index} accessibilityRole="link" onPress={() => follow(part.href!)} style={styles.link}>
            {part.text}
          </Text>
        ) : (
          <Text key={index} style={part.bold ? styles.bold : undefined}>{part.text}</Text>
        ),
      )}
    </Text>
  );
}

/** The same words as the website, shown inside the app. Opens without unlocking. */
export function PolicyScreen({ name }: { name: PolicyName }) {
  const router = useRouter();
  const { theme } = useResolveTheme();
  const { title, blocks } = POLICIES[name];

  const follow = (href: string) => {
    const page = POLICY_NAMES.find((item) => href === `/${item}`);
    if (page) {
      router.push(`/${page}` as Href);
      return;
    }
    Linking.openURL(href).catch(() => Dialog.alert('Could not open that', href.replace(/^mailto:/, '')));
  };

  const body = [styles.body, { color: theme.textSecondary }];
  const block = (item: PolicyBlock, index: number) => {
    if ('h2' in item) {
      return <Text key={index} accessibilityRole="header" style={[styles.h2, { color: theme.textPrimary }]}>{item.h2}</Text>;
    }
    if ('p' in item) return <Rich key={index} text={item.p} style={body} follow={follow} />;
    return (
      <View key={index} style={styles.list}>
        {item.ul.map((line) => (
          <View key={line} style={styles.item}>
            <View style={[styles.dot, { backgroundColor: Palette.primaryPurple }]} />
            <Rich text={line} style={[...body, styles.itemText]} follow={follow} />
          </View>
        ))}
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={8}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          style={[styles.back, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}
        >
          <ArrowLeft size={18} color={theme.textPrimary} strokeWidth={2} />
        </Pressable>
        <Text accessibilityRole="header" numberOfLines={1} style={[styles.headerTitle, { color: theme.textPrimary }]}>{title}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {blocks.map(block)}

        <Text accessibilityRole="header" style={[styles.h2, { color: theme.textPrimary }]}>Contact</Text>
        <Rich text={`[${SUPPORT_EMAIL}](mailto:${SUPPORT_EMAIL})`} style={body} follow={follow} />

        <View style={[styles.footer, { borderTopColor: theme.borderSubtle }]}>
          <Text style={[styles.updated, { color: theme.textMuted }]}>Last updated {POLICY_UPDATED}</Text>
          <View style={styles.others}>
            {POLICY_NAMES.filter((item) => item !== name).map((item) => (
              <Pressable key={item} accessibilityRole="link" hitSlop={6} onPress={() => router.replace(`/${item}` as Href)}>
                <Text style={styles.otherLink}>{POLICIES[item].title}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 22, paddingVertical: 10 },
  back: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: '700', letterSpacing: -0.4 },
  content: { paddingHorizontal: 22, paddingTop: 8, paddingBottom: 40, gap: 12, maxWidth: 680, width: '100%', alignSelf: 'center' },
  h2: { fontSize: 17.5, fontWeight: '700', marginTop: 14 },
  body: { fontSize: 15.5, lineHeight: 23 },
  bold: { fontWeight: '700' },
  link: { color: Palette.primaryPurple, fontWeight: '600', textDecorationLine: 'underline' },
  list: { gap: 10 },
  item: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 9 },
  itemText: { flex: 1 },
  footer: { marginTop: 22, paddingTop: 16, borderTopWidth: 1, gap: 10 },
  updated: { fontSize: 13 },
  others: { flexDirection: 'row', gap: 18, flexWrap: 'wrap' },
  otherLink: { color: Palette.primaryPurple, fontSize: 14.5, fontWeight: '700' },
});
