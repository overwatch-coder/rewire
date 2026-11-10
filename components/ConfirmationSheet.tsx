import React from 'react';
import { View, Text, Pressable, Modal, StyleSheet } from 'react-native';
import Svg, { Path, Circle } from 'react-native-svg';
import { Palette, useResolveTheme } from '@/constants/Theme';
import { VaultService } from '@/services/vault';

interface ConfirmationSheetProps {
  visible: boolean;
  title: string;
  subtitle: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  onPrimaryPress: () => void;
  onSecondaryPress: () => void;
}

/**
 * Bottom Sheet Confirmation Modal modeled after Reference Screen 4 ("Order confirmed"):
 * - Scalloped green check badge (#22C55E) with subtle sparkle accents
 * - Bold centered title + muted subtitle
 * - Full-width Royal Purple (#7C5CFC) primary button with white text
 * - Clean "Back to Home" text button underneath
 */
export function ConfirmationSheet({
  visible,
  title,
  subtitle,
  primaryLabel = 'See Details',
  secondaryLabel = 'Back to Home',
  onPrimaryPress,
  onSecondaryPress,
}: ConfirmationSheetProps) {
  const { theme } = useResolveTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onSecondaryPress}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.dismissArea} onPress={onSecondaryPress} />

        <View
          style={[
            styles.sheetCard,
            {
              backgroundColor: theme.bgCanvas,
              borderColor: theme.borderSubtle,
            },
          ]}
        >
          {/* Scalloped Green Check Badge (Reference Screen 4) */}
          <View style={styles.badgeWrap}>
            <Svg width={86} height={86} viewBox="0 0 86 86" fill="none">
              {/* Subtle outer sparkles */}
              <Circle cx="14" cy="22" r="2" fill="#BBF7D0" />
              <Circle cx="72" cy="18" r="2.5" fill="#BBF7D0" />
              <Circle cx="74" cy="64" r="2" fill="#BBF7D0" />
              <Circle cx="12" cy="62" r="1.8" fill="#BBF7D0" />

              {/* Scalloped 12-lobe green seal */}
              <Path
                d="M43 10C46.5 10 49.2 13.2 52.5 14.1C55.8 15 59.9 13.5 62.6 15.6C65.3 17.7 65.5 22 67.6 24.7C69.7 27.4 74 27.6 74.9 30.9C75.8 34.2 72.6 36.9 72.6 40.4C72.6 43.9 75.8 46.6 74.9 49.9C74 53.2 69.7 53.4 67.6 56.1C65.5 58.8 65.3 63.1 62.6 65.2C59.9 67.3 55.8 65.8 52.5 66.7C49.2 67.6 46.5 70.8 43 70.8C39.5 70.8 36.8 67.6 33.5 66.7C30.2 65.8 26.1 67.3 23.4 65.2C20.7 63.1 20.5 58.8 18.4 56.1C16.3 53.4 12 53.2 11.1 49.9C10.2 46.6 13.4 43.9 13.4 40.4C13.4 36.9 10.2 34.2 11.1 30.9C12 27.6 16.3 27.4 18.4 24.7C20.5 22 20.7 17.7 23.4 15.6C26.1 13.5 30.2 15 33.5 14.1C36.8 13.2 39.5 10 43 10Z"
                fill="#4ADE80"
              />
              {/* Inner Checkmark */}
              <Path
                d="M34 40.8L40.2 47L53 34.2"
                stroke="#FFFFFF"
                strokeWidth={3.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </View>

          <View style={styles.textBlock}>
            <Text style={[styles.title, { color: theme.textPrimary }]}>
              {title}
            </Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              {subtitle}
            </Text>
          </View>

          <Pressable
            onPress={() => {
              VaultService.triggerLightHaptic();
              onPrimaryPress();
            }}
            style={[
              styles.primaryBtn,
              { backgroundColor: Palette.primaryPurple },
            ]}
          >
            <Text style={styles.primaryBtnText}>{primaryLabel}</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              VaultService.triggerLightHaptic();
              onSecondaryPress();
            }}
            style={styles.secondaryBtn}
          >
            <Text
              style={[styles.secondaryBtnText, { color: theme.textPrimary }]}
            >
              {secondaryLabel}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 15, 22, 0.55)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheetCard: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    paddingHorizontal: 24,
    paddingTop: 26,
    paddingBottom: 34,
    alignItems: 'center',
    gap: 16,
  },
  badgeWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBlock: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  primaryBtn: {
    width: '100%',
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  secondaryBtn: {
    paddingVertical: 6,
    paddingHorizontal: 16,
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
});

export default ConfirmationSheet;

