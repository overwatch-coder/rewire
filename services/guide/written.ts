import type { VaultState } from '../vault';
import { daysClean } from './insights';

/**
 * Ready-made replies, for phones with no AI and for whenever the AI
 * cannot answer. {goal} and {days} are filled in.
 */

/** Nothing here for the AI to reply to. */
export const GREETING = /^\s*(hi|hello|hey|thanks|thank you|ok|okay)\W*$/i;

const TOPICS: { match: RegExp; replies: string[] }[] = [
  {
    match: /\b(what (now|next|else)|now what|something else|anything else|did(n'?t| not) (help|work)|not (helping|working))\b/,
    replies: [
      'Next, something small: drink a full glass of water, slowly. Then notice how strong it is, from 1 to 10.',
      'Keep moving. Step outside for two minutes, or splash cold water on your face.',
      'Give your hands a job for ten minutes: dishes, push-ups, or a round of Urge SOS.',
    ],
  },
  {
    match: /\b(relaps\w*|slip(ped)?|gave in|messed up|failed|failure|lost my streak|did it again|watched (it|porn)( again)?)\b/,
    replies: [
      'One slip does not undo the days before it. What was happening in the hour before? That hour is usually the useful part.',
      'Thank you for being honest about it. You don’t have to fix anything tonight. Drink some water, get some rest, and log it when you’re ready.',
      'That hurts, and it is also how most people get there: a few slips, further apart each time. What is one thing you’d change about the setup next time?',
      'You noticed, and you came back. That’s the skill you’re building. What were you feeling right before: tired, stressed, lonely, bored?',
    ],
  },
  {
    match: /\b(asham\w*|shame|guilt\w*|disgust\w*|hate myself|pathetic|worthless|broken)\b/,
    replies: [
      'Shame says you are the problem. You’re a person with a habit, and you’re working on it. What would you say to a friend who told you this?',
      'That feeling is heavy, and it often makes the urge stronger. Is there one person you trust enough to tell a little of this to?',
      'You can feel bad about something and still be worth looking after. Pick one kind thing for your body in the next ten minutes: food, water, a shower or fresh air.',
    ],
  },
  {
    match: /\b(proud|stayed clean|resisted|said no|didn'?t (do it|give in|watch)|good day|best day|feeling (good|great|strong)|did it!?|made it)\b/,
    replies: [
      'That’s worth noticing. What helped this time? Write it down, so you have it on a harder day.',
      'You did that. Not luck, not the app. What felt different from before?',
      'Well done. Enjoy this one for a minute before you move on. Who or what made it easier?',
    ],
  },
  {
    match: /\b(bed|bedtime|night|midnight|sleep|asleep|insomnia|lying|laying|3 ?am|2 ?am|1 ?am)\b/,
    replies: [
      'Nights make everything louder. Put the phone across the room, face down, and get up for two minutes. You can come back to bed after.',
      'Being tired makes it much harder to say no. Try breathing out slowly, longer than you breathe in, ten times. What usually helps you fall asleep?',
      'Bed and phone is a tough mix. Could the phone charge in another room, just tonight?',
      'You don’t have to win the whole night, only the next ten minutes. Sit up, put your feet on the floor, and see if the wave drops.',
    ],
  },
  {
    match: /\b(stress\w*|work|boss|exam\w*|deadline|tired|exhaust\w*|overwhelm\w*|burn(ed|t) out|anxious|anxiety|worr(y|ied)|panic\w*)\b/,
    replies: [
      'It sounds like you need relief more than anything else. What would actually feel like rest right now: lying down, a walk, music, or talking to someone?',
      'Stress looks for the fastest way out. Let your shoulders drop, breathe out slowly, and name the one thing that’s weighing most.',
      'That’s a lot to carry. Is there one small piece you can finish, or put off until tomorrow on purpose?',
      'You’ve had a hard day, and wanting to escape makes sense. Try ten minutes of something that leaves you feeling better after, not just during.',
    ],
  },
  {
    match: /\b(angry|anger|furious|argu(ed|ment)|fight|fought|annoyed|frustrat\w*)\b/,
    replies: [
      'Anger needs somewhere to go. Walk fast, do push-ups, or write down exactly what you’d say to them and then delete it.',
      'That sounds really frustrating. What did you need in that moment that you didn’t get?',
    ],
  },
  {
    match: /\b(lonely|alone|nobody|no one|isolated|miss (her|him|them)|broke up|break ?up|rejected)\b/,
    replies: [
      'Loneliness can feel a lot like an urge. Send one short message to someone, even just “hey, how’s your week?” It doesn’t have to be about this.',
      'I’m glad you said it somewhere. Is there a place with people in it you could go today, even a shop or a park?',
      'Being on your own with this is hard. The community here has people on the same road, if you’d like some company.',
    ],
  },
  {
    match: /\b(scroll\w*|instagram|tiktok|twitter|reddit|snapchat|youtube|reel|reels|online|feed|triggered|triggering|trigger|saw (something|a|an)|pop ?up)\b/,
    replies: [
      'You didn’t choose to see it, and you do get to choose what’s next. Close the app and put the phone down for five minutes.',
      'Seeing something isn’t a slip. Close it, look out of a window, and let your eyes rest on something far away.',
      'Feeds are built to keep pulling. Is there one account you could mute, or one app you could take off the home screen today?',
    ],
  },
  {
    match: /\b(bored|boredom|nothing to do|restless|weekend|free time|home alone)\b/,
    replies: [
      'Restless energy wants a job. Pick something with your hands: dishes, a drawing, tidying one drawer. Ten minutes.',
      'Boredom passes faster if you change rooms. Go outside, even just to the door, and see what you notice.',
      'What did you use to enjoy before this took up the space? Is there a tiny version of it you could do now?',
    ],
  },
  {
    match: /\b(urge|urges|craving|cravings|tempt\w*|horny|want to (watch|look)|about to)\b/,
    replies: [
      'Urges rise, peak and fall, usually within twenty minutes. You don’t have to fight it. Change rooms, and notice where you feel it in your body.',
      'This is the hard part, and you’re in it on purpose. Splash cold water on your face, then come back and tell me how strong it is from 1 to 10.',
      'You’ve wanted {goal} for longer than you’ve had this urge. What can you do in the next ten minutes that keeps it?',
      'You can open Urge SOS for something to do with your hands while this passes. What set it off?',
    ],
  },
  {
    match: /\b(who are you|what are you|what('?s| is) your name|are you (an? )?(ai|bot|human|real|person|therapist|computer))\b/,
    replies: [
      'I’m Reflect, Rewire’s private guide. I’m here to help you talk through urges, slips, or rough moments — not a human or a therapist, and everything stays on your phone.',
      'I’m Reflect, built into Rewire to give you a private place to check in. Everything stays on this phone. What’s on your mind?',
    ],
  },
  {
    match: GREETING,
    replies: ['I’m here. How is today going?', 'Anytime. What’s on your mind?'],
  },
];

const ANYTHING = [
  'Thanks for writing that down. What part of it is taking up the most space right now?',
  'It’s saved, just for you. If today had one small next step toward {goal}, what would it be?',
  'Putting it into words helps more than it seems. How would you like to feel an hour from now?',
  'Day {days}. Whatever today is like, you showed up for it. What would make the next hour easier?',
];

export function writtenReply(text: string, state: VaultState, now = Date.now()): string {
  const lower = text.normalize('NFKC').replace(/[‘’]/g, "'").toLowerCase();
  const replies = TOPICS.find(({ match }) => match.test(lower))?.replies ?? ANYTHING;
  const fill = (reply: string) => reply
    .replace('{goal}', (state.goals[0] ?? 'this').toLowerCase())
    .replace('{days}', String(daysClean(state, now)));
  // The one not said for longest, so it does not repeat itself.
  const said = state.journalMessages.map((message) => message.text);
  const options = replies.map(fill);
  return options.reduce((best, option) => (said.lastIndexOf(option) < said.lastIndexOf(best) ? option : best));
}
