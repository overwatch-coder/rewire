import { requireNativeModule } from 'expo';

export interface LauncherDisguiseModule {
  /** Hides app content in the app switcher. Synchronous on Android, async on iOS. */
  enablePrivacyShield(): void | Promise<void>;
  requestPinShortcut(label: string, iconName: string): boolean;
  setAppIcon(iconName: string): Promise<boolean>;
}

export default requireNativeModule<LauncherDisguiseModule>('LauncherDisguise');
