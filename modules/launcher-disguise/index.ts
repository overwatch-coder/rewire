import { requireNativeModule } from 'expo';

export interface LauncherDisguiseModule {
  /** Hides app content in the app switcher. Synchronous on Android, async on iOS. */
  enablePrivacyShield(): void | Promise<void>;
  /** Switches the single installed launcher icon (and label on Android). */
  setAppIcon(iconName: string): Promise<boolean>;
}

export default requireNativeModule<LauncherDisguiseModule>('LauncherDisguise');
