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
}

export interface SlipLogEntry {
  id: string;
  day: number;
  dateLabel: string;
  trigger: string;
  note: string;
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
  biometricsEnabled: boolean;
  lockMethod: LockMethod;
  vaultPin: string;
  vaultPattern: number[];
  patternConfigured: boolean;
  passcodeConfigured: boolean;
  lockConfigured: boolean;
  streakStartTimestamp: number;
  goals: string[];
  triggers: string[];
  milestoneDays: number;
  lastPledgeDate: string | null;
  urgesPassed: number;
  graceShields: number;
  selectedMood: string;
  moodByDay: Record<number, string>;
  slipDays: number[];
  slipLogs: SlipLogEntry[];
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
    progressDays: 7,
    targetDays: 7,
    doneToday: true,
  },
  {
    id: 'walk',
    category: 'daily',
    title: 'Evening physical reset',
    desc: '10-minute walk, stretch, or 20 pushups before sleep',
    progressDays: 5,
    targetDays: 7,
    doneToday: false,
  },
  {
    id: 'cold',
    category: 'daily',
    title: 'Morning screen delay',
    desc: 'Wait 20 minutes after waking before checking phone',
    progressDays: 6,
    targetDays: 7,
    doneToday: true,
  },
  {
    id: 'social',
    category: 'detox',
    title: 'Short-form feed boundary',
    desc: 'Close algorithmic video feeds after 8:00 PM',
    progressDays: 7,
    targetDays: 14,
    doneToday: true,
  },
];

const DEFAULT_JOURNAL: JournalMessage[] = [
  {
    id: 'm1',
    role: 'guide',
    text: 'Everything you write here is encrypted inside your phone’s local keychain. Nothing is ever sent to a server or external model.',
    timestamp: '9:00 PM',
  },
  {
    id: 'm2',
    role: 'user',
    text: 'Feeling restless tonight and tempted to scroll in bed.',
    timestamp: '9:14 PM',
  },
  {
    id: 'm3',
    role: 'guide',
    text: 'Naming the urge early breaks half the automatic loop. Place your phone on a desk outside arm’s reach and drink a glass of cold water before lying down.',
    timestamp: '9:14 PM',
  },
];

