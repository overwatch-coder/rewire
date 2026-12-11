import { failReads, ops, reset, store } from '../test-support/secureStore';

jest.mock('expo-secure-store', () => require('../test-support/secureStore').secureStoreMock);
jest.mock('expo-local-authentication', () => ({}));
jest.mock('expo-haptics', () => ({}));
jest.mock('expo-crypto', () => ({
  getRandomBytes: (size: number) => Uint8Array.from({ length: size }, (_, i) => (i * 37 + 11) % 256),
}));

const VAULT = 'rewire_ondevice_vault_v4';

/** A fresh copy of the modules is what a cold start looks like. */
function coldStart() {
  jest.resetModules();
  return {
    vault: require('../services/vault').VaultService as typeof import('../services/vault').VaultService,
    lock: require('../services/lock').LockService as typeof import('../services/lock').LockService,
    status: require('../services/appStatus') as typeof import('../services/appStatus'),
  };
}

const message = (text: string) => ({ id: text, role: 'user' as const, text, timestamp: '9:00 PM' });

beforeEach(() => reset());

describe('reading', () => {
  test('a failed read never overwrites saved data', async () => {
    const first = coldStart();
    await first.vault.saveState({ userState: 'returning', urgesPassed: 42 });
    const before = store.get(VAULT);

    failReads(new Error('keystore busy'));
    const second = coldStart();
    await expect(second.vault.loadState()).rejects.toThrow('keystore busy');
    await expect(second.vault.saveState({ urgesPassed: 1 })).rejects.toThrow();
    expect(store.get(VAULT)).toBe(before);

    failReads(null);
    expect((await second.vault.loadState()).urgesPassed).toBe(42);
  });

  test('corrupt data is refused, not replaced', async () => {
    store.set(VAULT, '{not json');
    const { vault } = coldStart();
    await expect(vault.loadState()).rejects.toThrow();
    expect(store.get(VAULT)).toBe('{not json');
  });
});

describe('saving', () => {
  test('simultaneous saves are all kept', async () => {
    const { vault } = coldStart();
    await Promise.all(Array.from({ length: 10 }, () =>
      vault.saveState((current) => ({ urgesPassed: current.urgesPassed + 1 }))));
    const reopened = coldStart();
    expect((await reopened.vault.loadState()).urgesPassed).toBe(10);
  });

  test('one failed save does not block the next', async () => {
    const { vault } = coldStart();
    await vault.loadState();
    await expect(vault.saveState(() => { throw new Error('bad update'); })).rejects.toThrow('bad update');
    await vault.saveState({ urgesPassed: 3 });
    expect((await coldStart().vault.loadState()).urgesPassed).toBe(3);
  });

  test('long journals survive a restart, an append and a clear', async () => {
    const long = 'é😀x'.repeat(400);
    const { vault } = coldStart();
    const many = Array.from({ length: 95 }, (_, i) => message(`note ${i}`));
    await vault.saveState({ journalMessages: [message(long), ...many] });
    await vault.saveState((current) => ({ journalMessages: [...current.journalMessages, message('last')] }));

    const second = coldStart();
    const restored = (await second.vault.loadState()).journalMessages;
    expect(restored).toHaveLength(97);
    expect(restored[0].text).toBe(long);
    expect(restored[96].text).toBe('last');

    await second.vault.saveState({ journalMessages: [message('only')] });
    const third = (await coldStart().vault.loadState()).journalMessages;
    expect(third.map((item) => item.text)).toEqual(['only']);
    expect([...store.keys()].filter((key) => key.startsWith('rewire_journal_message_'))).toHaveLength(1);
  });

  test('appending a message only writes the new message and its index page', async () => {
    const { vault } = coldStart();
    await vault.saveState({ journalMessages: Array.from({ length: 40 }, (_, i) => message(`m${i}`)) });

    ops.length = 0;
    // Crossing onto page 1 writes the message, page 1, and updates pageCount (never re-reads or rewrites page 0 or VAULT).
    await vault.saveState((current) => ({ journalMessages: [...current.journalMessages, message('m40')] }));
    expect(ops).toEqual([
      { op: 'set', key: 'rewire_journal_message_entry_40_0' },
      { op: 'set', key: 'rewire_journal_index_page_1' },
      { op: 'set', key: 'rewire_journal_index_v1' },
    ]);

    ops.length = 0;
    // Another message on page 1 only writes the message and page 1 (2 calls total).
    await vault.saveState((current) => ({ journalMessages: [...current.journalMessages, message('m41')] }));
    expect(ops).toEqual([
      { op: 'set', key: 'rewire_journal_message_entry_41_0' },
      { op: 'set', key: 'rewire_journal_index_page_1' },
    ]);

    const reopened = (await coldStart().vault.loadState()).journalMessages;
    expect(reopened).toHaveLength(42);
    expect(reopened[40].text).toBe('m40');
    expect(reopened[41].text).toBe('m41');
  });
});

describe('habits', () => {
  test('check marks clear on a new day and progress stays', async () => {
    const { vault } = coldStart();
    const habit = { id: 'a', category: 'daily' as const, title: '', desc: '', progressDays: 3, targetDays: 7, doneToday: true };
    await vault.saveState({ habits: [habit], habitsDate: '2000-01-01' });
    const [restored] = (await coldStart().vault.loadState()).habits;
    expect(restored).toMatchObject({ doneToday: false, progressDays: 3 });
  });
});

describe('migration', () => {
  test('moves a plain-text PIN and pattern into hashed storage', async () => {
    store.set(VAULT, JSON.stringify({
      userState: 'returning', urgesPassed: 7, lockConfigured: true, passcodeConfigured: true,
      vaultPin: '7391', vaultPattern: [1, 2, 3, 6],
    }));
    const { vault, lock } = coldStart();
    expect((await vault.loadState()).urgesPassed).toBe(7);
    await vault.saveState({});
    expect([...store.values()].join()).not.toContain('7391');
    expect(await lock.verifyPin('7391')).toEqual({ ok: true });
    expect(await lock.verifyPattern([1, 2, 3, 6])).toEqual({ ok: true });
  });
});

describe('erase', () => {
  test('leaves nothing behind', async () => {
    const { vault, lock, status } = coldStart();
    await vault.saveState({ userState: 'returning', lockConfigured: true, journalMessages: [message('x'.repeat(2000)), message('b')] });
    await lock.setCredentials({ pin: '7391' });
    store.set('rewire_theme_cartwise_v1', 'dark');
    store.set('rewire_community_installation_id_v1', 'id');
    store.set('rewire_journal_message_entry_15_0', 'orphan');
    await vault.eraseAll();
    expect([...store.keys()]).toEqual([]);
    const state = await vault.loadState();
    expect(status.resolveStatus(state, { hasPin: lock.hasPin(), hasQuestion: lock.hasQuestion(), isUnlocked: lock.isUnlocked() }, false)).toBe('new');
  });

  test('works when the vault is unreadable', async () => {
    await coldStart().vault.saveState({ journalMessages: [message('secret')] });
    failReads(new Error('broken'));
    const { vault } = coldStart();
    await vault.eraseAll();
    expect([...store.keys()]).toEqual([]);
  });
});
