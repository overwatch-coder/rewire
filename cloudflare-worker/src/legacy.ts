/**
 * Per-story objects from before CommunityStore. Their stories have expired;
 * the class stays so the pending cleanup alarms can empty their storage.
 */
export class StoryInteractions {
  constructor(private readonly ctx: DurableObjectState) {}

  fetch(): Response {
    return new Response(null, { status: 410 });
  }

  async alarm(): Promise<void> {
    await this.ctx.storage.deleteAll();
  }
}
