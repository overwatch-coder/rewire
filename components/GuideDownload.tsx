import React, { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { Download, Pause, Trash2 } from '@/components/icons';
import { useKeepAwake } from 'expo-keep-awake';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { deleteModel, downloadModel, modelState, pauseDownload, subscribeModel } from '@/services/guide/model';
import { onSystemModelChange, prepareSystemModel } from '@/services/guide/engine';
import { VaultService } from '@/services/vault';

/** The AI download, kept up to date. Also looks again after a visit to the phone's settings. */
export function useModel() {
  const [model, setModel] = useState(modelState);
  const [, lookAgain] = useState(0);
  useEffect(() => subscribeModel(setModel), []);
  // The AI built into the phone can become ready on its own, so look again when it does.
  useEffect(() => {
    prepareSystemModel();
    return onSystemModelChange(() => lookAgain((count) => count + 1));
  }, []);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') lookAgain((count) => count + 1);
    });
    return () => subscription.remove();
  }, []);
  return model;
}

export function GuideButton({ label, icon: Icon, onPress, main, wide }: {
  label: string;
  icon: typeof Download;
  onPress: () => void;
  main?: boolean;
  wide?: boolean;
}) {
  const { theme } = useResolveTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        void VaultService.triggerLightHaptic();
        onPress();
      }}
      style={[styles.button, wide && styles.wide, main
        ? { backgroundColor: Palette.primaryPurple, borderColor: Palette.primaryPurple }
        : { backgroundColor: theme.bgSurfaceRaised, borderColor: theme.borderSubtle }]}
    >
      <Icon size={16} color={main ? '#FFFFFF' : theme.textPrimary} strokeWidth={2.2} />
      <Text style={[styles.buttonText, { color: main ? '#FFFFFF' : theme.textPrimary }]}>{label}</Text>
    </Pressable>
  );
}

/** A phone that goes to sleep stops the download. */
function KeepAwake() {
  useKeepAwake();
  return null;
}

/** How a download that was started is going, and what can be done about it. */
export function GuideDownload() {
  const { theme } = useResolveTheme();
  const { status, progress } = useModel();
  if (status !== 'downloading' && status !== 'paused' && status !== 'checking') return null;
  const percent = Math.floor(progress * 100);
  const [title, detail] = {
    downloading: [`Downloading · ${percent}%`, 'Keep Rewire open. You can use the rest of the app while you wait.'],
    paused: [`Download paused · ${percent}%`, 'It will carry on from here.'],
    checking: ['Checking the download', 'Almost done. This takes a moment.'],
  }[status];
  return (
    <>
      {status !== 'paused' && <KeepAwake />}
      <Text style={[styles.title, { color: theme.textPrimary }]}>{title}</Text>
      <Text style={[styles.detail, { color: theme.textSecondary }]}>{detail}</Text>
      {status !== 'checking' && (
        <View
          accessibilityRole="progressbar"
          accessibilityLabel="AI guide download"
          accessibilityValue={{ min: 0, max: 100, now: percent }}
          style={[styles.track, { backgroundColor: theme.bgSurfaceRaised }]}
        >
          <View style={[styles.fill, { width: `${percent}%` }]} />
        </View>
      )}
      {status === 'downloading' && <GuideButton label="Pause" icon={Pause} onPress={pauseDownload} />}
      {status === 'paused' && (
        <View style={styles.buttons}>
          <GuideButton label="Continue" icon={Download} onPress={() => void downloadModel()} main />
          <GuideButton label="Cancel" icon={Trash2} onPress={deleteModel} />
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 15, fontWeight: '600' },
  detail: { fontSize: 13, lineHeight: 18 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden', marginVertical: 4 },
  fill: { height: '100%', backgroundColor: Palette.primaryPurple },
  buttons: { flexDirection: 'row', gap: 8 },
  button: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    gap: 8,
  },
  wide: { alignSelf: 'stretch', minHeight: 50 },
  buttonText: { fontSize: 14, fontWeight: '600' },
});