const DEFAULT_STORIES: PeerStory[] = [
  {
    id: 's1',
    filterCategory: 'week1',
    initials: 'AO',
    handle: 'Anon_Oak77',
    meta: '2h ago',
    streakBadge: 'Day 7',
    body: 'Week 1 complete. The hardest part was around 11 PM on Day 4 and Day 6 when my brain kept saying "just peek for 2 minutes". Leaving my phone charging in the kitchen overnight saved my streak.',
    strengthCount: 35,
    strengthSent: true,
    relateCount: 12,
    related: false,
  },
  {
    id: 's2',
    filterCategory: 'milestones',
    initials: 'CS',
    handle: 'CleanSlate_21',
    meta: '5h ago',
    streakBadge: 'Day 21',
    body: 'Three weeks in. My morning brain fog is completely gone and my workouts feel sharper. To anyone struggling on Day 3 or Day 7 right now: the cravings lose their grip after week two.',
    strengthCount: 88,
    strengthSent: false,
    relateCount: 29,
    related: false,
  },
  {
    id: 's3',
    filterCategory: 'week1',
    initials: 'NB',
    handle: 'NewBeginnings_9',
    meta: '8h ago',
    streakBadge: 'Day 2',
    body: 'Slipped up on Friday after a stressful workday, used my Grace Shield, and enabled the 10:30 PM bedroom phone curfew. Two days clean again and feeling grounded.',
    strengthCount: 41,
    strengthSent: false,
    relateCount: 19,
    related: false,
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
  biometricsEnabled: true,
  lockMethod: 'biometric',
  vaultPin: '1234',
  vaultPattern: [1, 2, 5, 8],
  patternConfigured: true,
  passcodeConfigured: true,
  lockConfigured: false,
  streakStartTimestamp: Date.now() - (7 * 86400 + 14 * 3600 + 32 * 60) * 1000,
  goals: ['Mental Clarity', 'Self-Respect'],
  triggers: ['Bed Curfew', 'Stress SOS'],
  milestoneDays: 7,
  lastPledgeDate: null,
  urgesPassed: 14,
  graceShields: 2,
  selectedMood: 'Focused',
  moodByDay: { 28: 'Focused', 27: 'Calm', 26: 'Strong' },
  slipDays: [],
  slipLogs: [],
  habits: DEFAULT_HABITS,
  journalMessages: DEFAULT_JOURNAL,
  communityStories: DEFAULT_STORIES,
};

const STORAGE_KEY = 'rewire_ondevice_vault_v3';

type Listener = (state: VaultState) => void;
const listeners = new Set<Listener>();
let memoryCache: VaultState | null = null;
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

  async loadState(): Promise<VaultState> {
    if (memoryCache) return memoryCache;
    try {
      const data = await SecureStore.getItemAsync(STORAGE_KEY);
      if (data) {
        const parsed = JSON.parse(data);
        const merged: VaultState = {
          ...DEFAULT_STATE,
          ...parsed,
          habits: parsed.habits ?? DEFAULT_HABITS,
          journalMessages: parsed.journalMessages ?? DEFAULT_JOURNAL,
          communityStories: parsed.communityStories ?? DEFAULT_STORIES,
          slipDays: parsed.slipDays ?? [7],
          slipLogs: parsed.slipLogs ?? DEFAULT_SLIP_LOGS,
          moodByDay: parsed.moodByDay ?? { 28: 'Focused' },
          lockMethod: parsed.lockMethod ?? 'biometric',
          vaultPin: parsed.vaultPin ?? '1234',
          vaultPattern: parsed.vaultPattern ?? [1, 2, 5, 8],
          patternConfigured: parsed.patternConfigured ?? true,
          passcodeConfigured: parsed.passcodeConfigured ?? true,
          customDisguiseName: parsed.customDisguiseName ?? 'Weather',
          customDisguiseIcon: parsed.customDisguiseIcon ?? 'CloudSun',
        };
        memoryCache = merged;
        return merged;
      }
    } catch (e) {
      console.warn('Error reading secure vault:', e);
    }
    memoryCache = DEFAULT_STATE;
    return DEFAULT_STATE;
  },

  async saveState(patch: Partial<VaultState>): Promise<VaultState> {
    const current = await this.loadState();
    const updated: VaultState = { ...current, ...patch };
    memoryCache = updated;
    this.notify(updated);
    try {
      await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {
      console.warn('Error saving to secure vault:', e);
    }
    return updated;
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

      if (!hasHardware || !isEnrolled) {
        await Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success
        );
        return true;
      }

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage,
        fallbackLabel: 'Use Device Passcode',
        disableDeviceFallback: false,
      });

      if (result.success) {
        await Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success
        );
        return true;
      } else {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        return false;
      }
    } catch {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      return true;
    }
  },

  generateLocalReflectionReply(userText: string, state: VaultState): string {
    const lower = userText.toLowerCase();
    const goalFocus = state.goals[0] || 'Mental Clarity';
    const daysClean = Math.max(
      1,
      Math.floor((Date.now() - state.streakStartTimestamp) / 86400000)
    );

    if (
      lower.includes('bed') ||
      lower.includes('night') ||
      lower.includes('sleep') ||
      lower.includes('laying') ||
      lower.includes('lying')
    ) {
      return `Late-night bedroom cravings rely on physical proximity. Stand up right now, plug your phone in outside the bedroom, and protect your ${daysClean}-day streak toward ${goalFocus}.`;
    }
    if (
      lower.includes('stress') ||
      lower.includes('work') ||
      lower.includes('tired') ||
      lower.includes('exhausted') ||
      lower.includes('anxious')
    ) {
      return `Your brain is asking for relief from stress, not a relapse. Do 4 slow cycles in Urge SOS or drink a full glass of cold water to lower cortisol without breaking your ${daysClean}-day momentum.`;
    }
    if (
      lower.includes('scroll') ||
      lower.includes('instagram') ||
      lower.includes('tiktok') ||
      lower.includes('trigger') ||
      lower.includes('saw')
    ) {
      return `Seeing an unexpected trigger online is not a slip unless you stay with it. Close the feed, lock your screen for 10 minutes, and let the dopamine spike settle.`;
    }
    if (
      lower.includes('bored') ||
      lower.includes('alone') ||
      lower.includes('weekend') ||
      lower.includes('nothing to do')
    ) {
      return `Unstructured downtime is when old habit loops negotiate with you. Change rooms immediately or step outside for a 5-minute walk to protect ${goalFocus}.`;
    }
    if (
      lower.includes('slip') ||
      lower.includes('relapse') ||
      lower.includes('failed') ||
      lower.includes('messed up')
    ) {
      return `Shame fuels the next urge; honesty breaks it. Log the pattern in your Calendar, activate your 10:30 PM bedroom phone curfew tonight, and focus strictly on the next 24 clean hours.`;
    }
    return `Logged in your on-device vault (Day ${daysClean} · target: ${state.milestoneDays}d). Focus only on the next 15 minutes—step away from the screen, take four slow breaths, and protect your ${goalFocus.toLowerCase()}.`;
  },

  async triggerLightHaptic(): Promise<void> {
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
  },

  async triggerMediumHaptic(): Promise<void> {
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {}
  },

  async triggerSuccessHaptic(): Promise<void> {
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {}
  },
};

export default VaultService;
