import VaultService, { PeerStory } from './vault';

// Live Cloudflare Worker Edge Relay
export const CLOUDFLARE_WORKER_URL: string | null =
  'https://rewire-community-api.overwatchinc.workers.dev';

class CommunityApiService {
  private isOnline = false;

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
    activePeers: number;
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
          const data = (await res.json()) as { stories: PeerStory[]; activePeers: number };
          this.isOnline = true;

          // Merge remote stories with user's local stories / preserve local reaction states
          const state = await VaultService.loadState();
          const localMap = new Map((state.communityStories || []).map((s: PeerStory) => [s.id, s]));

          const merged = data.stories.map((remoteStory: PeerStory) => {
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

          // Also keep any user-created posts that were created locally
          const remoteIds = new Set(data.stories.map((s: PeerStory) => s.id));
          const localOnly = (state.communityStories || []).filter(
            (s: PeerStory) => !remoteIds.has(s.id) && s.id.startsWith('post-')
          );
          const finalStories = [...localOnly, ...merged];

          await VaultService.saveState({ communityStories: finalStories });
          return {
            stories: finalStories,
            isLive: true,
            activePeers: data.activePeers || 42,
          };
        }
      } catch (err) {
        // Fall back gracefully to local on-device vault
        this.isOnline = false;
      }
    }

    // Fallback: load from local on-device vault
    const state = await VaultService.loadState();
    const local = state.communityStories || [];
    const filtered = local.filter((s: PeerStory) => {
      if (filter === 'all') return true;
      return s.filterCategory === filter;
    });

    return { stories: filtered, isLive: false, activePeers: 42 };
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
      try {
        const res = await fetch(`${baseUrl}/api/community/stories`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            body: trimmed,
            daysClean,
            streakBadge,
          }),
        });

        if (res.ok) {
          const newStory = (await res.json()) as PeerStory;
          // Also save copy in local state
          const state = await VaultService.loadState();
          await VaultService.saveState({
            communityStories: [newStory, ...(state.communityStories || [])],
          });
          return newStory;
        }
      } catch (err) {
        // Network error: fall through to local vault save
      }
    }

    // Local save fallback
    const state = await VaultService.loadState();
    const fallbackStory: PeerStory = {
      id: `post-${Date.now()}`,
      filterCategory: daysClean >= 14 ? 'milestones' : 'week1',
      initials: 'ME',
      handle: 'You (Anonymous)',
      meta: 'Just now',
      streakBadge,
      body: trimmed,
      strengthCount: 1,
      strengthSent: true,
      relateCount: 0,
      related: false,
    };

    await VaultService.saveState({
      communityStories: [fallbackStory, ...(state.communityStories || [])],
    });

    return fallbackStory;
  }

  /**
   * Send +1 Strength reaction to a story
   */
  async sendStrength(storyId: string): Promise<void> {
    const baseUrl = this.getBaseUrl();
    if (baseUrl) {
      try {
        await fetch(`${baseUrl}/api/community/stories/${storyId}/strength`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
      } catch (e) {
        // Silent fail
      }
    }

    // Always update local state
    const state = await VaultService.loadState();
    const updated = (state.communityStories || []).map((s: PeerStory) => {
      if (s.id !== storyId) return s;
      const nextSent = !s.strengthSent;
      return {
        ...s,
        strengthSent: nextSent,
        strengthCount: nextSent ? s.strengthCount + 1 : Math.max(0, s.strengthCount - 1),
      };
    });
    await VaultService.saveState({ communityStories: updated });
  }

  /**
   * Send Relate reaction to a story
   */
  async sendRelate(storyId: string): Promise<void> {
    const baseUrl = this.getBaseUrl();
    if (baseUrl) {
      try {
        await fetch(`${baseUrl}/api/community/stories/${storyId}/relate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
      } catch (e) {
        // Silent fail
      }
    }

    // Always update local state
    const state = await VaultService.loadState();
    const updated = (state.communityStories || []).map((s: PeerStory) => {
      if (s.id !== storyId) return s;
      const nextRel = !s.related;
      return {
        ...s,
        related: nextRel,
        relateCount: nextRel ? s.relateCount + 1 : Math.max(0, s.relateCount - 1),
      };
    });
    await VaultService.saveState({ communityStories: updated });
  }

  /**
   * Get active peer count in the focus room
   */
  async getPresence(): Promise<number> {
    const baseUrl = this.getBaseUrl();
    if (baseUrl) {
      try {
        const res = await fetch(`${baseUrl}/api/community/presence`);
        if (res.ok) {
          const data = (await res.json()) as { activePeers: number };
          return data.activePeers;
        }
      } catch (e) {
        // Fallback
      }
    }
    return 42;
  }
}

export const CommunityApi = new CommunityApiService();
export default CommunityApi;
