import { getCommunityIdentityHeaders } from './communityIdentity';

export interface PeerStory {
  id: string;
  createdAt?: number;
  filterCategory: 'week1' | 'milestones';
  milestone?: boolean;
  initials: string;
  handle: string;
  meta: string;
  streakBadge: string;
  body: string;
  strengthCount: number;
  strengthSent: boolean;
  relateCount: number;
  related: boolean;
  commentsCount?: number;
  mine?: boolean;
}

export type CommunityTarget =
  | { type: 'post' | 'space' | 'participant'; id: string }
  | { type: 'comment'; id: string; postId: string };

export interface BlockedPerson {
  id: string;
  handle: string;
  createdAt: number;
}

export const REPORT_REASONS = [
  { id: 'harassment', label: 'Harassment or hate' },
  { id: 'sexual', label: 'Sexual or triggering' },
  { id: 'minor', label: 'Involves someone under 18' },
  { id: 'self-harm', label: 'Someone may be at risk' },
  { id: 'personal-info', label: 'Shares personal details' },
  { id: 'spam', label: 'Spam or selling' },
  { id: 'other', label: 'Something else' },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]['id'];

/** Carries a message from the server that is written to be shown to people. */
export class CommunityError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
  }
}

export interface CommunitySpace {
  id: string;
  title: string;
  description: string;
  createdAt: number;
  expiresAt?: number;
  mine?: boolean;
}

export interface CommunityComment {
  id: string;
  handle: string;
  body: string;
  createdAt: number;
  reactionCount: number;
  reacted: boolean;
  mine?: boolean;
}

export interface StoryInteractions {
  strengthCount: number;
  strengthSent: boolean;
  relateCount: number;
  related: boolean;
  comments: CommunityComment[];
  commentsCount: number;
}

// Live Cloudflare Worker Edge Relay
export const CLOUDFLARE_WORKER_URL: string | null =
  'https://api.overwatchinc.me';

const TIMEOUT_MS = 15_000;
const STORY_TTL_MS = 7 * 24 * 60 * 60 * 1000;

class CommunityApiService {
  // Public posts live here in memory, never in the private vault.
  private stories: PeerStory[] = [];
  private listeners = new Set<(stories: PeerStory[]) => void>();

