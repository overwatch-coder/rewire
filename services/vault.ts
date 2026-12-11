import * as SecureStore from 'expo-secure-store';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Haptics from 'expo-haptics';
import { LockService } from './lock';
import { rollOverHabits, toDateKey } from './habits';
import type { Contact, HelpKind } from './help';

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
  /** Where a guide message came from. Older ones have none. */
  source?: 'ai' | 'written' | 'safety';
  /** What the guide suggested doing, so it does not repeat itself. */
  idea?: string;
  /** For a safety reply: which help to show first. */
  help?: HelpKind;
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
  /** Result of the one-time age check. The birth date itself is never stored. */
  ageCheck: 'unknown' | 'adult' | 'minor';
  companion: 'Alex' | 'Maya' | 'Sam' | 'Kai';
  decoyIcon: 'Calculator' | 'Notes' | 'Rewire' | 'Custom';
  customDisguiseName: string;
  customDisguiseIcon: DisguiseIconKey;
  inAppDisguiseHeader?: boolean;
  hapticsEnabled: boolean;
  biometricsEnabled: boolean;
  lockMethod: LockMethod;
  lockConfigured: boolean;
  streakStartTimestamp: number;
  goals: string[];
  triggers: string[];
  milestoneDays: number;
  lastPledgeDate: string | null;
  urgesPassed: number;
  /** When recent urges were ridden out, oldest first. */
  urgeTimes: number[];
  graceShields: number;
  selectedMood: string;
  moodByDay: Record<string, string>;
  slipDays: Array<number | string>;
  slipLogs: SlipLogEntry[];
  gameContentHistory: GameContentHistory;
  habits: HabitItem[];
  /** Local date the habits' doneToday flags belong to. */
  habitsDate: string;
  journalMessages: JournalMessage[];
  /** Whether the guide may use an AI model on this phone. */
  aiGuide: boolean;
  /** People to call or text from the help screen. Never contacted by the app. */
  contacts: Contact[];
  /** Chosen on the help screen. Otherwise it is worked out from the phone's time zone. */
  helpCountry?: string;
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

const DEFAULT_STATE: VaultState = {
  userState: 'new',
  ageCheck: 'unknown',
  companion: 'Alex',
  decoyIcon: 'Rewire',
  customDisguiseName: 'Weather',
  customDisguiseIcon: 'CloudSun',
  inAppDisguiseHeader: false,
  hapticsEnabled: false,
  biometricsEnabled: true,
  lockMethod: 'biometric',
  lockConfigured: false,
  streakStartTimestamp: Date.now(),
  goals: ['Mental Clarity', 'Self-Respect'],
  triggers: ['Bed Curfew', 'Stress SOS'],
  milestoneDays: 7,
  lastPledgeDate: null,
  urgesPassed: 0,
  urgeTimes: [],
  graceShields: 0,
  selectedMood: '',
  moodByDay: {},
  slipDays: [],
  slipLogs: [],
  gameContentHistory: { recentWords: [], recentSortItems: [] },
  habits: DEFAULT_HABITS,
  habitsDate: '',
  journalMessages: DEFAULT_JOURNAL,
  aiGuide: true,
  contacts: [],
};

const STORAGE_KEY = 'rewire_ondevice_vault_v4';
const LEGACY_STORAGE_KEY = 'rewire_ondevice_vault_v3';
const JOURNAL_INDEX_KEY = 'rewire_journal_index_v1';
const JOURNAL_INDEX_PAGE_PREFIX = 'rewire_journal_index_page_';
const JOURNAL_MESSAGE_PREFIX = 'rewire_journal_message_';
// Written by Theme.ts and communityIdentity.ts.
const EXTRA_STORAGE_KEYS = [
  'rewire_theme_cartwise_v1',
  'rewire_community_installation_id_v1',
];
const JOURNAL_CHUNK_CHARACTERS = 350;
const JOURNAL_INDEX_PAGE_SIZE = 40;

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function splitJournalText(text: string): string[] {
  const characters = Array.from(text);
  const chunks: string[] = [];
  for (let index = 0; index < characters.length; index += JOURNAL_CHUNK_CHARACTERS) {
    chunks.push(characters.slice(index, index + JOURNAL_CHUNK_CHARACTERS).join(''));
  }
  return chunks.length ? chunks : [''];
}

type Listener = (state: VaultState) => void;
export type VaultPatch = Partial<VaultState> | ((current: VaultState) => Partial<VaultState>);

