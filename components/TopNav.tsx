import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import {
  ArrowLeft,
  Users,
  Fingerprint,
  SlidersHorizontal,
} from 'lucide-react-native';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { RewireMark } from '@/components/RewireMark';
import { getActiveDisguiseInfo } from '@/components/DisguiseSelector';
import { LockService } from '@/services/lock';
import { VaultService, VaultState } from '@/services/vault';

interface TopNavProps {
  title: string;
  subtitle?: string;
  showPulseDot?: boolean;
  leftType?: 'brand' | 'back' | 'back-text';
  rightType?: 'lock' | 'done' | 'none';
  onBackPress?: () => void;
}

export function TopNav({
  title,
  leftType = 'brand',
  rightType = 'lock',
  onBackPress,
}: TopNavProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { theme } = useResolveTheme();
  const [vaultState, setVaultState] = useState<VaultState | null>(null);

  useEffect(() => {
    const unsub = VaultService.subscribe((s) => setVaultState(s));
    return unsub;
  }, []);

  const isCommunity = pathname.includes('community');
  const isSettings = pathname.includes('settings');
  const disguise = getActiveDisguiseInfo(vaultState);
  const DisguiseIcon = disguise.Icon;
  const showDisguiseInApp = vaultState?.inAppDisguiseHeader === true;
  const displayBrandTitle =
    title === 'Rewire' && showDisguiseInApp && disguise.isCustomOrDisguised
      ? disguise.name
      : title;

  const handleBack = () => {
    VaultService.triggerLightHaptic();
    if (onBackPress) {
      onBackPress();
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/dashboard' as any);
    }
  };

  const handleBrandPress = () => {
    VaultService.triggerLightHaptic();
    // Return to main Dashboard if on a sub-screen; stay cleanly in place if already on Dashboard
    if (!pathname.includes('dashboard')) {
      router.replace('/(tabs)/dashboard' as any);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bgCanvas }]}>
      {/* Left */}
      <View style={styles.leftRow}>
        {leftType === 'brand' ? (
          <Pressable
            onPress={handleBrandPress}
            accessibilityRole="button"
            accessibilityLabel="Home"
            style={styles.brandTouch}
          >
            {showDisguiseInApp && disguise.isCustomOrDisguised ? (
              <View
                style={[
                  styles.disguiseBadgeIcon,
                  {
                    backgroundColor: Palette.primaryPurpleSoft,
                    borderColor: Palette.primaryPurpleBorder,
                  },
                ]}
              >
                <DisguiseIcon
                  size={16}
                  color={Palette.primaryPurple}
                  strokeWidth={2.2}
                />
              </View>
            ) : (
              <RewireMark size={28} />
            )}
            <Text
              style={[styles.brandTitle, { color: theme.textPrimary }]}
              numberOfLines={1}
            >
              {displayBrandTitle}
            </Text>
          </Pressable>
        ) : (
          <View style={styles.navBackRow}>
            <Pressable
              onPress={handleBack}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Back"
              style={[
                styles.iconTarget,
                {
                  backgroundColor: theme.bgSurface,
                  borderColor: theme.borderSubtle,
                },
              ]}
            >
              <ArrowLeft size={18} color={theme.textPrimary} strokeWidth={2} />
            </Pressable>
            <Text
              style={[styles.pageTitle, { color: theme.textPrimary }]}
              numberOfLines={1}
            >
              {title}
            </Text>
          </View>
        )}
      </View>

      {/* Right actions align to the same edge inset as the brand */}
      <View style={styles.rightRow}>
        {rightType === 'done' ? (
          <Pressable
            onPress={() => {
              VaultService.triggerLightHaptic();
              router.replace('/(tabs)/dashboard' as any);
            }}
            accessibilityRole="button"
            accessibilityLabel="Done"
            style={[
              styles.doneTarget,
              {
                backgroundColor: theme.bgSurface,
                borderColor: theme.borderSubtle,
              },
            ]}
          >
            <Text style={[styles.doneLabel, { color: theme.textPrimary }]}>
              Done
            </Text>
          </Pressable>
        ) : (
          <>
            {/* 1. Vault Lock Button (Vibrant Royal Purple Circle like Reference Screen 2) */}
            <Pressable
              onPress={() => {
                VaultService.triggerMediumHaptic();
                LockService.lock();
                router.replace('/');
              }}
              accessibilityRole="button"
              accessibilityLabel="Lock Vault"
              style={[
                styles.iconTarget,
                {
                  backgroundColor: Palette.primaryPurple,
                  borderColor: Palette.primaryPurple,
                },
              ]}
            >
              <Fingerprint size={17} color="#FFFFFF" strokeWidth={2.1} />
            </Pressable>

            {/* 2. Anonymous Circles Button */}
            {!isCommunity && (
              <Pressable
                onPress={() => {
                  VaultService.triggerLightHaptic();
                  router.push('/community' as any);
                }}
                accessibilityLabel="Anonymous Circles"
                style={[
                  styles.iconTarget,
                  {
                    backgroundColor: theme.bgSurface,
                    borderColor: theme.borderSubtle,
                  },
                ]}
              >
                <Users size={17} color={theme.textPrimary} strokeWidth={1.9} />
                <View style={styles.liveDot} />
              </Pressable>
            )}

            {/* 3. Settings Page Button */}
            {!isSettings && (
              <Pressable
                onPress={() => {
                  VaultService.triggerLightHaptic();
                  router.push('/settings' as any);
                }}
                accessibilityLabel="Settings"
                style={[
                  styles.iconTarget,
                  {
                    backgroundColor: theme.bgSurface,
                    borderColor: theme.borderSubtle,
                  },
                ]}
              >
                <SlidersHorizontal
                  size={17}
                  color={theme.textSecondary}
                  strokeWidth={1.9}
                />
              </Pressable>
            )}
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 20,
    paddingRight: 20,
    paddingTop: 6,
    paddingBottom: 10,
  },
  leftRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 8,
  },
  brandTouch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
    flexShrink: 1,
  },
  disguiseBadgeIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.5,
    flexShrink: 1,
  },
  navBackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  pageTitle: {
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: -0.4,
    flexShrink: 1,
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconTarget: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Palette.primaryPurple,
  },
  doneTarget: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneLabel: {
    fontSize: 13.5,
    fontWeight: '600',
  },
});

export default TopNav;
