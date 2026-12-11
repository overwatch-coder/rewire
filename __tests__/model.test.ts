const mockFiles = new Map<string, Uint8Array>();
jest.mock('expo-file-system', () => ({
  Directory: class { uri: string; constructor(uri: string) { this.uri = uri; } },
  File: class {
    uri: string;
    constructor(directory: { uri: string }, name: string) { this.uri = `${directory.uri}/${name}`; }
    get exists() { return mockFiles.has(this.uri); }
    get size() { return mockFiles.get(this.uri)!.length; }
    create() { mockFiles.set(this.uri, new Uint8Array()); }
    delete() { mockFiles.delete(this.uri); }
    async move(to: { uri: string }) { mockFiles.set(to.uri, mockFiles.get(this.uri)!); mockFiles.delete(this.uri); }
    static async downloadFileAsync(url: string, to: { uri: string }, options: unknown) { mockFiles.set(to.uri, await mockDownload(url, options)); }
  },
}));

const mockDevice = { memory: 6e9, space: 100e9, hash: '', folder: '' };
jest.mock('@/modules/on-device-ai', () => ({
  __esModule: true,
  default: {
    modelDirectory: () => mockDevice.folder,
    totalMemory: () => mockDevice.memory,
    freeSpace: () => mockDevice.space,
    append: async (from: string, to: string) => {
      mockFiles.set(to, Uint8Array.from([...mockFiles.get(to)!, ...mockFiles.get(from)!]));
    },
    sha256: async () => mockDevice.hash,
  },
}));

const mockDownload = jest.fn();

// A model this big would make a slow test.
jest.mock('../services/guide/modelFile', () => ({
  MODEL: { url: 'https://example.com/model', file: 'model.gguf', size: 100, sha256: 'good' },
  PIECE: 30,
}));

type Model = typeof import('../services/guide/model');
/** A fresh copy of the module is what a cold start looks like. */
function coldStart(): Model {
  jest.resetModules();
  return require('../services/guide/model');
}
/** Like our storage: piece 002 holds bytes 60 to 89. */
const serve = async (url: string, { headers }: { headers: { Range: string } }) => {
  const start = Number(/^https:\/\/example\.com\/model\/(\d{3})$/.exec(url)![1]) * 30;
  const from = start + Number(/^bytes=(\d+)-$/.exec(headers.Range)![1]);
  return Uint8Array.from({ length: Math.min(start + 30, 100) - from }, (_, i) => from + i);
};
const file = () => mockFiles.get('file:///models/model.gguf');

beforeEach(() => {
  mockFiles.clear();
  Object.assign(mockDevice, { memory: 6e9, space: 100e9, hash: 'good', folder: 'file:///models' });
  mockDownload.mockReset().mockImplementation(serve);
});

test('arrives whole and in order', async () => {
  const model = coldStart();
  await model.downloadModel();
  expect(model.modelState().status).toBe('ready');
  expect([...file()!]).toEqual(Array.from({ length: 100 }, (_, i) => i));
  expect(mockDownload).toHaveBeenCalledTimes(4);
  expect(coldStart().modelState().status).toBe('ready');
});

test('carries on after the app is closed', async () => {
  mockFiles.set('file:///models/model.gguf.piece', Uint8Array.from([9, 9]));
  mockFiles.set('file:///models/model.gguf.part', Uint8Array.from({ length: 47 }, (_, i) => i));
  const model = coldStart();
  expect(model.modelState()).toMatchObject({ status: 'paused', progress: 0.47 });
  await model.downloadModel();
  expect(mockDownload.mock.calls[0]).toMatchObject(['https://example.com/model/001', { headers: { Range: 'bytes=17-' } }]);
  expect([...file()!]).toEqual(Array.from({ length: 100 }, (_, i) => i));
});

test('a damaged file is thrown away', async () => {
  mockDevice.hash = 'bad';
  const model = coldStart();
  await model.downloadModel();
  expect(model.modelState()).toMatchObject({ status: 'none', progress: 0 });
  expect(model.modelState().problem).toContain('damaged');
  expect(mockFiles.size).toBe(0);
});

test('can be paused, and cancelled', async () => {
  const model = coldStart();
  mockDownload.mockImplementation(async (url, options) => {
    if (mockDownload.mock.calls.length === 2) model.pauseDownload();
    return serve(url, options);
  });
  await model.downloadModel();
  expect(model.modelState()).toMatchObject({ status: 'paused', problem: '' });
  model.deleteModel();
  expect(model.modelState()).toMatchObject({ status: 'none', progress: 0 });
  expect(mockFiles.size).toBe(0);
});

test('is found even when a folder has a space in its name', () => {
  mockDevice.folder = 'file:///Application%20Support/models';
  expect(coldStart().modelPath()).toBe('/Application Support/models/model.gguf');
});

test('needs enough space and memory', async () => {
  mockDevice.space = 5e8;
  const model = coldStart();
  await model.downloadModel();
  expect(model.modelState().problem).toContain('space');
  expect(mockDownload).not.toHaveBeenCalled();
  mockDevice.memory = 3e9;
  expect(coldStart().modelState().status).toBe('unsupported');
});

test('keeps trying when the connection drops', async () => {
  jest.useFakeTimers();
  mockDownload.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(Uint8Array.from([1, 2, 3]));
  const model = coldStart();
  const done = model.downloadModel();
  await jest.advanceTimersByTimeAsync(10_000);
  await done;
  jest.useRealTimers();
  expect(model.modelState().status).toBe('ready');
});
