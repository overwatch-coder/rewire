import { reset, store } from '../test-support/secureStore';
import { resolveStatus } from '../services/appStatus';

jest.mock('expo-secure-store', () => require('../test-support/secureStore').secureStoreMock);
jest.mock('expo-local-authentication', () => ({}));
jest.mock('expo-haptics', () => ({}));
jest.mock('expo-crypto', () => ({
  getRandomBytes: (size: number) => Uint8Array.from({ length: size }, () => Math.floor(Math.random() * 256)),
}));

function coldStart() {
  jest.resetModules();
  return require('../services/lock').LockService as typeof import('../services/lock').LockService;
}

async function lockedWith(pin: string) {
  const setup = coldStart();
  await setup.setCredentials({ pin, pattern: [1, 2, 3, 6] });
  const lock = coldStart();
  await lock.load();
  return lock;
}

beforeEach(() => reset());
afterEach(() => jest.restoreAllMocks());

test('a locked vault refuses new credentials', async () => {
  const lock = await lockedWith('7391');
  await expect(lock.setCredentials({ pin: '2580' })).rejects.toThrow('Unlock the vault');
  await expect(lock.setCredentials({ pattern: [7, 8, 9, 6] })).rejects.toThrow('Unlock the vault');
  expect((await lock.verifyPin('2580')).ok).toBe(false);
  expect((await lock.verifyPin('7391')).ok).toBe(true);
});

test('changing one credential while unlocked keeps the other', async () => {
  const lock = await lockedWith('7391');
  await lock.verifyPin('7391');
  await lock.setCredentials({ pin: '8264' });
  expect((await lock.verifyPin('7391')).ok).toBe(false);
  expect((await lock.verifyPin('8264')).ok).toBe(true);
  expect((await lock.verifyPattern([1, 2, 3, 6])).ok).toBe(true);
});

test('weak PINs and short patterns are refused', async () => {
  const lock = coldStart();
  for (const pin of ['1111', '1234', '4321', '12', 'abcd']) {
    await expect(lock.setCredentials({ pin })).rejects.toThrow();
  }
  await expect(lock.setCredentials({ pattern: [1, 2, 3] })).rejects.toThrow();
});

test('the PIN is never stored in plain text', async () => {
  await lockedWith('7391');
  expect([...store.values()].join()).not.toContain('7391');
});

test('lockouts escalate, survive a restart, and block the right PIN', async () => {
  let now = 1_800_000_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  let lock = await lockedWith('7391');
  for (let i = 0; i < 5; i += 1) await lock.verifyPin('0000');

  lock = coldStart();
  expect(await lock.verifyPin('7391')).toEqual({ ok: false, lockedUntil: now + 60_000 });
  now -= 3_600_000; // clock moved back
  expect((await lock.verifyPin('7391')).ok).toBe(false);
  now += 3_600_000 + 61_000;
  expect(await lock.verifyPin('0000')).toEqual({ ok: false, lockedUntil: now + 300_000 });
  now += 301_000;
  expect((await lock.verifyPin('7391')).ok).toBe(true);
});

test('erasing from the lock screen waits a day, survives a restart, and is called off by unlocking', async () => {
  let now = 1_800_000_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  let lock = await lockedWith('7391');
  expect(lock.eraseReadyAt()).toBe(0);

  await lock.requestErase();
  const readyAt = now + 24 * 3_600_000;
  now += 3_600_000;
  await lock.requestErase(); // asking again does not restart the wait
  lock = coldStart();
  await lock.load();
  expect(lock.eraseReadyAt()).toBe(readyAt);

  await lock.verifyPin('0000'); // a wrong PIN changes nothing
  expect(lock.eraseReadyAt()).toBe(readyAt);

  await lock.verifyPin('7391');
  lock = coldStart();
  await new Promise<void>((resolve) => setImmediate(() => resolve()));
  await lock.load();
  expect(lock.eraseReadyAt()).toBe(0);
  expect((await lock.verifyPin('7391')).ok).toBe(true);
});

async function lockedWithQuestion() {
  const setup = coldStart();
  await setup.setCredentials({ pin: '7391', pattern: [1, 2, 3, 6] });
  setup.unlock();
  await setup.setQuestion('Which place do you daydream about?', '  Éze,  France ');
  const lock = coldStart();
  await lock.load();
  return lock;
}

test('the right answer allows one new passcode, without unlocking', async () => {
  const lock = await lockedWithQuestion();
  await expect(lock.setCredentials({ pin: '8264' })).rejects.toThrow('Unlock the vault');
  expect((await lock.verifyAnswer('paris')).ok).toBe(false);
  await expect(lock.setCredentials({ pin: '8264' })).rejects.toThrow('Unlock the vault');

  expect((await lock.verifyAnswer('eze france')).ok).toBe(true);
  expect(lock.isUnlocked()).toBe(false);
  await expect(lock.setCredentials({ pattern: [7, 8, 9, 6] })).rejects.toThrow('Unlock the vault');
  await lock.setCredentials({ pin: '8264' });
  await expect(lock.setCredentials({ pin: '9173' })).rejects.toThrow('Unlock the vault');

  expect((await lock.verifyPin('7391')).ok).toBe(false);
  expect(lock.hasPattern()).toBe(false); // whoever forgot the passcode gets no old pattern
  expect((await lock.verifyPin('8264')).ok).toBe(true);
  expect(lock.hasQuestion()).toBe(true);
});

