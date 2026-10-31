# Rewire Anonymous Community Relay (Cloudflare Worker)

Blind, zero-account, stateless edge relay for the Rewire mobile community space.

## Features
- **100% Free** on Cloudflare Workers Free Tier (100,000 requests/day, 10M KV reads/mo).
- **Zero Identity**: No logins, no passwords, no emails, no IP addresses stored.
- **Auto-Pruning**: Messages auto-expire after 7 days (ephemeral TTL).

---

## How to Test Locally
From `resolve-mobile/`:
```bash
npm run worker:dev
```
This runs the local edge relay at `http://127.0.0.1:8787`.

---

## How to Deploy to Production (Free)
From `resolve-mobile/`:
1. Log into your free Cloudflare account:
```bash
npx --prefix cloudflare-worker wrangler login
```
2. (Optional) Create a KV namespace if you want permanent KV persistence across cold restarts:
```bash
npx --prefix cloudflare-worker wrangler kv:namespace create COMMUNITY_KV
```
Then paste the ID in `cloudflare-worker/wrangler.toml`.

3. Deploy to the global edge:
```bash
npm run worker:deploy
```
Cloudflare will give you a live production URL:
`https://rewire-community-api.<your-subdomain>.workers.dev`

4. Paste this URL in `resolve-mobile/services/communityApi.ts` as `API_BASE_URL`.

