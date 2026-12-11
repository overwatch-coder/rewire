import { CRISIS_REPLY, crisisKind } from '../crisis';
import type { HelpKind } from '../help';
import type { JournalMessage, VaultState } from '../vault';
import { ask, currentEngine, likelihood, type Question } from './engine';
import { daysClean, hardDayToday } from './insights';
import { DANGER_CHECK, DANGER_LIKELY, dangerQuestion, isEnglish, KIND_CHECK, kindQuestion, plan, planNext, readKind, readTopic, SORTER, sortQuestion, WRITER, writeRequest } from './prompt';
import { tidyReply } from './reply';
import { GREETING, writtenReply } from './written';

const TIMEOUT = 60_000;

export type GuideReply = Pick<JournalMessage, 'text' | 'source' | 'idea' | 'help'>;

const safety = (help: HelpKind): GuideReply => ({ text: CRISIS_REPLY, source: 'safety', help });

/**
 * Answers what someone wrote, using a model on this phone if there is one.
 * Never rejects: anything that goes wrong gets a ready-made reply.
 */
export async function guideReply(message: string, state: VaultState, onText?: (text: string) => void): Promise<GuideReply> {
  // Always first, so the model never answers someone in danger.
  const kind = crisisKind(message);
  if (kind) return safety(kind);
  const written: GuideReply = { text: writtenReply(message, state), source: 'written' };
  const engine = state.aiGuide && !GREETING.test(message) ? currentEngine() : null;
  if (!engine) return written;

  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT);
  const put = (question: Omit<Question, 'signal'>) => ask(engine, { ...question, signal: stop.signal });
  // Which help to show first. If that cannot be worked out, a crisis line is right for most.
  const danger = async () => safety(readKind(await put({ system: KIND_CHECK, user: kindQuestion(message), maxTokens: 6, temperature: 0 }).catch(() => '')) ?? 'suicide');
  try {
    if (engine === 'downloaded') {
      const chance = await likelihood({ system: DANGER_CHECK, user: dangerQuestion(message), signal: stop.signal });
      if (chance >= DANGER_LIKELY) return await danger();
    }
    const guide = state.journalMessages.filter(({ role }) => role === 'guide');
    const before = guide.at(-1);
    const topic = readTopic(await put({
      system: SORTER,
      user: sortQuestion(message, before?.source === 'ai' ? before.text : undefined),
      maxTokens: 8,
      temperature: 0,
    }));
    if (topic === 'danger') return await danger();

    const offered = guide.flatMap(({ idea }) => idea ?? []);
    const about = { daysClean: daysClean(state), goal: state.goals[0] ?? '', hardDay: hardDayToday(state) };
    const { task, idea } = (before?.idea && planNext(message, offered)) || plan(topic ?? 'other', message, about, offered);
    const last = state.journalMessages.at(-1);
    const prior = last?.role === 'user' && last.text === message ? state.journalMessages.slice(0, -1) : state.journalMessages;
    const recent = prior
      .filter(({ role, source }) => role === 'user' || source === 'ai' || source === 'written')
      .slice(-4)
      .map(({ role, text }) => ({ role, text }));
    const reply = await put({
      system: WRITER,
      user: writeRequest(message, task, recent),
      maxTokens: 160,
      temperature: 0.6,
      onText: onText && ((text) => {
        const shown = tidyReply(text);
        if (shown) onText(shown);
      }),
    });
    const text = tidyReply(reply);
    return text && (isEnglish(text) || !isEnglish(message)) ? { text, source: 'ai', idea } : written;
  } catch {
    return written;
  } finally {
    clearTimeout(timer);
  }
}
