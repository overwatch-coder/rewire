/** Public policy pages, linked from the app and the store listings. */

const UPDATED = '11 December 2026';

const PRIVACY = `
<h1>Privacy policy</h1>
<p>Rewire is made by Overwatch Inc. It is built so that we know as little about you as possible. There are no accounts, no ads and no analytics or tracking.</p>
<h2>What stays on your device</h2>
<p>Your streak, goals, triggers, habits, mood, slips, reflections, settings and lock are stored only on your device, in its secure storage. We cannot see them. Your passcode, pattern and the answer to your security question are stored only as a scrambled hash, so nobody can read them back. Fingerprint and face checks are done by your phone; Rewire never receives that data.</p>
<p>When you first open Rewire we ask for your birth month and year to confirm you are 18 or over. Only the answer is saved, on your device.</p>
<h2>Emergency help</h2>
<p>The Get help screen shows helplines and emergency numbers for your country, which Rewire works out from your phone’s time zone. It never uses your location. The names and numbers of people you trust are kept only on your device. Rewire never calls or texts anyone by itself: tapping a button opens your phone’s own call or messages app with the number ready, and you choose whether to send.</p>
<h2>The AI guide</h2>
<p>The AI guide in Reflect runs on your phone. What you write to it, what it replies and the history it looks at never leave your phone. On iPhones that have it, Rewire uses Apple’s on-device model. On other phones, Reflect needs a free model called Gemma, which you can choose to download from our storage at Cloudflare. Like any website, it sees your IP address, but nothing you write. You can delete it at any time in Settings.</p>
<p>If you choose to report a reply, the words of that reply, and the reason you pick, are sent to us without your ID. We keep them for up to 90 days to improve the guide. What you wrote is not sent.</p>
<h2>What the community feature sends</h2>
<p>Nothing is sent unless you open the community. When you do, your app sends a random ID made on your device. Our server turns it into a one-way hash, and uses that to show which posts are yours, apply blocks and enforce the rules. It is not linked to your name, phone number, email or advertising ID.</p>
<ul>
<li><b>Posts, comments and reactions</b> are public to other people using Rewire, under a guest name, with your day count. They are deleted after 7 days.</li>
<li><b>Automatic checks.</b> Posts, comments, audio room titles and reported content are checked against the rules by an AI model that Cloudflare runs for us. It is given the text and nothing about you, does not keep it and does not learn from it. It can stop or remove what clearly breaks the rules. A person decides anything unclear, and every ban.</li>
<li><b>Reports and blocks.</b> Reports and removals, with a copy of the text, are kept for up to 90 days so we can act on them and fix mistakes. Blocks are kept until you remove them or erase your data. Bans are kept for as long as they apply.</li>
<li><b>Audio spaces,</b> when available, carry your voice live and are not recorded or transcribed by us. Room chat is deleted after 7 days. Spaces close after 24 hours.</li>
</ul>
<p>Like any website, our server sees your IP address while handling a request. We use it only to limit abuse, and do not store it.</p>
<h2>Who processes it</h2>
<p>Cloudflare, Inc. hosts the community server, runs the automatic checks and runs the live audio. We do not sell your data or share it with anyone else, unless the law requires it or someone’s safety is at risk.</p>
<h2>Deleting your data</h2>
<p>You can delete any post or comment in the app. <b>Settings → Erase all my data</b> removes everything on your device and everything you posted in the community. If you uninstall without doing that, your posts still disappear within 7 days. Because posts are anonymous, we cannot find yours without the app.</p>
<h2>Your rights</h2>
<p>Depending on where you live, you may have the right to see, correct, delete or object to the use of your data. The app gives you direct control over all of it.</p>
<h2>Children</h2>
<p>Rewire is only for people aged 18 or over.</p>
<h2>Changes</h2>
<p>If this policy changes, we will update this page and the date below.</p>`;

const RULES = `
<h1>Community rules</h1>
<p>People come here at hard moments. Help keep it a place where that is safe.</p>
<ul>
<li><b>Adults only.</b> You must be 18 or over.</li>
<li><b>No sexual content.</b> Do not describe pornography in detail, name sites or apps, or ask for or offer sexual contact.</li>
<li><b>Absolutely nothing sexual about anyone under 18.</b> We remove it, ban the person, and report it to the authorities.</li>
<li><b>Be kind.</b> No harassment, hate, shaming or threats.</li>
<li><b>Stay anonymous.</b> Do not share or ask for names, contact details, social accounts or links.</li>
<li><b>No encouraging self-harm.</b> If you are in crisis, please use <a href="https://findahelpline.com">findahelpline.com</a> or call your local emergency number. The people here cannot give you emergency help.</li>
<li><b>No spam or selling.</b></li>
</ul>
<h2>Reporting and blocking</h2>
<p>Tap the menu on any post, comment, audio space or person in a space to report or block. Reported posts disappear for you straight away. An automatic check looks at posts before they appear and at reports as they arrive, and a person decides anything unclear, within 24 hours. If you think something was stopped or removed by mistake, email us. We remove what breaks these rules and ban people who break them seriously or repeatedly.</p>`;

const TERMS = `
<h1>Terms of use</h1>
<p>Rewire is made by Overwatch Inc. By using it you agree to these terms.</p>
<h2>What Rewire is</h2>
<p>Rewire is a self-help tool for changing habits. Its AI guide is a computer program, and it can be wrong. Rewire is not medical care, therapy or an emergency service, and it does not replace professional advice. If you are in danger, call your local emergency number.</p>
<h2>Who can use it</h2>
<p>You must be 18 or over.</p>
<h2>The community</h2>
<p>You must follow the <a href="/rules">Community rules</a>. There is no tolerance for objectionable content or abusive people. You are responsible for what you post, and you let us show it to other people using Rewire until it is deleted. We can remove anything that breaks the rules and stop anyone from taking part.</p>
<h2>Your data</h2>
<p>Your private data is stored only on your device. We cannot recover it if you lose your phone, forget your passcode or erase the app. The <a href="/privacy">Privacy policy</a> explains the rest.</p>
<h2>No guarantees</h2>
<p>Rewire is provided as it is. As far as the law allows, we do not promise that it will always work or achieve a particular result, and we are not liable for losses from using it. Nothing here limits rights you have under the law where you live.</p>`;

const PAGES: Record<string, string> = { '/privacy': PRIVACY, '/rules': RULES, '/terms': TERMS };

export function policyPage(pathname: string, supportEmail: string | undefined): Response | null {
  const content = PAGES[pathname];
  if (!content) return null;
  const contact = supportEmail
    ? `<h2>Contact</h2><p><a href="mailto:${supportEmail}">${supportEmail}</a></p>`
    : '';
  return new Response(`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rewire</title>
<style>
  :root { color-scheme: light dark; }
  body { font: 17px/1.6 system-ui, sans-serif; max-width: 640px; margin: 0 auto; padding: 24px 20px 64px; }
  h1 { font-size: 28px; line-height: 1.2; } h2 { font-size: 19px; margin: 32px 0 8px; }
  a { color: light-dark(#5b3fd6, #a996ff); } li { margin: 8px 0; } footer { margin-top: 40px; opacity: .7; }
</style>
<main>${content}${contact}</main>
<footer>Last updated ${UPDATED} · <a href="/privacy">Privacy</a> · <a href="/rules">Rules</a> · <a href="/terms">Terms</a></footer>
</html>`, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
      'Cache-Control': 'public, max-age=300',
    },
  });
}
