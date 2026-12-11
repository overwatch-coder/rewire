/** In-memory stand-in for expo-secure-store that survives jest.resetModules(). */
const shared = globalThis as unknown as {
  __secureStore?: Map<string, string>;
  __readError?: Error | null;
  __writeDelay?: number;
  __ops?: Array<{ op: 'get' | 'set' | 'delete'; key: string }>;
};
shared.__secureStore ??= new Map();
shared.__ops ??= [];

export const store = shared.__secureStore;
export const ops = shared.__ops;
export const failReads = (error: Error | null) => {
  shared.__readError = error;
};
export const reset = () => {
  store.clear();
  ops.length = 0;
  shared.__readError = null;
};

const tick = () => new Promise<void>((resolve) => setImmediate(resolve));

export const secureStoreMock = {
  getItemAsync: async (key: string) => {
    ops.push({ op: 'get', key });
    await tick();
    if (shared.__readError) throw shared.__readError;
    return store.get(key) ?? null;
  },
  setItemAsync: async (key: string, value: string) => {
    ops.push({ op: 'set', key });
    await tick();
    store.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    ops.push({ op: 'delete', key });
    await tick();
    store.delete(key);
  },
};
