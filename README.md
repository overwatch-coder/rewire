<p align="center">
  <img src="assets/images/icon.png" alt="Rewire app icon" width="112">
</p>

<h1 align="center">Rewire</h1>

<p align="center">
  A private app for adults who want to stop watching pornography, or break another compulsive habit.<br>
  iPhone and Android. Free, with no accounts, no ads and no tracking.
</p>

> Version 1.0.0. Not in the app stores yet. Rewire is a self-help tool, not medical care or therapy.

## What it does

| Screen | What it is for |
|---|---|
| **Home** | Your streak, goal and daily pledge |
| **Challenges** | Small routines and boundaries to keep up each day |
| **Urge SOS** | A guided breathing pause and 15 short games to ride out an urge |
| **Reflect** | Private written reflections, answered by an AI that runs on the phone |
| **Progress** | Mood, slip logs, a calendar, your week and your patterns |
| **Community** | Anonymous check-ins, comments and live audio spaces, with reporting and blocking |
| **Get help** | One-tap calls and texts to helplines, emergency numbers and up to three trusted people, best first for the situation. Numbers for 42 countries, picked from the phone’s time zone. Opens without unlocking the app, and never calls anyone by itself |

## Privacy and safety

- **On the phone only:** streak, slip logs, reflections, routines and settings, in the phone's encrypted storage.
- **Sent to the server:** only what you do in the community, a day count with each post, and a random ID that is hashed on arrival. Posts and comments are deleted after 7 days. Audio is never recorded.
- **On-device AI:** uses Apple Intelligence where the iPhone has it. Other phones download Gemma (1.7 GB, made by `scripts/make-model.sh`) before they can use Reflect. Phones with too little memory get ready-made replies. Messages that suggest danger get a safe reply and open Get help with the right help first (an ambulance for an overdose, an abuse line for someone being hurt), and any AI reply can be reported.
- **Moderated:** an AI on our server checks community posts and reports against the rules. People decide anything unclear, and every ban.
- **Locked:** by passcode, pattern, fingerprint or face. The app locks when you leave it, unless you are in a live audio space. Five wrong tries lock it for 1 minute, then 5, 15 and 60. A security question is the only way back in after forgetting the passcode.
- **Discreet:** the app's contents are hidden in the app switcher, and its icon can be changed.
- **Adults only:** there is an age check at setup.
- **Erasable:** Settings → Erase all my data clears the phone and your community posts.

Public policies: [privacy](https://api.overwatchinc.me/privacy) · [terms](https://api.overwatchinc.me/terms) · [community rules](https://api.overwatchinc.me/rules)

## Run it

You need [Node](https://nodejs.org) 22.13 or newer, plus Xcode for iPhone or Android Studio for Android. Expo's [setup guide](https://docs.expo.dev/get-started/set-up-your-environment/) covers both.

```bash
npm install
npm --prefix cloudflare-worker install

npm run ios        # build and open on an iPhone simulator
npm run android    # build and open on an Android emulator
```

The first build takes several minutes. After that, `npm start` is enough unless native code changes.

Expo Go can't run the live audio spaces or change the app icon, so use the builds above.

> [!WARNING]
> Every build, including development ones, talks to the **live community**. Anything you post while testing is public.
> To use a local server instead, run `npm run worker:dev` and temporarily change `CLOUDFLARE_WORKER_URL` in `services/communityApi.ts`.

## Check your changes

```bash
npm run verify
```

This runs everything: types, lint, app tests, server types and tests, and Expo's health check. To run one part, use `npm run typecheck`, `npm run lint`, `npm test` or `npm run worker:check`.

## How it is built

Two parts: an [Expo](https://docs.expo.dev) (React Native, TypeScript) app, and a small [Cloudflare Worker](https://developers.cloudflare.com/workers/) that runs the community.

```text
app/                  Screens. Each file is a route (Expo Router)
  (tabs)/             The five main tabs. Reflect is ai-coach.tsx
components/           Shared interface pieces
services/             App logic
  vault.ts            Private data on the phone
  lock.ts             Passcode, pattern, security question and lockout
  guide/              The on-device AI, weekly summary and patterns
  communityApi.ts     Talks to the community server
modules/              Native code: icon changes, app switcher privacy, and on-device AI
plugins/              Native build settings for iPhone and Android
cloudflare-worker/    Community server
__tests__/            App tests
docs/                 Store listing
```

`ios/` and `android/` are generated and not stored in git. Change `app.json`, `app.config.js` or `plugins/` instead, then run `npx expo prebuild --clean`.

## Community server

It runs at `https://api.overwatchinc.me` and holds posts, comments, reports, blocks and audio spaces. Moderators work at `/admin`, which shows only what the AI could not decide. Check it every day unless email alerts are on.

```bash
npm run worker:dev      # run locally
npm run worker:deploy   # publish to the live server
```

Moderation, emergency off switches and the secrets it needs are in the [server README](cloudflare-worker/README.md).

## Release

```bash
npx eas-cli build --platform android --profile production   # for Google Play
npx eas-cli build --platform ios --profile production       # for the App Store
```

Both need access to the project's Expo account, and iPhone builds also need an Apple Developer account. The listing text, store forms and review notes are in [docs/store-listing.md](docs/store-listing.md).

## License

Copyright © 2026 Overwatch Inc. All rights reserved. See [LICENSE](LICENSE) and [third-party notices](THIRD_PARTY_NOTICES.md).
