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
  REALTIMEKIT_ACCOUNT_ID?: string;
  REALTIMEKIT_APP_ID?: string;
  REALTIMEKIT_API_TOKEN?: string;
  REALTIMEKIT_AUDIO_PRESET?: string;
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
        const response = await fetch(realtimeKitEndpoint(env, `/meetings/${encodeURIComponent(space.meetingId)}/participants`), {
          method: 'POST',
          headers: { Authorization: `Bearer ${env.REALTIMEKIT_API_TOKEN}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: `Guest ${crypto.randomUUID().slice(0, 4)}`,
            preset_name: env.REALTIMEKIT_AUDIO_PRESET,
            custom_participant_id: crypto.randomUUID(),
          }),
        });
        const result = await response.json() as { success?: boolean; data?: { token?: string } };
        if (!response.ok || !result.success || !result.data?.token) {
          return jsonResponse({ error: 'Could not join this space. Please try again.' }, 502);
        }
        return jsonResponse({ token: result.data.token, title: space.title });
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

