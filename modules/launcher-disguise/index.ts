import { requireNativeModule } from 'expo';

export interface LauncherDisguiseModule {
  requestPinShortcut(label: string, iconName: string): boolean;
  setAppIcon(iconName: string): Promise<boolean>;
}

export default requireNativeModule<LauncherDisguiseModule>('LauncherDisguise');
