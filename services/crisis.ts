/** Phrases that suggest someone may be thinking about suicide or self-harm. */
const CRISIS = [
  /\b(kill|hang|harm|hurt|cut|cutting)(ing)? (myself|my self)\b/,
  /\bsuicid(e|al)\b/,
  /\b(want|wanna|going|gonna|ready|plan(ning)?|rather) (to )?(die|be dead|end (it all|my life))\b/,
  /\bend(ing)? (my life|it all)\b/,
  /\b(no reason|don'?t want) to (live|be alive)\b/,
  /\bbetter off (dead|without me)\b/,
  /\bself[- ]?harm(ing)?\b/,
];

export function mentionsCrisis(text: string): boolean {
  const clean = text.normalize('NFKC').replace(/[‘’]/g, "'").toLowerCase();
  return CRISIS.some((pattern) => pattern.test(clean));
}
