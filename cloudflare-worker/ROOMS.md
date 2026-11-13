# Live community spaces setup

The space directory and join-token routes are implemented in this Worker. They remain unavailable until the Worker is deployed with the following Cloudflare secrets:

```sh
npx wrangler secret put REALTIMEKIT_ACCOUNT_ID
npx wrangler secret put REALTIMEKIT_APP_ID
npx wrangler secret put REALTIMEKIT_API_TOKEN
npx wrangler secret put REALTIMEKIT_AUDIO_PRESET
```

Create a RealtimeKit app and an audio-only participant preset in the Cloudflare dashboard. The preset must allow microphone use and chat, and must keep video disabled. Grant the Worker API token the Realtime permission needed to create meetings and add participants. Never place that API token in the mobile app.

The Worker creates each room without recording or transcription and leaves RealtimeKit chat persistence disabled. Cloudflare retains non-persisted meeting chat for seven days; enabling `persist_chat` would retain it indefinitely. Room descriptions and IDs are stored in `COMMUNITY_KV`; they are public and should not contain identifying information. The app uses `https://api.overwatchinc.me` for the Worker API. The `workers.dev` hostname remains enabled during the mobile app transition so older installed builds continue to work.

The package's official Expo config plugins generate the required native permissions and resources. The release build's Android keep rules and full-classpath Gradle property are added through Expo config plugins rather than editing generated native folders.
