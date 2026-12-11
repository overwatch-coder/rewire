/** The moderator page. It holds no data itself; everything needs the token. */

const SECURITY_HEADERS = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex',
  'Cache-Control': 'no-store',
};

/** Compares digests so the time taken says nothing about the token. */
export async function isModerator(request: Request, token: string | undefined): Promise<boolean> {
  if (!token || token.length < 24) return false;
  const given = (request.headers.get('authorization') ?? '').replace(/^Bearer /, '');
  const digest = (text: string) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  const [a, b] = await Promise.all([digest(given), digest(token)]);
  return crypto.subtle.timingSafeEqual(a, b);
}

export function adminScript(): Response {
  return new Response(SCRIPT, { headers: { ...SECURITY_HEADERS, 'Content-Type': 'text/javascript; charset=utf-8' } });
}

export function adminPage(): Response {
  return new Response(PAGE, { headers: { ...SECURITY_HEADERS, 'Content-Type': 'text/html; charset=utf-8' } });
}

const PAGE = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Rewire moderation</title>
<style>
  :root {
    color-scheme: light dark;
    --bg: light-dark(#f5f3fb, #131118); --card: light-dark(#fff, #1d1a25); --text: light-dark(#1c1826, #f1eef8);
    --soft: light-dark(#665f75, #a8a1b8); --line: light-dark(#e2ddee, #332e40);
    --accent: light-dark(#5b3fd6, #b3a2ff); --on-accent: light-dark(#fff, #17132a);
    --bad: light-dark(#b42318, #ff9a8f); --bad-bg: light-dark(#fdecea, #3a1d1c); --note-bg: light-dark(#f1edff, #272140);
  }
  * { box-sizing: border-box; }
  [hidden] { display: none !important; }
  body { margin: 0; background: var(--bg); color: var(--text); font: 17px/1.5 system-ui, sans-serif; }
  .page { max-width: 680px; margin: 0 auto; padding: 24px max(16px, env(safe-area-inset-right)) 120px max(16px, env(safe-area-inset-left)); }
  header { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  h1 { font-size: 26px; line-height: 1.2; letter-spacing: -.02em; margin: 0; }
  #summary { color: var(--soft); margin: 4px 0 20px; }
  button, input { font: inherit; min-height: 48px; border-radius: 12px; border: 1px solid var(--line); padding: 0 16px; background: var(--card); color: inherit; }
  button { cursor: pointer; font-weight: 600; }
  button:disabled { opacity: .5; cursor: default; }
  :focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
  .main { background: var(--accent); border-color: var(--accent); color: var(--on-accent); }
  .bad { color: var(--bad); }
  .plain { border: 0; background: none; color: var(--accent); padding: 0 4px; }
  #signin { display: grid; gap: 12px; margin-top: 24px; max-width: 420px; }
  nav { display: flex; gap: 4px; overflow-x: auto; margin: 0 -4px 16px; padding: 4px; scrollbar-width: none; }
  nav button { flex: none; border-color: transparent; background: none; color: var(--soft); padding: 0 14px; }
  nav button[aria-selected=true] { background: var(--card); border-color: var(--line); color: var(--text); }
  article { background: var(--card); border: 1px solid var(--line); border-radius: 18px; padding: 18px; margin: 0 0 14px; }
  article.urgent { border: 2px solid var(--bad); }
  .why { font-weight: 700; margin: 0; } .urgent .why { color: var(--bad); }
  .quote { font-size: 19px; line-height: 1.45; margin: 10px 0; overflow-wrap: anywhere; white-space: pre-wrap; }
  .soft { color: var(--soft); font-size: 15px; margin: 4px 0; overflow-wrap: anywhere; }
  .note { background: var(--note-bg); border-radius: 12px; padding: 10px 12px; margin: 10px 0 0; font-size: 15px; }
  .actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; } .actions button { flex: 1 1 130px; }
  .empty { text-align: center; padding: 48px 16px; color: var(--soft); } .empty b { display: block; color: var(--text); font-size: 20px; }
  #error { background: var(--bad-bg); color: var(--bad); border-radius: 12px; padding: 12px 14px; margin: 0 0 14px; }
  #toast { position: fixed; left: 16px; right: 16px; bottom: calc(16px + env(safe-area-inset-bottom)); margin: 0 auto; max-width: 440px; background: light-dark(#1c1826, #f1eef8); color: light-dark(#fff, #17132a); border-radius: 14px; padding: 6px 8px 6px 18px; display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 56px; }
  #toast button { background: none; border: 0; color: inherit; text-decoration: underline; }
</style>
<div class="page">
  <header><h1>Rewire moderation</h1><button id="out" class="plain" hidden>Sign out</button></header>
  <p id="summary">Sign in to see what needs you.</p>
  <p id="error" role="alert" hidden></p>
  <form id="signin"><input id="token" type="password" autocomplete="current-password" placeholder="Moderator password" aria-label="Moderator password"><button class="main">Sign in</button></form>
  <nav id="tabs" role="tablist" aria-label="Sections" hidden></nav>
  <main id="list"></main>
</div>
<div id="toast" role="status" hidden></div>
<script src="/admin.js"></script>
</html>`;

// Everything people wrote is added with textContent, never as HTML.
const SCRIPT = `'use strict';
const $ = (id) => document.getElementById(id);
const REASONS = {
  harassment: 'Unkind or threatening', sexual: 'Sexual', minor: 'May involve someone under 18', 'self-harm': 'Someone may be in danger',
  'personal-info': 'Contact details', spam: 'Spam or selling', other: 'Something else', unsure: 'The AI is not sure', repeat: 'Keeps breaking the rules',
};
const KINDS = { post: 'Post', comment: 'Comment', space: 'Audio room', participant: 'Person in an audio room' };
let token = '';
let data = null;
let tab = 'waiting';
let toastTimer;

try { token = sessionStorage.getItem('token') || ''; } catch { /* Not available. */ }
function remember(value) {
  token = value;
  try { value ? sessionStorage.setItem('token', value) : sessionStorage.removeItem('token'); } catch { /* Not available. */ }
}

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function button(label, className, onclick) {
  const node = el('button', label, className);
  node.type = 'button';
  node.onclick = onclick;
  return node;
}

function showError(text) {
  $('error').textContent = text;
  $('error').hidden = !text;
}

async function api(method, path, body) {
  const response = await fetch('/api/admin/' + path, {
    method,
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => { throw new Error('No connection. Check your internet and try again.'); });
  const reply = await response.json().catch(() => ({}));
  if (response.status === 401) {
    signOut();
    throw new Error('That password is not right.');
  }
  if (!response.ok) throw new Error(reply.error || 'Something went wrong. Please try again.');
  return reply;
}

function ago(at) {
  const minutes = Math.max(0, Math.round((Date.now() - at) / 60000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return minutes + ' min ago';
  if (minutes < 1440) return Math.round(minutes / 60) + ' h ago';
  const days = Math.round(minutes / 1440);
  return days + (days === 1 ? ' day ago' : ' days ago');
}

function toast(text, undo) {
  clearTimeout(toastTimer);
  $('toast').replaceChildren(el('span', text));
  if (undo) $('toast').append(button('Undo', '', () => { $('toast').hidden = true; undo(); }));
  $('toast').hidden = false;
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, undo ? 8000 : 4000);
}

async function act(item, action, done) {
  showError('');
  for (const node of document.querySelectorAll('main button')) node.disabled = true;
  try {
    if (action === 'dismiss-guide') await api('DELETE', 'guide/' + encodeURIComponent(item.id));
    else await api('POST', 'act', { type: item.type, id: item.id, action });
    const undoable = action === 'remove' && (item.type === 'post' || item.type === 'comment');
    toast(done, undoable ? () => act(item, 'restore', 'Put back.') : null);
  } catch (error) { showError(error.message); }
  await load();
}

/** [label, action, message when done, style, ask first?] */
function choices(item) {
  const room = item.type === 'space' || item.type === 'participant';
  const gone = item.state === 'removed' || item.state === 'deleted';
  const list = [];
  if (gone) list.push(['Leave it', 'approve', 'Done.', '']);
  else list.push([item.state === 'hidden' ? 'It’s fine, show it' : 'It’s fine, keep it', 'approve', item.state === 'hidden' ? 'Now visible to everyone.' : 'Kept.', 'main']);
  if (!gone) list.push([item.type === 'space' ? 'Close the room' : item.type === 'participant' ? 'Remove from room' : 'Remove it', 'remove', 'Removed.', 'bad', room && 'Yes, do it']);
  if (!item.banned) list.push(['Ban this person', 'ban', 'Banned. Everything they posted is gone.', 'bad', 'Yes, ban them']);
  return list;
}

function actions(item, list) {
  const row = el('div', '', 'actions');
  for (const [label, action, done, style, ask] of list) {
    const node = button(label, style, () => {
      if (ask && node.textContent !== ask) {
        node.textContent = ask;
        setTimeout(() => { node.textContent = label; }, 4000);
        return;
      }
      act(item, action, done);
    });
    row.append(node);
  }
  return row;
}

function waitingCard(item) {
  const reasons = item.reasons.split(',');
  const node = el('article');
  if (reasons.includes('minor') || reasons.includes('self-harm')) node.className = 'urgent';
  node.append(el('p', reasons.map((reason) => REASONS[reason] || reason).join(', '), 'why'));
  node.append(el('p', item.snapshot, 'quote'));
  const state = { hidden: 'Hidden from everyone until you decide', removed: 'Already removed', deleted: 'The writer already deleted it', live: 'Still visible to others' }[item.state];
  const who = item.reports ? item.reports + (item.reports === 1 ? ' person' : ' people') + ' reported it' : 'Found by the AI';
  node.append(el('p', [KINDS[item.type], ago(item.at), who].join(' · '), 'soft'), el('p', item.type === 'participant' ? '' : state, 'soft'));
  if (item.details) node.append(el('p', 'They said: ' + item.details, 'soft'));
  if (item.note) node.append(el('p', item.note, 'note'));
  if (reasons.includes('minor')) node.append(el('p', 'If this is sexual and about a child: ban the person, then report it at report.cybertip.org.', 'note'));
  if (reasons.includes('self-harm')) node.append(el('p', 'Everyone here is anonymous, so you cannot contact them. The app shows everyone where to get help.', 'note'));
  node.append(actions(item, choices(item)));
  return node;
}

function guideCard(item) {
  const node = el('article');
  node.append(el('p', 'Reported guide reply', 'why'), el('p', item.reply, 'quote'));
  node.append(el('p', [item.reason, ago(item.at)].filter(Boolean).join(' · '), 'soft'));
  node.append(el('p', 'The in-app AI guide said this. Nobody else saw it. Use it to improve the guide.', 'soft'));
  node.append(actions(item, [['Got it', 'dismiss-guide', 'Done.', 'main']]));
  return node;
}

function handledCard(item) {
  const node = el('article');
  const what = { removed: 'Removed by the AI', kept: 'Reported, but fine', undone: 'Removed by the AI, put back by you' }[item.action] || item.action;
  node.append(el('p', what, 'why'), el('p', item.snapshot, 'quote'));
  const why = item.category.split(', ').map((reason) => REASONS[reason] || '').filter(Boolean).join(', ');
  node.append(el('p', [why, KINDS[item.type], ago(item.at)].filter(Boolean).join(' · '), 'soft'));
  if (item.action === 'removed' && item.state === 'removed' && item.type !== 'space' && !item.banned) {
    node.append(actions(item, [['Put it back', 'restore', 'Put back.', '']]));
  } else if (item.action === 'kept' && item.state === 'live') {
    node.append(actions(item, choices(item).slice(1)));
  }
  return node;
}

function recentCard(item) {
  const node = el('article');
  const state = { hidden: 'Hidden', removed: 'Removed' }[item.state];
  node.append(el('p', item.snapshot, 'quote'), el('p', [KINDS[item.type], item.handle, ago(item.at), state, item.banned && 'Banned'].filter(Boolean).join(' · '), 'soft'));
  const list = choices(item).slice(1);
  if (list.length && item.state !== 'removed') node.append(actions(item, list));
  return node;
}

function banCard(item) {
  const node = el('article');
  node.append(el('p', item.handle, 'why'), el('p', item.reason, 'quote'), el('p', 'Banned ' + ago(item.at), 'soft'));
  node.append(actions({ ...item, type: 'post' }, [['Let them back in', 'unban', 'They can take part again.', '', 'Yes, let them back']]));
  return node;
}

const URGENT = (item) => /minor|self-harm/.test(item.reasons);
const TABS = {
  waiting: ['Needs you', () => [...data.reports].sort((a, b) => URGENT(b) - URGENT(a)).map(waitingCard).concat(data.guide.map(guideCard)), 'You’re all caught up', 'Nothing needs you right now.'],
  handled: ['Handled for you', () => data.handled.map(handledCard), 'Nothing yet', 'What the AI decides about reports shows up here, so you can check on it.'],
  recent: ['Recent', () => data.recent.map(recentCard), 'No posts yet', 'New posts and comments show up here.'],
  bans: ['Banned', () => data.bans.map(banCard), 'Nobody is banned', 'People you ban show up here.'],
};

function draw() {
  const waiting = data.reports.length + data.guide.length;
  document.title = (waiting ? '(' + waiting + ') ' : '') + 'Rewire moderation';
  const week = data.week;
  $('summary').textContent = data.ai
    ? 'This week the AI checked ' + (week.checked || 0) + ', stopped ' + ((week.stopped || 0) + (week.removed || 0)) + ' and cleared ' + (week.cleared || 0) + '.'
    : 'The AI is off, so every report comes to you.';
  $('tabs').replaceChildren(...Object.entries(TABS).map(([key, [label]]) => {
    const node = button(label + (key === 'waiting' && waiting ? ' (' + waiting + ')' : ''), '', () => { tab = key; draw(); });
    node.setAttribute('role', 'tab');
    node.setAttribute('aria-selected', String(tab === key));
    return node;
  }));
  const [, cards, title, hint] = TABS[tab];
  const nodes = cards();
  if (!nodes.length) {
    const empty = el('div', '', 'empty');
    empty.append(el('b', title), el('span', hint));
    nodes.push(empty);
  }
  $('list').replaceChildren(...nodes);
  $('signin').hidden = true;
  $('tabs').hidden = $('out').hidden = false;
}

function signOut() {
  remember('');
  data = null;
  $('list').replaceChildren();
  $('signin').hidden = false;
  $('tabs').hidden = $('out').hidden = true;
  $('summary').textContent = 'Sign in to see what needs you.';
  document.title = 'Rewire moderation';
}

async function load(quiet) {
  try {
    const next = await api('GET', 'queue');
    if (quiet && JSON.stringify(next) === JSON.stringify(data)) return;
    data = next;
    draw();
    if (!quiet) remember(token);
  } catch (error) { if (!quiet || !token) showError(error.message); }
}

$('signin').onsubmit = (event) => {
  event.preventDefault();
  showError('');
  token = $('token').value.trim();
  $('token').value = '';
  if (token) load();
};
$('out').onclick = signOut;
setInterval(() => { if (data && !document.hidden) load(true); }, 60000);
if (token) load();
`;
