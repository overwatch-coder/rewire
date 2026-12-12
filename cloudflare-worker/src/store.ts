import { DurableObject } from 'cloudflare:workers';
import type { Env } from './index';
import { judge, type Category, type Judgement } from './judge';
import { closeMeeting, removeParticipant } from './rooms';

/**
 * All community data. One object, so every check-then-write below is atomic:
 * Durable Object methods that only touch SQLite never interleave.
 *
 * People are identified only by a hash of a random installation ID. That hash
 * must never appear in anything sent to other people.
 */

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
export const POST_TTL = 7 * DAY;
export const SPACE_TTL = DAY;
const REPORT_TTL = 90 * DAY;
const AUTO_HIDE_REPORTS = 3;
/** Caps what the AI can cost if someone floods us. Past it, word checks and reports still work. */
const DAILY_AI_CHECKS = 2_000;
const AI_TRIES = 5;
const EMAIL_GAP = HOUR;
const URGENT_EMAIL_GAP = HOUR / 6;
/** Who filed a report when the AI asked for a person to look. */
const AI = 'ai';

const DAILY_LIMITS = { post: 10, comment: 40, reaction: 300, report: 20, block: 50, space: 3 } as const;

export const REPORT_REASONS = ['harassment', 'sexual', 'minor', 'self-harm', 'personal-info', 'spam', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export type TargetType = 'post' | 'comment' | 'space' | 'participant';
export type ModeratorAction = 'approve' | 'remove' | 'ban' | 'unban' | 'restore';

export type Result<T> = { ok: true; data: T } | { ok: false; status: number; error: string };

const ok = <T>(data: T): Result<T> => ({ ok: true, data });
const fail = (status: number, error: string): Result<never> => ({ ok: false, status, error });

/** What the AI made of something before it was published. */
export interface Screening {
  /** Set when a person must look before anyone sees it. */
  held?: Category;
  /** False when the AI could not be reached, so it is checked again later. */
  checked: boolean;
}

type Row = Record<string, SqlStorageValue>;

/** Takes the viewer as ?1. Hides blocked people (both ways) and anything the viewer reported. */
const VISIBLE = `status = 'live'
  AND author NOT IN (SELECT blocked FROM blocks WHERE blocker = ?1)
  AND author NOT IN (SELECT blocker FROM blocks WHERE blocked = ?1)
  AND id NOT IN (SELECT target_id FROM reports WHERE reporter = ?1)`;

export function guestHandle(author: string): string {
  return `Guest_${author.slice(0, 6).toUpperCase()}`;
}

export class CommunityStore extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS posts (
        id TEXT PRIMARY KEY, author TEXT NOT NULL, days INTEGER NOT NULL, body TEXT NOT NULL,
        created_at INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'live', reviewed INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS posts_created ON posts (created_at);
      CREATE TABLE IF NOT EXISTS comments (
        id TEXT PRIMARY KEY, post_id TEXT NOT NULL, author TEXT NOT NULL, body TEXT NOT NULL,
        created_at INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'live', reviewed INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS comments_post ON comments (post_id);
      CREATE TABLE IF NOT EXISTS reactions (
        target_id TEXT NOT NULL, kind TEXT NOT NULL, author TEXT NOT NULL,
        PRIMARY KEY (target_id, kind, author)
      );
      CREATE TABLE IF NOT EXISTS spaces (
        id TEXT PRIMARY KEY, author TEXT NOT NULL, title TEXT NOT NULL, description TEXT NOT NULL,
        meeting_id TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'live', reviewed INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS participants (
        id TEXT PRIMARY KEY, space_id TEXT NOT NULL, author TEXT NOT NULL, created_at INTEGER NOT NULL,
        removal TEXT NOT NULL DEFAULT ''
      );
      CREATE INDEX IF NOT EXISTS participants_space ON participants (space_id);
      CREATE TABLE IF NOT EXISTS reports (
        id TEXT PRIMARY KEY, target_type TEXT NOT NULL, target_id TEXT NOT NULL, target_author TEXT NOT NULL,
        snapshot TEXT NOT NULL, reporter TEXT NOT NULL, reason TEXT NOT NULL, details TEXT NOT NULL,
        created_at INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'open',
        UNIQUE (target_id, reporter)
      );
      CREATE TABLE IF NOT EXISTS blocks (
        id TEXT PRIMARY KEY, blocker TEXT NOT NULL, blocked TEXT NOT NULL, created_at INTEGER NOT NULL,
        UNIQUE (blocker, blocked)
      );
      CREATE TABLE IF NOT EXISTS bans (
        author TEXT PRIMARY KEY, reason TEXT NOT NULL, created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS usage (
        author TEXT NOT NULL, kind TEXT NOT NULL, day INTEGER NOT NULL, count INTEGER NOT NULL,
        PRIMARY KEY (author, kind, day)
      );
      CREATE TABLE IF NOT EXISTS closing_meetings (meeting_id TEXT PRIMARY KEY);
      CREATE TABLE IF NOT EXISTS ai_jobs (
        target_id TEXT PRIMARY KEY, target_type TEXT NOT NULL, tries INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS ai_notes (target_id TEXT PRIMARY KEY, note TEXT NOT NULL, created_at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS actions (
        id TEXT PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL, target_type TEXT NOT NULL, target_id TEXT NOT NULL,
        author TEXT NOT NULL, snapshot TEXT NOT NULL, category TEXT NOT NULL, created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS tally (day INTEGER NOT NULL, kind TEXT NOT NULL, count INTEGER NOT NULL, PRIMARY KEY (day, kind));
      CREATE TABLE IF NOT EXISTS guide_reports (id TEXT PRIMARY KEY, reply TEXT NOT NULL, reason TEXT NOT NULL, created_at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value INTEGER NOT NULL);
    `);
    // Added later, so older stores need the column.
    try {
      this.ctx.storage.sql.exec('ALTER TABLE posts ADD COLUMN milestone INTEGER NOT NULL DEFAULT 0');
    } catch {
      // Already there.
    }
    void ctx.blockConcurrencyWhile(async () => {
      if ((await ctx.storage.getAlarm()) === null) await ctx.storage.setAlarm(Date.now() + HOUR);
    });
  }

  // --- helpers -----------------------------------------------------------

  private all<T extends Row = Row>(query: string, ...bindings: SqlStorageValue[]): T[] {
    return this.ctx.storage.sql.exec<T>(query, ...bindings).toArray();
  }

  private first<T extends Row = Row>(query: string, ...bindings: SqlStorageValue[]): T | undefined {
    return this.all<T>(query, ...bindings)[0];
  }

  private run(query: string, ...bindings: SqlStorageValue[]): void {
    this.ctx.storage.sql.exec(query, ...bindings);
  }

  private isBanned(author: string): boolean {
    return Boolean(this.first('SELECT 1 AS banned FROM bans WHERE author = ?', author));
  }

  /** Counts one use against today's limit. Returns an error when banned or over it. */
  private claim(author: string, kind: keyof typeof DAILY_LIMITS): Result<never> | null {
    if (this.isBanned(author)) return fail(403, 'You can no longer take part in the community.');
    return this.spend(author, kind);
  }

  private spend(author: string, kind: keyof typeof DAILY_LIMITS): Result<never> | null {
    const day = Math.floor(Date.now() / DAY);
    const used = Number(this.first('SELECT count FROM usage WHERE author = ? AND kind = ? AND day = ?', author, kind, day)?.count ?? 0);
    if (used >= DAILY_LIMITS[kind]) return fail(429, 'You have reached today’s limit. Please try again tomorrow.');
    this.run(
      `INSERT INTO usage (author, kind, day, count) VALUES (?, ?, ?, 1)
       ON CONFLICT (author, kind, day) DO UPDATE SET count = count + 1`,
      author, kind, day,
    );
    return null;
  }

  private visiblePost(viewer: string, id: string): Row | undefined {
    return this.first(
      `SELECT * FROM posts WHERE ${VISIBLE} AND id = ?2 AND created_at >= ?3`,
      viewer, id, Date.now() - POST_TTL,
    );
  }

  private deletePostRows(where: string, ...bindings: SqlStorageValue[]) {
    for (const { id } of this.all<{ id: string }>(`SELECT id FROM posts WHERE ${where}`, ...bindings)) {
      this.run('DELETE FROM reactions WHERE target_id = ?1 OR target_id IN (SELECT id FROM comments WHERE post_id = ?1)', id);
      this.run('DELETE FROM comments WHERE post_id = ?', id);
      this.run('DELETE FROM posts WHERE id = ?', id);
    }
  }

  private deleteCommentRows(where: string, ...bindings: SqlStorageValue[]) {
    this.run(`DELETE FROM reactions WHERE target_id IN (SELECT id FROM comments WHERE ${where})`, ...bindings);
    this.run(`DELETE FROM comments WHERE ${where}`, ...bindings);
  }

  // --- posts -------------------------------------------------------------

  listPosts(viewer: string, filter: string) {
    const rows = this.all(
      `SELECT * FROM posts WHERE ${VISIBLE} AND created_at >= ?2
         AND (?3 = 'all' OR (?3 = 'milestones' AND milestone = 1) OR (?3 = 'week1' AND days < 14))
       ORDER BY created_at DESC LIMIT 100`,
      viewer, Date.now() - POST_TTL, filter,
    );
    return rows.map((row) => this.publicPost(row, viewer));
  }

  private publicPost(row: Row, viewer: string) {
    const id = String(row.id);
    const handle = guestHandle(String(row.author));
    return {
      id,
      filterCategory: row.milestone ? 'milestones' : 'week1',
      milestone: row.milestone === 1,
      initials: handle.slice(0, 2).toUpperCase(),
      handle,
      meta: 'Just now',
      streakBadge: `Day ${row.days}`,
      body: String(row.body),
      createdAt: Number(row.created_at),
      mine: row.author === viewer,
      ...this.counts(id, viewer),
    };
  }

  private counts(postId: string, viewer: string) {
    const row = this.first(
      `SELECT
         COUNT(CASE WHEN kind = 'strength' THEN 1 END) AS strength,
         COUNT(CASE WHEN kind = 'relate' THEN 1 END) AS relate,
         COUNT(CASE WHEN kind = 'strength' AND author = ?2 THEN 1 END) AS ownStrength,
         COUNT(CASE WHEN kind = 'relate' AND author = ?2 THEN 1 END) AS ownRelate
       FROM reactions WHERE target_id = ?1`,
      postId, viewer,
    )!;
    const comments = this.first(`SELECT COUNT(*) AS count FROM comments WHERE ${VISIBLE} AND post_id = ?2`, viewer, postId)!;
    return {
      strengthCount: Number(row.strength),
      strengthSent: Boolean(row.ownStrength),
      relateCount: Number(row.relate),
      related: Boolean(row.ownRelate),
      commentsCount: Number(comments.count),
    };
  }

  createPost(author: string, body: string, days: number, screening: Screening, milestone = false) {
    const refused = this.claim(author, 'post');
    if (refused) return refused;
    const id = `story-${crypto.randomUUID()}`;
    this.run('INSERT INTO posts (id, author, days, body, created_at, milestone) VALUES (?, ?, ?, ?, ?, ?)', id, author, days, body, Date.now(), milestone ? 1 : 0);
    this.afterScreening('post', id, author, body, screening);
    return ok(this.publicPost(this.first('SELECT * FROM posts WHERE id = ?', id)!, author));
  }

  deletePost(author: string, id: string) {
    if (!this.first('SELECT 1 AS found FROM posts WHERE id = ? AND author = ?', id, author)) return fail(404, 'Post not found.');
    this.deletePostRows('id = ?', id);
    return ok({ deleted: true });
  }

  postDetail(viewer: string, id: string) {
    if (!this.visiblePost(viewer, id)) return fail(404, 'Post not found.');
    const comments = this.all(
      `SELECT * FROM comments WHERE ${VISIBLE} AND post_id = ?2 ORDER BY created_at ASC LIMIT 100`,
      viewer, id,
    );
    return ok({ ...this.counts(id, viewer), comments: comments.map((row) => this.publicComment(row, viewer)) });
  }

  private publicComment(row: Row, viewer: string) {
    const reactions = this.first(
      'SELECT COUNT(*) AS count, COUNT(CASE WHEN author = ?2 THEN 1 END) AS own FROM reactions WHERE target_id = ?1',
      String(row.id), viewer,
    )!;
    return {
      id: String(row.id),
      handle: guestHandle(String(row.author)),
      body: String(row.body),
      createdAt: Number(row.created_at),
      reactionCount: Number(reactions.count),
      reacted: Boolean(reactions.own),
      mine: row.author === viewer,
    };
  }

  react(author: string, postId: string, kind: 'strength' | 'relate') {
    if (!this.visiblePost(author, postId)) return fail(404, 'Post not found.');
    const refused = this.claim(author, 'reaction');
    if (refused) return refused;
    this.run('INSERT OR IGNORE INTO reactions (target_id, kind, author) VALUES (?, ?, ?)', postId, kind, author);
    const { strengthCount, relateCount } = this.counts(postId, author);
    return ok({ success: true, reacted: true, strengthCount, relateCount });
  }

  addComment(author: string, postId: string, body: string, screening: Screening) {
    if (!this.visiblePost(author, postId)) return fail(404, 'Post not found.');
    const total = Number(this.first('SELECT COUNT(*) AS count FROM comments WHERE post_id = ?', postId)!.count);
    if (total >= 100) return fail(429, 'This check-in has reached its comment limit.');
    const refused = this.claim(author, 'comment');
    if (refused) return refused;
    const id = crypto.randomUUID();
    this.run('INSERT INTO comments (id, post_id, author, body, created_at) VALUES (?, ?, ?, ?, ?)', id, postId, author, body, Date.now());
    this.afterScreening('comment', id, author, body, screening);
    return ok({ comment: this.publicComment(this.first('SELECT * FROM comments WHERE id = ?', id)!, author) });
  }

  deleteComment(author: string, postId: string, id: string) {
    if (!this.first('SELECT 1 AS found FROM comments WHERE id = ? AND post_id = ? AND author = ?', id, postId, author)) {
      return fail(404, 'Comment not found.');
    }
    this.deleteCommentRows('id = ?', id);
    return ok({ deleted: true });
  }

  reactToComment(author: string, postId: string, id: string) {
    const comment = this.first(`SELECT * FROM comments WHERE ${VISIBLE} AND id = ?2 AND post_id = ?3`, author, id, postId);
    if (!comment || !this.visiblePost(author, postId)) return fail(404, 'Comment not found.');
    const refused = this.claim(author, 'reaction');
    if (refused) return refused;
    this.run("INSERT OR IGNORE INTO reactions (target_id, kind, author) VALUES (?, 'comment', ?)", id, author);
    const { reactionCount, reacted } = this.publicComment(comment, author);
    return ok({ reactionCount, reacted });
  }

  // --- reports and blocks ------------------------------------------------

  /** Who made something, and what it said. Reports keep the text as evidence. */
  private target(type: TargetType, id: string): { author: string; snapshot: string; createdAt: number } | undefined {
    const row =
      type === 'post' ? this.first('SELECT author, body AS snapshot, created_at FROM posts WHERE id = ?', id)
      : type === 'comment' ? this.first('SELECT author, body AS snapshot, created_at FROM comments WHERE id = ?', id)
      : type === 'space' ? this.first("SELECT author, title || ' — ' || description AS snapshot, created_at FROM spaces WHERE id = ?", id)
      : this.first(
        `SELECT p.author, 'Spoke or chatted in the audio room: ' || s.title AS snapshot, p.created_at
         FROM participants p JOIN spaces s ON s.id = p.space_id WHERE p.id = ?`, id);
    return row && { author: String(row.author), snapshot: String(row.snapshot), createdAt: Number(row.created_at) };
  }

  report(reporter: string, type: TargetType, id: string, reason: ReportReason, details: string) {
    const target = this.target(type, id);
    if (!target) return fail(404, 'That is no longer available.');
    if (target.author === reporter) return fail(400, 'You cannot report yourself. You can delete your own posts.');
    // Banned people can still report what they see.
    const refused = this.spend(reporter, 'report');
    if (refused) return refused;
    this.run(
      `INSERT OR IGNORE INTO reports (id, target_type, target_id, target_author, snapshot, reporter, reason, details, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      crypto.randomUUID(), type, id, target.author, target.snapshot, reporter, reason, details, Date.now(),
    );
    if (type !== 'participant') {
      this.autoHide(type, id);
      // Nobody can read back what was said in a live room, so a person decides.
      this.queueForAi(type, id);
    }
    return ok({ reported: true });
  }

  /** Hides content until a moderator looks, unless one has already approved it. */
  private autoHide(type: 'post' | 'comment' | 'space', id: string) {
    const row = this.first(
      "SELECT COUNT(*) AS count, COUNT(CASE WHEN reason = 'minor' THEN 1 END) AS minor FROM reports WHERE target_id = ? AND status IN ('open', 'cleared')",
      id,
    )!;
    if (Number(row.count) < AUTO_HIDE_REPORTS && !Number(row.minor)) return;
    if (!this.first(`SELECT 1 AS found FROM ${type}s WHERE id = ? AND status = 'live' AND reviewed = 0`, id)) return;
    this.run(`UPDATE ${type}s SET status = 'hidden' WHERE id = ?`, id);
    // The AI cleared it before, but people disagree: put every report back.
    this.run("UPDATE reports SET status = 'open' WHERE target_id = ? AND status = 'cleared'", id);
  }

  // --- the AI ------------------------------------------------------------

  /** Whether today's allowance has room for one more AI check. */
  claimAiCheck(): boolean {
    const used = Number(this.first("SELECT count FROM tally WHERE day = ? AND kind = 'checked'", Math.floor(Date.now() / DAY))?.count ?? 0);
    if (used >= DAILY_AI_CHECKS) return false;
    this.count('checked');
    return true;
  }

  count(kind: string): void {
    this.run(
      'INSERT INTO tally (day, kind, count) VALUES (?, ?, 1) ON CONFLICT (day, kind) DO UPDATE SET count = count + 1',
      Math.floor(Date.now() / DAY), kind,
    );
  }

  private afterScreening(type: 'post' | 'comment', id: string, author: string, body: string, { held, checked }: Screening) {
    if (held) this.holdForPerson(type, id, author, body, held);
    else if (!checked) this.queueForAi(type, id);
  }

  private queueForAi(type: 'post' | 'comment' | 'space', id: string) {
    this.run('INSERT OR IGNORE INTO ai_jobs (target_id, target_type, created_at) VALUES (?, ?, ?)', id, type, Date.now());
  }

  private holdForPerson(type: 'post' | 'comment' | 'space', id: string, author: string, snapshot: string, category: Category) {
    this.run(`UPDATE ${type}s SET status = 'hidden' WHERE id = ? AND status = 'live'`, id);
    this.run(
      `INSERT OR IGNORE INTO reports (id, target_type, target_id, target_author, snapshot, reporter, reason, details, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, '', ?)`,
      crypto.randomUUID(), type, id, author, snapshot, AI, category === 'none' ? 'unsure' : category, Date.now(),
    );
  }

  private note(id: string, note: string) {
    this.run('INSERT OR REPLACE INTO ai_notes (target_id, note, created_at) VALUES (?, ?, ?)', id, note, Date.now());
  }

  private log(actor: 'ai' | 'you', action: string, type: string, id: string, author: string, snapshot: string, category = '') {
    this.run(
      'INSERT INTO actions (id, actor, action, target_type, target_id, author, snapshot, category, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      crypto.randomUUID(), actor, action, type, id, author, snapshot, category, Date.now(),
    );
  }

  private reviewing?: Promise<void>;

  /** Works through reports, and anything published while the AI was unreachable. */
  reviewPending(): Promise<void> {
    this.reviewing ??= this.reviewAll().finally(() => { this.reviewing = undefined; });
    return this.reviewing;
  }

  private async reviewAll(): Promise<void> {
    const seen = new Set<string>();
    for (;;) {
      const job = this.all<{ target_id: string; target_type: 'post' | 'comment' | 'space'; tries: number }>(
        'SELECT target_id, target_type, tries FROM ai_jobs ORDER BY created_at LIMIT 100',
      ).find(({ target_id }) => !seen.has(target_id));
      if (!job || seen.size >= 50) break;
      seen.add(job.target_id);
      await this.review(job.target_type, job.target_id, job.tries);
    }
    await this.enforceRooms();
    await this.notifyModerator();
  }

  private async review(type: 'post' | 'comment' | 'space', id: string, tries: number): Promise<void> {
    const reasons = this.all<{ reason: string }>("SELECT DISTINCT reason FROM reports WHERE target_id = ? AND status = 'open'", id).map((row) => row.reason);
    const before = this.target(type, id);
    const verdict = before && this.claimAiCheck() ? await judge(this.env, before.snapshot, reasons) : null;
    // Waiting for the AI lets other requests run, so look again before acting.
    const target = this.target(type, id);
    const row = this.first(`SELECT status, reviewed FROM ${type}s WHERE id = ?`, id);
    const settled = !target || !row || Boolean(row.reviewed) || row.status === 'removed';
    if (!settled && !verdict && tries + 1 < AI_TRIES) {
      this.run('UPDATE ai_jobs SET tries = ? WHERE target_id = ?', tries + 1, id);
      return;
    }
    this.run('DELETE FROM ai_jobs WHERE target_id = ?', id);
    if (settled || !verdict) return;
    this.apply(type, id, target.author, target.snapshot, String(row.status), verdict);
  }

  private apply(type: 'post' | 'comment' | 'space', id: string, author: string, snapshot: string, status: string, { decision, category }: Judgement) {
    const open = this.all<{ reason: string }>("SELECT reason FROM reports WHERE target_id = ? AND status = 'open'", id);
    if (decision === 'remove') {
      this.removeTarget(type, id);
      this.run("UPDATE reports SET status = 'actioned' WHERE target_id = ? AND status = 'open'", id);
      this.count('removed');
      this.log('ai', 'removed', type, id, author, snapshot, category);
      // Someone who keeps doing it needs a decision the AI is not allowed to make.
      const strikes = Number(this.first("SELECT COUNT(*) AS count FROM actions WHERE author = ? AND actor = 'ai' AND action = 'removed'", author)!.count);
      if (strikes >= 3 && !this.isBanned(author)) {
        this.run("UPDATE reports SET status = 'open', reason = 'repeat' WHERE target_id = ? AND reporter = ?", id, AI);
        this.run(
          `INSERT OR IGNORE INTO reports (id, target_type, target_id, target_author, snapshot, reporter, reason, details, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 'repeat', '', ?)`,
          crypto.randomUUID(), type, id, author, snapshot, AI, Date.now(),
        );
        this.note(id, `Already removed. This is number ${strikes} from the same person.`);
      }
      return;
    }
    if (decision === 'crisis' || decision === 'review') {
      this.holdForPerson(type, id, author, snapshot, decision === 'crisis' ? 'self-harm' : category);
      this.note(id, decision === 'crisis' ? 'This person may be in danger.' : category === 'minor' ? 'May involve someone under 18.' : 'Not sure about this one.');
      return;
    }
    if (!open.length) return;
    // Never overrule several people, or anything about a child.
    if (status !== 'live' || open.some(({ reason }) => reason === 'minor')) {
      this.note(id, 'Looks fine to the AI, but people asked for it to be checked.');
      return;
    }
    this.run("UPDATE reports SET status = 'cleared' WHERE target_id = ? AND status = 'open'", id);
    this.count('cleared');
    this.log('ai', 'kept', type, id, author, snapshot, [...new Set(open.map(({ reason }) => reason))].join(', '));
  }

  // --- telling the moderator ---------------------------------------------

  private meta(key: string): number {
    return Number(this.first('SELECT value FROM meta WHERE key = ?', key)?.value ?? 0);
  }

  /** Emails that something is waiting. Never says what, because email is not private. */
  private async notifyModerator(): Promise<void> {
    const to = this.env.MODERATOR_EMAIL;
    if (!this.env.EMAIL || !to) return;
    const last = this.meta('emailed_at');
    const fresh = this.all<{ reason: string }>(
      `SELECT reason FROM reports WHERE status = 'open' AND created_at > ?1 AND target_id NOT IN (SELECT target_id FROM ai_jobs)
       UNION ALL SELECT 'guide' FROM guide_reports WHERE created_at > ?1`,
      last,
    );
    const urgent = fresh.some(({ reason }) => reason === 'minor' || reason === 'self-harm');
    const now = Date.now();
    if (!fresh.length || now - last < (urgent ? URGENT_EMAIL_GAP : EMAIL_GAP)) return;
    // Claimed first, so two runs cannot both send.
    this.run("INSERT OR REPLACE INTO meta (key, value) VALUES ('emailed_at', ?)", now);
    const waiting = Number(this.first("SELECT COUNT(DISTINCT target_id) AS count FROM reports WHERE status = 'open'")!.count)
      + Number(this.first('SELECT COUNT(*) AS count FROM guide_reports')!.count);
    try {
      await this.env.EMAIL.send({
        to,
        from: { email: this.env.ALERT_SENDER || 'alerts@overwatchinc.me', name: 'Rewire moderation' },
        subject: urgent ? 'Urgent: Rewire needs you to check something' : 'Rewire needs you to check something',
        text: `${waiting === 1 ? '1 thing is' : `${waiting} things are`} waiting for your decision.\n\nhttps://api.overwatchinc.me/admin`,
      });
    } catch (error) {
      console.warn('Alert email failed', String(error).slice(0, 200));
      this.run("INSERT OR REPLACE INTO meta (key, value) VALUES ('emailed_at', ?)", last);
    }
  }

  /** A reply from the in-app guide that someone chose to send us. Not tied to anyone. */
  reportGuide(reply: string, reason: string) {
    if (Number(this.first('SELECT COUNT(*) AS count FROM guide_reports')!.count) < 500) {
      this.run('INSERT INTO guide_reports (id, reply, reason, created_at) VALUES (?, ?, ?, ?)', crypto.randomUUID(), reply, reason, Date.now());
    }
    return ok({ reported: true });
  }

  dismissGuideReport(id: string) {
    this.run('DELETE FROM guide_reports WHERE id = ?', id);
    return ok({ done: true });
  }

  block(blocker: string, type: TargetType, id: string) {
    const target = this.target(type, id);
    if (!target) return fail(404, 'That is no longer available.');
    if (target.author === blocker) return fail(400, 'You cannot block yourself.');
    const refused = this.spend(blocker, 'block');
    if (refused) return refused;
    this.run(
      'INSERT OR IGNORE INTO blocks (id, blocker, blocked, created_at) VALUES (?, ?, ?, ?)',
      crypto.randomUUID(), blocker, target.author, Date.now(),
    );
    return ok({ blocked: true });
  }

  listBlocks(blocker: string) {
    return this.all('SELECT id, blocked, created_at FROM blocks WHERE blocker = ? ORDER BY created_at DESC', blocker)
      .map((row) => ({ id: String(row.id), handle: guestHandle(String(row.blocked)), createdAt: Number(row.created_at) }));
  }

  unblock(blocker: string, id: string) {
    this.run('DELETE FROM blocks WHERE id = ? AND blocker = ?', id, blocker);
    return ok({ unblocked: true });
  }

  /** Reports about someone are kept as safety evidence until they expire; so are bans. */
  deleteMe(author: string) {
    for (const { id } of this.all<{ id: string }>('SELECT id FROM spaces WHERE author = ?', author)) {
      this.endSpace(id);
      this.run("UPDATE spaces SET author = id, title = 'Deleted', description = '' WHERE id = ?", id);
    }
    this.run('DELETE FROM reactions WHERE author = ?', author);
    this.deleteCommentRows('author = ?', author);
    this.deletePostRows('author = ?', author);
    this.run('DELETE FROM participants WHERE author = ?', author);
    this.run('DELETE FROM blocks WHERE blocker = ?', author);
    this.run('UPDATE reports SET reporter = id WHERE reporter = ?', author);
    return ok({ deleted: true });
  }

  // --- moderators --------------------------------------------------------

  moderationQueue() {
    const open = this.all(
      `SELECT target_type, target_id, target_author, snapshot, COUNT(*) AS reports, MIN(created_at) AS first_at,
         GROUP_CONCAT(DISTINCT reason) AS reasons, GROUP_CONCAT(NULLIF(details, ''), ' | ') AS details,
         SUM(reporter <> '${AI}') AS people
       FROM reports WHERE status = 'open'
         AND target_id NOT IN (SELECT target_id FROM ai_jobs WHERE tries = 0 AND created_at > ?)
       GROUP BY target_type, target_id ORDER BY first_at ASC LIMIT 200`,
      Date.now() - 2 * 60_000, // The AI has not looked yet.
    );
    const item = (type: TargetType, id: string, author: string, snapshot: string, extra: Record<string, unknown>) => ({
      type, id, snapshot, handle: guestHandle(author), banned: this.isBanned(author),
      state: type === 'participant' ? 'live' : String(this.first(`SELECT status FROM ${type}s WHERE id = ?`, id)?.status ?? 'deleted'),
      ...extra,
    });
    return {
      reports: open.map((row) => item(row.target_type as TargetType, String(row.target_id), String(row.target_author), String(row.snapshot), {
        reports: Number(row.people), reasons: String(row.reasons), details: String(row.details ?? ''), at: Number(row.first_at),
        note: String(this.first('SELECT note FROM ai_notes WHERE target_id = ?', String(row.target_id))?.note ?? ''),
      })),
      recent: this.all(
        `SELECT 'post' AS type, id, author, body, created_at FROM posts
         UNION ALL SELECT 'comment', id, author, body, created_at FROM comments
         UNION ALL SELECT 'space', id, author, title || ' — ' || description, created_at FROM spaces
         ORDER BY created_at DESC LIMIT 100`,
      ).map((row) => item(row.type as TargetType, String(row.id), String(row.author), String(row.body), { at: Number(row.created_at) })),
      bans: this.all('SELECT author, reason, created_at FROM bans ORDER BY created_at DESC LIMIT 200')
        .map((row) => ({ id: String(row.author), handle: guestHandle(String(row.author)), reason: String(row.reason), at: Number(row.created_at) })),
      handled: this.all("SELECT * FROM actions WHERE actor = 'ai' ORDER BY created_at DESC LIMIT 100")
        .map((row) => item(row.target_type as TargetType, String(row.target_id), String(row.author), String(row.snapshot), {
          action: String(row.action), category: String(row.category), at: Number(row.created_at),
        })),
      guide: this.all('SELECT * FROM guide_reports ORDER BY created_at ASC LIMIT 100')
        .map((row) => ({ id: String(row.id), reply: String(row.reply), reason: String(row.reason), at: Number(row.created_at) })),
      week: Object.fromEntries(
        this.all('SELECT kind, SUM(count) AS count FROM tally WHERE day > ? GROUP BY kind', Math.floor(Date.now() / DAY) - 7)
          .map((row) => [String(row.kind), Number(row.count)]),
      ),
      ai: Boolean(this.env.AI),
      email: Boolean(this.env.EMAIL && this.env.MODERATOR_EMAIL),
    };
  }

  /** For 'unban', `id` is the ban's id from the queue. */
  moderate(type: TargetType, id: string, action: ModeratorAction) {
    if (action === 'unban') {
      this.run('DELETE FROM bans WHERE author = ?', id);
      return ok({ done: true });
    }
    if (action === 'restore') {
      if (type !== 'post' && type !== 'comment') return fail(400, 'That cannot be put back.');
      const row = this.first(`SELECT author FROM ${type}s WHERE id = ? AND status = 'removed'`, id);
      if (!row) return fail(404, 'It is no longer there to put back.');
      if (this.isBanned(String(row.author))) return fail(400, 'This person is banned. Unban them first.');
      this.run(`UPDATE ${type}s SET status = 'live', reviewed = 1 WHERE id = ?`, id);
      this.run("UPDATE reports SET status = 'dismissed' WHERE target_id = ? AND status <> 'dismissed'", id);
      this.run("UPDATE actions SET action = 'undone' WHERE target_id = ? AND actor = 'ai' AND action = 'removed'", id);
      this.run('DELETE FROM ai_jobs WHERE target_id = ?', id);
      return ok({ done: true });
    }
    const report = this.first('SELECT target_author, snapshot FROM reports WHERE target_id = ?', id);
    const target = this.target(type, id);
    const author = target?.author ?? (report ? String(report.target_author) : undefined);
    if (!author) return fail(404, 'Not found.');
    this.run('DELETE FROM ai_jobs WHERE target_id = ?', id);

    if (action === 'approve') {
      if (type !== 'participant') this.run(`UPDATE ${type}s SET status = 'live', reviewed = 1 WHERE id = ? AND status <> 'removed'`, id);
      this.run("UPDATE reports SET status = 'dismissed' WHERE target_id = ? AND status = 'open'", id);
      return ok({ done: true });
    }

    if (action === 'remove') this.removeTarget(type, id);
    else {
      this.run(
        'INSERT OR REPLACE INTO bans (author, reason, created_at) VALUES (?, ?, ?)',
        author, target?.snapshot ?? String(report!.snapshot), Date.now(),
      );
      this.run("UPDATE posts SET status = 'removed', reviewed = 1 WHERE author = ?", author);
      this.run("UPDATE comments SET status = 'removed', reviewed = 1 WHERE author = ?", author);
      for (const space of this.all<{ id: string }>('SELECT id FROM spaces WHERE author = ?', author)) this.endSpace(space.id);
      this.run("UPDATE participants SET removal = 'pending' WHERE author = ?", author);
    }
    const scope = action === 'ban' ? 'target_author' : 'target_id';
    this.run(`UPDATE reports SET status = 'actioned' WHERE ${scope} = ? AND status = 'open'`, action === 'ban' ? author : id);
    return ok({ done: true });
  }

  private removeTarget(type: TargetType, id: string) {
    if (type === 'space') this.endSpace(id);
    else if (type === 'participant') this.run("UPDATE participants SET removal = 'pending' WHERE id = ?", id);
    else this.run(`UPDATE ${type}s SET status = 'removed', reviewed = 1 WHERE id = ?`, id);
  }

  // --- audio rooms -------------------------------------------------------

  listSpaces(viewer: string, search: string) {
    return this.all(
      `SELECT * FROM spaces WHERE ${VISIBLE} AND expires_at > ?2
         AND (?3 = '' OR instr(lower(title || ' ' || description), ?3) > 0)
       ORDER BY created_at DESC LIMIT 50`,
      viewer, Date.now(), search.toLowerCase(),
    ).map((row) => this.publicSpace(row, viewer));
  }

  private publicSpace(row: Row, viewer: string) {
    return {
      id: String(row.id), title: String(row.title), description: String(row.description),
      createdAt: Number(row.created_at), expiresAt: Number(row.expires_at), mine: row.author === viewer,
    };
  }

  private visibleSpace(viewer: string, id: string): Row | undefined {
    return this.first(`SELECT * FROM spaces WHERE ${VISIBLE} AND id = ?2 AND expires_at > ?3`, viewer, id, Date.now());
  }

  getSpace(viewer: string, id: string) {
    const space = this.visibleSpace(viewer, id);
    if (!space) return fail(404, 'Space not found.');
    // People either side has blocked, so the app can mute and hide them.
    const hidden = this.all<{ id: string }>(
      `SELECT p.id FROM participants p WHERE p.space_id = ?2 AND EXISTS (
         SELECT 1 FROM blocks b WHERE (b.blocker = ?1 AND b.blocked = p.author) OR (b.blocker = p.author AND b.blocked = ?1))`,
      viewer, id,
    ).map((row) => row.id);
    return ok({ space: this.publicSpace(space, viewer), hidden, own: this.ownParticipants(id, viewer) });
  }

  /** The room identities this person has had in a space, newest first. */
  ownParticipants(spaceId: string, author: string): string[] {
    if (!author) return [];
    return this.all<{ id: string }>(
      "SELECT id FROM participants WHERE space_id = ? AND author = ? AND removal = '' ORDER BY created_at DESC",
      spaceId, author,
    ).map((row) => row.id);
  }

  /** Checked and counted before the paid meeting is created. */
  claimSpace(author: string) {
    if (this.first("SELECT 1 AS found FROM spaces WHERE author = ? AND status = 'live' AND expires_at > ?", author, Date.now())) {
      return fail(409, 'You already have a space open. Close it before starting another.');
    }
    return this.claim(author, 'space') ?? ok({ allowed: true });
  }

  addSpace(author: string, title: string, description: string, meetingId: string) {
    const id = crypto.randomUUID();
    const now = Date.now();
    this.run(
      'INSERT INTO spaces (id, author, title, description, meeting_id, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      id, author, title, description, meetingId, now, now + SPACE_TTL,
    );
    return this.publicSpace(this.first('SELECT * FROM spaces WHERE id = ?', id)!, author);
  }

  canJoin(author: string, id: string) {
    if (this.isBanned(author)) return fail(403, 'You can no longer take part in the community.');
    const space = this.visibleSpace(author, id);
    if (!space) return fail(404, 'Space not found.');
    if (this.first("SELECT 1 AS found FROM participants WHERE space_id = ? AND author = ? AND removal <> ''", id, author)) {
      return fail(403, 'The host removed you from this space.');
    }
    return ok({ meetingId: String(space.meeting_id), title: String(space.title), host: space.author === author });
  }

  addParticipant(spaceId: string, author: string, participantId: string) {
    this.run('INSERT OR REPLACE INTO participants (id, space_id, author, created_at) VALUES (?, ?, ?, ?)', participantId, spaceId, author, Date.now());
  }

  /**
   * Lets a host act on a guest. Kicking covers every session that guest has
   * opened in the room, so a second join cannot dodge it.
   */
  hostAction(host: string, spaceId: string, participantId: string, action: 'mute' | 'kick') {
    const space = this.first('SELECT * FROM spaces WHERE id = ? AND author = ?', spaceId, host);
    if (!space) return fail(403, 'Only the host can do that.');
    const guest = this.first('SELECT author FROM participants WHERE id = ? AND space_id = ?', participantId, spaceId);
    if (!guest) return fail(404, 'That person is no longer here.');
    if (guest.author === host) return fail(400, 'You cannot do that to yourself.');
    if (action === 'kick') this.run("UPDATE participants SET removal = 'pending' WHERE space_id = ? AND author = ?", spaceId, String(guest.author));
    return ok({ meetingId: String(space.meeting_id) });
  }

  closeSpace(host: string, id: string) {
    if (!this.first('SELECT 1 AS found FROM spaces WHERE id = ? AND author = ?', id, host)) return fail(403, 'Only the host can do that.');
    this.endSpace(id);
    return ok({ closed: true });
  }

  private endSpace(id: string) {
    const space = this.first("SELECT meeting_id FROM spaces WHERE id = ? AND status <> 'removed'", id);
    if (!space) return;
    this.run("UPDATE spaces SET status = 'removed', reviewed = 1 WHERE id = ?", id);
    this.run('INSERT OR IGNORE INTO closing_meetings (meeting_id) VALUES (?)', String(space.meeting_id));
  }

  /**
   * Applies pending kicks and closures to the live audio service. Returns
   * whether everything went through; what did not is retried by the alarm.
   */
  async enforceRooms(): Promise<boolean> {
    const removing = this.all<{ id: string; meeting_id: string }>(
      "SELECT p.id, s.meeting_id FROM participants p JOIN spaces s ON s.id = p.space_id WHERE p.removal = 'pending' LIMIT 15",
    );
    const closing = this.all<{ meeting_id: string }>('SELECT meeting_id FROM closing_meetings LIMIT 5');
    let complete = true;
    for (const { id, meeting_id } of removing) {
      if (await removeParticipant(this.env, meeting_id, id)) this.run("UPDATE participants SET removal = 'done' WHERE id = ?", id);
      else complete = false;
    }
    for (const { meeting_id } of closing) {
      const ids = this.all<{ id: string }>(
        'SELECT p.id FROM participants p JOIN spaces s ON s.id = p.space_id WHERE s.meeting_id = ?', meeting_id,
      ).map((row) => row.id);
      if (await closeMeeting(this.env, meeting_id, ids)) this.run('DELETE FROM closing_meetings WHERE meeting_id = ?', meeting_id);
      else complete = false;
    }
    return complete;
  }

  // --- cleanup -----------------------------------------------------------

  async alarm(): Promise<void> {
    await this.ctx.storage.setAlarm(Date.now() + HOUR);
    const now = Date.now();
    this.deletePostRows('created_at < ?', now - POST_TTL);
    this.deleteCommentRows('created_at < ?', now - POST_TTL);
    this.run('DELETE FROM reports WHERE created_at < ?', now - REPORT_TTL);
    this.run('DELETE FROM usage WHERE day < ?', Math.floor(now / DAY) - 1);
    this.run('DELETE FROM tally WHERE day < ?', Math.floor(now / DAY) - 30);
    for (const table of ['actions', 'ai_notes', 'guide_reports']) this.run(`DELETE FROM ${table} WHERE created_at < ?`, now - REPORT_TTL);
    for (const { id } of this.all<{ id: string }>("SELECT id FROM spaces WHERE expires_at <= ? AND status <> 'removed'", now)) this.endSpace(id);
    await this.reviewPending();
    // Kept a week past closing so late reports still have context.
    this.run('DELETE FROM participants WHERE space_id IN (SELECT id FROM spaces WHERE created_at < ?)', now - POST_TTL);
    this.run('DELETE FROM spaces WHERE created_at < ? AND meeting_id NOT IN (SELECT meeting_id FROM closing_meetings)', now - POST_TTL);
  }
}
