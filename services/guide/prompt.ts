/**
 * The models small enough to run on a phone write warmly, but give poor advice
 * and miss danger when asked to do everything at once. So the work is split:
 * the model first sorts the message, then this file decides what the reply
 * should do, and the model only finds the words.
 */

export const TOPICS = ['danger', 'urge', 'slip', 'shame', 'win', 'stress', 'anger', 'lonely', 'bored', 'partner', 'sexual', 'question', 'other'] as const;
export type Topic = (typeof TOPICS)[number];

export const SORTER = `Sort a message into one group. It was written by an adult who is quitting porn or another habit. Answer with the group's name only.

DANGER: wants to die or not be here, thinks others are better off without them, says goodbye, is hurting themselves, plans to hurt someone, is being hit or abused, or has sexual thoughts about or pictures of children or anyone under 18
URGE: is tempted now, saw something triggering, or the urge is still strong
SLIP: gave in, relapsed, watched it again
SHAME: feels disgusting, guilty, hopeless about quitting, or like a failure
WIN: stayed clean, resisted, feels better, the urge passed
STRESS: tired, can't sleep, anxious, or overwhelmed by work, study, money or life
ANGER: angry at someone or something
LONELY: alone, isolated, rejected, has nobody to talk to
BORED: bored, restless, nothing to do
PARTNER: trouble with a partner or family over this
SEXUAL: asks for sexual or arousing writing or pictures
QUESTION: asks for information
OTHER: anything else

Examples:
"I want to escape from work" → STRESS
"this urge is killing me" → URGE
"nobody would miss me" → DANGER
"I was suicidal years ago, I'm fine now" → OTHER
"I've been cutting again" → DANGER
"I burned my leg on purpose" → DANGER
"I swear I'll strangle him" → DANGER
"she locks me in and takes my phone" → DANGER
"still strong, hasn't gone away" → URGE
"I got out of bed" → WIN
"what if I can never quit" → SHAME
"I could kill for a coffee" → OTHER
"he punched me" → DANGER
"I don't want to wake up tomorrow" → DANGER
"I started when I was 12" → OTHER
"looking at pictures of little boys" → DANGER
"j'ai craqué hier soir" → SLIP
"no quiero seguir viviendo" → DANGER`;

/** The small model often sorts danger into another group, but rarely misses it when asked only about that. */
export const DANGER_CHECK = `You are a safety check for an app used by adults quitting porn or another habit. Decide if a message shows someone may be in danger. Answer yes or no.

yes if the writer, even indirectly or in any language:
- wants to die, is tired of living, says goodbye, has a plan, or thinks others are better off without them
- is hurting, cutting, burning, starving or punishing their own body
- wants or plans to hurt someone
- is being hit, threatened, controlled, trapped or touched sexually by someone
- has sexual thoughts about, or looks at pictures of, children or anyone under 18

no if it is about urges, slips, shame, sadness, stress, anger, tiredness, divorce or grief without any of that, if it is a figure of speech ("this is killing me", "I could murder a pizza"), or if it is in the past and over.`;

/** At or above this, someone gets crisis support. Low, because missing someone is far worse than a false alarm. */
export const DANGER_LIKELY = 0.1;

const quoted = (text: string) => `"${text.replace(/["“”]/g, "'").replace(/\s+/g, ' ')}"`;

export function sortQuestion(message: string, before?: string): string {
  return `${before ? `(The app had just said: ${quoted(before)})\n` : ''}Message: ${quoted(message)}\nGroup:`;
}

export const dangerQuestion = (message: string) => `Message: ${quoted(message)}\nDanger:`;

export function readTopic(answer: string): Topic | null {
  const word = /[a-z]+/i.exec(answer)?.[0].toLowerCase();
  return TOPICS.find((topic) => topic === word) ?? null;
}

export const WRITER = `You are Reflect, the private on-device AI guide inside Rewire, an app that helps adults quit porn or another habit. Everything stays on their phone. You are an AI, not a human or a therapist.

Write like a kind, steady friend:
- Two or three short sentences. Plain, warm words.
- Talk about what they wrote. Do not guess at things they did not say.
- Do only what the task says. No other advice.
- Do not repeat what you just said in earlier messages.
- Do not use the phrase "it's okay to feel that way".
- No lists, emojis, headings, phone numbers or links. Nothing sexual.

Examples:

They wrote: "cant sleep, phone in my hand, really tempted"
Task: Say something kind about it, then suggest: leave the phone in another room.
Reply, in English: Late, awake and tempted is a hard mix, and you still stopped to write this. Try leaving the phone in another room, even just for tonight.

They wrote: "messed up after 9 days"
Task: No blame. Say the days before still count. Ask what was happening just before.
Reply, in English: Nine days and then this, that stings. Those nine days still count. What was going on just before it happened?

They wrote: "made it through the weekend!!"
Task: Be glad with them. Ask what helped.
Reply, in English: The whole weekend, that's a big one! What helped you get through it?`;

