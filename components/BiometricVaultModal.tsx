import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Pressable,
  Modal,
  StyleSheet,
} from 'react-native';
import {
  Fingerprint,
  ScanFace,
  ShieldCheck,
  Lock,
  Calculator,
  FileText,
  Check,
} from 'lucide-react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  withSpring,
  Easing,
  FadeIn,
  FadeInDown,
} from 'react-native-reanimated';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { VaultService, VaultState } from '@/services/vault';

export function BiometricVaultModal() {
  const { theme } = useResolveTheme();
  const [visible, setVisible] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [vaultState, setVaultState] = useState<VaultState | null>(null);
  const [biometricLabel, setBiometricLabel] = useState<string>('Face ID & Touch ID');

  const pulseScale = useSharedValue(1);
  const pulseOpacity = useSharedValue(0.35);
  const btnScale = useSharedValue(1);

  useEffect(() => {
    const unsubModal = VaultService.onLockModalChange((open) => {
      if (open) {
        setScanning(false);
        setUnlocked(false);
      }
      setVisible(open);
    });
    const unsubState = VaultService.subscribe((s) => {
      setVaultState(s);
    });
    VaultService.getBiometricSupport().then((info) => {
      setBiometricLabel(
        info.biometricType === 'Face ID'
          ? 'Face ID · Fingerprint'
          : info.biometricType
      );
    });

    pulseScale.value = withRepeat(
      withSequence(
        withTiming(1.18, { duration: 1300, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
    pulseOpacity.value = withRepeat(
      withSequence(
        withTiming(0.55, { duration: 1300, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.15, { duration: 1300, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );

    return () => {
      unsubModal();
      unsubState();
    };
  }, []);

  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
    opacity: pulseOpacity.value,
  }));

  const scannerBtnStyle = useAnimatedStyle(() => ({
    transform: [{ scale: btnScale.value }],
  }));

  const handleUnlock = async () => {
    if (scanning) return;
    setScanning(true);
    btnScale.value = withSpring(0.92, { damping: 14, stiffness: 260 });
    await VaultService.triggerMediumHaptic();

    const ok = await VaultService.authenticateBiometrics(
      'Unlock Rewire On-Device Vault'
    );

    setTimeout(async () => {
      if (ok) {
        setScanning(false);
        setUnlocked(true);
        btnScale.value = withSpring(1.06, { damping: 12, stiffness: 240 });
        await VaultService.triggerSuccessHaptic();
        setTimeout(() => {
          btnScale.value = withSpring(1);
          setVisible(false);
        }, 420);
      } else {
        setScanning(false);
        btnScale.value = withSpring(1);
      }
    }, 450);
  };

  const selectDecoy = async (decoy: 'Rewire' | 'Calculator' | 'Notes') => {
    await VaultService.triggerLightHaptic();
    await VaultService.saveState({ decoyIcon: decoy });
  };

  const toggleBiometricSetting = async () => {
    await VaultService.triggerLightHaptic();
    await VaultService.saveState({
      biometricsEnabled: !(vaultState?.biometricsEnabled ?? true),
    });
  };

  if (!visible) return null;

  const activeDecoy = vaultState?.decoyIcon ?? 'Rewire';
  const bioEnabled = vaultState?.biometricsEnabled ?? true;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleUnlock}
    >
      <View
        style={[
          styles.backdrop,
          { backgroundColor: Palette.vaultOverlay },
        ]}
      >
        <Animated.View
          entering={FadeInDown.duration(280)}
          style={styles.contentWrap}
        >
          {/* Top Security Badge */}
          <View
            style={[
              styles.securityPill,
              {
                backgroundColor: Palette.primaryPurpleSoft,
                borderColor: Palette.primaryPurpleBorder,
              },
            ]}
          >
            <Lock size={13} color={Palette.primaryPurple} strokeWidth={2.3} />
            <Text style={[styles.securityPillText, { color: Palette.primaryPurple }]}>
              Encrypted On-Device Vault Locked
            </Text>
          </View>

          {/* Open-Canvas Biometric Scanner Stage */}
          <View style={styles.scannerStage}>
            <View style={styles.scannerRingWrap}>
              <Animated.View
                style={[
                  styles.scannerHalo,
                  {
                    borderColor: unlocked
                      ? Palette.primaryPurple
                      : scanning
                        ? Palette.accentGold
                        : Palette.primaryPurple,
                  },
                  haloStyle,
                ]}
              />

              <Pressable onPress={handleUnlock}>
                <Animated.View
                  style={[
                    styles.scannerCircle,
                    {
                      backgroundColor: unlocked
                        ? Palette.primaryPurple
                        : theme.bgSurface,
                      borderColor: unlocked
                        ? Palette.primaryPurple
                        : scanning
                          ? Palette.accentGold
                          : Palette.primaryPurple,
                    },
                    scannerBtnStyle,
                  ]}
                >
                  {unlocked ? (
                    <Check size={36} color="#09090B" strokeWidth={3} />
                  ) : (
                    <Fingerprint
                      size={38}
                      color={
                        scanning ? Palette.accentGold : Palette.primaryPurple
                      }
                      strokeWidth={1.9}
                    />
                  )}
                </Animated.View>
              </Pressable>
            </View>

            <Animated.View
              key={unlocked ? 'unlocked' : scanning ? 'scanning' : 'ready'}
              entering={FadeIn.duration(180)}
              style={styles.scannerCopy}
            >
              <Text style={[styles.scannerTitle, { color: theme.textPrimary }]}>
                {unlocked
                  ? 'Vault Unlocked'
                  : scanning
                    ? 'Verifying Biometric ID...'
                    : 'Tap Fingerprint or Face ID'}
              </Text>
              <Text
                style={[styles.scannerSub, { color: theme.textSecondary }]}
              >
                {unlocked
                  ? 'Local keychain verified'
                  : scanning
                    ? 'Checking secure hardware enclave'
                    : `${biometricLabel} protects your streak & reflections`}
              </Text>
            </Animated.View>

            {/* Dual Face ID + Fingerprint Action Button */}
            <Pressable
              onPress={handleUnlock}
              style={[
                styles.faceIdBtn,
                {
                  backgroundColor: theme.textPrimary,
                },
              ]}
            >
              <ScanFace size={18} color={theme.textInverse} strokeWidth={2.2} />
              <Text style={[styles.faceIdBtnText, { color: theme.textInverse }]}>
                {scanning
                  ? 'Scanning...'
                  : unlocked
                    ? 'Unlocked'
                    : 'Unlock with Face ID / Touch ID'}
              </Text>
            </Pressable>
          </View>

          {/* Privacy & Stealth Disguise Controls */}
          <View
            style={[
              styles.settingsCard,
              {
                backgroundColor: theme.bgSurface,
                borderColor: theme.borderSubtle,
              },
            ]}
          >
            {/* Biometric Lock Toggle Row */}
            <Pressable
              onPress={toggleBiometricSetting}
              style={[
                styles.settingRow,
                {
                  borderBottomWidth: 1,
                  borderBottomColor: theme.borderSubtle,
                },
              ]}
            >
              <View style={styles.settingLeft}>
                <ShieldCheck
                  size={18}
                  color={Palette.primaryPurple}
                  strokeWidth={2}
                />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text
                    style={[styles.settingTitle, { color: theme.textPrimary }]}
                  >
                    Require Biometric Unlock
                  </Text>
                  <Text
                    style={[styles.settingSub, { color: theme.textSecondary }]}
                  >
                    Lock journal and streak data behind Face ID / Fingerprint
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.checkBadge,
                  {
                    backgroundColor: bioEnabled
                      ? Palette.primaryPurple
                      : 'transparent',
                    borderColor: bioEnabled
                      ? Palette.primaryPurple
                      : theme.borderStrong,
                  },
                ]}
              >
                {bioEnabled && (
                  <Check size={12} color="#09090B" strokeWidth={2.8} />
                )}
              </View>
            </Pressable>

            {/* Discreet App Disguise Selector */}
            <View style={styles.decoyBlock}>
              <Text style={[styles.decoyHeader, { color: theme.textSecondary }]}>
                Discreet home screen disguise
              </Text>
              <View style={styles.decoyRow}>
                {(
                  [
                    { id: 'Calculator', label: 'Calculator', Icon: Calculator },
                    { id: 'Notes', label: 'Daily Notes', Icon: FileText },
                    { id: 'Rewire', label: 'Rewire', Icon: ShieldCheck },
                  ] as const
                ).map((item) => {
                  const active = activeDecoy === item.id;
                  const IconComp = item.Icon;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => selectDecoy(item.id)}
                      style={[
                        styles.decoyChip,
                        {
                          backgroundColor: active
                            ? Palette.primaryPurpleSoft
                            : theme.bgSurfaceRaised,
                          borderColor: active
                            ? Palette.primaryPurple
                            : theme.borderSubtle,
                        },
                      ]}
                    >
                      <IconComp
                        size={16}
                        color={
                          active ? Palette.primaryPurple : theme.textSecondary
                        }
                        strokeWidth={2}
                      />
                      <Text
                        style={[
                          styles.decoyChipLabel,
                          {
                            color: active
                              ? Palette.primaryPurple
                              : theme.textSecondary,
                          },
                        ]}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  contentWrap: {
    alignItems: 'center',
    gap: 24,
  },
  securityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
  securityPillText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  scannerStage: {
    alignItems: 'center',
    gap: 18,
    width: '100%',
  },
  scannerRingWrap: {
    width: 116,
    height: 116,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scannerHalo: {
    position: 'absolute',
    width: 108,
    height: 108,
    borderRadius: 54,
    borderWidth: 1.5,
  },
  scannerCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scannerCopy: {
    alignItems: 'center',
    gap: 4,
  },
  scannerTitle: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  scannerSub: {
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 19,
  },
  faceIdBtn: {
    width: '100%',
    height: 50,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    marginTop: 4,
  },
  faceIdBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  settingsCard: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 15,
  },
  settingLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  settingTitle: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  settingSub: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  checkBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  decoyBlock: {
    padding: 16,
    gap: 10,
  },
  decoyHeader: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  decoyRow: {
    flexDirection: 'row',
    gap: 8,
  },
  decoyChip: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    gap: 5,
  },
  decoyChipLabel: {
    fontSize: 11.5,
    fontWeight: '600',
  },
});

export default BiometricVaultModal;