const listeners = new Set<Listener>();
let memoryCache: VaultState | null = null;
let loading: Promise<VaultState> | null = null;
let saveQueue: Promise<unknown> = Promise.resolve();
let journalIndexCache: { entries: string[]; pageCount: number; pages: string[][] } | null = null;
let hasPersistedVault = false;
let hasLegacyVault = false;

function serialize<T>(task: () => Promise<T>): Promise<T> {
  const result = saveQueue.then(task, task);
  saveQueue = result.catch(() => {});
  return result;
}

function publish(state: VaultState) {
  memoryCache = state;
  listeners.forEach((listener) => listener(state));
}

export const VaultService = {
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    if (memoryCache) {
      listener(memoryCache);
    } else {
      // A failed read is reported by useAppStatus, which blocks every screen.
      this.loadState().then((state) => {
        if (listeners.has(listener)) listener(state);
      }).catch(() => {});
    }
    return () => {
      listeners.delete(listener);
    };
  },

  /**
   * Loads the vault once. Rejects when storage cannot be read: falling back to
   * defaults would let the next save overwrite the person's real data.
   */
  loadState(): Promise<VaultState> {
    if (memoryCache) return Promise.resolve(memoryCache);
    loading ??= this.readState().then((state) => {
      // Keep whatever a save published while this read was finishing.
      memoryCache ??= state;
      return memoryCache;
    }).finally(() => {
      loading = null;
    });
    return loading;
  },

  async readState(): Promise<VaultState> {
    await LockService.load();
    const currentData = await SecureStore.getItemAsync(STORAGE_KEY);
    const data = currentData ?? (await SecureStore.getItemAsync(LEGACY_STORAGE_KEY));
    hasPersistedVault = Boolean(currentData);
    hasLegacyVault = Boolean(!currentData && data);
    journalIndexCache = null;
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
            const parsedPages = pages.map((page) => {
              if (!page) return [];
              const parsedPage = JSON.parse(page);
              return Array.isArray(parsedPage) ? parsedPage.map(String) : [];
            });
            ids = parsedPages.flat();
            journalIndexCache = { entries: ids, pageCount, pages: parsedPages };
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
      const { vaultPin, vaultPattern, pinFailedAttempts: _attempts, pinLockedUntil: _until,
        patternConfigured: _pattern, passcodeConfigured: _passcode, ...saved } = parsed;
      const hadLegacyPin = typeof vaultPin === 'string' && vaultPin !== '' && vaultPin !== '1234';
      if (hadLegacyPin && !LockService.hasPin()) {
        await LockService.importLegacy(vaultPin, Array.isArray(vaultPattern) ? vaultPattern : []);
      }
      const merged: VaultState = {
        ...DEFAULT_STATE,
        ...saved,
        lockConfigured: vaultPin === undefined ? saved.lockConfigured === true : hadLegacyPin,
        habits: saved.habits ?? DEFAULT_HABITS,
        journalMessages,
        slipDays: saved.slipDays ?? [],
        slipLogs: saved.slipLogs ?? [],
        moodByDay: saved.moodByDay ?? {},
        urgeTimes: Array.isArray(saved.urgeTimes) ? saved.urgeTimes.filter(Number.isFinite) : [],
        aiGuide: saved.aiGuide !== false,
        contacts: Array.isArray(saved.contacts)
          ? saved.contacts.filter((contact: Contact) => typeof contact?.name === 'string' && typeof contact?.phone === 'string').slice(0, 3)
          : [],
        hapticsEnabled: saved.hapticsEnabled === true,
        gameContentHistory: {
          recentWords: stringList(saved.gameContentHistory?.recentWords).slice(-20),
          recentSortItems: stringList(saved.gameContentHistory?.recentSortItems).slice(-10),
        },
      };
      return { ...merged, ...rollOverHabits(merged, toDateKey(new Date())) };
    }
    return { ...DEFAULT_STATE, habitsDate: toDateKey(new Date()), streakStartTimestamp: Date.now() };
  },

  /** Clears yesterday's check marks when the local date changes. */
  async refreshForToday(): Promise<void> {
    const today = toDateKey(new Date());
    const state = await this.loadState();
    if (state.habitsDate !== today) await this.saveState((current) => rollOverHabits(current, today));
  },

  /**
   * Saves run one at a time. Pass a function when the new value depends on the
   * current one, so a save that finishes in between is not overwritten.
   */
  saveState(change: VaultPatch): Promise<VaultState> {
    return serialize(() => this.writeState(change));
  },

  async writeState(change: VaultPatch): Promise<VaultState> {
    const current = await this.loadState();
    const patch = typeof change === 'function' ? change(current) : change;
    const updated: VaultState = { ...current, ...patch };
    const patchKeys = Object.keys(patch);
    const onlyJournal = hasPersistedVault && patchKeys.length > 0 && patchKeys.every((key) => key === 'journalMessages');
    try {
      if (patch.journalMessages || !journalIndexCache) {
        let oldEntries: string[];
        let oldPageCount: number;
        let oldPages: string[][];
        let hadIndex: boolean;
        if (journalIndexCache) {
          oldEntries = journalIndexCache.entries;
          oldPageCount = journalIndexCache.pageCount;
          oldPages = journalIndexCache.pages;
          hadIndex = true;
        } else {
          const oldIndexData = await SecureStore.getItemAsync(JOURNAL_INDEX_KEY);
          hadIndex = Boolean(oldIndexData);
          const oldIndex = oldIndexData ? JSON.parse(oldIndexData) : [];
          oldEntries = Array.isArray(oldIndex) ? oldIndex.map(String) : [];
          oldPageCount = Number.isInteger(oldIndex?.pageCount) ? Math.max(0, Math.min(1000, oldIndex.pageCount)) : 0;
          oldPages = [];
          if (oldPageCount) {
            const rawPages = await Promise.all(Array.from({ length: oldPageCount }, (_, page) =>
              SecureStore.getItemAsync(`${JOURNAL_INDEX_PAGE_PREFIX}${page}`)
            ));
            oldPages = rawPages.map((page) => {
              if (!page) return [];
              const parsedPage = JSON.parse(page);
              return Array.isArray(parsedPage) ? parsedPage.map(String) : [];
            });
            oldEntries = oldPages.flat();
          }
        }
        const messages = patch.journalMessages ?? current.journalMessages;
        const ids = messages.map((_, index) => `entry_${index}`);
        const indexEntries: string[] = [];
        for (let messageIndex = 0; messageIndex < messages.length; messageIndex += 1) {
          const message = messages[messageIndex];
          const chunks = splitJournalText(message.text);
          indexEntries.push(`${ids[messageIndex]}|${chunks.length}`);
          const alreadyStored = oldEntries[messageIndex] === indexEntries[messageIndex] &&
            current.journalMessages[messageIndex] === message;
          if (alreadyStored) continue;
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
        const pageWrites: Promise<void>[] = [];
        for (let index = 0; index < pages.length; index += 1) {
          const nextPage = pages[index];
          const prevPage = oldPages[index];
          const unchanged = prevPage && prevPage.length === nextPage.length && prevPage.every((entry, i) => entry === nextPage[i]);
          if (!unchanged) {
            pageWrites.push(SecureStore.setItemAsync(`${JOURNAL_INDEX_PAGE_PREFIX}${index}`, JSON.stringify(nextPage)));
          }
        }
        if (pageWrites.length) await Promise.all(pageWrites);
        if (!hadIndex || pages.length !== oldPageCount) {
          await SecureStore.setItemAsync(JOURNAL_INDEX_KEY, JSON.stringify({ pageCount: pages.length }));
        }
        const retainedIds = new Set(ids);
        const currentChunkCounts = new Map(indexEntries.map((entry) => {
          const [id, count] = entry.split('|');
          return [id, Number(count) || 1] as const;
        }));
        const shrinkDeletes = oldEntries.flatMap((entry) => {
          const oldMatch = /^(.*)\|(\d+)$/.exec(String(entry));
          if (!oldMatch) return [];
          const id = oldMatch[1].replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
          const oldCount = Math.min(1000, Number(oldMatch[2]) || 1);
          const currentCount = currentChunkCounts.get(id);
          if (currentCount === undefined || currentCount >= oldCount) return [];
          return Array.from({ length: oldCount - currentCount }, (_, offset) =>
            SecureStore.deleteItemAsync(`${JOURNAL_MESSAGE_PREFIX}${id}_${currentCount + offset}`).catch(() => {})
          );
        });
        if (shrinkDeletes.length) await Promise.all(shrinkDeletes);
        const removedEntries = oldEntries
          .filter((entry) => !retainedIds.has(String(entry).replace(/\|\d+$/, '')
            .replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80)));
        if (removedEntries.length) {
          await Promise.all(removedEntries.map(async (entry) => {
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
        }
        if (oldPageCount > pages.length) {
          await Promise.all(Array.from({ length: oldPageCount - pages.length }, (_, index) =>
            SecureStore.deleteItemAsync(`${JOURNAL_INDEX_PAGE_PREFIX}${pages.length + index}`).catch(() => {})
          ));
        }
        journalIndexCache = { entries: indexEntries, pageCount: pages.length, pages };
      }
      if (!onlyJournal) {
        const persistedState: Partial<VaultState> = { ...updated };
        delete persistedState.journalMessages;
        await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(persistedState));
        hasPersistedVault = true;
      }
      if (hasLegacyVault) {
        await SecureStore.deleteItemAsync(LEGACY_STORAGE_KEY).catch(() => {});
        hasLegacyVault = false;
      }
      publish(updated);
      return updated;
    } catch (e) {
      journalIndexCache = null;
      console.warn('Unable to save private data on this device:', e);
      throw e;
    }
  },

  /** Permanently removes everything this app stored on the device. */
  async eraseAll(): Promise<void> {
    await serialize(async () => {
      const indexed = await this.journalKeys();
      const keys = [...indexed, JOURNAL_INDEX_KEY, STORAGE_KEY, LEGACY_STORAGE_KEY, ...EXTRA_STORAGE_KEYS];
      for (const key of keys) await SecureStore.deleteItemAsync(key);
      await LockService.erase();
      journalIndexCache = null;
      hasPersistedVault = false;
      hasLegacyVault = false;
      publish({
        ...DEFAULT_STATE,
        habitsDate: toDateKey(new Date()),
        streakStartTimestamp: Date.now(),
      });
    });
  },

  /** Journal keys to erase. If storage cannot be read, sweeps the likely range instead. */
  async journalKeys(): Promise<string[]> {
    try {
      return await this.findJournalKeys();
    } catch {
      const keys = Array.from({ length: 50 }, (_, page) => `${JOURNAL_INDEX_PAGE_PREFIX}${page}`);
      for (let entry = 0; entry < 500; entry += 1) {
        for (let chunk = 0; chunk < 10; chunk += 1) keys.push(`${JOURNAL_MESSAGE_PREFIX}entry_${entry}_${chunk}`);
      }
      return keys;
    }
  },

  async findJournalKeys(): Promise<string[]> {
    const read = (key: string) => SecureStore.getItemAsync(key);
    const keys = new Set<string>();
    const entryIds = new Set<string>();

    // Older vaults kept the entry ids in the index itself; newer ones use pages.
    const collectIds = (json: string | null) => {
      try {
        const entries: unknown = JSON.parse(json || '[]');
        for (const entry of Array.isArray(entries) ? entries : []) {
          entryIds.add(String(entry).split('|')[0].replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80));
        }
      } catch {
        // A corrupt page has no readable ids; the positional sweep covers it.
      }
    };
    collectIds(await read(JOURNAL_INDEX_KEY));
    for (let page = 0; page < 1000; page += 1) {
      const key = `${JOURNAL_INDEX_PAGE_PREFIX}${page}`;
      const json = await read(key);
      if (json === null) break;
      keys.add(key);
      collectIds(json);
    }

    const collectChunks = async (id: string): Promise<boolean> => {
      let chunk = 0;
      for (; chunk < 1000; chunk += 1) {
        const key = `${JOURNAL_MESSAGE_PREFIX}${id}_${chunk}`;
        if (await read(key) === null) break;
        keys.add(key);
      }
      return chunk > 0;
    };
    for (const id of entryIds) {
      keys.add(`${JOURNAL_MESSAGE_PREFIX}${id}`);
      await collectChunks(id);
    }
    // Entry ids are positional, so also look past what the index mentions.
    for (let entry = 0, misses = 0; misses < 20 && entry < 2000; entry += 1) {
      misses = await collectChunks(`entry_${entry}`) ? 0 : misses + 1;
    }
    return [...keys];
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

  /**
   * Checks this is the phone's owner, by whatever unlocks the phone itself.
   * Never grants access to the vault. True when the phone has no lock.
   */
  async confirmPhoneOwner(promptMessage: string): Promise<boolean> {
    try {
      const level = await LocalAuthentication.getEnrolledLevelAsync();
      if (level === LocalAuthentication.SecurityLevel.NONE) return true;
      return (await LocalAuthentication.authenticateAsync({ promptMessage })).success;
    } catch {
      return false;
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
        // Someone who knows the phone's passcode must not get in with it.
        disableDeviceFallback: true,
        cancelLabel: 'Cancel',
      });

      if (result.success) {
        void this.triggerSuccessHaptic();
        return true;
      } else {
        void this.triggerErrorHaptic();
        return false;
      }
    } catch {
      void this.triggerErrorHaptic();
      return false;
    }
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