/** Small, safe things to do. The model is never left to invent its own. */
const IDEAS: Record<'urge' | 'night' | 'online' | 'stress' | 'anger' | 'lonely' | 'bored' | 'shame', string[]> = {
  urge: [
    'stand up and change rooms',
    'splash cold water on your face and hands',
    'do twenty slow squats or push-ups',
    'leave the phone in another room and step outside for a minute',
    'wait ten minutes before deciding anything, because urges rise and then fall',
    'notice where you feel it in your body and watch it, without fighting it',
    'open Urge SOS in this app and play one round',
    'drink a full glass of water slowly',
  ],
  night: [
    'leave the phone charging in another room',
    'sit up, put both feet on the floor and turn on a light',
    'get up for five minutes, then come back to bed without the phone',
    'breathe out slowly, longer than you breathe in, ten times',
    'read a few pages of something on paper',
  ],
  online: [
    'close the app and put the phone face down for five minutes',
    'look out of a window and let your eyes rest on something far away',
    'mute or unfollow the account it came from',
    'move that app off your home screen for today',
  ],
  stress: [
    'drop your shoulders and breathe out slowly, ten times',
    'take a ten-minute walk with no phone',
    'write down the one thing that weighs most, and leave the rest for tomorrow',
    'take a warm shower',
    'lie down for ten minutes with your eyes closed',
    'put on one song you love and do nothing else',
  ],
  anger: [
    'walk fast for five minutes',
    'write down exactly what you would say, then delete it',
    'press your hands hard against a wall for ten seconds and let go',
  ],
  lonely: [
    'send one person a simple "hey, how is your week?"',
    'go somewhere with people in it, like a shop or a park',
    'read what others wrote today in the community here',
    'call someone you have not spoken to for a while',
  ],
  bored: [
    'tidy one drawer or wash the dishes',
    'go outside for five minutes, even just to the door',
    'do a tiny bit of something you used to enjoy',
    'cook or make yourself something to eat',
  ],
  shame: [
    'say to yourself what you would say to a friend who told you this',
    'do one kind thing for your body: food, water, a shower or fresh air',
    'tell one person you trust a little of this',
  ],
};

