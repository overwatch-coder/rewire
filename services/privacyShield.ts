import { Platform } from 'react-native';
import { isRunningInExpoGo } from './runtime';

/** Keeps app content out of the app switcher. */
export async function enablePrivacyShield(): Promise<void> {
  if (Platform.OS === 'web' || isRunningInExpoGo()) return;
  try {
    const { default: LauncherDisguise } = await import('@/modules/launcher-disguise');
    await LauncherDisguise.enablePrivacyShield();
  } catch (error) {
    console.warn('Privacy shield unavailable:', error);
  }
}
