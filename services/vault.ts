import * as SecureStore from 'expo-secure-store';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Haptics from 'expo-haptics';

export interface HabitItem {
  id: string;
  category: 'daily' | 'detox';
  title: string;
  desc: string;
  progressDays: number;
  targetDays: number;
  doneToday: boolean;
}

export interface JournalMessage {
  id: string;
  role: 'guide' | 'user';
  text: string;
  timestamp: string;
}

export interface PeerStory {
  id: string;
  createdAt?: number;
  filterCategory: 'week1' | 'milestones';
  initials: string;
  handle: string;
  meta: string;
  streakBadge: string;
  body: string;
  strengthCount: number;
  strengthSent: boolean;
  relateCount: number;
  related: boolean;
  commentsCount?: number;
}

export interface SlipLogEntry {
  id: string;
  day: number;
  dateKey?: string;
  dateLabel: string;
  trigger: string;
  note: string;
}

export interface GameContentHistory {
  recentWords: string[];
  recentSortItems: string[];
}

export type LockMethod = 'biometric' | 'pattern' | 'pin';

export type DisguiseIconKey =
  | 'ShieldCheck'
  | 'Calculator'
  | 'FileText'
  | 'CloudSun'
  | 'Calendar'
  | 'BookOpen'
  | 'Briefcase'
  | 'Compass'
  | 'Coffee'
  | 'Music'
  | 'Heart'
  | 'Folder';

export interface VaultState {
  userState: 'new' | 'returning';
  companion: 'Alex' | 'Maya' | 'Sam' | 'Kai';
  decoyIcon: 'Calculator' | 'Notes' | 'Rewire' | 'Custom';
  customDisguiseName: string;
  customDisguiseIcon: DisguiseIconKey;
  inAppDisguiseHeader?: boolean;
  hapticsEnabled: boolean;
  biometricsEnabled: boolean;
  lockMethod: LockMethod;
  vaultPin: string;
  vaultPattern: number[];
  patternConfigured: boolean;
  passcodeConfigured: boolean;
  lockConfigured: boolean;
  pinFailedAttempts: number;
  pinLockedUntil: number;
  streakStartTimestamp: number;
  goals: string[];
  triggers: string[];
  milestoneDays: number;
  lastPledgeDate: string | null;
  urgesPassed: number;
  graceShields: number;
  selectedMood: string;
  moodByDay: Record<string, string>;
  slipDays: Array<number | string>;
  slipLogs: SlipLogEntry[];
  gameContentHistory: GameContentHistory;
  habits: HabitItem[];
  journalMessages: JournalMessage[];
  communityStories: PeerStory[];
}

const DEFAULT_HABITS: HabitItem[] = [
  {
    id: 'curfew',
    category: 'daily',
    title: 'Bedroom phone curfew',
    desc: 'Leave phone charging outside bedroom at 10:30 PM',
    progressDays: 0,
    targetDays: 7,
    doneToday: false,
  },
  {
    id: 'walk',
    category: 'daily',
    title: 'Evening physical reset',
    desc: '10-minute walk, stretch, or 20 pushups before sleep',
    progressDays: 0,
    targetDays: 7,
    doneToday: false,
  },
  {
    id: 'cold',
    category: 'daily',
    title: 'Morning screen delay',
    desc: 'Wait 20 minutes after waking before checking phone',
    progressDays: 0,
    targetDays: 7,
    doneToday: false,
  },
  {
    id: 'social',
    category: 'detox',
    title: 'Short-form feed boundary',
    desc: 'Close algorithmic video feeds after 8:00 PM',
    progressDays: 0,
    targetDays: 14,
    doneToday: false,
  },
];

const DEFAULT_JOURNAL: JournalMessage[] = [
  {
    id: 'm1',
    role: 'guide',
    text: 'Your reflections are stored on this device. Community posts are separate and are shared publicly only when you choose to post them.',
    timestamp: '9:00 PM',
  },
];

const DEFAULT_SLIP_LOGS: SlipLogEntry[] = [];

