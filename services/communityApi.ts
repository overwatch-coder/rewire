import { VaultService, PeerStory } from './vault';

// Live Cloudflare Worker Edge Relay
export const CLOUDFLARE_WORKER_URL: string | null =
  'https://rewire-community-api.overwatchinc.workers.dev';

class CommunityApiService {
  getBaseUrl(): string | null {
    return CLOUDFLARE_WORKER_URL;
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
            return !Number.isFinite(story.createdAt) || (story.createdAt as number) >= cutoff;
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
    const local = state.communityStories || [];
    const filtered = local.filter((s: PeerStory) => {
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