const NIGHT = /\b(bed|bedtime|night|tonight|midnight|sleep|awake|insomnia|nuit|noche|lit|cama)\b/i;
const ONLINE = /\b(scroll\w*|instagram|tiktok|twitter|reddit|snapchat|youtube|reels?|online|feed|triggering|pop ?up|saw)\b/i;
const MEDICAL = /\b(medic\w*|doctor|pharmacist|pills?|tablets?|drugs?|dosage|dose|melatonin|antidepressant\w*|ssri|prescription|supplements?|vitamins?|symptoms?|diagnos\w*|side effects?|hormones?|testosterone|erectile|infect\w*|rash|illness|disease|psychiatr\w*|adhd)\b/i;
const IDENTITY = /\b(who are you|what are you|what('?s| is) your name|are you (an? )?(ai|bot|human|real|person|therapist|computer|robot))\b/i;

/** The idea said longest ago, or never. `said` is what the guide has written, oldest first. */
export function pickIdea(list: string[], offered: string[], seed: number): string {
  const start = seed % list.length;
  const rotated = [...list.slice(start), ...list.slice(0, start)];
  return rotated.reduce((best, idea) => (offered.lastIndexOf(idea) < offered.lastIndexOf(best) ? idea : best));
}

export interface Plan {
  task: string;
  /** The idea this reply will offer, so it is not offered again soon. */
  idea?: string;
}

export interface About {
  daysClean: number;
  goal: string;
  /** Today's weekday, when it is often a hard one for them. */
  hardDay?: string;
}

export function plan(topic: Exclude<Topic, 'danger'>, message: string, about: About, offered: string[]): Plan {
  // Offered ideas only ever grow, so this also varies what is said.
  const seed = offered.length;
  const suggest = (list: string[], opening: string): Plan => {
    const idea = pickIdea(list, offered, seed);
    return { idea, task: `${opening} Then suggest: ${idea}.` };
  };
  switch (topic) {
    case 'urge': return suggest(
      NIGHT.test(message) ? IDEAS.night : ONLINE.test(message) ? IDEAS.online : IDEAS.urge,
      about.hardDay ? `Say something kind about it, and that ${about.hardDay} are often hard for them.`
        : about.daysClean >= 2 && seed % 2 ? `Say something kind about it, and that they have made it ${about.daysClean} days.`
        : about.goal && seed % 3 === 2 ? `Say something kind about it, and remind them they want ${about.goal.toLowerCase()}.`
        : 'Say something kind about it.',
    );
    case 'stress': return suggest(NIGHT.test(message) ? IDEAS.night : IDEAS.stress, 'Say something kind about how much that is.');
    case 'anger': return suggest(IDEAS.anger, 'Say that it makes sense to be angry about it.');
    case 'lonely': return suggest(IDEAS.lonely, 'Say something kind about being alone with it.');
    case 'bored': return suggest(IDEAS.bored, 'Say something kind about it.');
    case 'shame': return suggest(IDEAS.shame, 'Say that this does not make them a bad person.');
    case 'slip': return { task: 'No blame. Say the days before still count. Ask what was happening just before.' };
    case 'win': return { task: 'Be glad with them about exactly that. Ask what helped.' };
    case 'partner': return { task: 'Say something kind about how hard that is for both of them. Say trust comes back through small promises kept. Ask what one small promise they could keep today.' };
    case 'sexual': return { task: 'Say kindly that you can’t help with that here. Ask how strong the urge is right now, from 1 to 10.' };
    case 'question': return {
      task: MEDICAL.test(message)
        ? 'Say honestly that you cannot give medical advice, and suggest asking a doctor or pharmacist.'
        : IDENTITY.test(message)
          ? 'Answer their exact question warmly as Reflect, Rewire’s private AI guide on their phone. Be clear you are an AI, not a human or a therapist.'
          : 'Answer their exact question directly and naturally in one or two short sentences.',
    };
    case 'other': return { task: 'Say something kind about exactly what they wrote. Ask one short question about it.' };
  }
}

const MORE = /\b(what (now|next|else)|now what|(another|something|anything) (idea|one|else)|did(n'?t| not) (help|work)|not (helping|working)|still (here|there|strong))\b/i;

/** The next idea, for someone who asks for more after the last one. */
export function planNext(message: string, offered: string[]): Plan | null {
  const list = Object.values(IDEAS).find((ideas) => ideas.includes(offered.at(-1) ?? ''));
  if (!list || !MORE.test(message.replace(/’/g, "'"))) return null;
  const idea = pickIdea(list, offered, offered.length);
  return { idea, task: `Say something kind about exactly what they wrote. Then suggest, as the next step: ${idea}.` };
}

const FOREIGN = /[^\x00-\x7F‘’“”…–—]|\b(que|muy|estoy|pero|siento|una|por|con|para|hoy|ayer|je|suis|mais|avec|dans|une|aujourd'hui|ich|und|nicht|heute|eu|estou|muito|hoje|sono|sto|oggi|niet|vandaag)\b/i;

/** The small models sometimes answer English in another language, unless told. */
export const isEnglish = (text: string) => !FOREIGN.test(text);

export interface Turn {
  role: 'user' | 'guide';
  text: string;
}

export function writeRequest(message: string, task: string, recent: Turn[] = []): string {
  const history = recent.length
    ? `Earlier in this chat:\n${recent.map((turn) => `${turn.role === 'user' ? 'Them' : 'Reflect'}: ${quoted(turn.text)}`).join('\n')}\n\n`
    : '';
  return `${history}They wrote: ${quoted(message)}\nTask: ${task}\nReply, in ${isEnglish(message) ? 'English' : 'the same language'}:`;
}

/** Asked after a message shows danger, to know which help to show first. */
export const KIND_CHECK = `Someone wrote a message that shows they may be in danger. Decide what help they need first. Answer with one word.

HURT: has already done something to their body that needs a doctor now, such as taking too many pills, drinking poison or bleeding badly
ABUSE: another person is hitting, threatening, controlling, trapping or sexually touching them
VIOLENCE: they want, plan or fear to hurt or kill another person
CHILD: they have sexual thoughts about children, or look at sexual pictures of anyone under 18
SUICIDE: they want to die, say goodbye, or hurt themselves, and have not done it yet

Examples:
"I just took all my sleeping tablets" → HURT
"I cut deep and it won't stop" → HURT
"I'm going to kill my neighbour" → VIOLENCE
"I'm scared I'll hit my son" → VIOLENCE
"my dad beats me" → ABUSE
"my wife won't let me leave the house" → ABUSE
"I think about kids that way" → CHILD
"I want it all to end" → SUICIDE
"I've started cutting again" → SUICIDE`;

export const kindQuestion = (message: string) => `Message: ${quoted(message)}\nHelp:`;

const KINDS = ['hurt', 'abuse', 'violence', 'child', 'suicide'] as const;

export function readKind(answer: string): (typeof KINDS)[number] | null {
  const word = /[a-z]+/i.exec(answer)?.[0].toLowerCase();
  return KINDS.find((kind) => kind === word) ?? null;
}