const DEFAULT_STATE: VaultState = {
  userState: 'new',
  companion: 'Alex',
  decoyIcon: 'Rewire',
  customDisguiseName: 'Weather',
  customDisguiseIcon: 'CloudSun',
  inAppDisguiseHeader: false,
  hapticsEnabled: false,
  biometricsEnabled: true,
  lockMethod: 'biometric',
  vaultPin: '',
  vaultPattern: [],
  patternConfigured: false,
  passcodeConfigured: false,
  lockConfigured: false,
  pinFailedAttempts: 0,
  pinLockedUntil: 0,
  streakStartTimestamp: Date.now(),
  goals: ['Mental Clarity', 'Self-Respect'],
  triggers: ['Bed Curfew', 'Stress SOS'],
  milestoneDays: 7,
  lastPledgeDate: null,
  urgesPassed: 0,
  graceShields: 0,
  selectedMood: '',
  moodByDay: {},
  slipDays: [],
  slipLogs: [],
  gameContentHistory: { recentWords: [], recentSortItems: [] },
  habits: DEFAULT_HABITS,
  journalMessages: DEFAULT_JOURNAL,
  communityStories: [],
};

const STORAGE_KEY = 'rewire_ondevice_vault_v4';
const LEGACY_STORAGE_KEY = 'rewire_ondevice_vault_v3';
const JOURNAL_INDEX_KEY = 'rewire_journal_index_v1';
const JOURNAL_INDEX_PAGE_PREFIX = 'rewire_journal_index_page_';
const JOURNAL_MESSAGE_PREFIX = 'rewire_journal_message_';
const JOURNAL_CHUNK_CHARACTERS = 350;
const JOURNAL_INDEX_PAGE_SIZE = 40;

function splitJournalText(text: string): string[] {
  const characters = Array.from(text);
  const chunks: string[] = [];
  for (let index = 0; index < characters.length; index += JOURNAL_CHUNK_CHARACTERS) {
    chunks.push(characters.slice(index, index + JOURNAL_CHUNK_CHARACTERS).join(''));
  }
  return chunks.length ? chunks : [''];
}

type Listener = (state: VaultState) => void;
const listeners = new Set<Listener>();
let memoryCache: VaultState | null = null;
let sessionUnlocked = false;
let lockModalListener: ((visible: boolean) => void) | null = null;

