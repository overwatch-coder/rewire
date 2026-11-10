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
  createdAt: number;
}

// In-memory fallback is intentionally empty and ephemeral when KV is unavailable.
let inMemoryStories: PeerStory[] = [];
const STORY_TTL_SECONDS = 604800;
const MAX_BODY_BYTES = 4096;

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
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Content-Type': 'application/json',
};

function jsonResponse(data: any, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: CORS_HEADERS,
  });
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
      let stories = inMemoryStories;

      if (env.COMMUNITY_KV) {
        const stored = await env.COMMUNITY_KV.get('stories', 'json');
        if (stored && Array.isArray(stored)) {
          stories = stored as PeerStory[];
        }
      }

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

      return jsonResponse({
        stories: filtered,
      });
    }

    // 3. POST /api/community/stories (Create anonymous check-in)
    if (url.pathname === '/api/community/stories' && request.method === 'POST') {
      try {
        if (!(await allowWrite(request, env.COMMUNITY_POST_LIMITER))) {
          return jsonResponse({ error: 'Posting limit reached. Try again shortly.' }, 429);
        }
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

        // Generate anonymous random handle if not provided
        const ANONYMOUS_HANDLES = [
          'Anon_Cedar', 'CleanSlate', 'SteadyFocus', 'QuietMind',
          'IronWill', 'CalmPresence', 'NightResolve', 'ClearHorizon',
        ];
        const randomHandle =
          `${ANONYMOUS_HANDLES[Math.floor(Math.random() * ANONYMOUS_HANDLES.length)]}_${Math.floor(10 + Math.random() * 89)}`;

        const newStory: PeerStory = {
          id: `story-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          filterCategory: daysClean >= 14 ? 'milestones' : 'week1',
          initials: randomHandle.slice(0, 2).toUpperCase(),
          handle: randomHandle,
          meta: 'Just now',
          streakBadge,
          body: cleanBody,
          strengthCount: 1,
          relateCount: 0,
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

    // 4. POST /api/community/stories/:id/strength (React with +1 Strength)
    const strengthMatch = url.pathname.match(/^\/api\/community\/stories\/([^/]+)\/strength$/);
    if (strengthMatch && request.method === 'POST') {
      if (!(await allowWrite(request, env.COMMUNITY_REACTION_LIMITER))) {
        return jsonResponse({ error: 'Reaction limit reached. Try again shortly.' }, 429);
      }
      const storyId = strengthMatch[1];
      let currentStories = inMemoryStories;
      if (env.COMMUNITY_KV) {
        const stored = await env.COMMUNITY_KV.get('stories', 'json');
        if (stored && Array.isArray(stored)) {
          currentStories = stored as PeerStory[];
        }
      }
      const story = currentStories.find((s) => s.id === storyId);
      if (story) {
        story.strengthCount += 1;
        inMemoryStories = currentStories;
        if (env.COMMUNITY_KV) {
          await env.COMMUNITY_KV.put('stories', JSON.stringify(currentStories), {
            expirationTtl: STORY_TTL_SECONDS,
          });
        }
        return jsonResponse({ success: true, strengthCount: story.strengthCount });
      }
      return jsonResponse({ error: 'Story not found' }, 404);
    }

    // 5. POST /api/community/stories/:id/relate (React with Relate)
    const relateMatch = url.pathname.match(/^\/api\/community\/stories\/([^/]+)\/relate$/);
    if (relateMatch && request.method === 'POST') {
      if (!(await allowWrite(request, env.COMMUNITY_REACTION_LIMITER))) {
        return jsonResponse({ error: 'Reaction limit reached. Try again shortly.' }, 429);
      }
      const storyId = relateMatch[1];
      let currentStories = inMemoryStories;
      if (env.COMMUNITY_KV) {
        const stored = await env.COMMUNITY_KV.get('stories', 'json');
        if (stored && Array.isArray(stored)) {
          currentStories = stored as PeerStory[];
        }
      }
      const story = currentStories.find((s) => s.id === storyId);
      if (story) {
        story.relateCount += 1;
        inMemoryStories = currentStories;
        if (env.COMMUNITY_KV) {
          await env.COMMUNITY_KV.put('stories', JSON.stringify(currentStories), {
            expirationTtl: STORY_TTL_SECONDS,
          });
        }
        return jsonResponse({ success: true, relateCount: story.relateCount });
      }
      return jsonResponse({ error: 'Story not found' }, 404);
    }

    // 6. GET /api/community/presence
    if (url.pathname === '/api/community/presence' && request.method === 'GET') {
      return jsonResponse({ activePeers: null, available: false });
    }

    return jsonResponse({ error: 'Not found' }, 404);
  },
};

