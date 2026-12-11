import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Delete } from 'lucide-react-native';
import { Palette, useResolveTheme } from '@/constants/Theme';

const ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
];
const LENGTH = 4;

interface Props {
  entered: number;
  keySize: number;
  failed?: boolean;
  disabled?: boolean;
  onDigit: (digit: string) => void;
  onDelete: () => void;
  onClear: () => void;
}

export function PinPad({ entered, keySize, failed = false, disabled = false, onDigit, onDelete, onClear }: Props) {
  const { theme } = useResolveTheme();
  const shake = useSharedValue(0);

  useEffect(() => {
    if (!failed) return;
    shake.value = withSequence(
      withTiming(-9, { duration: 50 }),
      withTiming(8, { duration: 70 }),
      withTiming(-5, { duration: 70 }),
      withTiming(0, { duration: 60 })
    );
  }, [failed, shake]);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  const color = failed ? Palette.accentDanger : Palette.primaryPurple;
  const keyShape = { width: keySize, height: keySize, borderRadius: keySize / 2 };

  const renderDigit = (digit: string) => (
    <Pressable
      key={digit}
      accessibilityRole="button"
      accessibilityLabel={digit}
      disabled={disabled}
      onPress={() => onDigit(digit)}
      style={({ pressed }) => [
        styles.key,
        keyShape,
        { backgroundColor: pressed ? theme.bgSurfaceElevated : theme.bgSurfaceSoft },
      ]}
    >
      <Text maxFontSizeMultiplier={1.3} style={[styles.digit, { color: theme.textPrimary }]}>{digit}</Text>
    </Pressable>
  );

  return (
    <View style={[styles.pad, { opacity: disabled ? 0.35 : 1 }]}>
      <Animated.View
        accessible
        accessibilityLabel={`${entered} of ${LENGTH} digits entered`}
        style={[styles.dots, shakeStyle]}
      >
        {Array.from({ length: LENGTH }, (_, i) => (
          <View
            key={i}
            style={[
              styles.dot,
              entered > i
                ? { backgroundColor: color, borderColor: color }
                : { borderColor: theme.textSecondary },
            ]}
          />
        ))}
      </Animated.View>

      <View style={styles.keys}>
        {ROWS.map((row) => (
          <View key={row[0]} style={styles.row}>{row.map(renderDigit)}</View>
        ))}
        <View style={styles.row}>
          <View style={keyShape} />
          {renderDigit('0')}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Delete"
            accessibilityHint="Press and hold to clear all digits"
            disabled={disabled || entered === 0}
            onPress={onDelete}
            onLongPress={onClear}
            style={({ pressed }) => [styles.key, keyShape, { opacity: pressed ? 0.5 : 1 }]}
          >
            <Delete size={26} color={entered === 0 ? theme.textMuted : theme.textPrimary} strokeWidth={1.9} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: {
    alignItems: 'center',
    gap: 30,
  },
  dots: {
    flexDirection: 'row',
    gap: 22,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.5,
  },
  keys: {
    gap: 14,
  },
  row: {
    flexDirection: 'row',
    gap: 24,
  },
  key: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  digit: {
    fontSize: 27,
    fontWeight: '500',
  },
});
