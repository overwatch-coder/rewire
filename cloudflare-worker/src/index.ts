/**
 * Rewire Anonymous Community Relay
 * A blind, zero-account, stateless Cloudflare Worker
 * 
 * Features:
 * - 100% Free on Cloudflare Workers Free Tier
 * - Zero user accounts, zero passwords, zero tracking cookies
 * - Strips all client IPs and identifying headers before storage
 * - Automatic 7-day TTL ephemerality
 */

export interface Env {
  COMMUNITY_KV?: KVNamespace;
  COMMUNITY_POST_LIMITER?: RateLimit;
  COMMUNITY_REACTION_LIMITER?: RateLimit;
  COMMUNITY_SPACE_LIMITER?: RateLimit;
  COMMUNITY_JOIN_LIMITER?: RateLimit;
  COMMUNITY_COMMENT_LIMITER?: RateLimit;
  COMMUNITY_INTERACTIONS?: DurableObjectNamespace;
  REALTIMEKIT_ACCOUNT_ID?: string;
  REALTIMEKIT_APP_ID?: string;
  REALTIMEKIT_API_TOKEN?: string;
  REALTIMEKIT_AUDIO_PRESET?: string;
  /** Live audio rooms stay off unless this is exactly "true". */
  SPACES_ENABLED?: string;
}

export interface PeerStory {
  id: string;
  filterCategory: 'week1' | 'milestones';
  initials: string;
  handle: string;
  meta: string;
  streakBadge: string;
  body: string;
  strengthCount: number;
  strengthSent?: boolean;
  relateCount: number;
  related?: boolean;
  commentsCount?: number;
  createdAt: number;
}

export interface CommunitySpace {
  id: string;
  title: string;
  description: string;
  createdAt: number;
  meetingId: string;
}

type PublicCommunitySpace = Omit<CommunitySpace, 'meetingId'>;

function publicSpace(space: CommunitySpace): PublicCommunitySpace {
  const { meetingId: _meetingId, ...safeSpace } = space;
  return safeSpace;
}

// In-memory fallback is intentionally empty and ephemeral when KV is unavailable.
let inMemoryStories: PeerStory[] = [];
const STORY_TTL_SECONDS = 604800;
const MAX_BODY_BYTES = 4096;
const SPACE_PREFIX = 'spaces:';
const INSTALLATION_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const COMMENT_TTL_MS = STORY_TTL_SECONDS * 1000;

interface StoryInteractionState {
  strengthCount: number;
  strengthSent: boolean;
  relateCount: number;
  related: boolean;
  comments: Array<{ id: string; handle: string; body: string; createdAt: number; reactionCount: number; reacted: boolean }>;
  commentsCount: number;
}

async function installationHash(request: Request): Promise<string | null> {
  const installationId = request.headers.get('x-rewire-installation')?.trim() ?? '';
  if (!INSTALLATION_ID_PATTERN.test(installationId)) return null;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(installationId.toLowerCase()));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function guestHandle(identityHash: string): string {
  return `Guest_${identityHash.slice(0, 4).toUpperCase()}`;
}

async function readStories(env: Env): Promise<PeerStory[]> {
  if (env.COMMUNITY_KV) {
    const stored = await env.COMMUNITY_KV.get('stories', 'json');
    if (stored && Array.isArray(stored)) return stored as PeerStory[];
  }
  return inMemoryStories;
}

async function getInteractions(env: Env, story: PeerStory, identityHash: string | null, includeComments = true): Promise<StoryInteractionState | null> {
  if (!env.COMMUNITY_INTERACTIONS) return null;
  const stub = env.COMMUNITY_INTERACTIONS.get(env.COMMUNITY_INTERACTIONS.idFromName(story.id));
  const params = new URLSearchParams({
    baseStrengthCount: String(Math.max(0, Number(story.strengthCount) || 0)),
    baseRelateCount: String(Math.max(0, Number(story.relateCount) || 0)),
    expiresAt: String(story.createdAt + COMMENT_TTL_MS),
  });
  if (identityHash) params.set('viewer', identityHash);
  if (!includeComments) params.set('includeComments', 'false');
  const response = await stub.fetch(`https://story-interactions/state?${params.toString()}`);
  return response.ok ? await response.json() as StoryInteractionState : null;
}

