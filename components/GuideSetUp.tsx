import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Download, LifeBuoy, Sparkles } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { GuideButton, GuideDownload, useModel } from '@/components/GuideDownload';
import { appleModelStatus } from '@/services/guide/engine';
import { downloadModel, MODEL_SIZE } from '@/services/guide/model';

/** What Reflect shows until the phone has an AI to answer with. */
export function GuideSetUp() {
  const router = useRouter();
  const { theme } = useResolveTheme();
  const { status, problem } = useModel();
  const small = [styles.small, { color: theme.textSecondary }];

  return (
    <View style={styles.content}>
      <View style={[styles.icon, { backgroundColor: theme.bgSurfaceRaised }]}>
        <Sparkles size={26} color={Palette.primaryPurple} strokeWidth={2} />
      </View>
      <Text accessibilityRole="header" style={[styles.title, { color: theme.textPrimary }]}>Set up your private AI guide</Text>
      <Text style={[styles.detail, { color: theme.textSecondary }]}>
        Reflect is a place to write what’s on your mind and get a reply. The AI that replies lives on your phone, so nobody else ever sees what you write.
      </Text>
      <View style={[styles.card, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
        {status === 'none' ? (
          <>
            <GuideButton label={`Download (${MODEL_SIZE})`} icon={Download} onPress={() => void downloadModel()} main wide />
            <Text style={small}>You only do this once, and then it works with no internet. Use Wi-Fi if you can.</Text>
            {appleModelStatus() === 'off' && (
              <Text style={small}>Or skip the download: turn on Apple Intelligence in the Settings app, then come back.</Text>
            )}
          </>
        ) : <GuideDownload />}
        {problem ? <Text style={[styles.small, { color: theme.dangerText }]}>{problem}</Text> : null}
      </View>
      <Text style={[small, styles.centered]}>
        The AI is Gemma, a free one made by Google. You get it from us, so Google doesn’t know you have it.
      </Text>
      <View style={styles.support}>
        <GuideButton label="Need help now? Get support" icon={LifeBuoy} onPress={() => router.push('/support')} wide />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: 'center', paddingVertical: 12, gap: 14 },
  icon: { width: 60, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 21, fontWeight: '700', textAlign: 'center' },
  detail: { fontSize: 15, lineHeight: 22, textAlign: 'center' },
  card: { alignSelf: 'stretch', borderRadius: 16, borderWidth: 1, padding: 16, gap: 10 },
  small: { fontSize: 12.5, lineHeight: 18 },
  centered: { textAlign: 'center' },
  support: { alignSelf: 'stretch' },
});
