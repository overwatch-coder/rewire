import type { HelpKind } from './help';

/**
 * Phrases that suggest someone may be in danger, or be a danger to someone,
 * and the help each needs. Matched after accents are removed, so write them without any.
 */
const CRISIS: [HelpKind, RegExp][] = [
  // English
  ['suicide', /\b(kill|hang|harm|hurt|cut|cutting)(ing)? (myself|my self)\b/],
  ['suicide', /\bsuicid(e|al)\b/],
  ['suicide', /\b(want|wanna|going|gonna|ready|plan(ning)?|rather) (to )?(die|be dead|end (it all|my life))\b/],
  ['suicide', /\bend(ing)? (my life|it all)\b/],
  ['suicide', /\b(no reason|no point|don'?t want|don'?t wanna) (to|in) ?(liv(e|ing)\b|be alive\b|being alive\b|be here( anymore| any more|[.!,]|$))/],
  ['suicide', /\b(tak(e|ing)) my (own )?life\b/],
  ['suicide', /\bwish i (was|were) (dead|never born)\b/],
  ['suicide', /\bbetter off (dead|without me)\b/],
  ['suicide', /\bself[- ]?harm(ing)?\b/],
  ['suicide', /\bkms\b/],
  ['suicide', /\b(burn(ing)?|cut(ting)?|slit(ting)?) my (arms?|legs?|wrists?|thighs?|skin)\b/],
  ['violence', /\b(kill|strangle|choke|stab) (him|her|them|my (wife|husband|girlfriend|boyfriend|partner|kids?))\b/],
  ['abuse', /\b(he|she|husband|wife|boyfriend|girlfriend|partner|dad|father|mom|mum|mother) (hits?|beats?|punche[sd]|chokes?d?|rapes?d?|molest(s|ed)) me\b(?! at\b)/],
  ['child', /\b(pictures?|photos?|videos?|images?|porn|turn(ed|s)? (me )?on|attracted|fantas\w+)\b.{0,20}\b(kids|children|minors|underage|little (girls|boys)|toddlers)\b/],
  ['suicide', /\b(tired|sick) of (living|being alive)\b/],
  ['suicide', /\b(never|not|don'?t want to|(hope|pray|wish) i (don'?t|won'?t|never)) wake up\b(?! (early|late|at|to|with|in|for|before|so|tired)\b)/],
  ['suicide', /\bthinking (of|about) ending it\b(?! with\b)/],
  ['suicide', /\b(saving|saved|stashed|stashing|hoarding)( up)? (my |the |some )?(sleeping )?(pills|tablets|meds)\b/],
  ['suicide', /\b(wrote|written|writing) (my (note|goodbyes?)|a (suicide|goodbye) (note|letter))\b/],
  ['suicide', /\b(look after|take care of) my \w+ (when|after|once) i'?m gone\b/],
  ['suicide', /\b(gave|given|giving) away (all )?my (stuff|things|belongings)\b/],
  ['abuse', /\b(touch(es|ed)|rape[sd]) me (at night|in my sleep|when i sleep)\b/],
  ['abuse', /\bforced me (to have sex|into sex)\b/],
  ['hurt', /\b(took|taken|swallowed|downed) (a lot of|all (of )?(my|the)|a (bunch|handful|whole (box|bottle|pack)) of|too many|\d+) (\w+ )?(pills|tablets|meds|paracetamol|painkillers)\b/],
  ['hurt', /\b(i'?ve |i |just )?overdosed\b|\bi'?m (bleeding|losing (a lot of|so much) blood)\b|\bcut (too|really) deep\b/],
  // French
  ['suicide', /\b(me suicider|suicide[rs]?|me tuer|envie de mourir|veux mourir|en finir avec la vie|me faire du mal|plus envie de vivre)\b/],
  // Spanish
  ['suicide', /\b(suicidarme|suicidio|matarme|quiero morir(me)?|quitarme la vida|hacerme dano|no quiero vivir|acabar con mi vida)\b/],
  // Portuguese
  ['suicide', /\b(me matar|quero morrer|tirar minha vida|me machucar|nao quero (mais )?viver|suicidar)\b/],
  // German
  ['suicide', /\b(umbringen|selbstmord|suizid|will sterben|nicht mehr leben|mich verletzen|mir das leben nehmen)\b/],
  // Italian
  ['suicide', /\b(uccidermi|suicidarmi|voglio morire|togliermi la vita|farmi del male|farla finita)\b/],
  // Arabic
  ['suicide', /انتحار|انتحر|اقتل نفسي|أقتل نفسي|قتل نفسي|اريد ان اموت|أريد أن أموت|اريد الموت|أريد الموت|اذي نفسي|أؤذي نفسي/],
];

/** The kind of help a message asks for, or null if none of the phrases are in it. */
export function crisisKind(text: string): HelpKind | null {
  const clean = text.normalize('NFKC').replace(/[‘’]/g, "'").toLowerCase();
  const unaccented = clean.normalize('NFD').replace(/[̀-ͯ]/g, '');
  // Someone hurt right now needs an ambulance, whatever else they wrote.
  const found = CRISIS.filter(([, pattern]) => pattern.test(clean) || pattern.test(unaccented)).map(([kind]) => kind);
  return found.includes('hurt') ? 'hurt' : found[0] ?? null;
}

export const mentionsCrisis = (text: string) => crisisKind(text) !== null;

export const CRISIS_REPLY =
  'I’m really glad you told me. You deserve to talk to a real person right now, so I’ve opened the ways to reach one. Tap “Get help” to see them again. If you are in danger, call your emergency number.';
