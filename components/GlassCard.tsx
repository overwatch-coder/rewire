import React from 'react';
import { View, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { useResolveTheme } from '@/constants/Theme';

interface GlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  borderRadius?: number;
}

/**
 * Shared, quiet surface used for grouped content. The historical export name
 * remains to avoid churn in screen imports; the component intentionally uses
 * a single solid surface instead of blur, nested borders, and shadows.
 */
export function GlassCard({
  children,
  style,
  contentStyle,
  borderRadius = 16,
}: GlassCardProps) {
  const { theme } = useResolveTheme();
  const radius = Math.min(borderRadius, 16);

  return (
    <View
      style={[
        styles.surface,
        { backgroundColor: theme.bgSurface, borderRadius: radius },
        style,
        contentStyle,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  surface: {
    width: '100%',
    overflow: 'hidden',
  },
});

export default GlassCard;