test('leaving the app takes back the permission to reset', async () => {
  const lock = await lockedWithQuestion();
  await lock.verifyAnswer('eze france');
  lock.handleBackground();
  await expect(lock.setCredentials({ pin: '8264' })).rejects.toThrow('Unlock the vault');
});

test('wrong answers lock out on their own, and survive a restart', async () => {
  let now = 1_800_000_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  let lock = await lockedWithQuestion();
  for (let i = 0; i < 5; i += 1) await lock.verifyPin('0000'); // the passcode being locked out does not matter
  for (let i = 0; i < 5; i += 1) await lock.verifyAnswer('paris');
  lock = coldStart();
  expect(await lock.verifyAnswer('eze france')).toEqual({ ok: false, lockedUntil: now + 60_000 });
  now += 61_000;
  expect((await lock.verifyAnswer('eze france')).ok).toBe(true);
});

test('the question needs an unlocked vault and an answer that is hard to guess', async () => {
  const lock = await lockedWithQuestion();
  await expect(lock.setQuestion('What is my other question?', 'something else')).rejects.toThrow('Unlock the vault');
  await lock.verifyPin('7391');
  for (const answer of ['', 'abc', 'aaaaaa', '1234', 'password', 'daydream', '!!!!!!']) {
    await expect(lock.setQuestion('Which place do you daydream about?', answer)).rejects.toThrow();
  }
  await lock.setQuestion('Which place do you daydream about?', 'القاهرة');
  expect((await lock.verifyAnswer('القاهره!')).ok).toBe(false);
  expect((await lock.verifyAnswer('القاهرة ')).ok).toBe(true);
  expect([...store.values()].join()).not.toContain('القاهرة');
});

test('changing the passcode keeps the question', async () => {
  const lock = await lockedWithQuestion();
  await lock.verifyPin('7391');
  await lock.setCredentials({ pin: '8264' });
  expect(lock.hasQuestion()).toBe(true);
});

test('backgrounding locks, unless a room holds the session open', async () => {
  const lock = await lockedWith('7391');
  await lock.verifyPin('7391');
  const release = lock.holdOpen();
  lock.handleBackground();
  expect(lock.isUnlocked()).toBe(true);
  release();
  expect(lock.isUnlocked()).toBe(false);

  lock.unlock();
  lock.handleBackground();
  expect(lock.isUnlocked()).toBe(false);
});

test('answering a permission prompt in a room does not lock it, but a long absence does', async () => {
  let now = 1_800_000_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  const lock = await lockedWith('7391');
  await lock.verifyPin('7391');
  const away = (ms: number) => {
    const release = lock.holdOpen();
    lock.handleBackground();
    now += ms;
    lock.handleForeground();
    release();
    return lock.isUnlocked();
  };
  expect(away(5_000)).toBe(true);
  expect(away(60_000)).toBe(false);
});

test('app status', () => {
  const vault = (lockConfigured: boolean, userState: 'new' | 'returning' = 'returning') =>
    ({ lockConfigured, userState, ageCheck: 'adult' as const });
  const pin = (isUnlocked: boolean) => ({ hasPin: true, hasQuestion: true, isUnlocked });
  const none = { hasPin: false, hasQuestion: false, isUnlocked: false };
  expect(resolveStatus(null, none, false)).toBe('loading');
  expect(resolveStatus(null, none, true)).toBe('damaged');
  expect(resolveStatus(vault(false, 'new'), none, false)).toBe('new');
  expect(resolveStatus(vault(false), none, false)).toBe('needs-setup');
  expect(resolveStatus(vault(true), none, false)).toBe('damaged');
  expect(resolveStatus(vault(true), pin(false), false)).toBe('locked');
  expect(resolveStatus(vault(false), pin(false), false)).toBe('locked');
  expect(resolveStatus(vault(true), pin(true), false)).toBe('unlocked');
  expect(resolveStatus(vault(true), { ...pin(true), hasQuestion: false }, false)).toBe('needs-question');
  expect(resolveStatus(vault(true), { ...pin(false), hasQuestion: false }, false)).toBe('locked');
});

test('people set up before the age check existed are asked after unlocking', () => {
  const vault = { lockConfigured: true, userState: 'returning' as const, ageCheck: 'unknown' as const };
  expect(resolveStatus(vault, { hasPin: true, hasQuestion: true, isUnlocked: false }, false)).toBe('locked');
  expect(resolveStatus(vault, { hasPin: true, hasQuestion: true, isUnlocked: true }, false)).toBe('age-check');
  expect(resolveStatus({ ...vault, ageCheck: 'adult' }, { hasPin: true, hasQuestion: true, isUnlocked: true }, false)).toBe('unlocked');
});
