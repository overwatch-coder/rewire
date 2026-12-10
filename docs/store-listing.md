# Store listing and forms

Copy and answers for Google Play and the App Store. Everything here describes what the app does today.
Change it if the app changes.

## Still needed from you

1. **A support email.** Both stores publish one, and the policy pages need it. Then set it as
   `SUPPORT_EMAIL` under `[vars]` in `cloudflare-worker/wrangler.toml` and run `npm run worker:deploy`.
2. **The name the apps are published under** (a person or a registered company). It should also be named in the privacy policy.
3. **A Google Play developer account and an Apple Developer account.**
4. **Someone to check reports every day** at https://api.overwatchinc.me/admin. The rules promise a review within 24 hours,
   and nothing sends an alert when a report arrives.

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
> • Write private reflections
>
> **Private by design**
> Your streak, notes and settings stay on your phone, behind a passcode, pattern, fingerprint or face unlock. You can change the app’s icon. There are no accounts, no ads and no tracking.
>
> **You’re not the only one**
> Read and share short anonymous check-ins, or join a live audio space. Posts disappear after 7 days. You can report or block anyone.
>
> Rewire is for people aged 18 or over. It is a self-help tool, not medical care or therapy. If you are in crisis, the app links to free helplines in your country.

## Google Play forms

**App content**
| Question | Answer |
|---|---|
| Target age | 18 and over only |
| Ads | No |
| App access | Some features are behind a lock the reviewer sets themselves. No login. See review notes. |
| Health apps declaration | Yes. Mental and behavioural health / self-help. Not a medical device. |
| User-generated content | Yes: public text posts, comments, live audio. In-app reporting, blocking and removal exist. |
| Foreground services | Microphone and media playback: keep a live audio space going while the phone is locked or another app is open. Play asks for a short video of this. |

**Content rating questionnaire:** category *Utility / social*. Users interact: yes. Users can share voice and text: yes. Moderated and reportable: yes. References to sexual addiction in a recovery context: yes. No sexual images or violence.

**Data safety**
| Data | Collected | Shared | Optional | Why |
|---|---|---|---|---|
| User-generated content (posts, comments, reports) | Yes | No | Yes | App functionality |
| Health info (a day count and what people choose to write in posts) | Yes | No | Yes | App functionality |
| Device or other IDs (random installation ID, hashed on the server) | Yes | No | Yes | App functionality, fraud prevention and safety |
| Voice (live audio) | Ephemeral, not stored | No | Yes | App functionality |

Encrypted in transit: yes. People can ask for deletion: yes, in the app under Settings → Erase all my data.

## App Store forms

- **Age rating:** 18+. User-generated content: yes. Messaging and chat: yes. Medical or wellness information: yes, infrequent. Sexual themes: infrequent, as a recovery topic.
- **App Privacy:** not used for tracking, not linked to identity: *Other user content*, *User ID*, *Sensitive info*. All for app functionality.
- **Encryption:** exempt (`ITSAppUsesNonExemptEncryption` is already `false`).

## Review notes (paste into both stores)

> Rewire is a self-help app for adults who want to stop a compulsive habit. There is no login. On first launch, enter any birth date over 18, then set a passcode or pattern.
>
> **Community:** Home → people icon. Every post, comment, space and person has a “···” menu with Report and Block. Text is filtered before it is published. Content reported by several people, or as involving a minor, is hidden at once. Moderators review reports within 24 hours and can remove content and ban people. Rules: https://api.overwatchinc.me/rules
>
> **Audio spaces:** live, not recorded. Hosts can mute and remove people or close the space. Spaces close after 24 hours.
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
