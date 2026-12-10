export const MINIMUM_AGE = 18;

/**
 * Whether someone born in this month is certainly 18. The birth month itself
 * counts as not yet, because the day is never asked for.
 */
export function isAdult(birthYear: number, birthMonth: number, today: Date): boolean {
  const months = (today.getFullYear() - birthYear) * 12 + (today.getMonth() + 1 - birthMonth);
  return months > MINIMUM_AGE * 12;
}

export function isPlausibleBirth(year: number, month: number, today: Date): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return false;
  const months = (today.getFullYear() - year) * 12 + (today.getMonth() + 1 - month);
  return months >= 0 && months < 120 * 12;
}
