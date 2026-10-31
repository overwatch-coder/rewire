import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
} from 'react-native';
import {
  ShieldCheck,
  Calculator,
  FileText,
  CloudSun,
  Calendar,
  BookOpen,
  Briefcase,
  Compass,
  Coffee,
  Music,
  Heart,
  Folder,
  Sparkles,
} from 'lucide-react-native';
import { Palette, useResolveTheme } from '@/constants/Theme';
import VaultService, { DisguiseIconKey, VaultState } from '@/services/vault';

export const DISGUISE_ICONS: {
  key: DisguiseIconKey;
  label: string;
  Icon: React.ComponentType<any>;
}[] = [
  { key: 'CloudSun', label: 'Weather', Icon: CloudSun },
  { key: 'Calculator', label: 'Calc', Icon: Calculator },
  { key: 'FileText', label: 'Notes', Icon: FileText },
  { key: 'Calendar', label: 'Planner', Icon: Calendar },
  { key: 'BookOpen', label: 'Study', Icon: BookOpen },
  { key: 'Briefcase', label: 'Work', Icon: Briefcase },
  { key: 'Compass', label: 'Compass', Icon: Compass },
  { key: 'Coffee', label: 'Routine', Icon: Coffee },
  { key: 'Music', label: 'Audio', Icon: Music },
  { key: 'Heart', label: 'Health', Icon: Heart },
  { key: 'Folder', label: 'Files', Icon: Folder },
  { key: 'ShieldCheck', label: 'Shield', Icon: ShieldCheck },
];

export const DISGUISE_ICON_ROWS = [
  DISGUISE_ICONS.slice(0, 4),
  DISGUISE_ICONS.slice(4, 8),
  DISGUISE_ICONS.slice(8, 12),
];

export function getDisguiseIconComponent(key?: DisguiseIconKey) {
  const found = DISGUISE_ICONS.find((item) => item.key === key);
  return found ? found.Icon : CloudSun;
}

export function getActiveDisguiseInfo(vaultState?: VaultState | null): {
  name: string;
  Icon: React.ComponentType<any>;
  isCustomOrDisguised: boolean;
} {
  const mode = vaultState?.decoyIcon ?? 'Rewire';
  if (mode === 'Calculator') {
    return { name: 'Calculator', Icon: Calculator, isCustomOrDisguised: true };
  }
  if (mode === 'Notes') {
    return { name: 'Daily Notes', Icon: FileText, isCustomOrDisguised: true };
  }
  if (mode === 'Custom') {
    const customName = vaultState?.customDisguiseName?.trim() || 'Weather';
    const Icon = getDisguiseIconComponent(vaultState?.customDisguiseIcon);
    return { name: customName, Icon, isCustomOrDisguised: true };
  }
  return { name: 'Rewire', Icon: ShieldCheck, isCustomOrDisguised: false };
}

interface DisguiseSelectorProps {
  vaultState: VaultState | null;
}

