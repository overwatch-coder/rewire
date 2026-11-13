import { VaultService, PeerStory } from './vault';

export interface CommunitySpace {
  id: string;
  title: string;
  description: string;
  createdAt: number;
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
    const response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init?.headers },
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

        const res = await fetch(`${baseUrl}/api/community/stories?filter=${filter}`, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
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

          // Merge remote stories with user's local stories / preserve local reaction states
          const state = await VaultService.loadState();
          const localMap = new Map((state.communityStories || []).map((s: PeerStory) => [s.id, s]));

          const merged = liveStories.map((remoteStory: PeerStory) => {
            const local = localMap.get(remoteStory.id);
            if (local) {
              return {
                ...remoteStory,
                strengthSent: local.strengthSent,
                related: local.related,
              };
            }
            return remoteStory;
          });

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
          headers: { 'Content-Type': 'application/json' },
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

  /**
   * Send +1 Strength reaction to a story
   */
  async sendStrength(storyId: string): Promise<void> {
    const state = await VaultService.loadState();
    const story = (state.communityStories || []).find((item) => item.id === storyId);
    if (story?.strengthSent) return;
    const baseUrl = this.getBaseUrl();
    if (!baseUrl) throw new Error('Reactions are unavailable while offline.');
    const res = await fetch(`${baseUrl}/api/community/stories/${encodeURIComponent(storyId)}/strength`, {
      method: 'POST',
    });
    if (!res.ok) throw new Error(`Reaction failed (${res.status})`);
    const data = await res.json() as { strengthCount: number };
    const updated = (state.communityStories || []).map((s: PeerStory) => {
      if (s.id !== storyId) return s;
      return {
        ...s,
        strengthSent: true,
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
    const res = await fetch(`${baseUrl}/api/community/stories/${encodeURIComponent(storyId)}/relate`, {
      method: 'POST',
    });
    if (!res.ok) throw new Error(`Reaction failed (${res.status})`);
    const data = await res.json() as { relateCount: number };
    const updated = (state.communityStories || []).map((s: PeerStory) => {
      if (s.id !== storyId) return s;
      return {
        ...s,
        related: true,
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
