import { NativeModule, requireNativeModule } from 'expo';

/** The AI built into the phone: Apple Intelligence on iPhone, Gemini Nano on Android. "off" means it is turned off in settings. */
export type SystemModelStatus = 'available' | 'off' | 'preparing' | 'unsupported';

declare class OnDeviceAIModule extends NativeModule<{
  /** Everything written so far for the reply with this id. */
  onText(event: { id: string; text: string }): void;
  onSystemModel(event: { status: SystemModelStatus }): void;
}> {
  /** What is known so far about the AI built into the phone. */
  systemModelStatus(): SystemModelStatus;
  /** Looks again, and on Android starts getting Gemini Nano ready if it can be. */
  prepareSystemModel(): Promise<SystemModelStatus>;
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
