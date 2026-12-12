import { AppState, Platform } from 'react-native';
import type { LlamaContext, NativeCompletionResult } from 'llama.rn';
import OnDeviceAI, { type SystemModelStatus } from '@/modules/on-device-ai';
import { modelPath, modelState } from './model';

/** A language model on this phone: the one built in, or the one downloaded. */
export type EngineName = 'system' | 'downloaded';

export interface Question {
  system: string;
  user: string;
  maxTokens: number;
  /** 0 always gives the same answer. */
  temperature: number;
  onText?: (text: string) => void;
  signal: AbortSignal;
}

export function systemModelStatus(): SystemModelStatus {
  try {
    return OnDeviceAI.systemModelStatus();
  } catch {
    return 'unsupported';
  }
}

/** What the phone calls its own AI. */
export const systemModelName = () => (Platform.OS === 'ios' ? 'Apple Intelligence' : 'Gemini Nano');

const statusListeners = new Set<() => void>();

/** Runs when the AI built into the phone becomes ready, or stops being. */
export function onSystemModelChange(listener: () => void): () => void {
  statusListeners.add(listener);
  return () => { statusListeners.delete(listener); };
}

/** Looks again at the AI built into the phone, getting Gemini Nano ready on Android if it can be. Cheap to call often. */
export function prepareSystemModel(): void {
  OnDeviceAI.prepareSystemModel().then(() => { for (const listener of statusListeners) listener(); }, () => {});
}

try {
  OnDeviceAI.addListener('onSystemModel', () => { for (const listener of statusListeners) listener(); });
} catch {
  // No native module, as in tests.
}

/** The model built into the phone (Apple's, or Gemini Nano on Android) when it has one, otherwise the one that was downloaded, if any. */
export function currentEngine(): EngineName | null {
  if (systemModelStatus() === 'available') return 'system';
  return modelState().status === 'ready' ? 'downloaded' : null;
}

/** Whether someone must set up an AI before using Reflect. Phones that cannot run one get ready-made replies. */
export function needsSetUp(): boolean {
  return !currentEngine() && systemModelStatus() !== 'preparing' && modelState().status !== 'unsupported';
}

export async function ask(engine: EngineName, question: Question): Promise<string> {
  question.signal.throwIfAborted();
  return engine === 'system' ? askSystem(question) : askDownloaded(question);
}

/** How likely the answer to a yes-or-no question is yes, from 0 to 1. Only the downloaded model can say. */
export async function likelihood(question: Pick<Question, 'system' | 'user' | 'signal'>): Promise<number> {
  const { completion_probabilities: [first] = [] } = await complete({ ...question, maxTokens: 1, temperature: 0 });
  return (first?.probs ?? []).reduce((sum, { tok_str, prob }) => (/^\s*yes$/i.test(tok_str) ? sum + prob : sum), 0);
}

let questions = 0;

async function askSystem({ system, user, maxTokens, temperature, onText, signal }: Question): Promise<string> {
  const id = String(questions += 1);
  const subscription = onText && OnDeviceAI.addListener('onText', (event) => {
    if (event.id === id) onText(event.text);
  });
  const cancel = () => OnDeviceAI.cancel(id);
  signal.addEventListener('abort', cancel);
  try {
    return await OnDeviceAI.reply(id, system, user, maxTokens, temperature);
  } finally {
    signal.removeEventListener('abort', cancel);
    subscription?.remove();
  }
}

// --- The downloaded model --------------------------------------------------

/** Kept in memory this long after the last use, as loading takes seconds. */
const KEEP_LOADED = 5 * 60_000;

let loaded: Promise<LlamaContext> | null = null;
let asking = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
/** llama.rn cannot run two completions on one context at the same time. */
let pending: Promise<unknown> = Promise.resolve();

function load(): Promise<LlamaContext> {
  clearTimeout(timer);
  if (!loaded) {
    // Only loaded when needed: it is large, and some phones cannot run it.
    const loading = import('llama.rn').then(({ initLlama }) => initLlama({
      model: modelPath(),
      n_ctx: 2048,
      n_gpu_layers: Platform.OS === 'ios' ? 99 : 0,
      // The faster layout keeps a second copy of the model in memory.
      no_extra_bufts: OnDeviceAI.totalMemory() < 11e9,
    }));
    loaded = loading;
    loading.catch(() => { if (loaded === loading) loaded = null; });
  }
  return loaded;
}

/** Loads the downloaded model ahead of time while the person is on Reflect. */
export function warmUpModel(): void {
  if (currentEngine() !== 'downloaded' || loaded) return;
  void load()
    .then(() => {
      if (!asking) {
        clearTimeout(timer);
        timer = setTimeout(() => void unloadModel(), KEEP_LOADED);
      }
    })
    .catch(() => {});
}

/** Frees the memory the model uses. */
export async function unloadModel(): Promise<void> {
  clearTimeout(timer);
  const context = await loaded?.catch(() => null);
  loaded = null;
  await context?.release().catch(() => {});
}

// Using the graphics chip in the background would get the app closed.
AppState.addEventListener('change', (status) => {
  if (status === 'background') {
    void loaded?.then((context) => context.stopCompletion()).catch(() => {}).then(unloadModel);
  }
});

async function askDownloaded(question: Question): Promise<string> {
  const result = await complete(question);
  return result.content || result.text;
}

function complete(question: Question): Promise<NativeCompletionResult> {
  const run = () => runCompletion(question);
  const result = pending.then(run, run);
  pending = result.catch(() => {});
  return result;
}

async function runCompletion({ system, user, maxTokens, temperature, onText, signal }: Question): Promise<NativeCompletionResult> {
  signal.throwIfAborted();
  asking += 1;
  try {
    const context = await load();
    signal.throwIfAborted();
    const cancel = () => { void context.stopCompletion(); };
    signal.addEventListener('abort', cancel);
    try {
      const result = await context.completion({
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        jinja: true,
        enable_thinking: false,
        n_predict: maxTokens,
        temperature,
        top_k: 64,
        top_p: 0.95,
        n_probs: maxTokens === 1 ? 20 : 0,
        // Before the settings above narrow them down.
        post_sampling_probs: false,
      }, onText && ((data) => onText(data.content ?? data.accumulated_text ?? '')));
      signal.throwIfAborted();
      return result;
    } finally {
      signal.removeEventListener('abort', cancel);
    }
  } finally {
    asking -= 1;
    clearTimeout(timer);
    if (!asking) timer = setTimeout(() => void unloadModel(), KEEP_LOADED);
  }
}
