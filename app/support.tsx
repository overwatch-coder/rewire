import React from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ArrowLeft, ExternalLink, MessageCircle, Phone } from 'lucide-react-native';
import { Palette, useResolveTheme } from '@/constants/Theme';

const HELPLINES: { place: string; name: string; tel: string; display: string; sms?: string }[] = [
  { place: 'United States', name: '988 Suicide & Crisis Lifeline', tel: '988', display: '988', sms: '988' },
  { place: 'Canada', name: '988 Suicide Crisis Helpline', tel: '988', display: '988', sms: '988' },
  { place: 'UK and Ireland', name: 'Samaritans', tel: '116123', display: '116 123' },
  { place: 'Australia', name: 'Lifeline', tel: '131114', display: '13 11 14' },
  { place: 'New Zealand', name: '1737, need to talk?', tel: '1737', display: '1737', sms: '1737' },
  { place: 'South Africa', name: 'SADAG', tel: '0800567567', display: '0800 567 567' },
];

async function open(url: string, fallback: string) {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('Could not open that', fallback);
  }
}

/** Always reachable, including while the vault is locked. Holds no private data. */
export default function SupportScreen() {
  const router = useRouter();
  const { theme } = useResolveTheme();
  const card = { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bgCanvas }]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={8}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          style={[styles.back, card]}
        >
          <ArrowLeft size={18} color={theme.textPrimary} strokeWidth={2} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>Get support</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.card, { backgroundColor: Palette.accentDangerSoft, borderColor: Palette.accentDangerBorder }]}>
          <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>In danger right now?</Text>
          <Text style={[styles.body, { color: theme.textSecondary }]}>
            Call your local emergency number, such as 112, 999 or 911, or go to the nearest hospital.
          </Text>
        </View>

        <View style={[styles.card, card]}>
          <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>Talk to someone near you</Text>
          <Text style={[styles.body, { color: theme.textSecondary }]}>
            Find A Helpline lists free, confidential helplines by country. You can call, text or chat.
          </Text>
          <Pressable
            accessibilityRole="link"
            onPress={() => open('https://findahelpline.com', 'Visit findahelpline.com in your browser.')}
            style={styles.primary}
          >
            <ExternalLink size={16} color="#FFFFFF" strokeWidth={2.2} />
            <Text style={styles.primaryText}>Find a helpline</Text>
          </Pressable>
        </View>

        <View style={[styles.list, card]}>
          {HELPLINES.map((line, index) => (
            <View
              key={line.place}
              style={[styles.row, index > 0 && { borderTopWidth: 1, borderTopColor: theme.borderSubtle }]}
            >
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: theme.textPrimary }]}>{line.place}</Text>
                <Text style={[styles.rowSub, { color: theme.textSecondary }]}>
                  {line.name} · {line.display}
                </Text>
              </View>
              {line.sms && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Text ${line.name}`}
                  hitSlop={4}
                  onPress={() => open(`sms:${line.sms}`, `Text ${line.display}.`)}
                  style={[styles.icon, { backgroundColor: theme.bgSurfaceRaised }]}
                >
                  <MessageCircle size={17} color={Palette.primaryPurple} strokeWidth={2.2} />
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Call ${line.name}`}
                hitSlop={4}
                onPress={() => open(`tel:${line.tel}`, `Call ${line.display}.`)}
                style={[styles.icon, { backgroundColor: theme.bgSurfaceRaised }]}
              >
                <Phone size={17} color={Palette.primaryPurple} strokeWidth={2.2} />
              </Pressable>
            </View>
          ))}
        </View>

        <View style={[styles.card, card]}>
          <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>Worried about sexual thoughts about children?</Text>
          <Text style={[styles.body, { color: theme.textSecondary }]}>
            Stop It Now is confidential, and you can stay anonymous. It helps people before anyone is harmed, and
            people worried about what they have looked at.
          </Text>
          <Pressable
            accessibilityRole="link"
            onPress={() => open('https://www.stopitnow.org', 'Visit stopitnow.org in your browser.')}
            style={styles.primary}
          >
            <ExternalLink size={16} color="#FFFFFF" strokeWidth={2.2} />
            <Text style={styles.primaryText}>Visit Stop It Now</Text>
          </Pressable>
        </View>

        <Text style={[styles.note, { color: theme.textMuted }]}>
          Rewire is a self-help tool. It is not medical care, therapy or an emergency service. If this is affecting
          your life, a doctor or licensed therapist can help.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 22, paddingVertical: 10 },
  back: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 20, fontWeight: '700', letterSpacing: -0.4 },
  content: { paddingHorizontal: 22, paddingTop: 8, paddingBottom: 36, gap: 14 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 8 },
  cardTitle: { fontSize: 16, fontWeight: '700' },
  body: { fontSize: 14, lineHeight: 20 },
  primary: { minHeight: 48, marginTop: 6, borderRadius: 13, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: Palette.primaryPurple },
  primaryText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  list: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10 },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 14.5, fontWeight: '600' },
  rowSub: { fontSize: 12.5, lineHeight: 17 },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  note: { fontSize: 12.5, lineHeight: 18 },
});
