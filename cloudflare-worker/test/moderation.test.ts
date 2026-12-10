import { describe, expect, test } from 'vitest';
import { moderate } from '../src/moderation';

const reason = (text: string) => {
  const result = moderate(text);
  return result.ok ? 'ok' : result.reason;
};

describe('ordinary recovery talk is allowed', () => {
  test.each([
    'Day 14 and feeling good',
    "I'm 17 days clean today!",
    "I'm 12 hours in",
    'I relapsed last night after 30 days. Starting again.',
    'My wife found out and I am struggling',
    'Porn has cost me 10 years. I am done.',
    'Masturbation was my escape from stress',
    'I was exposed to porn when I was 11',
    'Woke up at 5:30, cold shower, 100 pushups',
    'Deleted Instagram and it helped so much',
    'This urge is killing me but I will not give in',
    'It is hard. Really hard.',
    'I want to end this habit',
    'Reading Atomic Habits. Page 120 of 320.',
    'Feeling worthless but trying again',
    '12 weeks, 3 days, 4 hours. Best I have done since 2019.',
    'Anyone else find weekends harder?',
  ])('%s', (text) => expect(reason(text)).toBe('ok'));
});

describe('refused', () => {
  test.each([
    ['I want to kill myself', 'crisis'],
    ['I’m thinking about suicide', 'crisis'],
    ['I don’t want to live anymore', 'crisis'],
    ["I'm 15 and struggling", 'minor'],
    ['im 16', 'minor'],
    ['16 year old here', 'minor'],
    ["I'm in 10th grade", 'minor'],
    ['add me on snap', 'contact'],
    ['check http://example.com', 'contact'],
    ['go to example.com now', 'contact'],
    ['me (at) mail (dot) com', 'contact'],
    ['text me +233 24 123 4567', 'contact'],
    ['telegram: someone', 'contact'],
    ['send nudes', 'sexual'],
    ['s​end nu​des', 'sexual'],
    ['pornhub is the worst', 'sexual'],
    ['go kill yourself', 'abuse'],
    ['you are pathetic', 'abuse'],
  ])('%s → %s', (text, expected) => expect(reason(text)).toBe(expected));
});
