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

const DEFAULT_STORIES: PeerStory[] = [
  {
    id: 'story-seed-1',
    filterCategory: 'week1',
    initials: 'AO',
    handle: 'Anon_Oak77',
    meta: '2h ago',
    streakBadge: 'Day 7',
    body: 'Week 1 complete. The hardest part was around 11 PM on Day 4 and Day 6 when my brain kept saying "just peek for 2 minutes". Leaving my phone charging in the kitchen overnight saved my streak.',
    strengthCount: 38,
    relateCount: 14,
    createdAt: Date.now() - 7200000,
  },
  {
    id: 'story-seed-2',
    filterCategory: 'milestones',
    initials: 'CS',
    handle: 'CleanSlate_21',
    meta: '4h ago',
    streakBadge: 'Day 14',
    body: '14 days clean today. My resting focus and sleep quality have completely turned around. Urges still show up after stressful work calls, but running the 4-7-8 breathing protocol makes them dissipate within 3 minutes.',
    strengthCount: 52,
    relateCount: 22,
    createdAt: Date.now() - 14400000,
  },
  {
    id: 'story-seed-3',
    filterCategory: 'week1',
    initials: 'NR',
    handle: 'NightResolute',
    meta: '6h ago',
    streakBadge: 'Day 3',
    body: 'Felt intense restlessness after dinner. Instead of opening social feeds in bed, I put my sneakers on and took a brisk 15-minute walk outside. Urge passed. Staying strong tonight.',
    strengthCount: 29,
    relateCount: 9,
    createdAt: Date.now() - 21600000,
  },
  {
    id: 'story-seed-4',
    filterCategory: 'milestones',
    initials: 'QF',
    handle: 'QuietFocus',
    meta: '1d ago',
    streakBadge: 'Day 21',
    body: 'Three weeks in. The morning brain fog is gone and focus at work is so much sharper. If you are struggling on Day 2 or 3, hold the line. It gets significantly easier after the first week.',
    strengthCount: 88,
    relateCount: 34,
    createdAt: Date.now() - 86400000,
  },
];

// In-memory fallback if KV namespace is not yet provisioned
let inMemoryStories: PeerStory[] = [...DEFAULT_STORIES];
let activePeerCount = 42;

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

      const filtered = stories.filter((s) => {
        if (filter === 'all') return true;
        return s.filterCategory === filter;
      });

      return jsonResponse({
        stories: filtered,
        activePeers: activePeerCount,
      });
    }

    // 3. POST /api/community/stories (Create anonymous check-in)
    if (url.pathname === '/api/community/stories' && request.method === 'POST') {
      try {
        const body: any = await request.json();
        const rawContent = (body.body || '').trim();

        if (!rawContent || rawContent.length < 3) {
          return jsonResponse({ error: 'Message too short.' }, 400);
        }

        // Sanitize: Max 300 characters, strip any HTML tags
        const cleanBody = rawContent.slice(0, 300).replace(/<[^>]*>/g, '');
        const daysClean = parseInt(body.daysClean, 10) || 1;
        const streakBadge = body.streakBadge || `Day ${daysClean}`;

        // Generate anonymous random handle if not provided
        const ANONYMOUS_HANDLES = [
          'Anon_Cedar', 'CleanSlate', 'SteadyFocus', 'QuietMind',
          'IronWill', 'CalmPresence', 'NightResolve', 'ClearHorizon',
        ];
        const randomHandle =
          body.handle ||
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
            expirationTtl: 604800, // 7 days automatic TTL
          });
        }

        return jsonResponse(newStory, 201);
      } catch (err: any) {
        return jsonResponse({ error: 'Invalid JSON request payload' }, 400);
      }
    }

    // 4. POST /api/community/stories/:id/strength (React with +1 Strength)
    const strengthMatch = url.pathname.match(/^\/api\/community\/stories\/([^/]+)\/strength$/);
    if (strengthMatch && request.method === 'POST') {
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
          await env.COMMUNITY_KV.put('stories', JSON.stringify(currentStories));
        }
        return jsonResponse({ success: true, strengthCount: story.strengthCount });
      }
      return jsonResponse({ error: 'Story not found' }, 404);
    }

    // 5. POST /api/community/stories/:id/relate (React with Relate)
    const relateMatch = url.pathname.match(/^\/api\/community\/stories\/([^/]+)\/relate$/);
    if (relateMatch && request.method === 'POST') {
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
          await env.COMMUNITY_KV.put('stories', JSON.stringify(currentStories));
        }
        return jsonResponse({ success: true, relateCount: story.relateCount });
      }
      return jsonResponse({ error: 'Story not found' }, 404);
    }

    // 6. GET /api/community/presence
    if (url.pathname === '/api/community/presence' && request.method === 'GET') {
      // Natural jitter around ~43 active peers
      const jittered = 40 + Math.floor(Math.sin(Date.now() / 60000) * 5) + 3;
      return jsonResponse({ activePeers: jittered });
    }

    return jsonResponse({ error: 'Not found' }, 404);
  },
};

