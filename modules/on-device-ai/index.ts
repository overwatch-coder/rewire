import { NativeModule, requireNativeModule } from 'expo';

/** "off" means Apple Intelligence is turned off in the phone's settings. */
export type AppleModelStatus = 'available' | 'off' | 'preparing' | 'unsupported';

declare class OnDeviceAIModule extends NativeModule<{
  /** Everything written so far for the reply with this id. */
  onText(event: { id: string; text: string }): void;
}> {
  /** Apple's on-device model. Always "unsupported" on Android. */
  appleModelStatus(): AppleModelStatus;
  /** Rejects if cancelled, refused or unavailable. */
  reply(id: string, system: string, user: string, maxTokens: number, temperature: number): Promise<string>;
  cancel(id: string): void;

  /** A folder for downloaded models that is never backed up. */
  modelDirectory(): string;
  /** The phone's memory, and the space left to store things, in bytes. */
  totalMemory(): number;
  freeSpace(): number;
  /** Adds one file's contents to the end of another. */
  append(from: string, to: string): Promise<void>;
  sha256(uri: string): Promise<string>;
}

export default requireNativeModule<OnDeviceAIModule>('OnDeviceAI');
