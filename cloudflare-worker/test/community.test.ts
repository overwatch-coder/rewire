import { reset, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { env, exports } from 'cloudflare:workers';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { CommunityStore } from '../src/store';

const ADMIN = { Authorization: 'Bearer test-moderator-token-0123456789' };
const DAY = 86_400_000;

let address = 0;
beforeEach(() => reset());
afterEach(() => vi.restoreAllMocks());

interface Reply { status: number; body: any; text: string }

async function call(method: string, path: string, options: { as?: string; body?: unknown; headers?: Record<string, string>; ip?: string } = {}): Promise<Reply> {
  const response = await exports.default.fetch(new Request(`https://test${path}`, {
    method,
    headers: {
      'CF-Connecting-IP': options.ip ?? `10.0.${(address += 1) >> 8}.${address & 255}`,
      ...(options.as ? { 'X-Rewire-Installation': options.as } : {}),
      ...options.headers,
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  }));
  const text = await response.text();
  let body: unknown = null;
  try { body = JSON.parse(text); } catch { /* A page, not JSON. */ }
  return { status: response.status, body, text };
}

const C = '/api/community';
const person = () => crypto.randomUUID();
const post = async (as: string, body = 'Feeling good today', daysClean = 3) => call('POST', `${C}/stories`, { as, body: { body, daysClean } });
const stories = async (as?: string) => (await call('GET', `${C}/stories`, { as })).body.stories as any[];
const report = (as: string, type: string, id: string, reason = 'harassment') => call('POST', `${C}/reports`, { as, body: { type, id, reason } });
const admin = (action: string, type: string, id: string) => call('POST', '/api/admin/act', { headers: ADMIN, body: { action, type, id } });
const queue = async () => (await call('GET', '/api/admin/queue', { headers: ADMIN })).body;
const store = () => env.COMMUNITY.get(env.COMMUNITY.idFromName('main'));
const hashOf = async (id: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id))), (b) => b.toString(16).padStart(2, '0')).join('');

describe('posting', () => {
  test('a post can be read by everyone, and only its author is told it is theirs', async () => {
    const author = person();
    const created = await post(author, 'Two weeks!', 14);
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ body: 'Two weeks!', streakBadge: 'Day 14', filterCategory: 'milestones', mine: true });
    expect((await stories(author))[0].mine).toBe(true);
    expect((await stories(person()))[0].mine).toBe(false);
    expect(await stories()).toHaveLength(1);
  });

  test('simultaneous posts and comments are all kept', async () => {
    const results = await Promise.all(Array.from({ length: 25 }, (_, i) => post(person(), `Post number ${i}`)));
    expect(results.every((r) => r.status === 201)).toBe(true);
    expect(await stories()).toHaveLength(25);
    const id = results[0].body.id;
    await Promise.all(Array.from({ length: 20 }, (_, i) => call('POST', `${C}/stories/${id}/comments`, { as: person(), body: { body: `Comment ${i}` } })));
    expect((await call('GET', `${C}/stories/${id}/interactions`)).body.comments).toHaveLength(20);
  });

  test('needs an identity and valid text', async () => {
    expect((await call('POST', `${C}/stories`, { body: { body: 'hello there' } })).status).toBe(426);
    expect((await post('not-a-uuid')).status).toBe(426);
    expect((await post(person(), 'a')).status).toBe(400);
    expect((await post(person(), 'x'.repeat(301))).status).toBe(400);
    expect((await post(person(), 'x'.repeat(5000))).status).toBe(413);
    expect((await call('POST', `${C}/stories`, { as: person(), body: [1] })).status).toBe(400);
    expect((await call('POST', `${C}/stories`, { as: person(), body: { body: { evil: true } } })).status).toBe(400);
  });

  test('someone in crisis is pointed to help instead of being posted', async () => {
    const result = await post(person(), 'I want to kill myself');
    expect(result.status).toBe(422);
    expect(result.body.code).toBe('crisis');
    expect(await stories()).toHaveLength(0);
  });

  test('one person cannot flood the feed', async () => {
    const author = person();
    const statuses = [];
    for (let i = 0; i < 12; i += 1) statuses.push((await post(author, `Post ${i} today`)).status);
    expect(statuses.filter((s) => s === 201)).toHaveLength(10);
    expect(statuses.slice(10)).toEqual([429, 429]);
  });

  test('one address cannot flood the feed by making up identities', async () => {
    const statuses = [];
    for (let i = 0; i < 8; i += 1) {
      statuses.push((await call('POST', `${C}/stories`, { as: person(), ip: '9.9.9.9', body: { body: `Post ${i} today` } })).status);
    }
    expect(statuses).toContain(429);
  });

  test('reactions count once per person', async () => {
    const id = (await post(person())).body.id;
    const fan = person();
    await call('POST', `${C}/stories/${id}/strength`, { as: fan });
    const second = await call('POST', `${C}/stories/${id}/strength`, { as: fan });
    expect(second.body).toMatchObject({ reacted: true, strengthCount: 1, relateCount: 0 });
    expect((await stories(fan))[0]).toMatchObject({ strengthSent: true, related: false });
    expect((await stories(person()))[0]).toMatchObject({ strengthSent: false, strengthCount: 1 });
  });
});