async function loadStory(env: Env, storyId: string): Promise<PeerStory | undefined> {
  return (await readStories(env)).find((story) => story.id === storyId);
}

async function interactionRequest(env: Env, story: PeerStory, path: string, body?: unknown): Promise<Response> {
  if (!env.COMMUNITY_INTERACTIONS) return jsonResponse({ error: 'Community interactions are temporarily unavailable.' }, 503);
  const stub = env.COMMUNITY_INTERACTIONS.get(env.COMMUNITY_INTERACTIONS.idFromName(story.id));
  const params = new URLSearchParams({
    baseStrengthCount: String(Math.max(0, Number(story.strengthCount) || 0)),
    baseRelateCount: String(Math.max(0, Number(story.relateCount) || 0)),
    expiresAt: String(story.createdAt + COMMENT_TTL_MS),
  });
  return stub.fetch(`https://story-interactions${path}${params.size ? `?${params.toString()}` : ''}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export class StoryInteractions {
  constructor(private readonly ctx: DurableObjectState, _env: Env) {
    this.ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS metadata (
        singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
        base_strength INTEGER NOT NULL,
        base_relate INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS reactions (
        kind TEXT NOT NULL CHECK (kind IN ('strength', 'relate')),
        identity_hash TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (kind, identity_hash)
      );
      CREATE TABLE IF NOT EXISTS comments (
        id TEXT PRIMARY KEY,
        identity_hash TEXT NOT NULL,
        handle TEXT NOT NULL,
        body TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS comment_reactions (
        comment_id TEXT NOT NULL,
        identity_hash TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (comment_id, identity_hash)
      );
    `);
  }

  private ensureMetadata(baseStrengthCount: number, baseRelateCount: number) {
    this.ctx.storage.sql.exec(
      'INSERT OR IGNORE INTO metadata (singleton, base_strength, base_relate) VALUES (1, ?, ?)',
      baseStrengthCount,
      baseRelateCount,
    );
  }

  private clearExpiredComments(now: number) {
    const cutoff = now - COMMENT_TTL_MS;
    this.ctx.storage.sql.exec('DELETE FROM comment_reactions WHERE created_at < ?', cutoff);
    this.ctx.storage.sql.exec('DELETE FROM comments WHERE created_at < ?', cutoff);
  }

  private readState(viewer: string | null, includeComments = true): StoryInteractionState {
    const base = this.ctx.storage.sql.exec('SELECT base_strength, base_relate FROM metadata WHERE singleton = 1').one() as {
      base_strength: number;
      base_relate: number;
    };
    const strength = this.ctx.storage.sql.exec("SELECT COUNT(*) AS count FROM reactions WHERE kind = 'strength'").one() as { count: number };
    const relate = this.ctx.storage.sql.exec("SELECT COUNT(*) AS count FROM reactions WHERE kind = 'relate'").one() as { count: number };
    const ownReactions = viewer
      ? this.ctx.storage.sql.exec('SELECT kind FROM reactions WHERE identity_hash = ?', viewer).toArray() as Array<{ kind: string }>
      : [];
    const comments = includeComments ? this.ctx.storage.sql.exec(`
      SELECT c.id, c.handle, c.body, c.created_at AS createdAt,
        COUNT(cr.identity_hash) AS reactionCount,
        MAX(CASE WHEN cr.identity_hash = ? THEN 1 ELSE 0 END) AS reacted
      FROM comments c
      LEFT JOIN comment_reactions cr ON cr.comment_id = c.id
      GROUP BY c.id
      ORDER BY c.created_at ASC
      LIMIT 50
    `, viewer ?? '').toArray() as Array<{
      id: string; handle: string; body: string; createdAt: number; reactionCount: number; reacted: number;
    }> : [];
    const commentCount = this.ctx.storage.sql.exec('SELECT COUNT(*) AS count FROM comments').one() as { count: number };
    return {
      strengthCount: Number(base.base_strength) + Number(strength.count),
      strengthSent: ownReactions.some((reaction) => reaction.kind === 'strength'),
      relateCount: Number(base.base_relate) + Number(relate.count),
      related: ownReactions.some((reaction) => reaction.kind === 'relate'),
      comments: comments.map((comment) => ({
        id: comment.id,
        handle: comment.handle,
        body: comment.body,
        createdAt: Number(comment.createdAt),
        reactionCount: Number(comment.reactionCount),
        reacted: Boolean(comment.reacted),
      })),
      commentsCount: Number(commentCount.count),
    };
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const now = Date.now();
    const baseStrengthCount = Math.max(0, Number(url.searchParams.get('baseStrengthCount')) || 0);
    const baseRelateCount = Math.max(0, Number(url.searchParams.get('baseRelateCount')) || 0);
    this.ensureMetadata(baseStrengthCount, baseRelateCount);
    this.clearExpiredComments(now);
    const expiresAt = Number(url.searchParams.get('expiresAt'));
    if (Number.isFinite(expiresAt) && expiresAt > 0 && !(await this.ctx.storage.getAlarm())) {
      await this.ctx.storage.setAlarm(expiresAt);
    }

    if (url.pathname === '/state' && request.method === 'GET') {
      const viewer = url.searchParams.get('viewer');
      return jsonResponse(this.readState(
        viewer && /^[a-f0-9]{64}$/.test(viewer) ? viewer : null,
        url.searchParams.get('includeComments') !== 'false',
      ));
    }

    const reactionMatch = url.pathname.match(/^\/react\/(strength|relate)$/);
    if (reactionMatch && request.method === 'POST') {
      const body = await request.json() as { identityHash?: string };
      if (!body.identityHash || !/^[a-f0-9]{64}$/.test(body.identityHash)) return jsonResponse({ error: 'Invalid community identity.' }, 400);
      this.ctx.storage.sql.exec(
        'INSERT OR IGNORE INTO reactions (kind, identity_hash, created_at) VALUES (?, ?, ?)',
        reactionMatch[1], body.identityHash, now,
      );
      const state = this.readState(body.identityHash, false);
      return jsonResponse({
        success: true,
        reacted: reactionMatch[1] === 'strength' ? state.strengthSent : state.related,
        strengthCount: state.strengthCount,
        relateCount: state.relateCount,
      });
    }

    if (url.pathname === '/comments' && request.method === 'POST') {
      const body = await request.json() as { identityHash?: string; handle?: string; body?: string };
      if (!body.identityHash || !/^[a-f0-9]{64}$/.test(body.identityHash) || !body.handle || !body.body) {
        return jsonResponse({ error: 'Invalid comment.' }, 400);
      }
      const count = this.ctx.storage.sql.exec('SELECT COUNT(*) AS count FROM comments').one() as { count: number };
      if (Number(count.count) >= 100) return jsonResponse({ error: 'This check-in has reached its comment limit.' }, 429);
      const comment = {
        id: crypto.randomUUID(),
        handle: body.handle,
        body: body.body,
        createdAt: now,
        reactionCount: 0,
        reacted: false,
      };
      this.ctx.storage.sql.exec(
        'INSERT INTO comments (id, identity_hash, handle, body, created_at) VALUES (?, ?, ?, ?, ?)',
        comment.id, body.identityHash, comment.handle, comment.body, now,
      );
      return jsonResponse({ comment }, 201);
    }

    const commentReactionMatch = url.pathname.match(/^\/comments\/([0-9a-f-]+)\/react$/i);
    if (commentReactionMatch && request.method === 'POST') {
      const body = await request.json() as { identityHash?: string };
      if (!body.identityHash || !/^[a-f0-9]{64}$/.test(body.identityHash)) return jsonResponse({ error: 'Invalid community identity.' }, 400);
      const comment = this.ctx.storage.sql.exec('SELECT id FROM comments WHERE id = ?', commentReactionMatch[1]).toArray()[0];
      if (!comment) return jsonResponse({ error: 'Comment not found.' }, 404);
      this.ctx.storage.sql.exec(
        'INSERT OR IGNORE INTO comment_reactions (comment_id, identity_hash, created_at) VALUES (?, ?, ?)',
        commentReactionMatch[1], body.identityHash, now,
      );
      const result = this.ctx.storage.sql.exec(
        'SELECT COUNT(*) AS reactionCount, MAX(CASE WHEN identity_hash = ? THEN 1 ELSE 0 END) AS reacted FROM comment_reactions WHERE comment_id = ?',
        body.identityHash, commentReactionMatch[1],
      ).one() as { reactionCount: number; reacted: number };
      return jsonResponse({ reactionCount: Number(result.reactionCount), reacted: Boolean(result.reacted) });
    }

    return jsonResponse({ error: 'Not found.' }, 404);
  }

  async alarm(): Promise<void> {
    this.ctx.storage.sql.exec('DELETE FROM comment_reactions');
    this.ctx.storage.sql.exec('DELETE FROM comments');
    this.ctx.storage.sql.exec('DELETE FROM reactions');
    this.ctx.storage.sql.exec('DELETE FROM metadata');
  }
}

