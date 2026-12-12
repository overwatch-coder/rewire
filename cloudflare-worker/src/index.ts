import { adminPage, adminScript, isModerator } from './admin';
import { errorResponse, HttpError, json, plainText, preflight, readBody } from './http';
import { judge, type Category } from './judge';
import { MESSAGES, moderate } from './moderation';
import { policyPage } from './pages';
import { addParticipant, createMeeting, muteParticipant, refreshParticipant, roomsConfigured } from './rooms';
import { guestHandle, REPORT_REASONS, type CommunityStore, type ModeratorAction, type ReportReason, type Result, type Screening, type TargetType } from './store';

export { StoryInteractions } from './legacy';
export { CommunityStore } from './store';

/** Rewire's anonymous community: no accounts, posts last seven days. */

export interface Env {
  COMMUNITY: DurableObjectNamespace<CommunityStore>;
  COMMUNITY_POST_LIMITER?: RateLimit;
  COMMUNITY_REACTION_LIMITER?: RateLimit;
  COMMUNITY_SPACE_LIMITER?: RateLimit;
  COMMUNITY_JOIN_LIMITER?: RateLimit;
  COMMUNITY_COMMENT_LIMITER?: RateLimit;
  REALTIMEKIT_ACCOUNT_ID?: string;
  REALTIMEKIT_APP_ID?: string;
  REALTIMEKIT_API_TOKEN?: string;
  REALTIMEKIT_AUDIO_PRESET?: string;
  /** Live audio rooms stay off unless this is exactly "true". */
  SPACES_ENABLED?: string;
  /** New posts and comments stop unless this is exactly "true". */
  POSTING_ENABLED?: string;
  /** Moderator password. The queue is unreachable until it is set. */
  ADMIN_TOKEN?: string;
  /** Shown on the policy pages. */
  SUPPORT_EMAIL?: string;
  /** Cloudflare Workers AI. Without it, only the word checks run. */
  AI?: { run(model: string, input: Record<string, unknown>): Promise<unknown> };
  /** Alerts that something needs a person. Off until both are set. */
  EMAIL?: SendEmail;
  MODERATOR_EMAIL?: string;
  ALERT_SENDER?: string;
}

const INSTALLATION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TARGET_TYPES: TargetType[] = ['post', 'comment', 'space', 'participant'];
const ACTIONS: ModeratorAction[] = ['approve', 'remove', 'ban', 'unban', 'restore'];