describe('privacy', () => {
  test('nothing sent to others can identify an author', async () => {
    const author = person();
    const id = (await post(author)).body.id;
    await call('POST', `${C}/stories/${id}/comments`, { as: author, body: { body: 'my comment' } });
    const hash = await hashOf(author);
    const seen = (await call('GET', `${C}/stories`, { as: person() })).text + (await call('GET', `${C}/stories/${id}/interactions`, { as: person() })).text;
    expect(seen).not.toContain(author);
    expect(seen).not.toContain(hash.slice(0, 12));
  });
});

describe('deleting', () => {
  test('only the author can delete a post or comment', async () => {
    const [author, other] = [person(), person()];
    const id = (await post(author)).body.id;
    const comment = (await call('POST', `${C}/stories/${id}/comments`, { as: other, body: { body: 'nice one' } })).body.comment;
    expect((await call('DELETE', `${C}/stories/${id}`, { as: other })).status).toBe(404);
    expect((await call('DELETE', `${C}/stories/${id}/comments/${comment.id}`, { as: author })).status).toBe(404);
    expect((await call('DELETE', `${C}/stories/${id}/comments/${comment.id}`, { as: other })).status).toBe(200);
    expect((await call('DELETE', `${C}/stories/${id}`, { as: author })).status).toBe(200);
    expect(await stories()).toHaveLength(0);
  });

  test('erasing my data removes everything I made and nothing else', async () => {
    const [me, other] = [person(), person()];
    const mine = (await post(me, 'my own post')).body.id;
    const theirs = (await post(other, 'their own post')).body.id;
    await call('POST', `${C}/stories/${theirs}/comments`, { as: me, body: { body: 'my comment' } });
    await call('POST', `${C}/stories/${theirs}/strength`, { as: me });
    await call('POST', `${C}/stories/${mine}/comments`, { as: other, body: { body: 'their comment' } });
    expect((await call('DELETE', `${C}/me`, { as: me })).status).toBe(200);

    const left = await stories(other);
    expect(left.map((s) => s.id)).toEqual([theirs]);
    expect(left[0]).toMatchObject({ strengthCount: 0, commentsCount: 0 });
    const hash = await hashOf(me);
    await runInDurableObject(store(), (_instance: CommunityStore, state) => {
      for (const table of ['posts', 'comments', 'reactions', 'blocks']) {
        for (const row of state.storage.sql.exec(`SELECT * FROM ${table}`)) expect(Object.values(row)).not.toContain(hash);
      }
    });
  });

  test('posts disappear after seven days', async () => {
    const id = (await post(person())).body.id;
    await runInDurableObject(store(), (_i: CommunityStore, state) => {
      state.storage.sql.exec('UPDATE posts SET created_at = ?', Date.now() - 7 * DAY - 1);
    });
    expect(await stories()).toHaveLength(0);
    expect((await call('GET', `${C}/stories/${id}/interactions`)).status).toBe(404);
    expect(await runDurableObjectAlarm(store())).toBe(true);
    await runInDurableObject(store(), (_i: CommunityStore, state) => {
      expect(state.storage.sql.exec('SELECT * FROM posts').toArray()).toHaveLength(0);
    });
  });
});

