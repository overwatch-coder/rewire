/**
 * Local word and sorting content for the Emergency SOS games.
 */

import { VaultService } from '@/services/vault';

export interface WordItem {
  word: string;
  clue: string;
  meaning: string;
  category: 'Neuroscience' | 'Psychology' | 'Sobriety' | 'Mindset' | 'Physiology';
}

export interface SortChallengeItem {
  item: string;
  isPositive: boolean;
  category: string;
}

export function shuffleGameItems<T>(items: T[]): T[] {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

// Local word pool; the session generator filters by each word's actual length.
export const WORD_BANK: WordItem[] = [
  // Core terms
  { word: 'FOCUS', clue: 'Paying attention to one thing at a time', meaning: 'A short activity can give your attention a new direction', category: 'Mindset' },
  { word: 'RESET', clue: 'Starting again after a pause', meaning: 'A brief break can create space to choose your next step', category: 'Mindset' },
  { word: 'BRAVE', clue: 'Willingness to face uncomfortable sensations without relapsing', meaning: 'Courage to endure the peak without giving in', category: 'Mindset' },
  { word: 'CLEAN', clue: 'A common term for avoiding a substance or behavior', meaning: 'People use different words for their personal recovery goals', category: 'Sobriety' },
  { word: 'POWER', clue: 'Internal agency and ownership over impulsive reactions', meaning: 'Self-governance over automated habit loops', category: 'Psychology' },
  { word: 'SURGE', clue: 'A sudden, strong feeling or increase', meaning: 'A feeling can be noticed without acting on it immediately', category: 'Psychology' },
  { word: 'PAUSE', clue: 'The critical space between stimulus and response', meaning: 'Where freedom of choice and sobriety reside', category: 'Psychology' },
  { word: 'PEACE', clue: 'A state of calm or quiet', meaning: 'A quiet moment may feel calming', category: 'Mindset' },
  { word: 'GUARD', clue: 'Protecting your environment and mind from triggers', meaning: 'Proactive defense against vulnerable environments', category: 'Sobriety' },
  { word: 'SHINE', clue: 'To give off or reflect light', meaning: 'Notice small choices that matter to you', category: 'Mindset' },
  { word: 'ALIGN', clue: 'Matching daily actions to long-term core values', meaning: 'Harmonizing behavior with who you truly want to be', category: 'Psychology' },
  { word: 'GROWTH', clue: 'Gradual development through practice or experience', meaning: 'Small repeated choices can support a routine over time', category: 'Mindset' },

  { word: 'SHIELD', clue: 'A piece of armor used for protection', meaning: 'Changing your surroundings can help you avoid some triggers', category: 'Sobriety' },
  { word: 'STABLE', clue: 'Steady and unlikely to change suddenly', meaning: 'A simple routine can make a day feel more predictable', category: 'Mindset' },
  { word: 'CALM', clue: 'A state of quiet or reduced agitation', meaning: 'A pause or slow breathing may feel grounding', category: 'Mindset' },
  { word: 'SIGNAL', clue: 'A sign that gives information or a warning', meaning: 'A thought or feeling can be noticed before choosing how to respond', category: 'Psychology' },
  { word: 'CLARITY', clue: 'The quality of being clear and easy to understand', meaning: 'Writing down a thought may help you look at it more clearly', category: 'Psychology' },
  { word: 'UNWIND', clue: 'To relax after a period of activity or stress', meaning: 'A relaxing activity may help you feel less tense', category: 'Mindset' },
  { word: 'AGENCY', clue: 'The capacity to act independently and make free choices', meaning: 'You are the author of your actions, not the urge', category: 'Psychology' },
  { word: 'STRONG', clue: 'Resisting the downward pull of temporary gratification', meaning: 'Willpower supported by habit scaffolding', category: 'Mindset' },
  { word: 'REWIRE', clue: 'To change how something is connected or arranged', meaning: 'Practicing a different response can help build a new routine', category: 'Mindset' },
  { word: 'PURPOSE', clue: 'A reason for doing or creating something', meaning: 'A personal value can help guide decisions', category: 'Mindset' },

  { word: 'FREEDOM', clue: 'The ability to act, speak, or think without undue restraint', meaning: 'Recovery goals are personal and can change over time', category: 'Sobriety' },
  { word: 'BREATHE', clue: 'To take air into and out of the lungs', meaning: 'Taking a few slow breaths can offer a moment to pause', category: 'Physiology' },
  { word: 'RESOLVE', clue: 'Firm determination to see a decision through to the end', meaning: 'Uncompromising commitment to your sober identity', category: 'Mindset' },
  { word: 'TRIUMPH', clue: 'A great victory or achievement', meaning: 'Recognize effort without assuming every day feels the same', category: 'Psychology' },
  { word: 'SYNAPSE', clue: 'A junction where one nerve cell communicates with another', meaning: 'A basic term for communication between nerve cells', category: 'Neuroscience' },
  { word: 'NEURONS', clue: 'Cells that send and receive information in the nervous system', meaning: 'Neurons communicate with one another through signals', category: 'Neuroscience' },
  { word: 'PATIENT', clue: 'Able to wait or remain steady', meaning: 'Taking time before acting leaves room to choose a response', category: 'Psychology' },
  { word: 'HEALTHY', clue: 'In good health', meaning: 'Health includes physical, emotional, and social wellbeing', category: 'Physiology' },

  { word: 'DOPAMINE', clue: 'A chemical messenger involved in several brain functions', meaning: 'Dopamine has roles in movement, learning, and motivation', category: 'Neuroscience' },
  { word: 'STRENGTH', clue: 'The quality of being strong', meaning: 'Support and practice can help people work toward a goal', category: 'Mindset' },
  { word: 'ENDURANCE', clue: 'The ability to continue through difficulty', meaning: 'Taking one manageable step at a time can help with a hard moment', category: 'Mindset' },
  { word: 'SOVEREIGN', clue: 'Complete self-rule and ownership over your destiny', meaning: 'No urge possesses authority over your sober mind', category: 'Mindset' },
  { word: 'PRESENCE', clue: 'The state of being in a place or situation', meaning: 'Notice what is happening around you in this moment', category: 'Psychology' },
  { word: 'RESILIENT', clue: 'Able to recover after difficulty', meaning: 'People can respond to setbacks in different ways and at different speeds', category: 'Psychology' },
  { word: 'TRUST', clue: 'Confidence placed in a person, plan, or choice', meaning: 'Someone you trust can be part of a support plan', category: 'Mindset' },
  { word: 'START', clue: 'To begin an action', meaning: 'Name one small next step you can take now', category: 'Mindset' },
  { word: 'SPACE', clue: 'Room or time to pause', meaning: 'A small change of setting can create a moment to pause', category: 'Mindset' },
  { word: 'HABIT', clue: 'A behavior repeated over time', meaning: 'A routine can be adjusted one choice at a time', category: 'Psychology' },
  { word: 'DELAY', clue: 'To wait before acting', meaning: 'A pause leaves room to choose a response', category: 'Psychology' },
  { word: 'SENSE', clue: 'A way of noticing through sight, sound, smell, taste, or touch', meaning: 'Name one sound, color, or texture around you', category: 'Physiology' },
  { word: 'SHARE', clue: 'To tell someone else about an experience', meaning: 'You can ask someone you trust to stay with you', category: 'Mindset' },
  { word: 'BUILD', clue: 'To make something gradually', meaning: 'Small steps can form a routine over time', category: 'Psychology' },
  { word: 'NOTICE', clue: 'To become aware of something', meaning: 'Notice what is happening before choosing a next step', category: 'Psychology' },
  { word: 'BREATH', clue: 'Air moving in and out of the body', meaning: 'Pay attention to one comfortable breath', category: 'Physiology' },
  { word: 'GROUND', clue: 'To bring attention to the present surroundings', meaning: 'Name a few things you can see and hear', category: 'Psychology' },
  { word: 'CHOOSE', clue: 'To select from available options', meaning: 'You can choose one manageable action for this moment', category: 'Mindset' },
  { word: 'CHANGE', clue: 'To make or become different', meaning: 'A small change in routine may create a useful pause', category: 'Mindset' },
  { word: 'LISTEN', clue: 'To give attention to a sound or someone speaking', meaning: 'Listening to a trusted person can be one way to seek support', category: 'Mindset' },
  { word: 'SUPPORT', clue: 'Help or encouragement from another person', meaning: 'You can reach out and ask for the kind of help you want', category: 'Psychology' },
  { word: 'ROUTINE', clue: 'A sequence of actions followed regularly', meaning: 'A familiar routine can make the next step easier to identify', category: 'Mindset' },
  { word: 'REFLECT', clue: 'To think carefully about an experience', meaning: 'A brief note can help you remember what mattered to you', category: 'Psychology' },
  { word: 'RESTORE', clue: 'To bring something back to a previous condition', meaning: 'Rest and support are valid parts of a personal plan', category: 'Mindset' },
  { word: 'RECOVER', clue: 'To return toward a wanted state after difficulty', meaning: 'People can choose different next steps after a hard moment', category: 'Sobriety' },
  { word: 'KINDNESS', clue: 'Being considerate toward yourself or others', meaning: 'You can respond to a difficult moment without insulting yourself', category: 'Mindset' },
  { word: 'PRACTICE', clue: 'To do something repeatedly to build familiarity', meaning: 'You can practice a response at your own pace', category: 'Psychology' },
  { word: 'BOUNDARY', clue: 'A limit that protects time, space, or attention', meaning: 'A personal limit can be part of your plan', category: 'Mindset' },
  { word: 'DECISION', clue: 'A choice made after considering options', meaning: 'You can focus on the next choice instead of the whole day', category: 'Psychology' },
];

export const SORT_CATEGORIES_EXPANDED = [
  // Everyday choices and routines; topic labels intentionally stay neutral.
  { item: 'Avocado', isPositive: true, category: 'Food' },
  { item: 'Doomscrolling', isPositive: false, category: 'Screen use' },
  { item: 'Brisk Walk', isPositive: true, category: 'Movement' },
  { item: 'Late Night Screen', isPositive: false, category: 'Screen use' },
  { item: 'Cold Water Splash', isPositive: true, category: 'Sensory reset' },
  { item: 'Fast Food Binge', isPositive: false, category: 'Food' },
  { item: 'Deep Sleep', isPositive: true, category: 'Rest' },
  { item: 'Bedroom Phone', isPositive: false, category: 'Environment' },
  { item: 'Morning Sunlight', isPositive: true, category: 'Daily routine' },
  { item: 'Isolation in Dark', isPositive: false, category: 'Social time' },
  { item: 'Meditation 10m', isPositive: true, category: 'Reflection' },
  { item: 'Energy Drink Spike', isPositive: false, category: 'Drinks' },
  { item: 'Journal Reflection', isPositive: true, category: 'Reflection' },
  { item: 'Endless Reels', isPositive: false, category: 'Screen use' },
  { item: 'Pushup Set (25x)', isPositive: true, category: 'Movement' },
  { item: 'Sneaking Phone', isPositive: false, category: 'Phone use' },
  { item: 'Herbal Chamomile', isPositive: true, category: 'Drinks' },
  { item: 'Vaping / Nicotine', isPositive: false, category: 'Substances' },
  { item: 'Cold Shower 60s', isPositive: true, category: 'Sensory reset' },
  { item: 'Skipping Sleep', isPositive: false, category: 'Rest' },
  { item: 'Step outside for daylight', isPositive: true, category: 'Daily routine' },
  { item: 'Put phone across the room', isPositive: true, category: 'Environment' },
  { item: 'Text someone you trust', isPositive: true, category: 'Social time' },
  { item: 'Take a water break', isPositive: true, category: 'Daily routine' },
  { item: 'Set a quiet bedtime reminder', isPositive: true, category: 'Planning' },
  { item: 'Keep scrolling past bedtime', isPositive: false, category: 'Screen use' },
  { item: 'Skip a break after a stressful task', isPositive: false, category: 'Work routine' },
  { item: 'Stay alone when you want support', isPositive: false, category: 'Social time' },
  { item: 'Open a trigger app without a plan', isPositive: false, category: 'Phone use' },
  { item: 'Use a short app limit for a break', isPositive: true, category: 'Phone settings' },
];

class GameContentService {
  private sessionWords: string[] = [];
  private sessionSortItems: string[] = [];

  /**
   * Returns a fresh word without repeating until the list has been used.
   */
  async getNextWord(targetLength?: number): Promise<WordItem> {
    const state = await VaultService.loadState();
    const recentWords = state.gameContentHistory?.recentWords ?? [];
    let pool = [...WORD_BANK];
    if (targetLength) {
      const filteredByLen = pool.filter((w) => w.word.length === targetLength);
      if (filteredByLen.length > 0) pool = filteredByLen;
    }

    const recentlyUsed = new Set([...recentWords, ...this.sessionWords]);
    const freshPool = pool.filter((word) => !recentlyUsed.has(word.word));
    const fallbackPool = freshPool.length
      ? freshPool
      : WORD_BANK.filter((word) => !recentlyUsed.has(word.word));
    const choices = fallbackPool.length ? fallbackPool : pool;
    const picked = choices[Math.floor(Math.random() * choices.length)];
    this.sessionWords = [...this.sessionWords, picked.word].slice(-20);

    try {
      await VaultService.saveState({
        gameContentHistory: {
          ...state.gameContentHistory,
          recentWords: [...recentWords, picked.word].slice(-20),
        },
      });
    } catch {
      // Keep the game playable if secure local history cannot be saved.
    }
    return picked;
  }

  /**
   * Resets session memory for new games
   */
  resetSession(): void {
    this.sessionWords = [];
    this.sessionSortItems = [];
  }

  /**
   * Procedurally generates a shuffled category sorting challenge batch
   */
  async getShuffledSortItems(count = 12): Promise<SortChallengeItem[]> {
    const state = await VaultService.loadState();
    const recentSortItems = state.gameContentHistory?.recentSortItems ?? [];
    const shuffled = shuffleGameItems(SORT_CATEGORIES_EXPANDED);
    const recentlyUsed = new Set([...recentSortItems, ...this.sessionSortItems]);
    const freshItems = shuffled.filter((entry) => !recentlyUsed.has(entry.item));
    const selected = [
      ...freshItems,
      ...shuffled.filter((entry) => !freshItems.includes(entry)),
    ].slice(0, count);
    const selectedIds = selected.map((entry) => entry.item);
    this.sessionSortItems = [...this.sessionSortItems, ...selectedIds].slice(-10);

    try {
      await VaultService.saveState({
        gameContentHistory: {
          ...state.gameContentHistory,
          recentSortItems: [...recentSortItems, ...selectedIds].slice(-10),
        },
      });
    } catch {
      // Keep the game playable if secure local history cannot be saved.
    }
    return selected;
  }

  /**
   * Formats the local clue for the given word.
   */
  getClue(wordItem: WordItem): string {
    const firstLetter = wordItem.word[0];
    const len = wordItem.word.length;
    return `Clue: ${wordItem.clue} (${len} letters, starts with '${firstLetter}')`;
  }
}

export default new GameContentService();
