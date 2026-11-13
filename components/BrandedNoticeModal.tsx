import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Palette, useResolveTheme } from '@/constants/Theme';

export interface BrandedNotice {
  title: string;
  message: string;
  buttonLabel?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm?: () => void | Promise<void>;
}

export function BrandedNoticeModal({
  notice,
  onDismiss,
}: {
  notice: BrandedNotice | null;
  onDismiss: () => void;
}) {
  const { theme } = useResolveTheme();

  return (
    <Modal
      visible={notice != null}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDismiss}
    >
      <View style={styles.scrim}>
        <View
          accessibilityViewIsModal
          style={[styles.dialog, { backgroundColor: theme.bgSurface }]}
        >
          <Text style={[styles.title, { color: theme.textPrimary }]}>
            {notice?.title}
          </Text>
          <Text style={[styles.message, { color: theme.textSecondary }]}>
            {notice?.message}
          </Text>
          {notice?.confirmLabel && notice.onConfirm ? (
            <View style={styles.actions}>
              <Pressable accessibilityRole="button" onPress={onDismiss} style={({ pressed }) => [styles.cancelButton, { opacity: pressed ? 0.7 : 1 }]}>
                <Text style={[styles.cancelLabel, { color: theme.textSecondary }]}>{notice.cancelLabel ?? 'Cancel'}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  const confirm = notice.onConfirm;
                  onDismiss();
                  void confirm?.();
                }}
                style={({ pressed }) => [
                  styles.button,
                  styles.confirmButton,
                  { backgroundColor: pressed ? Palette.primaryPurpleBorder : Palette.primaryPurple },
                ]}
              >
                <Text style={styles.buttonLabel}>{notice.confirmLabel}</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={onDismiss}
              style={({ pressed }) => [
                styles.button,
                { backgroundColor: pressed ? Palette.primaryPurpleBorder : Palette.primaryPurple },
              ]}
            >
              <Text style={styles.buttonLabel}>{notice?.buttonLabel ?? 'Got it'}</Text>
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
  },
  dialog: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 380,
    padding: 22,
    borderRadius: 16,
    gap: 12,
  },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  message: { fontSize: 15, lineHeight: 22 },
  button: {
    minHeight: 48,
    marginTop: 4,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  cancelButton: { flex: 1, minHeight: 48, paddingHorizontal: 14, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cancelLabel: { fontSize: 14, fontWeight: '600' },
  confirmButton: { flex: 1, marginTop: 0 },
  buttonLabel: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
