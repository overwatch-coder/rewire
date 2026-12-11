import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';

/**
 * Owns the vault credentials, the failed-attempt counter, and whether the
 * current session is unlocked. Screens must go through this module: changing a
 * credential while locked is refused here, not in the UI.
 */

export const LOCK_STORAGE_KEY = 'rewire_lock_v1';
const ITERATIONS = 4_000;
const MINUTE = 60_000;
/** Long enough to answer a system permission prompt, which Android reports as leaving the app. */
const HELD_GRACE = 30_000;
/** Gives the owner time to notice, and unlock, before someone else can erase Rewire. */
export const ERASE_WAIT = 24 * 60 * MINUTE;

interface SecretHash {
  salt: string;
  hash: string;
  iterations: number;
}

interface LockRecord {
  pin?: SecretHash;
  pattern?: SecretHash;
  failedAttempts: number;
  lockedUntil: number;
  lastFailureAt: number;
  /** When someone who could not unlock asked to erase everything. */
  eraseRequestedAt?: number;
}

export type VerifyResult =
  | { ok: true }
  | { ok: false; lockedUntil: number };

const EMPTY: LockRecord = { failedAttempts: 0, lockedUntil: 0, lastFailureAt: 0 };

let record: LockRecord | null = null;
let unlocked = false;
let holds = 0;
let lockOnRelease = false;
let heldSince = 0;
let queue: Promise<unknown> = Promise.resolve();
const listeners = new Set<() => void>();

function serialize<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(task, task);
  queue = result.catch(() => {});
  return result;
}

function emit() {
  listeners.forEach((listener) => listener());
}

async function hashSecret(secret: string, saltHex: string, iterations: number): Promise<string> {
  return bytesToHex(
    await pbkdf2Async(sha256, utf8ToBytes(secret), hexToBytes(saltHex), { c: iterations, dkLen: 32 })
  );
}

async function createHash(secret: string): Promise<SecretHash> {
  const salt = bytesToHex(Crypto.getRandomBytes(16));
  return { salt, hash: await hashSecret(secret, salt, ITERATIONS), iterations: ITERATIONS };
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i += 1) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}

/** First four misses are free, then each miss costs progressively more. */
export function lockoutDuration(failedAttempts: number): number {
  if (failedAttempts < 5) return 0;
  return [1, 5, 15][failedAttempts - 5] * MINUTE || 60 * MINUTE;
}

const PREDICTABLE_PIN = /^(\d)\1{3}$|^(0123|1234|2345|3456|4567|5678|6789|9876|8765|7654|6543|5432|4321|3210)$/;

export function isPredictablePin(pin: string): boolean {
  return PREDICTABLE_PIN.test(pin);
}

function patternSecret(nodes: number[]): string {
  return nodes.join('-');
}

async function readRecord(): Promise<LockRecord> {
  if (record) return record;
  const stored = await SecureStore.getItemAsync(LOCK_STORAGE_KEY);
  record = stored ? { ...EMPTY, ...JSON.parse(stored) } : { ...EMPTY };
  return record as LockRecord;
}

async function writeRecord(next: LockRecord): Promise<void> {
  await SecureStore.setItemAsync(LOCK_STORAGE_KEY, JSON.stringify(next));
  record = next;
}

async function verify(kind: 'pin' | 'pattern', secret: string): Promise<VerifyResult> {
  return serialize(async () => {
    const current = await readRecord();
    const stored = current[kind];
    const now = Date.now();
    // Moving the clock back must not shorten a lockout.
    const clockRolledBack = now < current.lastFailureAt;
    const lockedUntil = clockRolledBack
      ? now + lockoutDuration(current.failedAttempts)
      : current.lockedUntil;
    if (lockedUntil > now) return { ok: false, lockedUntil };
    if (!stored) return { ok: false, lockedUntil: 0 };

    // Persist the miss before checking, so killing the app cannot skip it.
    const failedAttempts = current.failedAttempts + 1;
    const duration = lockoutDuration(failedAttempts);
    const pending: LockRecord = {
      ...current,
      failedAttempts,
      lastFailureAt: now,
      lockedUntil: duration ? now + duration : 0,
    };
    await writeRecord(pending);

    const candidate = await hashSecret(secret, stored.salt, stored.iterations);
    if (!safeEqual(candidate, stored.hash)) return { ok: false, lockedUntil: pending.lockedUntil };

    await writeRecord({ ...pending, failedAttempts: 0, lastFailureAt: 0, lockedUntil: 0 });
    LockService.unlock();
    return { ok: true };
  });
}

