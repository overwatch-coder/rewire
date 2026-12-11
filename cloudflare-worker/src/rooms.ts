import type { Env } from './index';

/** Calls to Cloudflare RealtimeKit, which runs the live audio. */

type ApiResult<T> = { status: number; data?: T };

export function roomsConfigured(env: Env): boolean {
  return Boolean(env.REALTIMEKIT_ACCOUNT_ID && env.REALTIMEKIT_APP_ID && env.REALTIMEKIT_API_TOKEN && env.REALTIMEKIT_AUDIO_PRESET);
}

async function call<T>(env: Env, method: string, path: string, body?: unknown): Promise<ApiResult<T>> {
  try {
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${env.REALTIMEKIT_ACCOUNT_ID}/realtime/kit/${env.REALTIMEKIT_APP_ID}${path}`,
      {
        method,
        headers: { Authorization: `Bearer ${env.REALTIMEKIT_API_TOKEN}`, 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      },
    );
    const result = await response.json().catch(() => ({})) as { data?: T };
    return { status: response.status, data: response.ok ? result.data : undefined };
  } catch {
    return { status: 0 };
  }
}

const meeting = (id: string) => `/meetings/${encodeURIComponent(id)}`;
/** "Already gone" counts as done; only an unreachable or failing service does not. */
const settled = (result: ApiResult<unknown>) => result.status >= 200 && (result.status < 300 || result.status === 404);

export async function createMeeting(env: Env, title: string): Promise<string | null> {
  // Keep persist_chat false: non-persisted chat is dropped after seven days,
  // persisted chat is kept indefinitely.
  const { data } = await call<{ id?: string }>(env, 'POST', '/meetings', {
    title, persist_chat: false, record_on_start: false, transcribe_on_end: false,
  });
  return data?.id ?? null;
}

/** Others in the room can see the custom ID, so it is random rather than tied to anyone. */
export async function addParticipant(env: Env, meetingId: string, name: string): Promise<{ id: string; token: string } | null> {
  const { data } = await call<{ id?: string; token?: string }>(env, 'POST', `${meeting(meetingId)}/participants`, {
    name, preset_name: env.REALTIMEKIT_AUDIO_PRESET, custom_participant_id: crypto.randomUUID(),
  });
  return data?.id && data.token ? { id: data.id, token: data.token } : null;
}

/**
 * A new pass for someone already added to the meeting. They keep the same ID,
 * so the messages they sent before still show as theirs.
 */
export async function refreshParticipant(env: Env, meetingId: string, id: string): Promise<{ id: string; token: string } | null> {
  const { data } = await call<{ token?: string }>(env, 'POST', `${meeting(meetingId)}/participants/${encodeURIComponent(id)}/token`, {});
  return data?.token ? { id, token: data.token } : null;
}

export async function muteParticipant(env: Env, meetingId: string, id: string): Promise<boolean> {
  return settled(await call(env, 'POST', `${meeting(meetingId)}/active-session/mute`, { participant_ids: [id] }));
}

async function kick(env: Env, meetingId: string, ids: string[]): Promise<boolean> {
  if (!ids.length) return true;
  const { status } = await call(env, 'POST', `${meeting(meetingId)}/active-session/kick`, { participant_ids: ids });
  // A 4xx means there is no live session or they already left.
  return status >= 200 && status < 500;
}

/** Revokes the token first, so being kicked cannot be followed by an instant rejoin. */
export async function removeParticipant(env: Env, meetingId: string, id: string): Promise<boolean> {
  const revoked = settled(await call(env, 'DELETE', `${meeting(meetingId)}/participants/${encodeURIComponent(id)}`));
  return (await kick(env, meetingId, [id])) && revoked;
}

export async function closeMeeting(env: Env, meetingId: string, participantIds: string[]): Promise<boolean> {
  const closed = settled(await call(env, 'PATCH', meeting(meetingId), { status: 'INACTIVE' }));
  return (await kick(env, meetingId, participantIds)) && closed;
}