  subscribeStories(listener: (stories: PeerStory[]) => void): () => void {
    this.listeners.add(listener);
    listener(this.stories);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private setStories(stories: PeerStory[]) {
    this.stories = stories;
    this.listeners.forEach((listener) => listener(stories));
  }

  patchStory(storyId: string, patch: Partial<PeerStory> | ((story: PeerStory) => Partial<PeerStory>)) {
    this.setStories(this.stories.map((story) => story.id === storyId
      ? { ...story, ...(typeof patch === 'function' ? patch(story) : patch) }
      : story));
  }

  getBaseUrl(): string | null {
    return CLOUDFLARE_WORKER_URL;
  }

  private async requestJson<T>(path: string, init?: RequestInit): Promise<T> {
    const baseUrl = this.getBaseUrl();
    if (!baseUrl) throw new Error('Community spaces are unavailable while offline.');
    const identityHeaders = await getCommunityIdentityHeaders();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
    let response: Response;
    let data: T & { error?: string; code?: string };
    try {
      response = await fetch(`${baseUrl}${path}`, {
        ...init,
        headers: { 'Content-Type': 'application/json', ...identityHeaders, ...init?.headers },
        signal: controller.signal,
      });
      data = await response.json().catch(() => ({})) as typeof data;
    } catch {
      throw new CommunityError('The community can’t be reached. Check your connection and try again.', 0);
    } finally {
      clearTimeout(timeout);
    }
    if (!response.ok) throw new CommunityError(data.error || 'Something went wrong. Please try again.', response.status, data.code);
    return data;
  }

  async getSpaces(search = ''): Promise<{ spaces: CommunitySpace[]; available: boolean }> {
    const query = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
    const response = await this.requestJson<{ spaces: CommunitySpace[]; available?: boolean }>(`/api/community/spaces${query}`);
    return { spaces: Array.isArray(response.spaces) ? response.spaces : [], available: response.available !== false };
  }

  async createSpace(title: string, description: string): Promise<CommunitySpace> {
    const response = await this.requestJson<{ space: CommunitySpace }>('/api/community/spaces', {
      method: 'POST',
      body: JSON.stringify({ title, description }),
    });
    return response.space;
  }

  /** `hidden` lists the people in the room that this person has blocked, or is blocked by. */
  /** `own` lists the room identities this person has had in the space, so their messages show as theirs. */
  async getSpace(spaceId: string): Promise<{ space: CommunitySpace; hidden: string[]; own: string[] }> {
    const { space, hidden = [], own = [] } = await this.requestJson<{ space: CommunitySpace; hidden?: string[]; own?: string[] }>(
      `/api/community/spaces/${encodeURIComponent(spaceId)}`,
    );
    return { space, hidden, own: Array.isArray(own) ? own : [] };
  }

  /** Host only. */
  async moderateParticipant(spaceId: string, participantId: string, action: 'mute' | 'kick'): Promise<void> {
    await this.requestJson(
      `/api/community/spaces/${encodeURIComponent(spaceId)}/participants/${encodeURIComponent(participantId)}/${action}`,
      { method: 'POST' },
    );
  }

  async joinSpace(spaceId: string): Promise<{ token: string; host: boolean; own: string[] }> {
    const response = await this.requestJson<{ token: string; host?: boolean; own?: string[] }>(`/api/community/spaces/${encodeURIComponent(spaceId)}/join`, {
      method: 'POST',
    });
    if (!response.token) throw new Error('The live room returned an invalid join token.');
    return { token: response.token, host: response.host === true, own: Array.isArray(response.own) ? response.own : [] };
  }

  /** Loads the latest posts. Rejects when the community cannot be reached. */
  async getStories(filter: string = 'all'): Promise<PeerStory[]> {
    const data = await this.requestJson<{ stories: PeerStory[] }>(
      `/api/community/stories?filter=${encodeURIComponent(filter)}`,
    );
    const cutoff = Date.now() - STORY_TTL_MS;
    this.setStories((Array.isArray(data.stories) ? data.stories : []).filter((story) =>
      typeof story?.id === 'string' && Number.isFinite(story.createdAt) && (story.createdAt as number) >= cutoff
    ));
    return this.stories;
  }

  async postCheckIn(body: string, daysClean: number, milestone = false): Promise<PeerStory> {
    const story = await this.requestJson<PeerStory>('/api/community/stories', {
      method: 'POST',
      body: JSON.stringify({ body: body.trim(), daysClean, milestone }),
    });
    this.setStories([story, ...this.stories]);
    return story;
  }

  async report(target: CommunityTarget, reason: ReportReason, details = ''): Promise<void> {
    await this.requestJson('/api/community/reports', {
      method: 'POST',
      body: JSON.stringify({ type: target.type, id: target.id, reason, details }),
    });
  }

  async block(target: CommunityTarget): Promise<void> {
    await this.requestJson('/api/community/blocks', {
      method: 'POST',
      body: JSON.stringify({ type: target.type, id: target.id }),
    });
  }

  async getBlocks(): Promise<BlockedPerson[]> {
    return (await this.requestJson<{ blocks: BlockedPerson[] }>('/api/community/blocks')).blocks;
  }

  async unblock(id: string): Promise<void> {
    await this.requestJson(`/api/community/blocks/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  /** Deletes a post or comment, or closes a space. */
  async deleteMine(target: CommunityTarget): Promise<void> {
    const id = encodeURIComponent(target.id);
    const path = target.type === 'comment' ? `stories/${encodeURIComponent(target.postId)}/comments/${id}`
      : target.type === 'space' ? `spaces/${id}`
      : `stories/${id}`;
    await this.requestJson(`/api/community/${path}`, { method: 'DELETE' });
  }

  /** Permanently removes every post, comment and reaction made by this installation. */
  async deleteMyData(): Promise<void> {
    await this.requestJson('/api/community/me', { method: 'DELETE' });
    this.setStories([]);
  }

  async getStoryInteractions(storyId: string): Promise<StoryInteractions> {
    return this.requestJson<StoryInteractions>(`/api/community/stories/${encodeURIComponent(storyId)}/interactions`);
  }

  async postComment(storyId: string, body: string): Promise<CommunityComment> {
    const response = await this.requestJson<{ comment: CommunityComment }>(
      `/api/community/stories/${encodeURIComponent(storyId)}/comments`,
      { method: 'POST', body: JSON.stringify({ body: body.trim() }) },
    );
    return response.comment;
  }

  async reactToComment(storyId: string, commentId: string): Promise<{ reactionCount: number; reacted: boolean }> {
    return this.requestJson(`/api/community/stories/${encodeURIComponent(storyId)}/comments/${encodeURIComponent(commentId)}/react`, {
      method: 'POST',
    });
  }

  async react(storyId: string, kind: 'strength' | 'relate'): Promise<void> {
    const data = await this.requestJson<{ reacted: boolean; strengthCount: number; relateCount: number }>(
      `/api/community/stories/${encodeURIComponent(storyId)}/${kind}`,
      { method: 'POST' },
    );
    this.patchStory(storyId, kind === 'strength'
      ? { strengthSent: data.reacted, strengthCount: data.strengthCount }
      : { related: data.reacted, relateCount: data.relateCount });
  }
}

export const CommunityApi = new CommunityApiService();
export default CommunityApi;