export const LockService = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  /** Throws when secure storage cannot be read. */
  async load(): Promise<void> {
    await readRecord();
  },

  hasPin: () => Boolean(record?.pin),
  hasPattern: () => Boolean(record?.pattern),
  lockedUntil: () => record?.lockedUntil ?? 0,
  isUnlocked: () => unlocked,

  /** Also calls off a pending erase: the owner is clearly here. */
  unlock() {
    unlocked = true;
    if (record?.eraseRequestedAt) LockService.cancelErase().catch(() => {});
    emit();
  },

  /** When a requested erase is allowed, or 0 if none was requested. */
  eraseReadyAt: () => (record?.eraseRequestedAt ? record.eraseRequestedAt + ERASE_WAIT : 0),

  /** Starts the wait. Asking again does not restart it. */
  async requestErase(): Promise<void> {
    await serialize(async () => {
      const current = await readRecord();
      if (!current.eraseRequestedAt) await writeRecord({ ...current, eraseRequestedAt: Date.now() });
    });
    emit();
  },

  async cancelErase(): Promise<void> {
    await serialize(async () => {
      await writeRecord({ ...(await readRecord()), eraseRequestedAt: undefined });
    });
    emit();
  },

  lock() {
    if (!unlocked) return;
    unlocked = false;
    emit();
  },

  /** Keeps the session open in the background, e.g. during a live audio room. */
  holdOpen(): () => void {
    holds += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      holds -= 1;
      if (holds === 0 && lockOnRelease) {
        lockOnRelease = false;
        LockService.lock();
      }
    };
  },

  handleBackground() {
    if (holds === 0) this.lock();
    else if (!lockOnRelease) {
      lockOnRelease = true;
      heldSince = Date.now();
    }
  },

  handleForeground() {
    if (lockOnRelease && Date.now() - heldSince < HELD_GRACE) lockOnRelease = false;
  },

  /** Sets credentials. Refused when a PIN already exists and the vault is locked. */
  async setCredentials(next: { pin?: string; pattern?: number[] }): Promise<void> {
    await serialize(async () => {
      const current = await readRecord();
      if (current.pin && !unlocked) throw new Error('Unlock the vault before changing its lock.');
      if (next.pin !== undefined && (!/^\d{4}$/.test(next.pin) || isPredictablePin(next.pin))) {
        throw new Error('Choose a less predictable 4-digit passcode.');
      }
      if (next.pattern !== undefined && next.pattern.length < 4) {
        throw new Error('Connect at least 4 dots.');
      }
      await writeRecord({
        ...EMPTY,
        pin: next.pin !== undefined ? await createHash(next.pin) : current.pin,
        pattern: next.pattern !== undefined ? await createHash(patternSecret(next.pattern)) : current.pattern,
      });
    });
    emit();
  },

  /** Moves plain-text credentials from older vaults into hashed storage. */
  async importLegacy(pin: string, pattern: number[]): Promise<void> {
    await serialize(async () => {
      const current = await readRecord();
      if (current.pin) return;
      await writeRecord({
        ...EMPTY,
        pin: /^\d{4}$/.test(pin) ? await createHash(pin) : undefined,
        pattern: pattern.length >= 4 ? await createHash(patternSecret(pattern)) : undefined,
      });
    });
  },

  verifyPin: (pin: string) => verify('pin', pin),
  verifyPattern: (nodes: number[]) => verify('pattern', patternSecret(nodes)),

  async erase(): Promise<void> {
    await serialize(async () => {
      await SecureStore.deleteItemAsync(LOCK_STORAGE_KEY);
      record = { ...EMPTY };
    });
    lockOnRelease = false;
    unlocked = false;
    emit();
  },
};
