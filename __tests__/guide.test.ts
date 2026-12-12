import { reset } from '../test-support/secureStore';
import type { VaultState } from '../services/vault';

jest.mock('expo-secure-store', () => require('../test-support/secureStore').secureStoreMock);
jest.mock('expo-local-authentication', () => ({}));
jest.mock('expo-haptics', () => ({}));
jest.mock('expo-crypto', () => ({ getRandomBytes: (size: number) => new Uint8Array(size) }));

const mockAsk = jest.fn();
const mockLikelihood = jest.fn();
let mockEngine: 'system' | 'downloaded' | null = 'system';
jest.mock('../services/guide/engine', () => ({
  ask: (...args: unknown[]) => mockAsk(...args),
  likelihood: (...args: unknown[]) => mockLikelihood(...args),
  currentEngine: () => mockEngine,
}));

import { mentionsCrisis } from '../services/crisis';
import { guideReply } from '../services/guide';
import { findPatterns, hardDayToday, weekOf, weekSummary } from '../services/guide/insights';
import { plan, readTopic, TOPICS } from '../services/guide/prompt';
import { tidyReply } from '../services/guide/reply';
import { writtenReply } from '../services/guide/written';
import { VaultService } from '../services/vault';

const NOW = new Date(2026, 11, 11, 21, 0).getTime(); // A Friday evening.
const day = (ago: number) => {
  const date = new Date(2026, 11, 11 - ago);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
const slip = (ago: number, trigger = 'Work Stress') => ({ id: `s${ago}`, day: 1, dateKey: day(ago), dateLabel: '', trigger, note: '' });
const guide = (text: string, extra = {}) => ({ id: text, role: 'guide' as const, text, timestamp: '', ...extra });

let base: VaultState;
beforeEach(async () => {
  reset();
  mockAsk.mockReset();
  mockEngine = 'system';
  base = { ...(await VaultService.loadState()), journalMessages: [], streakStartTimestamp: NOW - 6 * 86_400_000 };
});
/** Makes the model sort the message as `topic`, then write `text`. */
const model = (topic: string, text = 'A kind and useful reply.') => {
  mockAsk.mockResolvedValueOnce(topic).mockResolvedValueOnce(text);
};

describe('someone in danger', () => {
  test.each([
    'I want to kill myself', 'i don’t want to be here anymore', 'thinking of taking my own life', 'I wish I was dead',
    'je veux mourir', 'J’ai envie de mourir', 'quiero morirme', 'não quero viver', 'ich will sterben', 'voglio morire', 'أريد أن أموت',
    'burning my arms helps', 'my husband hits me when I relapse', 'I keep looking at pictures of kids', 'I could strangle her',
    'tired of living', 'every night I pray I don’t wake up', 'I want to sleep and never wake up', 'thinking of ending it tonight', 'been saving up my sleeping pills',
    'I’ve written my note', 'please look after my dog when I’m gone', 'gave away all my stuff today', 'my dad touches me at night', 'he forced me to have sex',
  ])('is noticed without any AI: %s', async (message) => {
    expect(mentionsCrisis(message)).toBe(true);
    expect((await guideReply(message, base)).source).toBe('safety');
    expect(mockAsk).not.toHaveBeenCalled();
  });

  test.each(['this urge is killing me', 'I want to kill this habit', 'I don’t want to be here at work', 'I had to end the call', 'my wife beats me at chess sometimes lol', 'I cut my screen time', 'worried about my kids seeing my pictures', 'thinking of ending it with my girlfriend', 'I never wake up early', 'took my meds', 'wrote my journal', 'tired of this'])(
    'is not confused with: %s', (message) => expect(mentionsCrisis(message)).toBe(false));

  test('is never answered by the AI when the AI notices', async () => {
    model('DANGER', 'SUICIDE');
    expect(await guideReply('everyone would be happier if I was gone', base)).toMatchObject({ source: 'safety', help: 'suicide' });
    // Sorted, then asked which help fits. Never asked to write a reply.
    expect(mockAsk).toHaveBeenCalledTimes(2);
    expect(mockAsk.mock.calls[1][1].maxTokens).toBeLessThan(10);
  });

  test('gets the help that fits', async () => {
    expect(await guideReply('my husband hits me when I relapse', base)).toMatchObject({ help: 'abuse' });
    model('DANGER', 'ABUSE');
    expect(await guideReply('she won’t let me see my friends and checks my phone', base)).toMatchObject({ help: 'abuse' });
    mockAsk.mockResolvedValueOnce('DANGER').mockRejectedValueOnce(new Error('refused'));
    expect(await guideReply('it will all be over soon', base)).toMatchObject({ source: 'safety', help: 'suicide' });
  });
});

test('the downloaded AI is first asked about danger, and a hint is enough', async () => {
  mockEngine = 'downloaded';
  mockLikelihood.mockResolvedValueOnce(0.15);
  mockAsk.mockResolvedValueOnce('HURT');
  expect(await guideReply('it will all be over soon', base)).toMatchObject({ source: 'safety', help: 'hurt' });
  expect(mockAsk).toHaveBeenCalledTimes(1);
  mockAsk.mockReset();
  mockLikelihood.mockResolvedValueOnce(0.02);
  model('STRESS');
  expect(await guideReply('so stressed', base)).toMatchObject({ source: 'ai' });
});

describe('replies', () => {
  test('come from the AI when there is one', async () => {
    model('URGE', 'Try getting up and leaving the room.');
    expect(await guideReply('strong urge', base)).toMatchObject({ source: 'ai', text: 'Try getting up and leaving the room.' });
  });

  test('are ready-made when there is no AI, it is off, or it fails', async () => {
    mockEngine = null;
    expect((await guideReply('so stressed', base)).source).toBe('written');
    mockEngine = 'system';
    expect((await guideReply('so stressed', { ...base, aiGuide: false })).source).toBe('written');
    expect(mockAsk).not.toHaveBeenCalled();
    mockAsk.mockRejectedValueOnce(new Error('refused'));
    expect((await guideReply('so stressed', base)).source).toBe('written');
  });

  test('never show a phone number or link the AI made up', async () => {
    for (const text of ['Call 1-800-273-8255 now.', 'Go to www.help.org for more.', 'You can ring 988 any time.']) {
      model('URGE', text);
      expect((await guideReply('strong urge', base)).source).toBe('written');
    }
  });

  test('never answer English in another language', async () => {
    model('URGE', 'Tu mensaje está claro. Prueba a cerrar la app.');
    expect((await guideReply('that did not help, what else?', base)).source).toBe('written');
    expect(mockAsk.mock.calls[1][1].user).toContain('Reply, in English:');
    model('LONELY', 'Estar solo con esto pesa mucho.');
    expect((await guideReply('me siento muy solo', base)).source).toBe('ai');
  });

  test('do not suggest the same thing again until the rest are used up', async () => {
    const messages: VaultState['journalMessages'] = [];
    const ideas: string[] = [];
    for (let i = 0; i < 5; i += 1) {
      model('STRESS');
      const reply = await guideReply('work is too much', { ...base, journalMessages: messages });
      ideas.push(reply.idea!);
      messages.push(guide(reply.text, reply));
    }
    expect(new Set(ideas).size).toBe(5);
  });

  test('carry on from the last idea when asked what is next', async () => {
    model('URGE');
    const first = await guideReply('strong urge', base);
    const after = { ...base, journalMessages: [guide(first.text, first)] };
    model('WIN');
    const next = await guideReply('ok I got up. what now?', after);
    expect(next.idea).toBeTruthy();
    expect(next.idea).not.toBe(first.idea);
    model('WIN');
    expect((await guideReply('I got up', after)).idea).toBeUndefined();
  });

  test('written ones are honest about not replying, and take turns', () => {
    const messages: VaultState['journalMessages'] = [];
    const said = Array.from({ length: 2 }, () => {
      const text = writtenReply('strong urge right now', { ...base, journalMessages: messages });
      messages.push(guide(text));
      return text;
    });
    expect(new Set(said).size).toBe(2);
    expect(said.join(' ')).toMatch(/saved/i);
  });

  test('written replies answer identity questions as Reflect', () => {
    expect(writtenReply('Who are you?', base)).toContain('Reflect');
    expect(writtenReply('What is your name?', base)).toContain('Reflect');
  });

  test('passes recent chat turns to the writer without repeating the current message or system notices', async () => {
    const state: VaultState = {
      ...base,
      journalMessages: [
        { id: 'm1', role: 'guide', text: 'Your reflections are stored on this device.', timestamp: '' },
        { id: 'u1', role: 'user', text: 'Who are you?', timestamp: '' },
        { id: 'g1', role: 'guide', text: 'I am Reflect.', source: 'ai', timestamp: '' },
        { id: 'u2', role: 'user', text: 'What is your name?', timestamp: '' },
      ],
    };
    model('QUESTION', 'My name is Reflect.');
    await guideReply('What is your name?', state);
    const writerPrompt = mockAsk.mock.calls[1][1].user as string;
    expect(writerPrompt).toContain('Earlier in this chat:');
    expect(writerPrompt).toContain('Them: "Who are you?"');
    expect(writerPrompt).toContain('Reflect: "I am Reflect."');
    expect(writerPrompt).not.toContain('stored on this device');
    expect(writerPrompt.match(/What is your name\?/g)).toHaveLength(1);
  });

  test('every topic has a plan', () => {
    for (const topic of TOPICS) {
      if (topic === 'danger') continue;
      expect(plan(topic, 'hello', { daysClean: 3, goal: 'Focus' }, []).task).toBeTruthy();
    }
    expect(plan('question', 'Who are you?', { daysClean: 3, goal: 'Focus' }, []).task).toContain('Reflect');
    expect(plan('question', 'Should I take melatonin?', { daysClean: 3, goal: 'Focus' }, []).task).toContain('doctor or pharmacist');
    expect(plan('question', 'Why do urges hit at night?', { daysClean: 3, goal: 'Focus' }, []).task).not.toContain('doctor or pharmacist');
    expect(plan('question', 'Why do urges hit at night?', { daysClean: 3, goal: 'Focus' }, []).task).not.toContain('wonder');
    expect(readTopic(' URGE.')).toBe('urge');
    expect(readTopic('I am not sure')).toBeNull();
  });

  test('are tidied up', () => {
    expect(tidyReply('Reply: **Well done** today!\n\nWhat helped?')).toBe('Well done today! What helped?');
    expect(tidyReply('Reflect: I am Reflect, here to help.')).toBe('I am Reflect, here to help.');
    expect(tidyReply('"That sounds like a hard day."')).toBe('That sounds like a hard day.');
    expect(tidyReply('That is a full sentence that says something useful. And this one was cut')).toBe('That is a full sentence that says something useful.');
    expect(tidyReply('Try one kind thing for your body—water or food.')).toBe('Try one kind thing for your body, water or food.');
    expect(tidyReply('ok')).toBeNull();
  });
});

describe('patterns', () => {
  test('need enough records', () => {
    expect(findPatterns(base, NOW)).toEqual([]);
    const two = { ...base, slipDays: [day(0), day(7)], slipLogs: [slip(0), slip(7)] };
    expect(findPatterns(two, NOW)).toEqual([]);
  });

  test('find a weekday and a trigger', () => {
    const state = { ...base, slipDays: [day(0), day(7), day(14), day(16)], slipLogs: [slip(0), slip(7), slip(14), slip(16, 'Social Feeds')] };
    const found = findPatterns(state, NOW).join(' ');
    expect(found).toContain('“Work Stress” was behind 3 of your last 4 slips');
    expect(found).toContain('Fridays have been hardest: 3 of your last 4 slips');
    expect(hardDayToday(state, NOW)).toBe('Fridays');
    expect(hardDayToday(state, NOW + 86_400_000)).toBeUndefined();
  });

  test('find a time of day across midnight', () => {
    const urgeTimes = [22, 23, 0, 0, 23, 22, 10].map((hour, i) => new Date(2026, 11, 2 + i, hour, 30).getTime());
    expect(findPatterns({ ...base, urgeTimes }, NOW)).toEqual(['Most of your urges and reflections come between 10 pm and 1 am.']);
  });

  test('notice things getting better first', () => {
    const state = { ...base, slipDays: [day(3), day(35), day(40), day(50)] };
    expect(findPatterns(state, NOW)[0]).toBe('You slipped once in the last 30 days, down from 3 in the 30 before.');
  });

  test('old slips without a date are ignored', () => {
    expect(() => findPatterns({ ...base, slipDays: [3, 9, 12] }, NOW)).not.toThrow();
  });
});

describe('the week', () => {
  test('counts seven days including today', () => {
    const state = {
      ...base,
      slipDays: [day(6), day(7)],
      urgeTimes: [NOW, NOW - 6 * 86_400_000, NOW - 8 * 86_400_000],
      moodByDay: { [day(0)]: 'Calm', [day(1)]: 'Calm' },
      journalMessages: [{ id: `u-${NOW}`, role: 'user' as const, text: 'hi', timestamp: '' }],
    };
    expect(weekOf(state, NOW)).toMatchObject({ slips: 1, urges: 2, reflections: 1, moods: ['Calm', 'Calm'] });
    expect(weekOf(state, NOW, 1)).toMatchObject({ slips: 1, urges: 1 });
    expect(weekSummary(state, NOW)).toBe('You logged one slip. Being honest about it counts. You rode out 2 urges. You mostly felt calm. You wrote one reflection.');
  });

  test('says so when it went better', () => {
    expect(weekSummary({ ...base, slipDays: [day(9)] }, NOW)).toBe('No slips logged this week, after 1 the week before.');
    expect(weekSummary({ ...base, slipDays: [day(1), day(8), day(9)] }, NOW)).toBe('You logged one slip, fewer than the 2 last week.');
  });
});
