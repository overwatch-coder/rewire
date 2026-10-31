import React from 'react';
import { View, StyleSheet, ViewStyle, StyleProp, Platform } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useResolveTheme } from '@/constants/Theme';

interface GlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  intensity?: number;
  borderRadius?: number;
  glowColor?: string; // Kept for backwards-compatibility but rendered clean and subtle
  glowOpacity?: number;
  showSheen?: boolean;
}

export function GlassCard({
  children,
  style,
  contentStyle,
  intensity = 40,
  borderRadius = 20,
  showSheen = false,
}: GlassCardProps) {
  const { isDark } = useResolveTheme();

  return (
    <View
      style={[
        styles.outerContainer,
        {
          borderRadius,
          shadowOpacity: isDark ? 0.3 : 0.05,
        },
        style,
      ]}
    >
      <View
        style={[
          styles.clippingMask,
          {
            borderRadius,
            backgroundColor: isDark
              ? 'rgba(22, 22, 30, 0.85)'
              : 'rgba(255, 255, 255, 0.88)',
          },
        ]}
      >
        {/* Native iOS Frosted BlurView */}
        <BlurView
          intensity={Platform.OS === 'ios' ? intensity : 25}
          tint={isDark ? 'dark' : 'light'}
          style={StyleSheet.absoluteFill}
        />

        {/* Ultra-subtle specular sheen (optional, non-gradient look) */}
        {showSheen && (
          <LinearGradient
            colors={
              isDark
                ? ['rgba(255, 255, 255, 0.05)', 'transparent']
                : ['rgba(255, 255, 255, 0.35)', 'transparent']
            }
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 0.3 }}
            pointerEvents="none"
            style={styles.sheenOverlay}
          />
        )}

        {/* Child Content */}
        <View style={[styles.contentWrap, contentStyle]}>{children}</View>

        {/* Single Razor-Thin Hairline Bevel Rim (No thick ridiculous borders) */}
        <View
          pointerEvents="none"
          style={[
            styles.specularBorder,
            {
              borderRadius,
              borderColor: isDark
                ? 'rgba(255, 255, 255, 0.10)'
                : 'rgba(0, 0, 0, 0.06)',
              borderTopColor: isDark
                ? 'rgba(255, 255, 255, 0.20)'
                : 'rgba(255, 255, 255, 0.95)',
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    position: 'relative',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 10,
    elevation: 2,
  },
  clippingMask: {
    overflow: 'hidden',
    position: 'relative',
  },
  sheenOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '35%',
  },
  contentWrap: {
    position: 'relative',
    zIndex: 2,
  },
  specularBorder: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: StyleSheet.hairlineWidth,
    zIndex: 3,
  },
});

export default GlassCard;