describe('reporting and blocking', () => {
  test('a reported post disappears for the reporter and reaches the queue', async () => {
    const [author, reader] = [person(), person()];
    const id = (await post(author, 'something unkind')).body.id;
    expect((await report(reader, 'post', id)).status).toBe(201);
    expect(await stories(reader)).toHaveLength(0);
    expect(await stories(person())).toHaveLength(1);
    const { reports } = await queue();
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({ type: 'post', id, snapshot: 'something unkind', reports: 1, reasons: 'harassment', state: 'live' });
  });

  test('three different people hide a post; one person reporting repeatedly does not', async () => {
    const id = (await post(person())).body.id;
    const one = person();
    for (let i = 0; i < 5; i += 1) await report(one, 'post', id);
    expect(await stories(person())).toHaveLength(1);
    await report(person(), 'post', id);
    expect(await stories(person())).toHaveLength(1);
    await report(person(), 'post', id);
    expect(await stories(person())).toHaveLength(0);
  });

  test('anything reported as involving a minor is hidden at once', async () => {
    const id = (await post(person())).body.id;
    await report(person(), 'post', id, 'minor');
    expect(await stories(person())).toHaveLength(0);
  });

  test('a post a moderator approved cannot be brigaded down again', async () => {
    const id = (await post(person())).body.id;
    for (let i = 0; i < 3; i += 1) await report(person(), 'post', id);
    expect((await admin('approve', 'post', id)).status).toBe(200);
    for (let i = 0; i < 4; i += 1) await report(person(), 'post', id, 'minor');
    expect(await stories(person())).toHaveLength(1);
  });

  test('reports are checked', async () => {
    const author = person();
    const id = (await post(author)).body.id;
    expect((await report(author, 'post', id)).status).toBe(400);
    expect((await report(person(), 'post', 'nope')).status).toBe(404);
    expect((await report(person(), 'user', id)).status).toBe(400);
    expect((await report(person(), 'post', id, 'because')).status).toBe(400);
    expect((await call('POST', `${C}/reports`, { body: { type: 'post', id, reason: 'spam' } })).status).toBe(426);
  });

  test('the report keeps its evidence after the author deletes the post', async () => {
    const author = person();
    const id = (await post(author, 'vile thing')).body.id;
    await report(person(), 'post', id);
    await call('DELETE', `${C}/me`, { as: author });
    expect((await queue()).reports[0]).toMatchObject({ snapshot: 'vile thing', state: 'deleted' });
    expect((await admin('ban', 'post', id)).status).toBe(200);
    expect((await post(author, 'back again')).status).toBe(403);
  });

  test('blocking hides both people from each other, and can be undone', async () => {
    const [a, b] = [person(), person()];
    const idA = (await post(a, 'post from a')).body.id;
    const idB = (await post(b, 'post from b')).body.id;
    expect((await call('POST', `${C}/blocks`, { as: a, body: { type: 'post', id: idB } })).status).toBe(201);
    expect((await stories(a)).map((s) => s.id)).toEqual([idA]);
    expect((await stories(b)).map((s) => s.id)).toEqual([idB]);
    expect((await call('POST', `${C}/stories/${idA}/comments`, { as: b, body: { body: 'let me in' } })).status).toBe(404);

    const { blocks } = (await call('GET', `${C}/blocks`, { as: a })).body;
    expect(blocks).toHaveLength(1);
    expect(JSON.stringify(blocks)).not.toContain((await hashOf(b)).slice(0, 12));
    expect((await call('GET', `${C}/blocks`, { as: b })).body.blocks).toHaveLength(0);
    await call('DELETE', `${C}/blocks/${blocks[0].id}`, { as: b });
    expect(await stories(a)).toHaveLength(1);
    await call('DELETE', `${C}/blocks/${blocks[0].id}`, { as: a });
    expect(await stories(a)).toHaveLength(2);
  });

  test('a blocked person’s comments are hidden and not counted', async () => {
    const [a, b] = [person(), person()];
    const id = (await post(person())).body.id;
    const comment = (await call('POST', `${C}/stories/${id}/comments`, { as: b, body: { body: 'from b' } })).body.comment;
    await call('POST', `${C}/blocks`, { as: a, body: { type: 'comment', id: comment.id } });
    const seen = (await call('GET', `${C}/stories/${id}/interactions`, { as: a })).body;
    expect(seen).toMatchObject({ comments: [], commentsCount: 0 });
    expect((await stories(a))[0].commentsCount).toBe(0);
  });
});

