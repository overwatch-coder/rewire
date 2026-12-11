import { isAdult, isPlausibleBirth } from '../services/age';
import { mentionsCrisis } from '../services/crisis';

describe('age check', () => {
  const today = new Date(2026, 11, 10); // 10 December 2026

  test('the 18th birth month itself is not enough, the month after is', () => {
    expect(isAdult(2008, 12, today)).toBe(false);
    expect(isAdult(2008, 11, today)).toBe(true);
    expect(isAdult(2009, 1, today)).toBe(false);
    expect(isAdult(1990, 5, today)).toBe(true);
  });

  test.each([[2027, 1], [1890, 1], [2000, 13], [2000, 0], [NaN, 4]])('refuses %p-%p', (year, month) => {
    expect(isPlausibleBirth(year, month, today)).toBe(false);
  });
});

describe('crisis phrases', () => {
  test.each([
    'I want to die', 'thinking about killing myself', 'I don’t want to live anymore', 'feeling SUICIDAL',
    'everyone would be better off without me', 'I keep self-harming',
  ])('%s', (text) => expect(mentionsCrisis(text)).toBe(true));

  test.each([
    'dying to get through this week', 'I killed it at the gym', 'this habit is dead to me',
    'Having a strong urge while lying in bed.', 'I want to end this habit',
  ])('not: %s', (text) => expect(mentionsCrisis(text)).toBe(false));
});