async function readJsonBody(request: Request): Promise<any> {
  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > MAX_BODY_BYTES) throw new Error('Request body too large');
  if (!request.body) throw new Error('Missing request body');
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      throw new Error('Request body too large');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const raw = new TextDecoder().decode(bytes);
  return JSON.parse(raw);
}

async function allowWrite(request: Request, limiter: RateLimit | undefined): Promise<boolean> {
  if (!limiter) return true;
  // The platform evaluates this ephemeral key; the Worker does not persist it.
  const clientKey = request.headers.get('cf-connecting-ip') || 'unknown-client';
  const { success } = await limiter.limit({ key: clientKey });
  return success;
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Rewire-Installation',
  'Content-Type': 'application/json',
};

function jsonResponse(data: any, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: CORS_HEADERS,
  });
}

function cleanPlainText(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(/<[^>]*>/g, '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  return cleaned.length > 0 && cleaned.length <= maxLength ? cleaned : null;
}

function realtimeKitConfigured(env: Env): boolean {
  return Boolean(env.REALTIMEKIT_ACCOUNT_ID && env.REALTIMEKIT_APP_ID && env.REALTIMEKIT_API_TOKEN && env.REALTIMEKIT_AUDIO_PRESET);
}

function realtimeKitEndpoint(env: Env, path: string): string {
  return `https://api.cloudflare.com/client/v4/accounts/${env.REALTIMEKIT_ACCOUNT_ID}/realtime/kit/${env.REALTIMEKIT_APP_ID}${path}`;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // Handle CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: CORS_HEADERS });
    }

    // 1. Health check
    if (url.pathname === '/' || url.pathname === '/health') {
      return jsonResponse({
        status: 'ok',
        service: 'Rewire Anonymous Community Relay',
        uptime: true,
        edge: true,
      });
    }

    // 2. GET /api/community/stories
    if (url.pathname === '/api/community/stories' && request.method === 'GET') {
      const filter = url.searchParams.get('filter') || 'all';
      let stories = await readStories(env);

      const cutoff = Date.now() - STORY_TTL_SECONDS * 1000;
      const recentStories = stories.filter((story) =>
        !story.id.startsWith('story-seed-') && Number.isFinite(story.createdAt) && story.createdAt >= cutoff
      );
      if (recentStories.length !== stories.length) {
        stories = recentStories;
        inMemoryStories = recentStories;
        if (env.COMMUNITY_KV) {
          if (recentStories.length) {
            await env.COMMUNITY_KV.put('stories', JSON.stringify(recentStories), {
              expirationTtl: STORY_TTL_SECONDS,
            });
          } else {
            await env.COMMUNITY_KV.delete('stories');
          }
        }
      }

      const filtered = recentStories.filter((s) => {
        if (filter === 'all') return true;
        return s.filterCategory === filter;
      });

      const viewerHash = await installationHash(request);
      const storiesWithInteractions = await Promise.all(filtered.map(async (story) => {
        try {
          const state = await getInteractions(env, story, viewerHash);
          return state ? { ...story, ...state } : { ...story, commentsCount: 0 };
        } catch {
          return { ...story, commentsCount: 0 };
        }
      }));
      return jsonResponse({ stories: storiesWithInteractions });
    }

    // Fail closed: rooms stay paused until moderation controls ship.
    if (/^\/api\/community\/spaces(?:\/|$)/.test(url.pathname) && env.SPACES_ENABLED !== 'true') {
      return url.pathname === '/api/community/spaces' && request.method === 'GET'
        ? jsonResponse({ spaces: [], available: false })
        : jsonResponse({ error: 'Live spaces are paused while we add safety tools.' }, 503);
    }

    // Public, anonymous rooms. Room metadata is stored independently by ID to
    // avoid read-modify-write races on a shared JSON directory document.
    if (url.pathname === '/api/community/spaces' && request.method === 'GET') {
      if (!env.COMMUNITY_KV) return jsonResponse({ spaces: [], available: false });
      const listed = await env.COMMUNITY_KV.list({ prefix: SPACE_PREFIX, limit: 100 });
      const spaces = (await Promise.all(listed.keys.map((key) => env.COMMUNITY_KV!.get<CommunitySpace>(key.name, 'json'))))
        .filter((space): space is CommunitySpace => Boolean(space))
        .sort((a, b) => b.createdAt - a.createdAt);
      const search = (url.searchParams.get('search') || '').trim().toLowerCase().slice(0, 80);
      const results = search
        ? spaces.filter((space) => `${space.title} ${space.description}`.toLowerCase().includes(search))
        : spaces;
      return jsonResponse({ spaces: results.slice(0, 50).map(publicSpace), available: true });
    }

    if (url.pathname === '/api/community/spaces' && request.method === 'POST') {
      if (!(await allowWrite(request, env.COMMUNITY_SPACE_LIMITER))) {
        return jsonResponse({ error: 'Space creation limit reached. Try again later.' }, 429);
      }
      if (!env.COMMUNITY_KV) return jsonResponse({ error: 'Spaces are temporarily unavailable.' }, 503);
      if (!realtimeKitConfigured(env)) return jsonResponse({ error: 'Live spaces are not configured yet.' }, 503);

      try {
        const body = await readJsonBody(request);
        const title = cleanPlainText(body?.title, 48);
        const description = cleanPlainText(body?.description, 220);
        if (!title || title.length < 3) return jsonResponse({ error: 'Add a space name between 3 and 48 characters.' }, 400);
        if (!description || description.length < 10) return jsonResponse({ error: 'Add a description between 10 and 220 characters.' }, 400);

        const response = await fetch(realtimeKitEndpoint(env, '/meetings'), {
          method: 'POST',
          headers: { Authorization: `Bearer ${env.REALTIMEKIT_API_TOKEN}`, 'Content-Type': 'application/json' },
          // RealtimeKit retains non-persisted meeting chat for seven days.
          // Keep this false because persisted chat is retained indefinitely.
          body: JSON.stringify({ title, persist_chat: false, record_on_start: false, transcribe_on_end: false }),
        });
        const result = await response.json() as { success?: boolean; data?: { id?: string } };
        if (!response.ok || !result.success || !result.data?.id) {
          return jsonResponse({ error: 'Could not create the live room.' }, 502);
        }

        const space: CommunitySpace = {
          id: crypto.randomUUID(),
          title,
          description,
          meetingId: result.data.id,
          createdAt: Date.now(),
        };
        await env.COMMUNITY_KV.put(`${SPACE_PREFIX}${space.id}`, JSON.stringify(space));
        return jsonResponse({ space: publicSpace(space) }, 201);
      } catch (error) {
        const tooLarge = error instanceof Error && error.message === 'Request body too large';
        return jsonResponse({ error: tooLarge ? 'Request body exceeds the size limit.' : 'Invalid request. Check the space details and try again.' }, tooLarge ? 413 : 400);
      }
    }

    const spaceMatch = url.pathname.match(/^\/api\/community\/spaces\/([0-9a-f-]+)(?:\/(join))?$/i);
    if (spaceMatch && request.method === 'GET' && !spaceMatch[2]) {
      const space = env.COMMUNITY_KV
        ? await env.COMMUNITY_KV.get<CommunitySpace>(`${SPACE_PREFIX}${spaceMatch[1]}`, 'json')
        : null;
      return space ? jsonResponse({ space: publicSpace(space) }) : jsonResponse({ error: 'Space not found.' }, 404);
    }

    if (spaceMatch && request.method === 'POST' && spaceMatch[2]) {
      if (!(await allowWrite(request, env.COMMUNITY_JOIN_LIMITER))) {
        return jsonResponse({ error: 'Join limit reached. Try again shortly.' }, 429);
      }
      if (!realtimeKitConfigured(env)) return jsonResponse({ error: 'Live spaces are not configured yet.' }, 503);
      const space = env.COMMUNITY_KV
        ? await env.COMMUNITY_KV.get<CommunitySpace>(`${SPACE_PREFIX}${spaceMatch[1]}`, 'json')
        : null;
      if (!space) return jsonResponse({ error: 'Space not found.' }, 404);
      try {
        const identityHash = await installationHash(request);
        if (!identityHash) return jsonResponse({ error: 'Please update the app before joining spaces.' }, 426);
        const response = await fetch(realtimeKitEndpoint(env, `/meetings/${encodeURIComponent(space.meetingId)}/participants`), {
          method: 'POST',
          headers: { Authorization: `Bearer ${env.REALTIMEKIT_API_TOKEN}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: guestHandle(identityHash),
            preset_name: env.REALTIMEKIT_AUDIO_PRESET,
            custom_participant_id: identityHash,
          }),
        });
        const result = await response.json() as { success?: boolean; data?: { token?: string } };
        if (!response.ok || !result.success || !result.data?.token) {
          return jsonResponse({ error: 'Could not join this space. Please try again.' }, 502);
        }
        return jsonResponse({ token: result.data.token, title: space.title, guest: guestHandle(identityHash) });
      } catch {
        return jsonResponse({ error: 'Could not reach the live room service.' }, 502);
      }
    }

    // 3. POST /api/community/stories (Create anonymous check-in)
    if (url.pathname === '/api/community/stories' && request.method === 'POST') {
      try {
        if (!(await allowWrite(request, env.COMMUNITY_POST_LIMITER))) {
          return jsonResponse({ error: 'Posting limit reached. Try again shortly.' }, 429);
        }
        const authorHash = await installationHash(request);
        if (!authorHash) return jsonResponse({ error: 'Please update the app before posting.' }, 426);
        const body = await readJsonBody(request);
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          return jsonResponse({ error: 'Invalid post.' }, 400);
        }
        if (typeof body.body !== 'string') {
          return jsonResponse({ error: 'Post text must be a string.' }, 400);
        }
        const rawContent = body.body.trim();

        if (rawContent.length < 3 || rawContent.length > 300) {
          return jsonResponse({ error: 'Post must be between 3 and 300 characters.' }, 400);
        }

        const cleanBody = rawContent.replace(/<[^>]*>/g, '').trim();
        if (cleanBody.length < 3) return jsonResponse({ error: 'Post text is empty after sanitizing.' }, 400);
        const daysValue = Number(body.daysClean);
        const daysClean = Number.isInteger(daysValue) ? Math.max(0, Math.min(daysValue, 10000)) : 0;
        const streakBadge = `Day ${daysClean}`;

        const author = guestHandle(authorHash);

        const newStory: PeerStory = {
          id: `story-${crypto.randomUUID()}`,
          filterCategory: daysClean >= 14 ? 'milestones' : 'week1',
          initials: author.slice(0, 2).toUpperCase(),
          handle: author,
          meta: 'Just now',
          streakBadge,
          body: cleanBody,
          strengthCount: 0,
          relateCount: 0,
          commentsCount: 0,
          createdAt: Date.now(),
        };

        // Prepend and keep latest 100 posts (ephemeral KV & edge memory)
        let currentStories = inMemoryStories;
        if (env.COMMUNITY_KV) {
          const stored = await env.COMMUNITY_KV.get('stories', 'json');
          if (stored && Array.isArray(stored)) {
            currentStories = stored as PeerStory[];
          }
        }
        currentStories = [newStory, ...currentStories].slice(0, 100);
        inMemoryStories = currentStories;

        if (env.COMMUNITY_KV) {
          await env.COMMUNITY_KV.put('stories', JSON.stringify(currentStories), {
            expirationTtl: STORY_TTL_SECONDS,
          });
        }

        return jsonResponse(newStory, 201);
      } catch (err) {
        const tooLarge = err instanceof Error && err.message === 'Request body too large';
        return jsonResponse(
          { error: tooLarge ? 'Request body exceeds the size limit.' : 'Invalid JSON request payload' },
          tooLarge ? 413 : 400
        );
      }
    }

    const storyInteractionsMatch = url.pathname.match(/^\/api\/community\/stories\/([^/]+)\/interactions$/);
    const storyCommentsMatch = url.pathname.match(/^\/api\/community\/stories\/([^/]+)\/comments$/);
    const commentReactionMatch = url.pathname.match(/^\/api\/community\/stories\/([^/]+)\/comments\/([0-9a-f-]+)\/react$/i);
    const storyReactionMatch = url.pathname.match(/^\/api\/community\/stories\/([^/]+)\/(strength|relate)$/);

    if (storyInteractionsMatch && request.method === 'GET') {
      const storyId = decodeURIComponent(storyInteractionsMatch[1]);
      const story = await loadStory(env, storyId);
      if (!story) return jsonResponse({ error: 'Story not found.' }, 404);
      const viewerHash = await installationHash(request);
      const state = await getInteractions(env, story, viewerHash);
      return state ? jsonResponse(state) : jsonResponse({ error: 'Community interactions are temporarily unavailable.' }, 503);
    }

    if (storyReactionMatch && request.method === 'POST') {
      if (!(await allowWrite(request, env.COMMUNITY_REACTION_LIMITER))) return jsonResponse({ error: 'Reaction limit reached. Try again shortly.' }, 429);
      const storyId = decodeURIComponent(storyReactionMatch[1]);
      const story = await loadStory(env, storyId);
      if (!story) return jsonResponse({ error: 'Story not found.' }, 404);
      const identityHash = await installationHash(request);
      if (!identityHash) return jsonResponse({ error: 'Please update the app before using reactions.' }, 426);
      const type = storyReactionMatch[2] === 'strength' ? 'strength' : 'relate';
      const response = await interactionRequest(env, story, `/react/${type}`, { identityHash });
      const result = await response.json() as Record<string, unknown>;
      return jsonResponse(result, response.status);
    }

    if (storyCommentsMatch && request.method === 'POST') {
      if (!(await allowWrite(request, env.COMMUNITY_COMMENT_LIMITER))) return jsonResponse({ error: 'Comment limit reached. Try again shortly.' }, 429);
      const storyId = decodeURIComponent(storyCommentsMatch[1]);
      const story = await loadStory(env, storyId);
      if (!story) return jsonResponse({ error: 'Story not found.' }, 404);
      const identityHash = await installationHash(request);
      if (!identityHash) return jsonResponse({ error: 'Please update the app before commenting.' }, 426);
      try {
        const body = await readJsonBody(request);
        const text = cleanPlainText(body?.body, 300);
        if (!text || text.length < 2) return jsonResponse({ error: 'Comment must be between 2 and 300 characters.' }, 400);
        const response = await interactionRequest(env, story, '/comments', {
          identityHash,
          handle: guestHandle(identityHash),
          body: text,
        });
        const result = await response.json() as Record<string, unknown>;
        return jsonResponse(result, response.status);
      } catch (error) {
        const tooLarge = error instanceof Error && error.message === 'Request body too large';
        return jsonResponse({ error: tooLarge ? 'Request body exceeds the size limit.' : 'Invalid comment.' }, tooLarge ? 413 : 400);
      }
    }

    if (commentReactionMatch && request.method === 'POST') {
      if (!(await allowWrite(request, env.COMMUNITY_REACTION_LIMITER))) return jsonResponse({ error: 'Reaction limit reached. Try again shortly.' }, 429);
      const storyId = decodeURIComponent(commentReactionMatch[1]);
      const story = await loadStory(env, storyId);
      if (!story) return jsonResponse({ error: 'Story not found.' }, 404);
      const identityHash = await installationHash(request);
      if (!identityHash) return jsonResponse({ error: 'Please update the app before reacting to comments.' }, 426);
      const response = await interactionRequest(env, story, `/comments/${commentReactionMatch[2]}/react`, { identityHash });
      const result = await response.json() as Record<string, unknown>;
      return jsonResponse(result, response.status);
    }

    // 6. GET /api/community/presence
    if (url.pathname === '/api/community/presence' && request.method === 'GET') {
      return jsonResponse({ activePeers: null, available: false });
    }

    return jsonResponse({ error: 'Not found' }, 404);
  },
};

