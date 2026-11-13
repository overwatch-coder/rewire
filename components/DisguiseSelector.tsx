import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  Platform,
  Keyboard,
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
import { VaultService, DisguiseIconKey, VaultState } from '@/services/vault';
import { isRunningInExpoGo } from '@/services/runtime';
import { BrandedNoticeModal, BrandedNotice } from '@/components/BrandedNoticeModal';

export const DISGUISE_ICONS: {
  key: DisguiseIconKey;
  label: string;
  Icon: React.ComponentType<any>;
}[] = [
  { key: 'CloudSun', label: 'Weather', Icon: CloudSun },
  { key: 'Calculator', label: 'Calculator', Icon: Calculator },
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
  const nameDraftRef = useRef(savedCustomName);
  const editingName = useRef(false);
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve());
  const draftSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runningInExpoGo = isRunningInExpoGo();
  const [notice, setNotice] = useState<BrandedNotice | null>(null);

  const persistDisguise = (patch: Partial<VaultState>) => {
    const nextSave = saveQueue.current.then(() => VaultService.saveState(patch));
    saveQueue.current = nextSave.catch(() => undefined);
    return nextSave;
  };

  const setIOSHomeIcon = async (iconName: string) => {
    if (Platform.OS !== 'ios') return;
    if (runningInExpoGo) {
      setNotice({
        title: 'Home screen icon unavailable',
        message: 'Expo Go cannot change an installed app icon. Open the Rewire app you installed to use this feature.',
      });
      return;
    }
    try {
      const { default: LauncherDisguise } = await import('@/modules/launcher-disguise');
      const changed = await LauncherDisguise.setAppIcon(iconName);
      if (!changed) {
        setNotice({ title: 'Icon not available in this build', message: 'Install the latest Rewire app build with home screen icon support, then try again.' });
      }
    } catch {
      setNotice({ title: 'Icon could not change', message: 'The installed app could not change its Home Screen icon. Install the latest Rewire app build and try again.' });
    }
  };

  useEffect(() => {
    if (!editingName.current) {
      nameDraftRef.current = savedCustomName;
      setNameDraft(savedCustomName);
    }
  }, [savedCustomName]);

  const activeInfo = getActiveDisguiseInfo(vaultState);
  const CustomIconComp = getDisguiseIconComponent(savedCustomIcon);

  const handleSelectMode = async (
    mode: 'Rewire' | 'Calculator' | 'Notes' | 'Custom'
  ) => {
    await VaultService.triggerLightHaptic();
    await persistDisguise({ decoyIcon: mode });
    const iconName = mode === 'Calculator'
      ? 'Calculator'
      : mode === 'Notes'
        ? 'FileText'
        : mode === 'Custom'
          ? savedCustomIcon
          : 'Rewire';
    await setIOSHomeIcon(iconName);
  };

  const handleCustomNameChange = (text: string) => {
    nameDraftRef.current = text;
    setNameDraft(text);
    if (draftSaveTimer.current) clearTimeout(draftSaveTimer.current);
    draftSaveTimer.current = setTimeout(() => {
      const name = nameDraftRef.current.trim();
      if (name) void persistDisguise({ decoyIcon: 'Custom', customDisguiseName: name });
    }, 500);
  };

  const handleCustomNameCommit = async () => {
    editingName.current = false;
    if (draftSaveTimer.current) clearTimeout(draftSaveTimer.current);
    draftSaveTimer.current = null;
    const name = nameDraftRef.current.trim() || savedCustomName || 'Weather';
    nameDraftRef.current = name;
    setNameDraft(name);
    await persistDisguise({
      decoyIcon: 'Custom',
      customDisguiseName: name,
    });
  };

  const handleSelectCustomIcon = async (iconKey: DisguiseIconKey) => {
    await VaultService.triggerLightHaptic();
    if (draftSaveTimer.current) clearTimeout(draftSaveTimer.current);
    draftSaveTimer.current = null;
    const iconLabel = DISGUISE_ICONS.find((item) => item.key === iconKey)?.label ?? 'Weather';
    nameDraftRef.current = iconLabel;
    setNameDraft(iconLabel);
    await persistDisguise({
      decoyIcon: 'Custom',
      customDisguiseIcon: iconKey,
      customDisguiseName: iconLabel,
    });
    setNameDraft(iconLabel);
    await setIOSHomeIcon(iconKey);
  };

  const handleAddShortcut = () => {
    if (runningInExpoGo) {
      setNotice({
        title: 'Shortcut unavailable in Expo Go',
        message: 'Expo Go cannot create a Home Screen shortcut for Rewire. Open the installed Rewire app and try again.',
      });
      return;
    }
    const iconName = activeDecoy === 'Calculator'
      ? 'Calculator'
      : activeDecoy === 'Notes'
        ? 'FileText'
        : activeDecoy === 'Custom'
          ? savedCustomIcon
          : 'ShieldCheck';
    setNotice({
      title: 'Add this shortcut?',
      message: `This will request a “${activeInfo.name}” shortcut on your Home Screen. The Rewire app remains in your app drawer. Your launcher may show another confirmation, or add it directly.`,
      confirmLabel: 'Add shortcut',
      cancelLabel: 'Cancel',
      onConfirm: async () => {
        try {
          const { default: LauncherDisguise } = await import('@/modules/launcher-disguise');
          const requested = LauncherDisguise.requestPinShortcut(activeInfo.name, iconName);
          setNotice({
            title: requested ? 'Shortcut request sent' : 'Shortcut not supported',
            message: requested
              ? 'Check your Home Screen for the new shortcut. Some launchers add it directly; others ask you to confirm.'
              : 'This Home Screen launcher does not support pinned shortcuts on this device.',
          });
        } catch {
          setNotice({ title: 'Shortcut unavailable', message: 'This Rewire build could not request a Home Screen shortcut. Install the latest Android app build and try again.' });
        }
      },
    });
  };

  return (
    <>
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
                  color={active ? Palette.primaryPurple : theme.textSecondary}
                  strokeWidth={2}
                />
                <Text
                  style={[
                    styles.presetBtnText,
                    {
                      color: active ? Palette.primaryPurple : theme.textPrimary,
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
                  color={active ? Palette.primaryPurple : theme.textSecondary}
                  strokeWidth={2}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.presetBtnText,
                    {
                      color: active ? Palette.primaryPurple : theme.textPrimary,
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
                ? Palette.primaryPurpleBorder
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
            onBlur={handleCustomNameCommit}
            onFocus={() => {
              editingName.current = true;
              if (activeDecoy !== 'Custom') {
                persistDisguise({ decoyIcon: 'Custom' });
              }
            }}
            onSubmitEditing={() => Keyboard.dismiss()}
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
                    ? Palette.primaryPurple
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
                            ? Palette.primaryPurpleSoft
                            : theme.bgSurface,
                          borderColor: isSelected
                            ? Palette.primaryPurple
                            : theme.borderSubtle,
                        },
                      ]}
                    >
                      <IconComp
                        size={17}
                        color={
                          isSelected
                            ? Palette.primaryPurple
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
            ))}
          </View>
        </View>

        {Platform.OS === 'android' && activeDecoy !== 'Rewire' && (
          <Pressable accessibilityRole="button" onPress={handleAddShortcut} style={styles.shortcutButton}>
            <Text style={styles.shortcutButtonText}>Add {activeInfo.name} to home screen</Text>
          </Pressable>
        )}
        {Platform.OS === 'ios' && activeDecoy !== 'Rewire' && (
          <Text style={[styles.platformNote, { color: theme.textMuted }]}>The selected built-in icon is used on your iPhone Home Screen. iOS keeps the installed app name as Rewire; custom names apply inside the app.</Text>
        )}
      </View>
    </View>
    <BrandedNoticeModal notice={notice} onDismiss={() => setNotice(null)} />
    </>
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
  shortcutButton: {
    minHeight: 40,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: Palette.primaryPurple,
  },
  shortcutButtonText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  platformNote: {
    fontSize: 11.5,
    lineHeight: 16,
  },
});

export default DisguiseSelector;
