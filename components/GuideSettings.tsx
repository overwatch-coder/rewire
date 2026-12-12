import React from 'react';
import { Platform, StyleSheet, Switch, Text, View } from 'react-native';
import { Download, Trash2 } from '@/components/icons';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { GuideButton, GuideDownload, useModel } from '@/components/GuideDownload';
import { currentEngine, systemModelName, systemModelStatus, unloadModel } from '@/services/guide/engine';
import { deleteModel, downloadModel, MODEL_SIZE } from '@/services/guide/model';
import { VaultService, type VaultState } from '@/services/vault';
import { Dialog } from '@/services/dialog';

/** The AI guide: on or off, and its download. */
export function GuideSettings({ vaultState }: { vaultState: VaultState | null }) {
  const { theme } = useResolveTheme();
  const model = useModel();
  const apple = systemModelStatus();

  const askToDownload = () => {
    Dialog.alert(
      `Download the AI guide (${MODEL_SIZE})?`,
      `It runs on your phone, and nothing you write is sent to anyone.\n\nUse Wi-Fi if you can. It is Gemma, a free AI made by Google. It comes from us, so Google doesn’t know you have it.`,
      [
        { text: 'Not now', style: 'cancel' },
        { text: 'Download', onPress: () => void downloadModel() },
      ]
    );
  };

  const askToDelete = () => {
    Dialog.alert('Delete the AI guide from this phone?', 'Reflect will ask you to download it again before you can use it. What you wrote stays on this phone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void unloadModel().then(deleteModel) },
    ]);
  };

  const details = (title: string, detail: string, button?: React.ReactNode) => (
    <>
      <Text style={[styles.title, { color: theme.textPrimary }]}>{title}</Text>
      <Text style={[styles.detail, { color: theme.textSecondary }]}>{detail}</Text>
      {model.problem && button ? <Text style={[styles.detail, { color: theme.dangerText }]}>{model.problem}</Text> : null}
      {button}
    </>
  );

  const engine = () => {
    const name = systemModelName();
    const phone = Platform.OS === 'ios' ? 'iPhone' : 'phone';
    if (apple === 'available') return details(`Using ${name}`, `Built into this ${phone} and running on it. Nothing to download.`);
    if (apple === 'preparing') return details(`${name} is getting ready`, `Your ${phone} is still downloading it. Until then, Reflect can save what you write but cannot reply.`);
    switch (model.status) {
      case 'ready':
        return details('The AI guide is downloaded', `It is Gemma, made by Google, and it uses ${MODEL_SIZE} of space.`, <GuideButton label="Delete" icon={Trash2} onPress={askToDelete} />);
      case 'none':
        return details(
          apple === 'off' ? `Turn on ${name}, or download the AI guide` : 'Download the AI guide to use Reflect',
          apple === 'off'
            ? `Your iPhone can do this by itself: turn on ${name} in the Settings app. Or download a free AI guide (${MODEL_SIZE}).`
            : `It is free (${MODEL_SIZE}), and answers what you write even with no internet.`,
          <GuideButton label="Download" icon={Download} onPress={askToDownload} />
        );
      case 'unsupported':
        return apple === 'off'
          ? details(`Turn on ${name}`, `Your iPhone can do this by itself: turn on ${name} in the Settings app. Until then, Reflect can save what you write but cannot reply.`)
          : details('Reflect cannot reply on this phone', 'The AI needs a phone with more memory than this one. What you write is still saved in your journal.');
      default:
        return (
          <>
            <GuideDownload />
            {model.problem ? <Text style={[styles.detail, { color: theme.dangerText }]}>{model.problem}</Text> : null}
          </>
        );
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}>
      <View style={styles.row}>
        <View style={styles.copy}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>AI replies in Reflect</Text>
          <Text style={[styles.detail, { color: theme.textSecondary }]}>
            The AI runs on this phone. What you write never leaves it. It can be wrong, and it is not a therapist.
          </Text>
        </View>
        {currentEngine() && (
          <Switch
            value={vaultState?.aiGuide ?? true}
            onValueChange={(aiGuide) => {
              VaultService.saveState({ aiGuide }).catch(() => {});
            }}
            trackColor={{ false: theme.borderStrong, true: Palette.primaryPurple }}
            thumbColor="#FFFFFF"
            accessibilityLabel="AI replies in Reflect"
          />
        )}
      </View>
      <View style={[styles.status, { borderTopColor: theme.borderSubtle }]}>{engine()}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  copy: { flex: 1, gap: 4 },
  status: { borderTopWidth: 1, padding: 16, gap: 8 },
  title: { fontSize: 15, fontWeight: '600' },
  detail: { fontSize: 13, lineHeight: 18 },
});