export const VaultService = {
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    if (memoryCache) {
      listener(memoryCache);
    } else {
      this.loadState().then((s) => listener(s));
    }
    return () => {
      listeners.delete(listener);
    };
  },

  onLockModalChange(cb: (visible: boolean) => void): () => void {
    lockModalListener = cb;
    return () => {
      if (lockModalListener === cb) lockModalListener = null;
    };
  },

  openBiometricLockModal() {
    this.triggerMediumHaptic();
    if (lockModalListener) {
      lockModalListener(true);
    }
  },

  closeBiometricLockModal() {
    if (lockModalListener) {
      lockModalListener(false);
    }
  },

  notify(state: VaultState) {
    memoryCache = state;
    listeners.forEach((l) => l(state));
  },

  setSessionUnlocked(unlocked: boolean) {
    sessionUnlocked = unlocked;
  },

  hasSessionAccess(): boolean {
    return sessionUnlocked;
  },

  async loadState(): Promise<VaultState> {
    if (memoryCache) return memoryCache;
    try {
      const data = (await SecureStore.getItemAsync(STORAGE_KEY)) ??
        (await SecureStore.getItemAsync(LEGACY_STORAGE_KEY));
      if (data) {
        const parsed = JSON.parse(data);
        let journalMessages: JournalMessage[] = parsed.journalMessages ?? DEFAULT_JOURNAL;
        if (!parsed.journalMessages) {
          const indexData = await SecureStore.getItemAsync(JOURNAL_INDEX_KEY);
          if (indexData) {
            const parsedIndex = JSON.parse(indexData);
            let ids: string[] = [];
            if (Array.isArray(parsedIndex)) {
              ids = parsedIndex.map(String);
            } else if (Number.isInteger(parsedIndex?.pageCount)) {
              const pageCount = Math.max(0, Math.min(1000, parsedIndex.pageCount));
              const pages = await Promise.all(Array.from({ length: pageCount }, (_, page) =>
                SecureStore.getItemAsync(`${JOURNAL_INDEX_PAGE_PREFIX}${page}`)
              ));
              ids = pages.flatMap((page) => {
                if (!page) return [];
                const parsedPage = JSON.parse(page);
                return Array.isArray(parsedPage) ? parsedPage.map(String) : [];
              });
            }
            if (ids.length) {
              const storedMessages = await Promise.all(ids.map(async (entry): Promise<JournalMessage | null> => {
                const encodedEntry = String(entry);
                const chunkMatch = /^(.*)\|(\d+)$/.exec(encodedEntry);
                const safeId = String(chunkMatch ? chunkMatch[1] : encodedEntry)
                  .replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
                if (!safeId) return null;
                const chunkCount = Math.max(1, Math.min(1000, Number(chunkMatch?.[2]) || 1));
                const chunks: string[] = [];
                let firstChunk: JournalMessage | null = null;
                for (let index = 0; index < chunkCount; index += 1) {
                  const chunkKey = `${JOURNAL_MESSAGE_PREFIX}${safeId}_${index}`;
                  const value = await SecureStore.getItemAsync(chunkKey) ??
                    (index === 0 ? await SecureStore.getItemAsync(`${JOURNAL_MESSAGE_PREFIX}${safeId}`) : null);
                  if (!value) return null;
                  const parsedMessage = JSON.parse(value) as JournalMessage;
                  firstChunk ??= parsedMessage;
                  chunks.push(parsedMessage.text);
                }
                return firstChunk ? { ...firstChunk, text: chunks.join('') } : null;
              }));
              journalMessages = storedMessages.filter((message): message is JournalMessage => Boolean(message));
            }
          }
        }
        const merged: VaultState = {
          ...DEFAULT_STATE,
          ...parsed,
          habits: parsed.habits ?? DEFAULT_HABITS,
          journalMessages,
          communityStories: [],
          slipDays: parsed.slipDays ?? [],
          slipLogs: parsed.slipLogs ?? DEFAULT_SLIP_LOGS,
          gameContentHistory: {
            recentWords: Array.isArray(parsed.gameContentHistory?.recentWords)
              ? parsed.gameContentHistory.recentWords.filter((value: unknown): value is string => typeof value === 'string').slice(-20)
              : [],
            recentSortItems: Array.isArray(parsed.gameContentHistory?.recentSortItems)
              ? parsed.gameContentHistory.recentSortItems.filter((value: unknown): value is string => typeof value === 'string').slice(-10)
              : [],
          },
          moodByDay: parsed.moodByDay ?? {},
          lockMethod: parsed.lockMethod ?? 'biometric',
          vaultPin: parsed.vaultPin === '1234' ? '' : parsed.vaultPin ?? '',
          vaultPattern: parsed.vaultPattern ?? [],
          patternConfigured: parsed.patternConfigured ?? false,
          passcodeConfigured:
            parsed.vaultPin === '1234' ? false : parsed.passcodeConfigured ?? false,
          pinFailedAttempts: parsed.pinFailedAttempts ?? 0,
          pinLockedUntil: parsed.pinLockedUntil ?? 0,
          customDisguiseName: parsed.customDisguiseName ?? 'Weather',
          customDisguiseIcon: parsed.customDisguiseIcon ?? 'CloudSun',
          hapticsEnabled: parsed.hapticsEnabled === true,
        };
        memoryCache = merged;
        return merged;
      }
    } catch (e) {
      console.warn('Error reading secure vault:', e);
    }
    memoryCache = { ...DEFAULT_STATE };
    return memoryCache;
  },

  async saveState(patch: Partial<VaultState>): Promise<VaultState> {
    const current = await this.loadState();
    const updated: VaultState = { ...current, ...patch };
    try {
      const oldIndexData = await SecureStore.getItemAsync(JOURNAL_INDEX_KEY);
      if (patch.journalMessages || !oldIndexData) {
        const oldIndex = oldIndexData ? JSON.parse(oldIndexData) : [];
        let oldEntries: string[] = Array.isArray(oldIndex) ? oldIndex.map(String) : [];
        const oldPageCount = Number.isInteger(oldIndex?.pageCount) ? Math.max(0, Math.min(1000, oldIndex.pageCount)) : 0;
        if (oldPageCount) {
          const pages = await Promise.all(Array.from({ length: oldPageCount }, (_, page) =>
            SecureStore.getItemAsync(`${JOURNAL_INDEX_PAGE_PREFIX}${page}`)
          ));
          oldEntries = pages.flatMap((page) => {
            if (!page) return [];
            const parsedPage = JSON.parse(page);
            return Array.isArray(parsedPage) ? parsedPage.map(String) : [];
          });
        }
        const messages = patch.journalMessages ?? current.journalMessages;
        const ids = messages.map((_, index) => `entry_${index}`);
        const indexEntries: string[] = [];
        for (let messageIndex = 0; messageIndex < messages.length; messageIndex += 1) {
          const message = messages[messageIndex];
          const chunks = splitJournalText(message.text);
          indexEntries.push(`${ids[messageIndex]}|${chunks.length}`);
          await Promise.all(chunks.map((text, chunkIndex) =>
            SecureStore.setItemAsync(
              `${JOURNAL_MESSAGE_PREFIX}${ids[messageIndex]}_${chunkIndex}`,
              JSON.stringify({ ...message, text })
            )
          ));
        }
        const pages = Array.from({ length: Math.ceil(indexEntries.length / JOURNAL_INDEX_PAGE_SIZE) }, (_, page) =>
          indexEntries.slice(page * JOURNAL_INDEX_PAGE_SIZE, (page + 1) * JOURNAL_INDEX_PAGE_SIZE)
        );
        await Promise.all(pages.map((page, index) =>
          SecureStore.setItemAsync(`${JOURNAL_INDEX_PAGE_PREFIX}${index}`, JSON.stringify(page))
        ));
        await SecureStore.setItemAsync(JOURNAL_INDEX_KEY, JSON.stringify({ pageCount: pages.length }));
        const retainedIds = new Set(ids);
        const currentChunkCounts = new Map(indexEntries.map((entry) => {
          const [id, count] = entry.split('|');
          return [id, Number(count) || 1] as const;
        }));
        await Promise.all(oldEntries.flatMap((entry) => {
          const oldMatch = /^(.*)\|(\d+)$/.exec(String(entry));
          if (!oldMatch) return [];
          const id = oldMatch[1].replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
          const oldCount = Math.min(1000, Number(oldMatch[2]) || 1);
          const currentCount = currentChunkCounts.get(id);
          if (currentCount === undefined || currentCount >= oldCount) return [];
          return Array.from({ length: oldCount - currentCount }, (_, offset) =>
            SecureStore.deleteItemAsync(`${JOURNAL_MESSAGE_PREFIX}${id}_${currentCount + offset}`).catch(() => {})
          );
        }));
        await Promise.all(oldEntries
          .filter((entry) => !retainedIds.has(String(entry).replace(/\|\d+$/, '')
            .replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80)))
          .map(async (entry) => {
            const encodedEntry = String(entry);
            const chunkMatch = /^(.*)\|(\d+)$/.exec(encodedEntry);
            const safeId = String(chunkMatch ? chunkMatch[1] : encodedEntry)
              .replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
            await SecureStore.deleteItemAsync(`${JOURNAL_MESSAGE_PREFIX}${safeId}`).catch(() => {});
            const chunkCount = Math.max(1, Math.min(1000, Number(chunkMatch?.[2]) || 1));
            await Promise.all(Array.from({ length: chunkCount }, (_, index) =>
              SecureStore.deleteItemAsync(`${JOURNAL_MESSAGE_PREFIX}${safeId}_${index}`).catch(() => {})
            ));
          }));
        await Promise.all(Array.from({ length: Math.max(0, oldPageCount - pages.length) }, (_, index) =>
          SecureStore.deleteItemAsync(`${JOURNAL_INDEX_PAGE_PREFIX}${pages.length + index}`).catch(() => {})
        ));
      }
      const persistedState: Partial<VaultState> = { ...updated };
      delete persistedState.journalMessages;
      delete persistedState.communityStories;
      await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(persistedState));
      await SecureStore.deleteItemAsync(LEGACY_STORAGE_KEY).catch(() => {});
      this.notify(updated);
      return updated;
    } catch (e) {
      console.warn('Unable to save private data on this device:', e);
      throw e;
    }
  },

  async recordPinFailure(): Promise<{ lockedUntil: number; failedAttempts: number }> {
    const current = await this.loadState();
    const failedAttempts = current.pinFailedAttempts + 1;
    const lockedUntil = failedAttempts >= 5 ? Date.now() + 60_000 : 0;
    await this.saveState({
      pinFailedAttempts: lockedUntil ? 0 : failedAttempts,
      pinLockedUntil: lockedUntil,
    });
    return { lockedUntil, failedAttempts };
  },

  async resetPinFailures(): Promise<void> {
    await this.saveState({ pinFailedAttempts: 0, pinLockedUntil: 0 });
  },

  async getBiometricSupport(): Promise<{
    hasHardware: boolean;
    isEnrolled: boolean;
    biometricType: 'Face ID' | 'Touch ID / Fingerprint' | 'Biometric Passkey';
  }> {
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
      let biometricType: 'Face ID' | 'Touch ID / Fingerprint' | 'Biometric Passkey' =
        'Face ID';
      if (
        types.includes(
          LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION
        )
      ) {
        biometricType = 'Face ID';
      } else if (
        types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)
      ) {
        biometricType = 'Touch ID / Fingerprint';
      }
      return { hasHardware, isEnrolled, biometricType };
    } catch {
      return {
        hasHardware: false,
        isEnrolled: false,
        biometricType: 'Face ID',
      };
    }
  },

  async authenticateBiometrics(
    promptMessage = 'Unlock Rewire Private Vault'
  ): Promise<boolean> {
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();

      if (!hasHardware || !isEnrolled) return false;

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage,
        fallbackLabel: 'Use Device Passcode',
        disableDeviceFallback: false,
      });

      if (result.success) {
        await this.triggerSuccessHaptic();
        return true;
      } else {
        await this.triggerErrorHaptic();
        return false;
      }
    } catch {
      await this.triggerErrorHaptic();
      return false;
    }
  },

  generateLocalReflectionReply(userText: string, state: VaultState): string {
    const lower = userText.toLowerCase();
    const goalFocus = state.goals[0] || 'Mental Clarity';
    const daysClean = Math.max(0, Math.floor((Date.now() - state.streakStartTimestamp) / 86400000));

    if (
      lower.includes('bed') ||
      lower.includes('night') ||
      lower.includes('sleep') ||
      lower.includes('laying') ||
      lower.includes('lying')
    ) {
      return `Late-night urges can feel harder when you are near familiar cues. If it feels safe, change rooms, put your phone out of reach, and focus on your goal of ${goalFocus}.`;
    }
    if (
      lower.includes('stress') ||
      lower.includes('work') ||
      lower.includes('tired') ||
      lower.includes('exhausted') ||
      lower.includes('anxious')
    ) {
      return `You may be looking for relief from stress. Try a few slow breaths, drink some water, or take a short break before deciding what to do next.`;
    }
    if (
      lower.includes('scroll') ||
      lower.includes('instagram') ||
      lower.includes('tiktok') ||
      lower.includes('trigger') ||
      lower.includes('saw')
    ) {
      return `If something online is making this harder, close the feed and step away for a few minutes. You can choose what to do next after the moment passes.`;
    }
    if (
      lower.includes('bored') ||
      lower.includes('alone') ||
      lower.includes('weekend') ||
      lower.includes('nothing to do')
    ) {
      return `A change of activity may help. Move to another room, take a short walk if it is safe, or contact someone you trust.`;
    }
    if (
      lower.includes('slip') ||
      lower.includes('relapse') ||
      lower.includes('failed') ||
      lower.includes('messed up')
    ) {
      return `A setback does not erase the work you have done. Consider noting what happened, what support might help, and one manageable next step.`;
    }
    return `Your note is saved on this device (Day ${daysClean} · target: ${state.milestoneDays}d). Take a moment to breathe, step away from a trigger if you can, and choose one small next step toward ${goalFocus.toLowerCase()}.`;
  },

  async triggerLightHaptic(): Promise<void> {
    if (!memoryCache?.hapticsEnabled) return;
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
  },

  async triggerMediumHaptic(): Promise<void> {
    if (!memoryCache?.hapticsEnabled) return;
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {}
  },

  async triggerHeavyHaptic(): Promise<void> {
    if (!memoryCache?.hapticsEnabled) return;
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    } catch {}
  },

  async triggerErrorHaptic(): Promise<void> {
    if (!memoryCache?.hapticsEnabled) return;
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } catch {}
  },

  async triggerSuccessHaptic(): Promise<void> {
    if (!memoryCache?.hapticsEnabled) return;
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {}
  },
};

export default VaultService;