describe('moderators', () => {
  test('need the token', async () => {
    expect((await call('GET', '/api/admin/queue')).status).toBe(401);
    expect((await call('GET', '/api/admin/queue', { headers: { Authorization: 'Bearer wrong-token-wrong-token-wrong' } })).status).toBe(401);
    expect((await call('POST', '/api/admin/act', { body: { action: 'unban', type: 'post', id: 'x' } })).status).toBe(401);
  });

  test('guessing the token is rate limited', async () => {
    const statuses = [];
    for (let i = 0; i < 40; i += 1) statuses.push((await call('GET', '/api/admin/queue', { ip: '8.8.8.8' })).status);
    expect(statuses).toContain(429);
  });

  test('can remove a post for everyone', async () => {
    const id = (await post(person())).body.id;
    await report(person(), 'post', id);
    await admin('remove', 'post', id);
    expect(await stories()).toHaveLength(0);
    expect((await queue()).reports).toHaveLength(0);
  });

  test('a ban removes everything and stops posting, commenting and reacting, until lifted', async () => {
    const bad = person();
    const first = (await post(bad, 'bad post one')).body.id;
    await post(bad, 'bad post two');
    const good = (await post(person(), 'good post')).body.id;
    await call('POST', `${C}/stories/${good}/comments`, { as: bad, body: { body: 'bad comment' } });
    await admin('ban', 'post', first);

    expect((await stories()).map((s) => s.id)).toEqual([good]);
    expect((await stories())[0].commentsCount).toBe(0);
    expect((await post(bad, 'am I back?')).status).toBe(403);
    expect((await call('POST', `${C}/stories/${good}/comments`, { as: bad, body: { body: 'hello' } })).status).toBe(403);
    expect((await call('POST', `${C}/stories/${good}/strength`, { as: bad })).status).toBe(403);
    await call('DELETE', `${C}/me`, { as: bad });
    expect((await post(bad, 'am I back?')).status).toBe(403);

    const { bans } = await queue();
    expect(bans).toHaveLength(1);
    await admin('unban', 'post', bans[0].id);
    expect((await post(bad, 'sorry everyone')).status).toBe(201);
  });

  test('approving cannot bring back something already removed', async () => {
    const id = (await post(person())).body.id;
    await admin('remove', 'post', id);
    await admin('approve', 'post', id);
    expect(await stories()).toHaveLength(0);
  });

  test('the page cannot be framed or run injected scripts', async () => {
    const response = await exports.default.fetch('https://test/admin');
    const policy = response.headers.get('content-security-policy');
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("script-src 'self'");
    expect(policy).not.toContain("script-src 'unsafe-inline'");
    const script = await (await exports.default.fetch('https://test/admin.js')).text();
    expect(script).not.toContain('innerHTML');
    expect(() => new Function(script)).not.toThrow(SyntaxError);
  });
});

