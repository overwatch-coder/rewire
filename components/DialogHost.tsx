import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { Dialog, type DialogButton, type DialogRequest } from '@/services/dialog';

/** Shows the dialogs asked for with Dialog.alert. Mounted once, at the root. */
export function DialogHost() {
  const { theme } = useResolveTheme();
  const [dialog, setDialog] = useState<DialogRequest | null>(null);
  useEffect(() => Dialog.subscribe(setDialog), []);

  if (!dialog) return null;

  const cancel = dialog.buttons.filter((button) => button.style === 'cancel');
  const actions = dialog.buttons.filter((button) => button.style !== 'cancel');
  // One action stands out. Several are equal choices.
  const single = actions.length === 1;
  const side = single && cancel.length === 1 && [...cancel, ...actions].every(({ text }) => text.length <= 16);
  const dismiss = () => {
    if (dialog.cancelable) Dialog.close(dialog.id);
  };

  const button = (item: DialogButton, kind: 'filled' | 'plain' | 'quiet') => {
    const danger = item.style === 'destructive';
    const fill = kind === 'filled' ? (danger ? Palette.accentDanger : Palette.primaryPurple) : kind === 'plain' ? theme.bgSurfaceRaised : 'transparent';
    const color = kind === 'filled' ? '#FFFFFF' : danger ? theme.dangerText : kind === 'plain' ? theme.textPrimary : theme.textSecondary;
    return (
      <Pressable
        key={item.text}
        accessibilityRole="button"
        onPress={() => Dialog.close(dialog.id, item)}
        style={({ pressed }) => [styles.button, side && styles.half, kind === 'quiet' && styles.quiet, { backgroundColor: fill, opacity: pressed ? 0.75 : 1 }]}
      >
        <Text style={[styles.buttonText, { color }]}>{item.text}</Text>
      </Pressable>
    );
  };

  const kind = single ? 'filled' : 'plain';
  return (
    <Modal visible transparent statusBarTranslucent animationType="none" onRequestClose={dismiss}>
      <Animated.View entering={FadeIn.duration(150)} style={styles.scrim}>
        <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={dismiss} />
        <Animated.View
          key={dialog.id}
          entering={ZoomIn.duration(180).withInitialValues({ transform: [{ scale: 0.94 }] })}
          accessibilityViewIsModal
          style={[styles.card, { backgroundColor: theme.bgSurface, borderColor: theme.borderSubtle }]}
        >
          <Text accessibilityRole="header" style={[styles.title, { color: theme.textPrimary }]}>{dialog.title}</Text>
          {dialog.message ? <Text style={[styles.message, { color: theme.textSecondary }]}>{dialog.message}</Text> : null}
          <View style={[styles.buttons, side && styles.row]}>
            {side
              ? [...cancel.map((item) => button(item, 'plain')), ...actions.map((item) => button(item, 'filled'))]
              : [...actions.map((item) => button(item, kind)), ...cancel.map((item) => button(item, 'quiet'))]}
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'center', paddingHorizontal: 24, backgroundColor: Palette.overlayScrim },
  card: { alignSelf: 'center', width: '100%', maxWidth: 400, borderRadius: 20, borderWidth: 1, padding: 22, gap: 10 },
  title: { fontSize: 19, lineHeight: 25, fontWeight: '700', letterSpacing: -0.3 },
  message: { fontSize: 15, lineHeight: 22 },
  buttons: { gap: 8, marginTop: 10 },
  row: { flexDirection: 'row' },
  half: { flex: 1 },
  button: { minHeight: 48, borderRadius: 13, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  // A text-only button needs no extra space under it.
  quiet: { minHeight: 44, marginBottom: -10 },
  buttonText: { fontSize: 15.5, fontWeight: '700', textAlign: 'center' },
});
