import { crisisKind } from '../services/crisis';
import { COUNTRIES, dialable, ELSEWHERE, helpFor, ZONES } from '../services/help';

describe('kind of help', () => {
  test.each([
    ['I want to kill myself', 'suicide'],
    ['I took a bunch of pills an hour ago', 'hurt'],
    ['i want to die, i just swallowed 20 tablets', 'hurt'],
    ['my husband hits me when I relapse', 'abuse'],
    ['he forced me to have sex', 'abuse'],
    ['I could strangle her', 'violence'],
    ['I keep looking at pictures of kids', 'child'],
    ['quiero morirme', 'suicide'],
  ])('%s', (message, kind) => expect(crisisKind(message)).toBe(kind));

  test.each(['took my meds', 'stressed about work', 'my dad hits the gym every day'])('none: %s', (message) => {
    expect(crisisKind(message)).toBeNull();
  });
});

describe('help numbers', () => {
  test('every country has a time zone, and numbers that can be dialled', () => {
    for (const country of COUNTRIES) {
      expect(ZONES[country.code]?.length).toBeGreaterThan(0);
      for (const number of [country.emergency, country.police, country.crisis?.phone, country.abuse?.phone]) {
        if (number) expect(dialable(number)).toMatch(/^\*?\d{2,15}$/);
      }
    }
    expect(new Set(COUNTRIES.map(({ code }) => code)).size).toBe(COUNTRIES.length);
  });

  const uk = COUNTRIES.find(({ code }) => code === 'GB')!;
  const friend = { id: '1', name: 'Ama', phone: '+44 7700 900123' };
  const first = (kind: Parameters<typeof helpFor>[0]) => helpFor(kind, uk, [friend])[0];

  test('puts the right help first', () => {
    expect(first('suicide')).toMatchObject({ type: 'line', title: 'Samaritans' });
    expect(first('hurt')).toMatchObject({ type: 'emergency', number: '999' });
    expect(first('abuse')).toMatchObject({ type: 'line', title: 'National Domestic Abuse Helpline' });
    expect(first('child')).toEqual({ type: 'stop-it-now' });
    expect(first('general')).toEqual({ type: 'contact', contact: friend });
  });

  test('always offers the emergency number, even where nothing else is known', () => {
    expect(helpFor('suicide', ELSEWHERE, [])).toEqual([expect.objectContaining({ type: 'emergency', number: '112' })]);
    expect(helpFor('abuse', uk, [])).toContainEqual(expect.objectContaining({ type: 'emergency' }));
  });
});
