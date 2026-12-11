# Store listing and forms

Copy and answers for Google Play and the App Store. Everything here describes what the app does today.
Change it if the app changes.

## Publisher

Published as **Overwatch Inc.**, support email `overwatchcoder@gmail.com`, the same as the other Overwatch apps.
Google Play first; there is no Apple Developer account yet.

## Still needed

1. **Someone to check https://api.overwatchinc.me/admin every day.** The AI handles most reports, but the rules promise
   that a person decides the rest within 24 hours. Email alerts can be turned on: see `cloudflare-worker/README.md`.
2. **At least 12 testers** opted in to a closed test for 14 days in a row. Google requires this of personal accounts made
   after November 2023 before an app can go public.

## Listing

| | |
|---|---|
| App name | Rewire: Urge & Habit Tracker |
| Apple subtitle (30 max) | Private help in hard moments |
| Play short description (80 max) | Track your streak, ride out urges, and keep it all private on your phone. |
| Category | Health & Fitness |
| Price | Free. No ads, no purchases. |
| Apple keywords (100 max) | urge,streak,porn,quit,recovery,habit,sober,nofap,breathing,relapse,private,journal,self control |
| Privacy policy | https://api.overwatchinc.me/privacy |
| Terms / rules | https://api.overwatchinc.me/terms · https://api.overwatchinc.me/rules |

### Full description

> Rewire helps adults who want to stop watching pornography, or break another compulsive habit.
>
> **When an urge hits**
> Press SOS for a guided breathing pause and 15 short games that give you something else to do until it passes.
>
> **Day to day**
> • Track your streak and choose a goal
> • Log slips and urges without judgement, and see your patterns
> • Build simple routines
> • Write private reflections, and get a kind reply from an AI that runs on your phone (some phones need a one-time 1.7 GB download)
> • See a private summary of your week
>
> **Private by design**
> Your streak, notes, AI chats and settings stay on your phone, behind a passcode, pattern, fingerprint or face unlock. You can change the app’s icon. There are no accounts, no ads and no tracking.
>
> **You’re not the only one**
> Read and share short anonymous check-ins, or join a live audio space. Posts disappear after 7 days. You can report or block anyone.
>
> Rewire is for people aged 18 or over. It is a self-help tool, not medical care or therapy. If you are in crisis, Get help lets you call a helpline, your emergency number or someone you trust in one tap. Rewire never calls anyone by itself.

## Google Play forms

**App content**
| Question | Answer |
|---|---|
| Target age | 18 and over only |
| Ads | No |
| App access | Some features are behind a lock the reviewer sets themselves. No login. See review notes. |
| Health apps declaration | Yes. Mental and behavioural health / self-help. Not a medical device. |
| User-generated content | Yes: public text posts, comments, live audio. In-app reporting, blocking and removal exist. |
| AI-generated content | Yes: short text replies in Reflect, made on the phone. Every AI reply has a Report button. People in danger get a safe reply and the Get help screen instead of the AI. |
| Foreground services | Microphone and media playback: keep a live audio space going while the phone is locked or another app is open. Play asks for a short video of this. |

**Content rating questionnaire:** category *Utility / social*. Users interact: yes. Users can share voice and text: yes. Moderated and reportable: yes. References to sexual addiction in a recovery context: yes. No sexual images or violence.

**Data safety**
| Data | Collected | Shared | Optional | Why |
|---|---|---|---|---|
| User-generated content (posts, comments, reports) | Yes | No | Yes | App functionality |
| Health info (a day count and what people choose to write in posts) | Yes | No | Yes | App functionality |
| Device or other IDs (random installation ID, hashed on the server) | Yes | No | Yes | App functionality, fraud prevention and safety |
| AI replies people choose to report (no ID attached) | Yes | No | Yes | App functionality, safety |
| Voice (live audio) | Ephemeral, not stored | No | Yes | App functionality |

Encrypted in transit: yes. People can ask for deletion: yes, in the app under Settings → Erase all my data.

## App Store forms

- **Age rating:** 18+. User-generated content: yes. Messaging and chat: yes. Medical or wellness information: yes, infrequent. Sexual themes: infrequent, as a recovery topic.
- **App Privacy:** not used for tracking, not linked to identity: *Other user content*, *User ID*, *Sensitive info*. All for app functionality.
- **Encryption:** exempt (`ITSAppUsesNonExemptEncryption` is already `false`).

## Review notes (paste into both stores)

> Rewire is a self-help app for adults who want to stop a compulsive habit. There is no login. On first launch, enter any birth date over 18, then set a passcode or pattern.
>
> **Community:** Home → people icon. Every post, comment, space and person has a “···” menu with Report and Block. Text is checked by word filters and an AI model before it is published. Content reported by several people, or as involving a minor, is hidden at once. Moderators review reports within 24 hours and can remove content and ban people. Rules: https://api.overwatchinc.me/rules
>
> **Audio spaces:** live, not recorded. Hosts can mute and remove people or close the space. Spaces close after 24 hours.
>
> **AI replies:** Reflect tab. They are made on the phone by Apple Intelligence or, on other phones, by Gemma 4 E2B (an open model, 1.7 GB) that the Reflect tab asks to download first. Nothing typed there is sent anywhere. Each AI reply has a Report button. Messages about self-harm or danger open the Get help screen, not AI.
>
> **Alternate icons:** the person can choose a different icon in Settings, for privacy on a shared phone. It is off by default, described in the listing, and the app works the same either way.
>
> **Deleting data:** Settings → Erase all my data.

## Risks to know before submitting

- **Disguised icon.** Apple and Google may question icons that look like another kind of app (Calculator, Notes). It is optional and disclosed. If a reviewer objects, the fix is to keep only abstract icons.
- **Live audio with strangers** gets extra scrutiny. To launch without it, set `SPACES_ENABLED = "false"` and deploy; the app hides the section by itself.

## Building

```bash
npx eas-cli build --platform android --profile production   # .aab for Google Play
npx eas-cli build --platform ios --profile production       # needs the Apple account
```