describe('audio spaces', () => {
  const space = { title: 'Evening check-in', description: 'A calm place to talk tonight.' };
  let calls: { method: string; path: string; body: any }[];
  let down: boolean;

  beforeEach(() => {
    calls = [];
    down = false;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const path = String(input).replace(/^.*\/kit\/app/, '');
      const method = init?.method ?? 'GET';
      calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : null });
      if (down) return Response.json({ success: false }, { status: 503 });
      if (method === 'POST' && path === '/meetings') return Response.json({ success: true, data: { id: 'meeting-1' } });
      if (method === 'POST' && path.endsWith('/participants')) {
        return Response.json({ success: true, data: { id: `p-${calls.length}`, token: 'join-token' } });
      }
      return Response.json({ success: true, data: {} });
    });
  });

  const create = async (as: string) => (await call('POST', `${C}/spaces`, { as, body: space })).body.space;
  const join = (as: string, id: string) => call('POST', `${C}/spaces/${id}/join`, { as });
  const latestParticipant = () => `p-${calls.length}`;

  test('a guest can join and is not identifiable', async () => {
    const [host, guest] = [person(), person()];
    const created = await create(host);
    const joined = await join(guest, created.id);
    expect(joined.body).toMatchObject({ token: 'join-token', host: false });
    expect((await join(host, created.id)).body.host).toBe(true);
    const sent = JSON.stringify(calls);
    expect(sent).not.toContain(await hashOf(guest));
    expect(sent).not.toContain(guest);
    expect(JSON.stringify(created)).not.toContain('meeting-1');
  });

  test('people who blocked each other are hidden from each other in a room', async () => {
    const [host, one, two] = [person(), person(), person()];
    const { id } = await create(host);
    await join(one, id);
    const first = latestParticipant();
    await join(two, id);
    const second = latestParticipant();
    await call('POST', `${C}/blocks`, { as: two, body: { type: 'participant', id: first } });
    const hiddenFrom = async (as: string) => (await call('GET', `${C}/spaces/${id}`, { as })).body.hidden;
    expect(await hiddenFrom(two)).toEqual([first]);
    expect(await hiddenFrom(one)).toEqual([second]);
    expect(await hiddenFrom(host)).toEqual([]);
  });

  test('the host can mute and remove a guest, who cannot come back', async () => {
    const [host, guest] = [person(), person()];
    const { id } = await create(host);
    await join(guest, id);
    const pid = latestParticipant();
    await call('POST', `${C}/spaces/${id}/participants/${pid}/mute`, { as: host });
    expect(calls.at(-1)).toMatchObject({ path: '/meetings/meeting-1/active-session/mute', body: { participant_ids: [pid] } });

    expect((await call('POST', `${C}/spaces/${id}/participants/${pid}/kick`, { as: host })).status).toBe(200);
    expect(calls).toContainEqual(expect.objectContaining({ method: 'DELETE', path: `/meetings/meeting-1/participants/${pid}` }));
    expect(calls).toContainEqual(expect.objectContaining({ path: '/meetings/meeting-1/active-session/kick', body: { participant_ids: [pid] } }));
    expect((await join(guest, id)).status).toBe(403);

    const before = calls.length;
    await runDurableObjectAlarm(store());
    expect(calls.length).toBe(before);
  });

  test('a guest cannot mute, remove or close', async () => {
    const [host, guest, other] = [person(), person(), person()];
    const { id } = await create(host);
    await join(other, id);
    const pid = latestParticipant();
    for (const action of ['mute', 'kick']) {
      expect((await call('POST', `${C}/spaces/${id}/participants/${pid}/${action}`, { as: guest })).status).toBe(403);
    }
    expect((await call('DELETE', `${C}/spaces/${id}`, { as: guest })).status).toBe(403);
  });

  test('a removal that fails is reported and retried', async () => {
    const [host, guest] = [person(), person()];
    const { id } = await create(host);
    await join(guest, id);
    const pid = latestParticipant();
    down = true;
    expect((await call('POST', `${C}/spaces/${id}/participants/${pid}/kick`, { as: host })).status).toBe(502);
    down = false;
    await runDurableObjectAlarm(store());
    expect(calls.at(-1)).toMatchObject({ path: '/meetings/meeting-1/active-session/kick' });
  });

  test('spaces close after a day', async () => {
    const { id } = await create(person());
    await runInDurableObject(store(), (_i: CommunityStore, state) => { state.storage.sql.exec('UPDATE spaces SET expires_at = 1'); });
    expect((await call('GET', `${C}/spaces`)).body.spaces).toHaveLength(0);
    expect((await join(person(), id)).status).toBe(404);
    await runDurableObjectAlarm(store());
    expect(calls).toContainEqual(expect.objectContaining({ method: 'PATCH', path: '/meetings/meeting-1', body: { status: 'INACTIVE' } }));
  });

  test('a ban removes the person from live rooms and closes theirs', async () => {
    const [host, bad] = [person(), person()];
    const { id } = await create(host);
    await join(bad, id);
    const pid = latestParticipant();
    await report(host, 'participant', pid, 'sexual');
    expect((await queue()).reports[0]).toMatchObject({ type: 'participant', id: pid });
    await admin('ban', 'participant', pid);
    expect(calls).toContainEqual(expect.objectContaining({ method: 'DELETE', path: `/meetings/meeting-1/participants/${pid}` }));
    expect((await join(bad, id)).status).toBe(403);
    expect((await call('POST', `${C}/spaces`, { as: bad, body: space })).status).toBe(403);
  });

  test('one space each, with acceptable names', async () => {
    const host = person();
    const { id } = await create(host);
    expect((await call('POST', `${C}/spaces`, { as: host, body: space })).status).toBe(409);
    await call('DELETE', `${C}/spaces/${id}`, { as: host });
    expect((await call('POST', `${C}/spaces`, { as: host, body: space })).status).toBe(201);
    expect((await call('POST', `${C}/spaces`, { as: person(), body: { ...space, title: 'send nudes' } })).status).toBe(422);
  });

  test('a person blocked by the host cannot see or join their space', async () => {
    const [host, guest] = [person(), person()];
    const { id } = await create(host);
    const theirPost = (await post(guest)).body.id;
    await call('POST', `${C}/blocks`, { as: host, body: { type: 'post', id: theirPost } });
    expect((await call('GET', `${C}/spaces`, { as: guest })).body.spaces).toHaveLength(0);
    expect((await join(guest, id)).status).toBe(404);
  });
});

describe('pages', () => {
  test.each(['/privacy', '/rules', '/terms'])('%s', async (path) => {
    const page = await call('GET', path);
    expect(page.status).toBe(200);
    expect(page.text).toContain('<h1>');
  });

  test('unknown paths are refused', async () => {
    for (const path of ['/nope', '/api', '/api/community', '/api/community/stories/x', '/api/community/%E0%A4%A', '/api/community/stories/x/y/z/a/b']) {
      expect((await call('GET', path, { as: person() })).status).toBe(404);
    }
  });
});
