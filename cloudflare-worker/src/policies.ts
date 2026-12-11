/**
 * The words of the privacy policy, community rules and terms. The website and
 * the app both show these, so they never disagree.
 *
 * Text may hold **bold** and [links](href). A link to /privacy, /rules or
 * /terms opens that page: on the website, or inside the app.
 */

export const POLICY_UPDATED = '11 December 2026';

export type PolicyName = 'privacy' | 'rules' | 'terms';
export type PolicyBlock = { h2: string } | { p: string } | { ul: string[] };
export interface Policy {
  title: string;
  blocks: PolicyBlock[];
}

export const POLICY_NAMES: PolicyName[] = ['privacy', 'rules', 'terms'];

export const POLICIES: Record<PolicyName, Policy> = {
  privacy: {
    title: 'Privacy policy',
    blocks: [
      { p: 'Rewire is made by Overwatch Inc. It is built so that we know as little about you as possible. There are no accounts, no ads and no analytics or tracking.' },
      { h2: 'What stays on your device' },
      { p: 'Your streak, goals, triggers, habits, mood, slips, reflections, settings and lock are stored only on your device, in its secure storage. We cannot see them. Your passcode, pattern and the answer to your security question are stored only as a scrambled hash, so nobody can read them back. Fingerprint and face checks are done by your phone; Rewire never receives that data.' },
      { p: 'When you first open Rewire we ask for your birth month and year to confirm you are 18 or over. Only the answer is saved, on your device.' },
      { h2: 'Emergency help' },
      { p: 'The Get help screen shows helplines and emergency numbers for your country, which Rewire works out from your phone’s time zone. It never uses your location. The names and numbers of people you trust are kept only on your device. Rewire never calls or texts anyone by itself: tapping a button opens your phone’s own call or messages app with the number ready, and you choose whether to send.' },
      { h2: 'The AI guide' },
      { p: 'The AI guide in Reflect runs on your phone. What you write to it, what it replies and the history it looks at never leave your phone. On iPhones that have it, Rewire uses Apple’s on-device model. On other phones, Reflect needs a free model called Gemma, which you can choose to download from our storage at Cloudflare. Like any website, it sees your IP address, but nothing you write. You can delete it at any time in Settings.' },
      { p: 'If you choose to report a reply, the words of that reply, and the reason you pick, are sent to us without your ID. We keep them for up to 90 days to improve the guide. What you wrote is not sent.' },
      { h2: 'What the community feature sends' },
      { p: 'Nothing is sent unless you open the community. When you do, your app sends a random ID made on your device. Our server turns it into a one-way hash, and uses that to show which posts are yours, apply blocks and enforce the rules. It is not linked to your name, phone number, email or advertising ID.' },
      {
        ul: [
          '**Posts, comments and reactions** are public to other people using Rewire, under a guest name, with your day count. They are deleted after 7 days.',
          '**Automatic checks.** Posts, comments, audio room titles and reported content are checked against the rules by an AI model that Cloudflare runs for us. It is given the text and nothing about you, does not keep it and does not learn from it. It can stop or remove what clearly breaks the rules. A person decides anything unclear, and every ban.',
          '**Reports and blocks.** Reports and removals, with a copy of the text, are kept for up to 90 days so we can act on them and fix mistakes. Blocks are kept until you remove them or erase your data. Bans are kept for as long as they apply.',
          '**Audio spaces,** when available, carry your voice live and are not recorded or transcribed by us. Room chat is deleted after 7 days. Spaces close after 24 hours.',
        ],
      },
      { p: 'Like any website, our server sees your IP address while handling a request. We use it only to limit abuse, and do not store it.' },
      { h2: 'Who processes it' },
      { p: 'Cloudflare, Inc. hosts the community server, runs the automatic checks and runs the live audio. We do not sell your data or share it with anyone else, unless the law requires it or someone’s safety is at risk.' },
      { h2: 'Deleting your data' },
      { p: 'You can delete any post or comment in the app. **Settings → Erase all my data** removes everything on your device and everything you posted in the community. If you uninstall without doing that, your posts still disappear within 7 days. Because posts are anonymous, we cannot find yours without the app.' },
      { h2: 'Your rights' },
      { p: 'Depending on where you live, you may have the right to see, correct, delete or object to the use of your data. The app gives you direct control over all of it.' },
      { h2: 'Children' },
      { p: 'Rewire is only for people aged 18 or over.' },
      { h2: 'Changes' },
      { p: 'If this policy changes, we will update this page and the date below.' },
    ],
  },
  rules: {
    title: 'Community rules',
    blocks: [
      { p: 'People come here at hard moments. Help keep it a place where that is safe.' },
      {
        ul: [
          '**Adults only.** You must be 18 or over.',
          '**No sexual content.** Do not describe pornography in detail, name sites or apps, or ask for or offer sexual contact.',
          '**Absolutely nothing sexual about anyone under 18.** We remove it, ban the person, and report it to the authorities.',
          '**Be kind.** No harassment, hate, shaming or threats.',
          '**Stay anonymous.** Do not share or ask for names, contact details, social accounts or links.',
          '**No encouraging self-harm.** If you are in crisis, please use [findahelpline.com](https://findahelpline.com) or call your local emergency number. The people here cannot give you emergency help.',
          '**No spam or selling.**',
        ],
      },
      { h2: 'Reporting and blocking' },
      { p: 'Tap the menu on any post, comment, audio space or person in a space to report or block. Reported posts disappear for you straight away. An automatic check looks at posts before they appear and at reports as they arrive, and a person decides anything unclear, within 24 hours. If you think something was stopped or removed by mistake, email us. We remove what breaks these rules and ban people who break them seriously or repeatedly.' },
    ],
  },
  terms: {
    title: 'Terms of use',
    blocks: [
      { p: 'Rewire is made by Overwatch Inc. By using it you agree to these terms.' },
      { h2: 'What Rewire is' },
      { p: 'Rewire is a self-help tool for changing habits. Its AI guide is a computer program, and it can be wrong. Rewire is not medical care, therapy or an emergency service, and it does not replace professional advice. If you are in danger, call your local emergency number.' },
      { h2: 'Who can use it' },
      { p: 'You must be 18 or over.' },
      { h2: 'The community' },
      { p: 'You must follow the [Community rules](/rules). There is no tolerance for objectionable content or abusive people. You are responsible for what you post, and you let us show it to other people using Rewire until it is deleted. We can remove anything that breaks the rules and stop anyone from taking part.' },
      { h2: 'Your data' },
      { p: 'Your private data is stored only on your device. We cannot recover it if you lose your phone, forget your passcode or erase the app. The [Privacy policy](/privacy) explains the rest.' },
      { h2: 'No guarantees' },
      { p: 'Rewire is provided as it is. As far as the law allows, we do not promise that it will always work or achieve a particular result, and we are not liable for losses from using it. Nothing here limits rights you have under the law where you live.' },
    ],
  },
};

export type Span = { text: string; bold?: boolean; href?: string };

/** Splits text into plain, **bold** and [linked](href) parts. */
export function spans(text: string): Span[] {
  const parts: Span[] = [];
  const pattern = /\*\*(.+?)\*\*|\[(.+?)\]\((.+?)\)/g;
  let last = 0;
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index) });
    parts.push(match[1] !== undefined ? { text: match[1], bold: true } : { text: match[2], href: match[3] });
    last = pattern.lastIndex;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}
