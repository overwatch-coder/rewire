# Rewire community server

A Cloudflare Worker with one SQLite Durable Object (`CommunityStore`). There are no accounts: people are a one-way hash of a random ID made by the app, and that hash is never sent to anyone else. Posts last seven days.

| File | Holds |
|---|---|
| `src/index.ts` | Routes and limits |
| `src/store.ts` | All data and rules: posts, reports, blocks, bans, rooms, cleanup |
| `src/moderation.ts` | Text checks before anything is published |
| `src/rooms.ts` | Live audio (Cloudflare RealtimeKit) |
| `src/admin.ts` | Moderator page at `/admin` |
| `src/pages.ts` | `/privacy`, `/rules`, `/terms` |

```sh
npm run check   # types and tests
npm run dev     # local server
npm run deploy
```

## Moderating

Open `/admin` and enter the moderator token. A post reported by three people, or once as involving a minor, is hidden until you choose Keep or Remove. Banning removes everything that person posted. App stores expect reports to be handled within 24 hours.

To replace the token: `npx wrangler secret put ADMIN_TOKEN` (24 characters or more).

## Switches (`wrangler.toml`, then deploy)

- `POSTING_ENABLED`: set to `"false"` to stop all new posts and comments.
- `SPACES_ENABLED`: set to `"true"` to turn on live audio rooms.
- `SUPPORT_EMAIL`: shown on the policy pages.

## Live audio

Rooms need a RealtimeKit app with an audio-only preset (microphone and chat on, video off) and these secrets: `REALTIMEKIT_ACCOUNT_ID`, `REALTIMEKIT_APP_ID`, `REALTIMEKIT_API_TOKEN` (Realtime Admin) and `REALTIMEKIT_AUDIO_PRESET`. Rooms are never recorded, close after 24 hours, and keep chat for seven days. Leave `persist_chat` off; turning it on keeps chat forever.