export function DisguiseSelector({ vaultState }: DisguiseSelectorProps) {
  const { theme } = useResolveTheme();
  const activeDecoy = vaultState?.decoyIcon ?? 'Rewire';
  const savedCustomName = vaultState?.customDisguiseName ?? 'Weather';
  const savedCustomIcon = vaultState?.customDisguiseIcon ?? 'CloudSun';

  const [nameDraft, setNameDraft] = useState(savedCustomName);

  useEffect(() => {
    setNameDraft(savedCustomName);
  }, [savedCustomName]);

  const activeInfo = getActiveDisguiseInfo(vaultState);
  const ActivePreviewIcon = activeInfo.Icon;
  const CustomIconComp = getDisguiseIconComponent(savedCustomIcon);

  const handleSelectMode = async (
    mode: 'Rewire' | 'Calculator' | 'Notes' | 'Custom'
  ) => {
    await VaultService.triggerLightHaptic();
    await VaultService.saveState({ decoyIcon: mode });
  };

  const handleCustomNameChange = async (text: string) => {
    setNameDraft(text);
    await VaultService.saveState({
      decoyIcon: 'Custom',
      customDisguiseName: text,
    });
  };

  const handleSelectCustomIcon = async (iconKey: DisguiseIconKey) => {
    await VaultService.triggerLightHaptic();
    await VaultService.saveState({
      decoyIcon: 'Custom',
      customDisguiseIcon: iconKey,
      customDisguiseName: nameDraft.trim() || 'Weather',
    });
  };

  return (
    <View style={styles.wrapper}>
      {/* Header Row: Clean plain text without badge box */}
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: theme.textSecondary }]} numberOfLines={1}>
          Disguise Launcher
        </Text>
        <Text
          style={[styles.activeDisguiseText, { color: Palette.primaryPurple }]}
          numberOfLines={1}
        >
          Active: {activeInfo.name}
        </Text>
      </View>

      {/* 2x2 Mode Grid: Rewire | Calculator | Daily Notes | Custom */}
      <View style={styles.presetRows}>
        <View style={styles.presetRow}>
          {[
            { id: 'Rewire' as const, label: 'Rewire', Icon: ShieldCheck },
            { id: 'Calculator' as const, label: 'Calculator', Icon: Calculator },
          ].map((d) => {
            const active = activeDecoy === d.id;
            const IconComp = d.Icon;
            return (
              <Pressable
                key={d.id}
                onPress={() => handleSelectMode(d.id)}
                style={[
                  styles.presetBtn,
                  {
                    backgroundColor: active
                      ? Palette.primaryTealSoft
                      : theme.bgSurfaceRaised,
                    borderColor: active
                      ? Palette.primaryTeal
                      : theme.borderSubtle,
                  },
                ]}
              >
                <IconComp
                  size={16}
                  color={active ? Palette.primaryTeal : theme.textSecondary}
                  strokeWidth={2}
                />
                <Text
                  style={[
                    styles.presetBtnText,
                    {
                      color: active ? Palette.primaryTeal : theme.textPrimary,
                    },
                  ]}
                >
                  {d.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.presetRow}>
          {[
            { id: 'Notes' as const, label: 'Daily Notes', Icon: FileText },
            {
              id: 'Custom' as const,
              label:
                activeDecoy === 'Custom' && nameDraft.trim()
                  ? nameDraft.trim()
                  : 'Custom',
              Icon: activeDecoy === 'Custom' ? CustomIconComp : Sparkles,
            },
          ].map((d) => {
            const active = activeDecoy === d.id;
            const IconComp = d.Icon;
            return (
              <Pressable
                key={d.id}
                onPress={() => handleSelectMode(d.id)}
                style={[
                  styles.presetBtn,
                  {
                    backgroundColor: active
                      ? Palette.primaryTealSoft
                      : theme.bgSurfaceRaised,
                    borderColor: active
                      ? Palette.primaryTeal
                      : theme.borderSubtle,
                  },
                ]}
              >
                <IconComp
                  size={16}
                  color={active ? Palette.primaryTeal : theme.textSecondary}
                  strokeWidth={2}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.presetBtnText,
                    {
                      color: active ? Palette.primaryTeal : theme.textPrimary,
                    },
                  ]}
                >
                  {d.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Custom Name & Icon Picker (Always visible when Custom is selected, or tap to customize) */}
      <View
        style={[
          styles.customizerBox,
          {
            backgroundColor: theme.bgSurfaceRaised,
            borderColor:
              activeDecoy === 'Custom'
                ? Palette.primaryTealBorder
                : theme.borderSubtle,
          },
        ]}
      >
        <View style={styles.customFieldBlock}>
          <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
            Custom Disguise Name (Type anything you want)
          </Text>
          <TextInput
            value={nameDraft}
            onChangeText={handleCustomNameChange}
            onFocus={() => {
              if (activeDecoy !== 'Custom') {
                VaultService.saveState({ decoyIcon: 'Custom' });
              }
            }}
            placeholder="e.g. Weather, Habit Log, Finance, Study..."
            placeholderTextColor={theme.textMuted}
            maxLength={28}
            enterKeyHint="done"
            autoCapitalize="words"
            autoCorrect={false}
            style={[
              styles.customInput,
              {
                backgroundColor: theme.bgSurface,
                borderColor:
                  activeDecoy === 'Custom'
                    ? Palette.primaryTeal
                    : theme.borderSubtle,
                color: theme.textPrimary,
              },
            ]}
          />
        </View>

        <View style={styles.customFieldBlock}>
          <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
            Choose Disguise Icon
          </Text>

          <View style={styles.iconMatrix}>
            {DISGUISE_ICON_ROWS.map((row, rIdx) => (
              <View key={`icon-row-${rIdx}`} style={styles.iconRow}>
                {row.map((item) => {
                  const IconComp = item.Icon;
                  const isSelected =
                    activeDecoy === 'Custom' && savedCustomIcon === item.key;
                  return (
                    <Pressable
                      key={item.key}
                      onPress={() => handleSelectCustomIcon(item.key)}
                      style={[
                        styles.iconChoiceBtn,
                        {
                          backgroundColor: isSelected
                            ? Palette.primaryTealSoft
                            : theme.bgSurface,
                          borderColor: isSelected
                            ? Palette.primaryTeal
                            : theme.borderSubtle,
                        },
                      ]}
                    >
                      <IconComp
                        size={17}
                        color={
                          isSelected
                            ? Palette.primaryTeal
                            : theme.textSecondary
                        }
                        strokeWidth={2}
                      />
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.iconChoiceLabel,
                          {
                            color: isSelected
                              ? Palette.primaryTeal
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
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
  activeDisguiseText: {
    fontSize: 12.5,
    fontWeight: '600',
    flexShrink: 0,
  },
  presetRows: {
    gap: 8,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 8,
  },
  presetBtn: {
    flex: 1,
    height: 42,
    paddingHorizontal: 10,
    borderRadius: 11,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  presetBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
    flexShrink: 1,
  },
  customizerBox: {
    borderRadius: 13,
    borderWidth: 1,
    padding: 12,
    gap: 12,
  },
  customFieldBlock: {
    gap: 7,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  customInput: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 16,
    fontWeight: '600',
  },
  iconMatrix: {
    gap: 7,
  },
  iconRow: {
    flexDirection: 'row',
    gap: 7,
  },
  iconChoiceBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  iconChoiceLabel: {
    fontSize: 10.5,
    fontWeight: '600',
  },
});

export default DisguiseSelector;
