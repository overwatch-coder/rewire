import { getCommunityIdentityHeaders } from './communityIdentity';

export interface PeerStory {
  id: string;
  createdAt?: number;
  filterCategory: 'week1' | 'milestones';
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
}

export interface CommunitySpace {
  id: string;
  title: string;
  description: string;
  createdAt: number;
}

export interface CommunityComment {
  id: string;
  handle: string;
  body: string;
  createdAt: number;
  reactionCount: number;
  reacted: boolean;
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
    const response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...identityHeaders, ...init?.headers },
    });
    const data = await response.json().catch(() => ({})) as T & { error?: string };
    if (!response.ok) throw new Error(data.error || `Community request failed (${response.status}).`);
    return data;
  }

  async getSpaces(search = ''): Promise<CommunitySpace[]> {
    const query = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
    const response = await this.requestJson<{ spaces: CommunitySpace[] }>(`/api/community/spaces${query}`);
    return Array.isArray(response.spaces) ? response.spaces : [];
  }

  async createSpace(title: string, description: string): Promise<CommunitySpace> {
    const response = await this.requestJson<{ space: CommunitySpace }>('/api/community/spaces', {
      method: 'POST',
      body: JSON.stringify({ title, description }),
    });
    return response.space;
  }

  async getSpace(spaceId: string): Promise<CommunitySpace> {
    const response = await this.requestJson<{ space: CommunitySpace }>(`/api/community/spaces/${encodeURIComponent(spaceId)}`);
    return response.space;
  }

  async joinSpace(spaceId: string): Promise<string> {
    const response = await this.requestJson<{ token: string }>(`/api/community/spaces/${encodeURIComponent(spaceId)}/join`, {
      method: 'POST',
    });
    if (!response.token) throw new Error('The live room returned an invalid join token.');
    return response.token;
  }

  /** Loads the latest posts. Rejects when the community cannot be reached. */
  async getStories(filter: string = 'all'): Promise<PeerStory[]> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const data = await this.requestJson<{ stories: PeerStory[] }>(
        `/api/community/stories?filter=${encodeURIComponent(filter)}`,
        { signal: controller.signal },
      );
      const cutoff = Date.now() - STORY_TTL_MS;
      this.setStories((Array.isArray(data.stories) ? data.stories : []).filter((story) =>
        typeof story?.id === 'string' && Number.isFinite(story.createdAt) && (story.createdAt as number) >= cutoff
      ));
      return this.stories;
    } finally {
      clearTimeout(timeout);
    }
  }

  async postCheckIn(body: string, daysClean: number): Promise<PeerStory> {
    const story = await this.requestJson<PeerStory>('/api/community/stories', {
      method: 'POST',
      body: JSON.stringify({ body: body.trim(), daysClean }),
    });
    this.setStories([story, ...this.stories]);
    return story;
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
