import { VaultService, PeerStory } from './vault';
import { getCommunityIdentityHeaders } from './communityIdentity';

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

class CommunityApiService {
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

  /**
   * Fetch latest anonymous stories from Cloudflare Worker edge relay.
   * If offline or worker URL is not configured, seamlessly falls back to on-device vault.
   */
  async getStories(filter: 'all' | 'week1' | 'milestones' | string = 'all'): Promise<{
    stories: PeerStory[];
    isLive: boolean;
  }> {
    const baseUrl = this.getBaseUrl();

    if (baseUrl) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4000);

        const identityHeaders = await getCommunityIdentityHeaders();
        const res = await fetch(`${baseUrl}/api/community/stories?filter=${filter}`, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json', ...identityHeaders },
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (res.ok) {
          const data = (await res.json()) as { stories: PeerStory[] };
          const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
          const liveStories = (Array.isArray(data.stories) ? data.stories : []).filter((story) => {
            if (!story || typeof story.id !== 'string' || story.id.startsWith('story-seed-')) return false;
            return Number.isFinite(story.createdAt) && (story.createdAt as number) >= cutoff;
          });

          // Worker reaction state is authoritative and survives app restarts and disguise changes.
          const state = await VaultService.loadState();
          const merged = liveStories;

          VaultService.notify({ ...state, communityStories: merged });
          return { stories: merged, isLive: true };
        }
      } catch {
        // Fall back gracefully to local on-device vault
      }
    }

    // Fallback: load from local on-device vault
    const state = await VaultService.loadState();
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const recentLocal = (state.communityStories || []).filter((story: PeerStory) =>
      !story.id.startsWith('story-seed-') && Number.isFinite(story.createdAt) && (story.createdAt as number) >= cutoff
    );
    if (recentLocal.length !== (state.communityStories || []).length) {
      VaultService.notify({ ...state, communityStories: recentLocal });
    }
    const filtered = recentLocal.filter((s: PeerStory) => {
      if (filter === 'all') return true;
      return s.filterCategory === filter;
    });

    return { stories: filtered, isLive: false };
  }

  /**
   * Post an anonymous reflection check-in to the Cloudflare Worker edge relay.
   */
  async postCheckIn(
    body: string,
    daysClean: number,
    streakBadge: string
  ): Promise<PeerStory> {
    const baseUrl = this.getBaseUrl();
    const trimmed = body.trim();

    if (baseUrl) {
      const res = await fetch(`${baseUrl}/api/community/stories`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...await getCommunityIdentityHeaders() },
          body: JSON.stringify({
            body: trimmed,
            daysClean,
            streakBadge,
          }),
        });

      if (!res.ok) throw new Error(`Community post failed (${res.status})`);
      const newStory = (await res.json()) as PeerStory;
      const state = await VaultService.loadState();
      VaultService.notify({
        ...state,
        communityStories: [newStory, ...(state.communityStories || [])],
      });
      return newStory;
    }
    throw new Error('Community posting is unavailable while offline.');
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

  /**
   * Send +1 Strength reaction to a story
   */
  async sendStrength(storyId: string): Promise<void> {
    const state = await VaultService.loadState();
    const story = (state.communityStories || []).find((item) => item.id === storyId);
    if (story?.strengthSent) return;
    const baseUrl = this.getBaseUrl();
    if (!baseUrl) throw new Error('Reactions are unavailable while offline.');
    const identityHeaders = await getCommunityIdentityHeaders();
    const res = await fetch(`${baseUrl}/api/community/stories/${encodeURIComponent(storyId)}/strength`, {
      method: 'POST',
      headers: identityHeaders,
    });
    if (!res.ok) throw new Error(`Reaction failed (${res.status})`);
    const data = await res.json() as { strengthCount: number; reacted: boolean };
    const updated = (state.communityStories || []).map((s: PeerStory) => {
      if (s.id !== storyId) return s;
      return {
        ...s,
        strengthSent: data.reacted,
        strengthCount: data.strengthCount,
      };
    });
    VaultService.notify({ ...state, communityStories: updated });
  }

  /**
   * Send Relate reaction to a story
   */
  async sendRelate(storyId: string): Promise<void> {
    const state = await VaultService.loadState();
    const story = (state.communityStories || []).find((item) => item.id === storyId);
    if (story?.related) return;
    const baseUrl = this.getBaseUrl();
    if (!baseUrl) throw new Error('Reactions are unavailable while offline.');
    const identityHeaders = await getCommunityIdentityHeaders();
    const res = await fetch(`${baseUrl}/api/community/stories/${encodeURIComponent(storyId)}/relate`, {
      method: 'POST',
      headers: identityHeaders,
    });
    if (!res.ok) throw new Error(`Reaction failed (${res.status})`);
    const data = await res.json() as { relateCount: number; reacted: boolean };
    const updated = (state.communityStories || []).map((s: PeerStory) => {
      if (s.id !== storyId) return s;
      return {
        ...s,
        related: data.reacted,
        relateCount: data.relateCount,
      };
    });
    VaultService.notify({ ...state, communityStories: updated });
  }

  /**
   * Get active peer count in the focus room
   */
  async getPresence(): Promise<null> {
    return null;
  }
}

export const CommunityApi = new CommunityApiService();
export default CommunityApi;
