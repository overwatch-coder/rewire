import type { VaultState } from '../vault';

/**
 * What Reflect says when it has no AI reply to give: on a phone that cannot run one,
 * when the guide is switched off, or when the AI could not answer in time.
 * Never pretends to have understood what was written.
 */

/** Nothing here for the AI to reply to. */
export const GREETING = /^\s*(hi|hello|hey|thanks|thank you|ok|okay)\W*$/i;

const WHO = /\b(who are you|what are you|what('?s| is) your name|are you (an? )?(ai|bot|human|real|person|therapist|computer))\b/;

const WHO_REPLIES = [
  'I’m Reflect, Rewire’s private guide. I’m not a human or a therapist. Everything you write stays on your phone.',
  'I’m Reflect, built into Rewire to give you a private place to check in. Everything stays on this phone.',
];

const GREETING_REPLIES = ['I’m here. How is today going?', 'Anytime. What’s on your mind?'];

const SAVED = [
  'Saved to your journal. I can’t write a proper reply right now, but it’s here whenever you want to look back.',
  'It’s saved, just for you. I couldn’t come up with a good reply this time, so I won’t guess.',
];

/** One of the lines, rotating so the same one does not come twice in a row. */
function pick(options: string[], state: VaultState): string {
  const said = state.journalMessages.map((message) => message.text);
  return options.reduce((best, option) => (said.lastIndexOf(option) < said.lastIndexOf(best) ? option : best));
}

export function writtenReply(text: string, state: VaultState): string {
  const lower = text.normalize('NFKC').replace(/[‘’]/g, "'").toLowerCase();
  if (WHO.test(lower)) return pick(WHO_REPLIES, state);
  if (GREETING.test(lower)) return pick(GREETING_REPLIES, state);
  return pick(SAVED, state);
}
