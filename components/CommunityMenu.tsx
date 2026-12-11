import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { CommunityApi, CommunityTarget, REPORT_REASONS, ReportReason } from '@/services/communityApi';
import { Dialog } from '@/services/dialog';

export type MenuTarget = CommunityTarget & { handle: string; mine: boolean; /** Sent along with a report. */ details?: string };

interface Props {
  target: MenuTarget | null;
  onClose: () => void;
  /** Called once something the person asked for has gone through. */
  onDone: (target: MenuTarget, action: 'reported' | 'blocked' | 'deleted') => void;
  /** Extra choices at the top, such as a host's mute and remove. */
  extra?: { label: string; task: () => Promise<unknown> }[];
}

/** Report, block and delete. Shared by posts, comments, spaces and people in rooms. */
export function CommunityMenu({ target, onClose, onDone, extra = [] }: Props) {
  const { theme } = useResolveTheme();
  const insets = useSafeAreaInsets();
  const [reporting, setReporting] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setReporting(false);
    setBusy(false);
  }, [target]);

  if (!target) return null;

  const run = async (action: 'reported' | 'blocked' | 'deleted', task: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await task();
      onDone(target, action);
      onClose();
      if (action === 'reported') Dialog.alert(
        'Thank you',
        `We will review this within 24 hours.${target.type === 'participant' ? '' : ' You won’t see it again.'}`,
      );
    } catch (error) {
      setBusy(false);
      Dialog.alert('That did not go through', error instanceof Error ? error.message : 'Please try again.');
    }
  };

  const runExtra = async (task: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await task();
      onClose();
    } catch (error) {
      setBusy(false);
      Dialog.alert('That did not go through', error instanceof Error ? error.message : 'Please try again.');
    }
  };

  const report = (reason: ReportReason) => run('reported', () => CommunityApi.report(target, reason, target.details));
  const confirmBlock = () => Dialog.alert(
    `Block ${target.handle}?`,
    'You won’t see each other’s posts, comments or spaces. They are not told.',
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Block', style: 'destructive', onPress: () => void run('blocked', () => CommunityApi.block(target)) },
    ]
  );
  const confirmDelete = () => Dialog.alert(
    target.type === 'space' ? 'Close this space?' : `Delete this ${target.type}?`,
    target.type === 'space' ? 'Everyone will be disconnected.' : 'It will be removed for everyone.',
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: target.type === 'space' ? 'Close space' : 'Delete',
        style: 'destructive',
        onPress: () => void run('deleted', () => CommunityApi.deleteMine(target)),
      },
    ]
  );

  const choices: { label: string; danger?: boolean; onPress: () => void }[] = reporting
    ? REPORT_REASONS.map(({ id, label }) => ({ label, onPress: () => void report(id) }))
    : [
        ...extra.map(({ label, task }) => ({ label, onPress: () => void runExtra(task) })),
        ...(target.mine
          ? [{ label: target.type === 'space' ? 'Close space' : `Delete ${target.type}`, danger: true, onPress: confirmDelete }]
          : [
              { label: 'Report', onPress: () => setReporting(true) },
              { label: `Block ${target.handle}`, danger: true, onPress: confirmBlock },
            ]),
      ];

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable accessibilityLabel="Close menu" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.sheet, { backgroundColor: theme.bgCanvas, paddingBottom: insets.bottom + 12 }]}>
          {reporting && <Text style={[styles.title, { color: theme.textPrimary }]}>What’s wrong with this?</Text>}
          {busy ? (
            <ActivityIndicator style={styles.busy} color={Palette.primaryPurple} />
          ) : (
            <ScrollView bounces={false}>
              {choices.map((choice) => (
                <Pressable
                  key={choice.label}
                  accessibilityRole="button"
                  onPress={choice.onPress}
                  style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.bgSurfaceRaised }]}
                >
                  <Text style={[styles.rowText, { color: choice.danger ? Palette.accentDanger : theme.textPrimary }]}>
                    {choice.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}
          <Pressable accessibilityRole="button" onPress={onClose} style={[styles.row, styles.cancel, { borderTopColor: theme.borderSubtle }]}>
            <Text style={[styles.rowText, { color: theme.textSecondary }]}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: Palette.overlayScrim },
  sheet: { maxHeight: '80%', borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingTop: 12, paddingHorizontal: 12 },
  title: { fontSize: 17, fontWeight: '700', paddingHorizontal: 12, paddingVertical: 8 },
  row: { minHeight: 52, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 12 },
  rowText: { fontSize: 16, fontWeight: '600' },
  cancel: { borderTopWidth: StyleSheet.hairlineWidth, borderRadius: 0, marginTop: 4 },
  busy: { minHeight: 104 },
});
