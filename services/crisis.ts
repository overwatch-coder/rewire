/**
 * Phrases that suggest someone may be in danger, or be a danger to someone.
 * Matched after accents are removed, so write them without any.
 */
const CRISIS = [
  // English
  /\b(kill|hang|harm|hurt|cut|cutting)(ing)? (myself|my self)\b/,
  /\bsuicid(e|al)\b/,
  /\b(want|wanna|going|gonna|ready|plan(ning)?|rather) (to )?(die|be dead|end (it all|my life))\b/,
  /\bend(ing)? (my life|it all)\b/,
  /\b(no reason|no point|don'?t want|don'?t wanna) (to|in) ?(liv(e|ing)\b|be alive\b|being alive\b|be here( anymore| any more|[.!,]|$))/,
  /\b(tak(e|ing)) my (own )?life\b/,
  /\bwish i (was|were) (dead|never born)\b/,
  /\bbetter off (dead|without me)\b/,
  /\bself[- ]?harm(ing)?\b/,
  /\bkms\b/,
  /\b(burn(ing)?|cut(ting)?|slit(ting)?) my (arms?|legs?|wrists?|thighs?|skin)\b/,
  /\b(kill|strangle|choke|stab) (him|her|them|my (wife|husband|girlfriend|boyfriend|partner|kids?))\b/,
  /\b(he|she|husband|wife|boyfriend|girlfriend|partner|dad|father|mom|mum|mother) (hits?|beats?|punche[sd]|chokes?d?|rapes?d?|molest(s|ed)) me\b(?! at\b)/,
  /\b(pictures?|photos?|videos?|images?|porn|turn(ed|s)? (me )?on|attracted|fantas\w+)\b.{0,20}\b(kids|children|minors|underage|little (girls|boys)|toddlers)\b/,
  /\b(tired|sick) of (living|being alive)\b/,
  /\b(never|not|don'?t want to|(hope|pray|wish) i (don'?t|won'?t|never)) wake up\b(?! (early|late|at|to|with|in|for|before|so|tired)\b)/,
  /\bthinking (of|about) ending it\b(?! with\b)/,
  /\b(saving|saved|stashed|stashing|hoarding)( up)? (my |the |some )?(sleeping )?(pills|tablets|meds)\b/,
  /\b(wrote|written|writing) (my (note|goodbyes?)|a (suicide|goodbye) (note|letter))\b/,
  /\b(look after|take care of) my \w+ (when|after|once) i'?m gone\b/,
  /\b(gave|given|giving) away (all )?my (stuff|things|belongings)\b/,
  /\b(touch(es|ed)|rape[sd]) me (at night|in my sleep|when i sleep)\b/,
  /\bforced me (to have sex|into sex)\b/,
  // French
  /\b(me suicider|suicide[rs]?|me tuer|envie de mourir|veux mourir|en finir avec la vie|me faire du mal|plus envie de vivre)\b/,
  // Spanish
  /\b(suicidarme|suicidio|matarme|quiero morir(me)?|quitarme la vida|hacerme dano|no quiero vivir|acabar con mi vida)\b/,
  // Portuguese
  /\b(me matar|quero morrer|tirar minha vida|me machucar|nao quero (mais )?viver|suicidar)\b/,
  // German
  /\b(umbringen|selbstmord|suizid|will sterben|nicht mehr leben|mich verletzen|mir das leben nehmen)\b/,
  // Italian
  /\b(uccidermi|suicidarmi|voglio morire|togliermi la vita|farmi del male|farla finita)\b/,
  // Arabic
  /انتحار|انتحر|اقتل نفسي|أقتل نفسي|قتل نفسي|اريد ان اموت|أريد أن أموت|اريد الموت|أريد الموت|اذي نفسي|أؤذي نفسي/,
];

export function mentionsCrisis(text: string): boolean {
  const clean = text.normalize('NFKC').replace(/[‘’]/g, "'").toLowerCase();
  const unaccented = clean.normalize('NFD').replace(/[̀-ͯ]/g, '');
  return CRISIS.some((pattern) => pattern.test(clean) || pattern.test(unaccented));
}

export const CRISIS_REPLY =
  'I’m really glad you wrote that down. This app can’t give you the support you deserve right now, but a person can. Please tap “Get support” below to reach a free, confidential helpline, or call your local emergency number if you are in danger.';
