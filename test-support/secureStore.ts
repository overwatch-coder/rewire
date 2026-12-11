/** In-memory stand-in for expo-secure-store that survives jest.resetModules(). */
const shared = globalThis as unknown as { __secureStore?: Map<string, string>; __readError?: Error | null; __writeDelay?: number };
shared.__secureStore ??= new Map();

export const store = shared.__secureStore;
export const failReads = (error: Error | null) => {
  shared.__readError = error;
};
export const reset = () => {
  store.clear();
  shared.__readError = null;
};

const tick = () => new Promise<void>((resolve) => setImmediate(resolve));

export const secureStoreMock = {
  getItemAsync: async (key: string) => {
    await tick();
    if (shared.__readError) throw shared.__readError;
    return store.get(key) ?? null;
  },
  setItemAsync: async (key: string, value: string) => {
    await tick();
    store.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    await tick();
    store.delete(key);
  },
};
