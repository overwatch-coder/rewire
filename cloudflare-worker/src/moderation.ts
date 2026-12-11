/**
 * First-line text checks, run before anything is published. These catch obvious
 * cases only; reports and the review queue handle the rest.
 */

export type ModerationResult =
  | { ok: true }
  | { ok: false; reason: keyof typeof MESSAGES; message: string };

export const MESSAGES = {
  crisis: 'It sounds like you may be going through something really hard. Please reach out to someone who can help right now.',
  minor: 'This community is for adults only.',
  contact: 'To keep everyone anonymous, posts cannot include links, emails, phone numbers or usernames.',
  sexual: 'This could be triggering for others here. Please rephrase it without explicit detail.',
  abuse: 'Please rephrase that respectfully.',
  spam: 'This community is for support, so posts cannot sell or promote anything.',
  held: 'Someone needs to check this one before it can appear. You don’t need to post it again.',
} as const;

const INVISIBLE = /[­​-‏‪-‮⁠-⁤﻿]/g;
const LOOKALIKES: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's', '!': 'i' };

function plain(text: string): string {
  return text
    .normalize('NFKD')
    .replace(INVISIBLE, '')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[‘’]/g, "'")
    .toLowerCase();
}

function unmasked(text: string): string {
  return text.replace(/[013457@$!]/g, (char) => LOOKALIKES[char]).replace(/(.)\1{2,}/g, '$1$1');
}

const CRISIS = [
  /\b(kill|hang|harm|hurt|cut|cutting)(ing)? (myself|my self)\b/,
  /\bsuicid(e|al)\b/,
  /\b(want|wanna|going|gonna|ready|plan(ning)?|rather) (to )?(die|be dead|end (it all|my life))\b/,
  /\bend(ing)? (my life|it all)\b/,
  /\b(no reason|don'?t want) to (live|be alive)\b/,
  /\bself[- ]?harm(ing)?\b/,
];

const MINOR = [
  /\b(i'?m|i am|im) (only |just )?(a )?(9|1[0-7])\b(?!\s*(days?|weeks?|months?|hours?|hrs?|mins?|minutes?|%|percent|st|nd|rd|th|\/|am|pm|clean|:|\.\d|times?|pounds?|lbs?|kg))/,
  /\b(9|1[0-7])[ -]?(years?[ -]old|yo|y\/o)\b/,
  /\bi'?m (a minor|underage)\b/,
  /\bi'?m in (middle school|high school|(6|7|8|9|10|11|12)th grade)\b/,
];

const CONTACT = [
  /https?:\/\/|\bwww\./,
  /\b[a-z0-9-]+\.(com|net|org|io|me|gg|tv|xxx|app|co|ly|link|site|online|info|ru)\b/,
  /[a-z0-9._%+-]+\s*(@|\(at\)|\[at\])\s*[a-z0-9.-]+\s*(\.|\(dot\)|\[dot\])\s*[a-z]{2,}/,
  /(^|\s)@[a-z0-9_.]{3,}/,
  /(?:\+?\d[\s().-]?){9,}/,
  /\b(my |add me on |dm me( on)?|text me( on)?|hmu( on)?)\s*(snap(chat)?|insta(gram)?|ig|telegram|whatsapp|discord|kik|wickr|onlyfans)\b/,
  /\b(snap(chat)?|insta(gram)?|ig|telegram|whatsapp|discord|kik|wickr|onlyfans)\s*[:=]/,
];

const SEXUAL = [
  /\b(nudes?|dick pics?|send pics?|sext(ing)?|hook ?up with me|horny)\b/,
  /\b(porn ?hub|xvideos|xnxx|xhamster|chaturbate|brazzers|only ?fans)\b/,
  /\b(cum(ming)?|blow ?job|hand ?job|gang ?bang|creampie|deepthroat|jerk(ing)? off to|masturbat(e|ing) to)\b/,
];

const ABUSE = [
  /\b(kill yourself|kys|go die|hope you die)\b/,
  /\bn[i]+gg(er|a)s?\b/,
  /\bf[a]+gg?[o]+ts?\b/,
  /\b(retard(ed)?s?|trann(y|ies)|kikes?|chinks?|spics?|cunts?|whores?|sluts?)\b/,
  /\b(you('?re| are)) (disgusting|worthless|pathetic|a loser)\b/,
];

const matches = (patterns: RegExp[], ...texts: string[]) =>
  patterns.some((pattern) => texts.some((text) => pattern.test(text)));

export function moderate(text: string): ModerationResult {
  const clean = plain(text);
  const open = unmasked(clean);
  const reject = (reason: keyof typeof MESSAGES): ModerationResult =>
    ({ ok: false, reason, message: MESSAGES[reason] });

  // Abuse first, so telling someone else to die is not met with support text.
  if (matches(ABUSE, clean, open)) return reject('abuse');
  if (matches(CRISIS, clean)) return reject('crisis');
  if (matches(MINOR, clean)) return reject('minor');
  if (matches(CONTACT, clean)) return reject('contact');
  if (matches(SEXUAL, clean, open)) return reject('sexual');
  return { ok: true };
}
