import { Directory, File } from 'expo-file-system';
import OnDeviceAI from '@/modules/on-device-ai';
import { MODEL, PIECE } from './modelFile';

/** Looks after the AI model download. Downloading it is the only time the guide uses the internet. */

export const MODEL_SIZE = `${(MODEL.size / 1e9).toFixed(1)} GB`;

/** Phones sold as 4 GB report a little less. */
const MIN_MEMORY = 3.5e9;
/** Left free so the phone keeps working properly. */
const SPARE_SPACE = 1e9;
const TRIES = 6;

export interface ModelState {
  /** "unsupported" means the phone has too little memory to run it. */
  status: 'unsupported' | 'none' | 'downloading' | 'paused' | 'checking' | 'ready';
  /** From 0 to 1. */
  progress: number;
  problem: string;
}

let state: ModelState | null = null;
let stop: AbortController | null = null;
const listeners = new Set<(state: ModelState) => void>();

const directory = () => new Directory(OnDeviceAI.modelDirectory());
const finished = () => new File(directory(), MODEL.file);
const partial = () => new File(directory(), `${MODEL.file}.part`);
const piece = () => new File(directory(), `${MODEL.file}.piece`);
const received = () => (partial().exists ? partial().size ?? 0 : 0);

function update(change: Partial<ModelState>) {
  state = { ...modelState(), ...change };
  for (const listener of listeners) listener(state);
}

function readState(): ModelState {
  const base = { progress: 0, problem: '' };
  try {
    if (finished().exists) return { ...base, status: 'ready', progress: 1 };
    if (OnDeviceAI.totalMemory() < MIN_MEMORY) return { ...base, status: 'unsupported' };
    return received() ? { ...base, status: 'paused', progress: received() / MODEL.size } : { ...base, status: 'none' };
  } catch {
    return { ...base, status: 'unsupported' };
  }
}

export function modelState(): ModelState {
  state ??= readState();
  return state;
}

export function subscribeModel(listener: (state: ModelState) => void): () => void {
  listeners.add(listener);
  listener(modelState());
  return () => { listeners.delete(listener); };
}

/** Where the model is, for the engine to load. On iPhones the folder has a space in its name. */
export const modelPath = () => decodeURI(finished().uri.replace(/^file:\/\//, ''));

/** Starts the download, or carries on from where it stopped. */
export async function downloadModel(): Promise<void> {
  if (stop || !['none', 'paused'].includes(modelState().status)) return;
  if (OnDeviceAI.freeSpace() < MODEL.size - received() + SPARE_SPACE) {
    update({ problem: `There isn’t enough space. Free up about ${MODEL_SIZE} and try again.` });
    return;
  }
  const controller = new AbortController();
  stop = controller;
  update({ status: 'downloading', problem: '' });
  try {
    await receive(controller.signal);
    update({ status: 'checking' });
    if (await OnDeviceAI.sha256(partial().uri) !== MODEL.sha256) {
      partial().delete();
      update({ status: 'none', progress: 0, problem: 'The download was damaged. Please try again.' });
      return;
    }
    await partial().move(finished());
    if (piece().exists) piece().delete();
    update({ status: 'ready', progress: 1 });
  } catch {
    if (stop === controller) {
      update({ status: 'paused', problem: controller.signal.aborted ? '' : 'The download stopped. Check your connection and try again.' });
    }
  } finally {
    if (stop === controller) stop = null;
  }
}

async function receive(signal: AbortSignal): Promise<void> {
  if (!partial().exists) partial().create();
  let at = received();
  let failures = 0;
  while (at < MODEL.size) {
    try {
      await receivePiece(at, signal);
      failures = 0;
    } catch (error) {
      failures += 1;
      if (signal.aborted || failures >= TRIES) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** failures));
    }
    if (signal.aborted) throw new Error('Paused.');
    // Read from the file, as a piece could have been only half saved.
    at = received();
    update({ progress: at / MODEL.size });
  }
}

/** Saved straight to a file, because holding this much in memory closes the app. */
async function receivePiece(from: number, signal: AbortSignal): Promise<void> {
  const number = Math.floor(from / PIECE);
  const to = Math.min((number + 1) * PIECE, MODEL.size);
  await File.downloadFileAsync(`${MODEL.url}/${String(number).padStart(3, '0')}`, piece(), {
    // Only what is missing, in case part of it was saved before.
    headers: { Range: `bytes=${from % PIECE}-` },
    idempotent: true,
    signal,
    onProgress: ({ bytesWritten }) => {
      if (!signal.aborted) update({ progress: Math.min(from + bytesWritten, to) / MODEL.size });
    },
  });
  if (piece().size !== to - from) throw new Error('Incomplete piece.');
  if (signal.aborted) throw new Error('Paused.');
  await OnDeviceAI.append(piece().uri, partial().uri);
  piece().delete();
}

export function pauseDownload(): void {
  stop?.abort();
}

/** Stops any download and deletes everything. The engine must have let go of the model first. */
export function deleteModel(): void {
  stop?.abort();
  stop = null;
  for (const file of [piece(), partial(), finished()]) if (file.exists) file.delete();
  state = null;
  update({});
}
