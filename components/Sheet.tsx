import React from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Palette, useResolveTheme } from '@/constants/Theme';

/** A panel that slides up from the bottom, for short forms. */
export function Sheet({
  visible,
  title,
  description,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const { theme } = useResolveTheme();
  const insets = useSafeAreaInsets();
  if (!visible) return null;
  return (
    <Modal visible transparent statusBarTranslucent animationType="none" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
        <Animated.View entering={FadeIn.duration(160)} style={[StyleSheet.absoluteFill, styles.scrim]}>
          <Pressable accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>
        <Animated.View
          entering={SlideInDown.duration(260)}
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: theme.bgCanvas, paddingBottom: insets.bottom + 16 }]}
        >
          <View style={[styles.handle, { backgroundColor: theme.borderStrong }]} />
          <ScrollView bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <Text accessibilityRole="header" style={[styles.title, { color: theme.textPrimary }]}>{title}</Text>
            {description ? <Text style={[styles.description, { color: theme.textSecondary }]}>{description}</Text> : null}
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, justifyContent: 'flex-end' },
  scrim: { backgroundColor: Palette.overlayScrim },
  sheet: { maxHeight: '90%', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 10 },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, opacity: 0.5, marginBottom: 6 },
  content: { paddingHorizontal: 22, paddingTop: 12, gap: 14 },
  title: { fontSize: 21, fontWeight: '700', letterSpacing: -0.4 },
  description: { fontSize: 15, lineHeight: 21, marginTop: -6 },
});
