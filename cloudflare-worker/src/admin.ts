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
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rewire moderation</title>
<style>
  :root { color-scheme: light dark; --line: color-mix(in srgb, currentColor 16%, transparent); --accent: #7c5cfc; }
  body { font: 16px/1.5 system-ui, sans-serif; max-width: 720px; margin: 0 auto; padding: 16px; }
  h1 { font-size: 22px; } h2 { font-size: 17px; margin-top: 32px; }
  article { border: 1px solid var(--line); border-radius: 12px; padding: 14px; margin: 10px 0; }
  article p { margin: 6px 0; overflow-wrap: anywhere; white-space: pre-wrap; }
  small { opacity: .7; }
  button, input { font: inherit; min-height: 44px; border-radius: 10px; border: 1px solid var(--line); padding: 0 14px; }
  button { cursor: pointer; margin: 6px 6px 0 0; }
  .ban { color: #d92d20; }
  #signin { display: flex; gap: 8px; } #signin input { flex: 1; min-width: 0; }
</style>
<h1>Rewire moderation</h1>
<div id="signin"><input id="token" type="password" autocomplete="current-password" placeholder="Moderator token" aria-label="Moderator token"><button id="open">Open</button></div>
<p id="message" role="status"></p>
<main id="queue"></main>
<script src="/admin.js"></script>
</html>`;

// Everything people wrote is added with textContent, never as HTML.
const SCRIPT = `'use strict';
const $ = (id) => document.getElementById(id);
let token = '';

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

async function api(path, body) {
  const response = await fetch('/api/admin/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Failed (' + response.status + ')');
  return data;
}

async function act(item, action) {
  const warning = { remove: 'Remove this for everyone?', ban: 'Ban this person and remove everything they posted?' }[action];
  if (warning && !confirm(warning)) return;
  try {
    await api('act', { type: item.type, id: item.id, action });
    await load();
  } catch (error) { $('message').textContent = error.message; }
}

function card(item, actions) {
  const node = el('article');
  const facts = [item.type, item.handle, new Date(item.at).toLocaleString()];
  if (item.state && item.state !== 'live') facts.push(item.state);
  if (item.banned) facts.push('banned');
  node.append(el('small', facts.join(' · ')));
  node.append(el('p', item.snapshot || item.reason));
  if (item.reports) node.append(el('small', item.reports + ' report(s): ' + item.reasons.replace(/,/g, ', ')));
  if (item.details) node.append(el('p', 'Reporter said: ' + item.details));
  const buttons = el('div');
  for (const [label, action] of actions) {
    const button = el('button', label, action);
    button.onclick = () => act(item, action);
    buttons.append(button);
  }
  node.append(buttons);
  return node;
}

async function load() {
  $('message').textContent = 'Loading…';
  try {
    const data = await api('queue');
    const all = [['Keep', 'approve'], ['Remove', 'remove'], ['Ban author', 'ban']];
    $('queue').replaceChildren(
      el('h2', 'Reports waiting (' + data.reports.length + ')'),
      ...data.reports.map((item) => card(item, all)),
      el('h2', 'Recent posts'),
      ...data.recent.map((item) => card(item, all.slice(1))),
      el('h2', 'Banned'),
      ...data.bans.map((ban) => card({ ...ban, type: 'post' }, [['Unban', 'unban']])),
    );
    $('signin').hidden = true;
    $('signin').style.display = 'none';
    $('message').textContent = '';
  } catch (error) { $('message').textContent = error.message; }
}

$('open').onclick = () => { token = $('token').value.trim(); load(); };
$('token').onkeydown = (event) => { if (event.key === 'Enter') $('open').click(); };
`;
