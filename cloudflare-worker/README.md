# Rewire community server

A Cloudflare Worker with one SQLite Durable Object (`CommunityStore`). There are no accounts: people are a one-way hash of a random ID made by the app, and that hash is never sent to anyone else. Posts last seven days.

| File | Holds |
|---|---|
| `src/index.ts` | Routes and limits |
| `src/store.ts` | All data and rules: posts, reports, blocks, bans, rooms, cleanup |
| `src/moderation.ts` | Word checks before anything is published |
| `src/judge.ts` | The AI's rules, and the model that checks posts and reports |
| `src/rooms.ts` | Live audio (Cloudflare RealtimeKit) |
| `src/admin.ts` | Moderator page at `/admin` |
| `src/pages.ts` | `/privacy`, `/rules`, `/terms` |

```sh
npm run check   # types and tests
npm run dev     # local server
npm run deploy
```

## Moderating

An AI model (Cloudflare Workers AI) reads every post, comment and room title before it appears, and every report as it arrives:

- **Clearly fine:** it is published, or the report is closed.
- **Clearly against the rules:** it is refused, or removed. You can put it back.
- **Someone in danger:** they are shown where to get help.
- **Unclear, about a child, or said in a live room:** it waits for you.

It never bans anyone, and never overrules three reports or a moderator. If it is down, posts go up and are checked later. The word checks always run. It makes at most 2,000 checks a day (`DAILY_AI_CHECKS`).

Open `/admin` and enter the moderator token. Banning removes everything that person posted. App stores expect reports to be handled within 24 hours.

### Email alerts

Off until you set them up. They say only that something is waiting. The address to send to is already set; `npx wrangler secret put MODERATOR_EMAIL` changes it.

1. In the Cloudflare dashboard, open **Compute → Email Service → Email Sending** and add `overwatchinc.me`.
2. Under **Email Routing → Destination addresses**, add the address, then click the link Cloudflare emails to it.
3. Remove the `#` from the two `send_email` lines in `wrangler.toml`, and deploy.

To replace the token: `npx wrangler secret put ADMIN_TOKEN` (24 characters or more).

## Switches (`wrangler.toml`, then deploy)

- `POSTING_ENABLED`: set to `"false"` to stop all new posts and comments.
- `SPACES_ENABLED`: set to `"true"` to turn on live audio rooms.
- `SUPPORT_EMAIL`: shown on the policy pages.

## The AI model

The app downloads Gemma from the public R2 bucket `rewire-ai`, at `models.overwatchinc.me`. This Worker is not involved. `scripts/make-model.sh`, in the app's folder, rebuilds and uploads it.

## Live audio

Rooms need a RealtimeKit app with an audio-only preset (microphone and chat on, video off) and these secrets: `REALTIMEKIT_ACCOUNT_ID`, `REALTIMEKIT_APP_ID`, `REALTIMEKIT_API_TOKEN` (Realtime Admin) and `REALTIMEKIT_AUDIO_PRESET`. Rooms are never recorded, close after 24 hours, and keep chat for seven days. Leave `persist_chat` off; turning it on keeps chat forever.