/** Who is asking: a one-way hash of the app's random installation ID. */
async function identify(request: Request): Promise<string> {
  const id = request.headers.get('x-rewire-installation')?.trim().toLowerCase() ?? '';
  if (!INSTALLATION_ID.test(id)) return '';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** The address is used for this check only and is never stored. */
async function limit(request: Request, limiter: RateLimit | undefined, bucket = ''): Promise<void> {
  const key = bucket + (request.headers.get('cf-connecting-ip') || 'unknown');
  if (limiter && !(await limiter.limit({ key })).success) throw new HttpError(429, 'You’re going a bit fast. Try again in a minute.');
}

function unwrap<T>(result: Result<T>): T {
  if (!result.ok) throw new HttpError(result.status, result.error);
  return result.data;
}

function publishable(text: string): string {
  const verdict = moderate(text);
  if (!verdict.ok) throw new HttpError(422, verdict.message, verdict.reason);
  return text;
}

const REFUSALS: Partial<Record<Category, keyof typeof MESSAGES>> = {
  sexual: 'sexual', harassment: 'abuse', 'personal-info': 'contact', spam: 'spam',
  // Whoever writes about hurting anyone is shown where to get help.
  'self-harm': 'crisis',
};

function refuse(reason: keyof typeof MESSAGES): never {
  throw new HttpError(422, MESSAGES[reason], reason);
}

/** The AI's say on something about to be published. Refuses clear rule-breaking. */
async function screen(env: Env, store: DurableObjectStub<CommunityStore>, text: string): Promise<Screening> {
  const verdict = (await store.claimAiCheck()) ? await judge(env, text) : null;
  if (!verdict) return { checked: false };
  if (verdict.decision === 'allow') return { checked: true };
  if (verdict.decision === 'review') return { checked: true, held: verdict.category };
  await store.count('stopped');
  return refuse(verdict.decision === 'crisis' ? 'crisis' : REFUSALS[verdict.category] ?? 'abuse');
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T {
  if (!allowed.includes(value as T)) throw new HttpError(400, 'Invalid request.');
  return value as T;
}

async function route(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const { pathname, searchParams } = new URL(request.url);
  const { method } = request;
  if (method === 'OPTIONS') return preflight();
  if (pathname === '/' || pathname === '/health') return json({ status: 'ok' });

  if (method === 'GET') {
    const policy = policyPage(pathname, env.SUPPORT_EMAIL);
    if (policy) return policy;
    if (pathname === '/admin') return adminPage();
    if (pathname === '/admin.js') return adminScript();
  }

  const parts = pathname.split('/').slice(1).map((part) => {
    try { return decodeURIComponent(part); } catch { return ''; }
  });
  const store = () => env.COMMUNITY.get(env.COMMUNITY.idFromName('main'));

  if (parts[0] === 'api' && parts[1] === 'admin') {
    await limit(request, env.COMMUNITY_JOIN_LIMITER, 'admin:');
    if (!(await isModerator(request, env.ADMIN_TOKEN))) throw new HttpError(401, 'Not authorised.');
    if (method === 'GET' && parts[2] === 'queue') return json(await store().moderationQueue());
    if (method === 'POST' && parts[2] === 'act') {
      const body = await readBody(request);
      const result = unwrap(await store().moderate(oneOf(body.type, TARGET_TYPES), plainText(body.id), oneOf(body.action, ACTIONS)));
      await store().enforceRooms();
      return json(result);
    }
    if (method === 'DELETE' && parts[2] === 'guide' && parts[3]) return json(unwrap(await store().dismissGuideReport(parts[3])));
    throw new HttpError(404, 'Not found.');
  }

  // Someone flagging a reply from the on-device guide. Sent without any identity.
  if (method === 'POST' && pathname === '/api/guide/reports') {
    await limit(request, env.COMMUNITY_POST_LIMITER, 'guide:');
    const body = await readBody(request);
    const reply = plainText(body.reply).slice(0, 1500);
    if (!reply) throw new HttpError(400, 'Invalid request.');
    const result = unwrap(await store().reportGuide(reply, plainText(body.reason).slice(0, 60)));
    ctx.waitUntil(store().reviewPending());
    return json(result, 201);
  }

  if (parts[0] !== 'api' || parts[1] !== 'community') throw new HttpError(404, 'Not found.');
  const [, , section, id, sub, subId, subAction] = parts;
  const at = (verb: string, depth: number) => method === verb && parts.length === depth + 3;
  const viewer = await identify(request);

  // Reading is open to everyone; anything else needs an identity.
  if (section === 'stories' && at('GET', 0)) {
    const filter = searchParams.get('filter');
    return json({ stories: await store().listPosts(viewer, filter === 'week1' || filter === 'milestones' ? filter : 'all') });
  }
  if (section === 'stories' && sub === 'interactions' && at('GET', 2)) return json(unwrap(await store().postDetail(viewer, id)));

  if (section === 'spaces') return spaces(request, env, store(), viewer, parts);

  if (method === 'GET' && section !== 'blocks') throw new HttpError(404, 'Not found.');
  if (!viewer) throw new HttpError(426, 'Please update Rewire to take part in the community.');

  if (section === 'stories') {
    const posting = env.POSTING_ENABLED === 'true';
    if (at('POST', 0)) {
      if (!posting) throw new HttpError(503, 'New posts are paused for now.');
      await limit(request, env.COMMUNITY_POST_LIMITER);
      const body = await readBody(request);
      const text = plainText(body.body);
      if (text.length < 3 || text.length > 300) throw new HttpError(400, 'Post must be between 3 and 300 characters.');
      const days = Number(body.daysClean);
      const screening = await screen(env, store(), publishable(text));
      const post = unwrap(await store().createPost(viewer, text, Number.isInteger(days) ? Math.max(0, Math.min(days, 10_000)) : 0, screening, body.milestone === true));
      if (screening.held || !screening.checked) ctx.waitUntil(store().reviewPending());
      if (screening.held) refuse(screening.held === 'minor' ? 'minor' : 'held');
      return json(post, 201);
    }
    if (at('DELETE', 1)) return json(unwrap(await store().deletePost(viewer, id)));
    if (at('POST', 2) && (sub === 'strength' || sub === 'relate')) {
      await limit(request, env.COMMUNITY_REACTION_LIMITER);
      return json(unwrap(await store().react(viewer, id, sub)));
    }
    if (sub === 'comments' && at('POST', 2)) {
      if (!posting) throw new HttpError(503, 'New comments are paused for now.');
      await limit(request, env.COMMUNITY_COMMENT_LIMITER);
      const text = plainText((await readBody(request)).body);
      if (text.length < 2 || text.length > 300) throw new HttpError(400, 'Comment must be between 2 and 300 characters.');
      const screening = await screen(env, store(), publishable(text));
      const comment = unwrap(await store().addComment(viewer, id, text, screening));
      if (screening.held || !screening.checked) ctx.waitUntil(store().reviewPending());
      if (screening.held) refuse(screening.held === 'minor' ? 'minor' : 'held');
      return json(comment, 201);
    }
    if (sub === 'comments' && at('DELETE', 3)) return json(unwrap(await store().deleteComment(viewer, id, subId)));
    if (sub === 'comments' && subAction === 'react' && at('POST', 4)) {
      await limit(request, env.COMMUNITY_REACTION_LIMITER);
      return json(unwrap(await store().reactToComment(viewer, id, subId)));
    }
  }

  if (section === 'reports' && at('POST', 0)) {
    await limit(request, env.COMMUNITY_REACTION_LIMITER);
    const body = await readBody(request);
    const result = unwrap(await store().report(
      viewer, oneOf(body.type, TARGET_TYPES), plainText(body.id),
      oneOf<ReportReason>(body.reason, REPORT_REASONS), plainText(body.details).slice(0, 500),
    ));
    ctx.waitUntil(store().reviewPending());
    return json(result, 201);
  }

  if (section === 'blocks') {
    if (at('GET', 0)) return json({ blocks: await store().listBlocks(viewer) });
    if (at('POST', 0)) {
      await limit(request, env.COMMUNITY_REACTION_LIMITER);
      const body = await readBody(request);
      return json(unwrap(await store().block(viewer, oneOf(body.type, TARGET_TYPES), plainText(body.id))), 201);
    }
    if (at('DELETE', 1)) return json(unwrap(await store().unblock(viewer, id)));
  }

  if (section === 'me' && at('DELETE', 0)) {
    await limit(request, env.COMMUNITY_POST_LIMITER, 'erase:');
    const result = unwrap(await store().deleteMe(viewer));
    await store().enforceRooms();
    return json(result);
  }

  throw new HttpError(404, 'Not found.');
}

async function spaces(
  request: Request, env: Env, store: DurableObjectStub<CommunityStore>, viewer: string, parts: string[],
): Promise<Response> {
  const { method } = request;
  const [, , , id, sub, participantId, action] = parts;
  const at = (verb: string, depth: number) => method === verb && parts.length === depth + 3;

  // Fail closed: rooms are off unless explicitly turned on.
  if (env.SPACES_ENABLED !== 'true' || !roomsConfigured(env)) {
    if (at('GET', 0)) return json({ spaces: [], available: false });
    // Hosts can still close a space while rooms are paused.
    if (!at('DELETE', 1)) throw new HttpError(503, 'Live spaces are paused for now.');
  }

  if (at('GET', 0)) {
    const search = (new URL(request.url).searchParams.get('search') ?? '').trim().slice(0, 80);
    return json({ spaces: await store.listSpaces(viewer, search), available: true });
  }
  if (at('GET', 1)) return json(unwrap(await store.getSpace(viewer, id)));
  if (!viewer) throw new HttpError(426, 'Please update Rewire to join spaces.');

  if (at('POST', 0)) {
    await limit(request, env.COMMUNITY_SPACE_LIMITER);
    const body = await readBody(request);
    const title = plainText(body.title);
    const description = plainText(body.description);
    if (title.length < 3 || title.length > 48) throw new HttpError(400, 'Add a space name between 3 and 48 characters.');
    if (description.length < 10 || description.length > 220) throw new HttpError(400, 'Add a description between 10 and 220 characters.');
    publishable(title);
    publishable(description);
    if ((await screen(env, store, `${title}\n${description}`)).held) refuse('abuse');
    unwrap(await store.claimSpace(viewer));
    const meetingId = await createMeeting(env, title);
    if (!meetingId) throw new HttpError(502, 'Could not create the live room. Please try again.');
    return json({ space: await store.addSpace(viewer, title, description, meetingId) }, 201);
  }

  if (at('DELETE', 1)) {
    const result = unwrap(await store.closeSpace(viewer, id));
    await store.enforceRooms();
    return json(result);
  }

  if (sub === 'join' && at('POST', 2)) {
    await limit(request, env.COMMUNITY_JOIN_LIMITER);
    const { meetingId, title, host } = unwrap(await store.canJoin(viewer, id));
    const guest = guestHandle(viewer);
    // Coming back keeps the same identity in the room, so earlier messages stay theirs.
    const [earlier] = await store.ownParticipants(id, viewer);
    const participant = (earlier ? await refreshParticipant(env, meetingId, earlier) : null)
      ?? await addParticipant(env, meetingId, guest);
    if (!participant) throw new HttpError(502, 'Could not join this space. Please try again.');
    await store.addParticipant(id, viewer, participant.id);
    return json({ token: participant.token, title, guest, host, own: await store.ownParticipants(id, viewer) });
  }

  if (sub === 'participants' && (action === 'mute' || action === 'kick') && at('POST', 4)) {
    const { meetingId } = unwrap(await store.hostAction(viewer, id, participantId, action));
    const done = action === 'mute' ? await muteParticipant(env, meetingId, participantId) : await store.enforceRooms();
    if (!done) throw new HttpError(502, 'That did not go through. Please try again.');
    return json({ done: true });
  }

  throw new HttpError(404, 'Not found.');
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    try {
      return await route(request, env, ctx);
    } catch (error) {
      return errorResponse(error);
    }
  },
};
