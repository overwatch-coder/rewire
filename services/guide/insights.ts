import type { VaultState } from '../vault';

/**
 * What someone's own records show, worked out by plain code on the phone. Every
 * claim here needs enough records behind it to be more than coincidence.
 */

const DAY = 86_400_000;
const WEEKDAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];

const startOfDay = (time: number) => new Date(time).setHours(0, 0, 0, 0);
/** Counts in calendar days, so a clock change never shifts the answer. */
function daysAgo(dateKey: string, now: number): number {
  const [year, month, day] = dateKey.split('-').map(Number);
  return Math.round((startOfDay(now) - new Date(year, month - 1, day).getTime()) / DAY);
}

/** Each day with a slip, newest first. */
function slipDates(state: VaultState): string[] {
  const dates = state.slipDays.filter((day): day is string => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day));
  return [...new Set(dates)].sort().reverse();
}

/** When someone wrote a reflection, from its id. */
function reflectionTimes(state: VaultState): number[] {
  return state.journalMessages
    .filter(({ role }) => role === 'user')
    .map(({ id }) => Number(/^u-(\d{13})$/.exec(id)?.[1]))
    .filter(Number.isFinite);
}

function most(values: string[]): { value: string; count: number } {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  let best = { value: '', count: 0 };
  for (const [value, count] of counts) if (count > best.count) best = { value, count };
  return best;
}

const hourLabel = (hour: number) => `${hour % 12 || 12} ${hour % 24 < 12 ? 'am' : 'pm'}`;
const times = (count: number) => (count === 0 ? 'zero times' : count === 1 ? 'once' : count === 2 ? 'twice' : `${count} times`);

export function daysClean(state: VaultState, now = Date.now()): number {
  return Math.max(0, Math.floor((now - state.streakStartTimestamp) / DAY));
}

/** The weekday most slips fall on, like "Fridays". Empty unless it stands out. */
function hardestDay(slips: string[]): { value: string; count: number } {
  const day = most(slips.map((date) => {
    const [year, month, number] = date.split('-').map(Number);
    return WEEKDAYS[new Date(year, month - 1, number).getDay()];
  }));
  return day.count >= 3 && day.count / slips.length >= 0.4 ? day : { value: '', count: 0 };
}

const recentSlips = (state: VaultState, now: number) => slipDates(state).filter((date) => daysAgo(date, now) < 120);

/** Today's weekday, when it is often a hard one. */
export function hardDayToday(state: VaultState, now = Date.now()): string | undefined {
  const { value } = hardestDay(recentSlips(state, now));
  return value && value === WEEKDAYS[new Date(now).getDay()] ? value : undefined;
}

/** Up to three sentences, strongest first. Empty until there is enough to go on. */
export function findPatterns(state: VaultState, now = Date.now()): string[] {
  const found: string[] = [];
  const slips = recentSlips(state, now);
  const logs = state.slipLogs.filter(({ dateKey }) => dateKey && slips.includes(dateKey));

  const trigger = most(logs.map((log) => log.trigger));
  if (trigger.count >= 3 && trigger.count / logs.length >= 0.5) {
    found.push(`“${trigger.value}” was behind ${trigger.count} of your last ${logs.length} slips.`);
  }

  const weekday = hardestDay(slips);
  if (weekday.count) {
    found.push(`${weekday.value} have been hardest: ${weekday.count} of your last ${slips.length} slips. A plan for that day could help.`);
  }

  const moods = slips.map((date) => state.moodByDay[date]).filter(Boolean);
  const mood = most(moods);
  if (mood.count >= 3 && mood.count / moods.length >= 0.6) {
    found.push(`You felt ${mood.value.toLowerCase()} on ${mood.count} of the ${moods.length} slip days where you logged a mood.`);
  }

  const hours = [...state.urgeTimes, ...reflectionTimes(state)]
    .filter((time) => now - time < 60 * DAY)
    .map((time) => new Date(time).getHours());
  if (hours.length >= 6) {
    let window = { start: 0, count: 0 };
    for (let start = 0; start < 24; start += 1) {
      const count = hours.filter((hour) => (hour - start + 24) % 24 < 3).length;
      if (count > window.count) window = { start, count };
    }
    if (window.count / hours.length >= 0.5) {
      found.push(`Most of your urges and reflections come between ${hourLabel(window.start)} and ${hourLabel(window.start + 3)}.`);
    }
  }

  const recent = slips.filter((date) => daysAgo(date, now) < 30).length;
  const before = slips.filter((date) => daysAgo(date, now) >= 30 && daysAgo(date, now) < 60).length;
  if (before >= 2 && recent < before) {
    found.unshift(`You slipped ${times(recent)} in the last 30 days, down from ${before} in the 30 before.`);
  }

  return found.slice(0, 3);
}

export interface Week {
  slips: number;
  urges: number;
  reflections: number;
  moods: string[];
  trigger: string;
}

/** Seven days ending today, or the seven before that with `back: 1`. */
export function weekOf(state: VaultState, now = Date.now(), back = 0): Week {
  const inWeek = (days: number) => days >= back * 7 && days < (back + 1) * 7;
  const timeInWeek = (time: number) => inWeek(Math.round((startOfDay(now) - startOfDay(time)) / DAY));
  const slips = slipDates(state).filter((date) => inWeek(daysAgo(date, now)));
  return {
    slips: slips.length,
    urges: state.urgeTimes.filter(timeInWeek).length,
    reflections: reflectionTimes(state).filter(timeInWeek).length,
    moods: Object.keys(state.moodByDay).filter((date) => inWeek(daysAgo(date, now))).map((date) => state.moodByDay[date]),
    trigger: most(state.slipLogs.filter(({ dateKey }) => dateKey && slips.includes(dateKey)).map((log) => log.trigger)).value,
  };
}

/** Whether there is anything to say about the week yet. */
export function hasWeek(week: Week): boolean {
  return week.slips + week.urges + week.reflections + week.moods.length > 0;
}

/** The week in a few plain sentences. */
export function weekSummary(state: VaultState, now = Date.now()): string {
  const week = weekOf(state, now);
  const last = weekOf(state, now, 1);
  const parts: string[] = [];

  if (!week.slips) {
    parts.push(last.slips ? `No slips logged this week, after ${last.slips} the week before.` : 'No slips logged this week.');
  } else if (last.slips > week.slips) {
    parts.push(`You logged ${week.slips === 1 ? 'one slip' : `${week.slips} slips`}, fewer than the ${last.slips} last week.`);
  } else {
    parts.push(`You logged ${week.slips === 1 ? 'one slip' : `${week.slips} slips`}${week.trigger ? `, often around “${week.trigger}”` : ''}. Being honest about it counts.`);
  }
  if (week.urges) parts.push(`You rode out ${week.urges === 1 ? 'an urge' : `${week.urges} urges`}.`);
  const mood = most(week.moods);
  if (week.moods.length >= 2 && mood.count >= 2) parts.push(`You mostly felt ${mood.value.toLowerCase()}.`);
  if (week.reflections) parts.push(`You wrote ${week.reflections === 1 ? 'one reflection' : `${week.reflections} reflections`}.`);
  return parts.join(' ');
}
