import { CLOUDFLARE_WORKER_URL } from '../communityApi';

/** Sends one reply to the people who look after Rewire, with nothing that says whose it was. */
export async function reportReply(reply: string, reason: string): Promise<void> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 15_000);
  try {
    const response = await fetch(`${CLOUDFLARE_WORKER_URL}/api/guide/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reply, reason }),
      signal: stop.signal,
    });
    if (!response.ok) throw new Error(`Report failed (${response.status}).`);
  } finally {
    clearTimeout(timer);
  }
}
