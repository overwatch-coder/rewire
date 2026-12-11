/** Public policy pages, linked from the app and the store listings. */

import { POLICIES, POLICY_UPDATED, spans, type PolicyBlock, type PolicyName } from './policies';

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const inline = (text: string) => spans(text).map(({ text: words, bold, href }) => {
  const safe = escape(words);
  if (href) return `<a href="${escape(href)}">${safe}</a>`;
  return bold ? `<b>${safe}</b>` : safe;
}).join('');

const block = (item: PolicyBlock) =>
  'h2' in item ? `<h2>${inline(item.h2)}</h2>`
    : 'p' in item ? `<p>${inline(item.p)}</p>`
      : `<ul>${item.ul.map((line) => `<li>${inline(line)}</li>`).join('')}</ul>`;

const render = (name: PolicyName) => {
  const { title, blocks } = POLICIES[name];
  return `<h1>${escape(title)}</h1>${blocks.map(block).join('')}`;
};

const PAGES: Record<string, string> = { '/privacy': render('privacy'), '/rules': render('rules'), '/terms': render('terms') };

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
<footer>Last updated ${POLICY_UPDATED} · <a href="/privacy">Privacy</a> · <a href="/rules">Rules</a> · <a href="/terms">Terms</a></footer>
</html>`, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
      'Cache-Control': 'public, max-age=300',
    },
  });
}
