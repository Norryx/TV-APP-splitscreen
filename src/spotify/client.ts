export interface Playback {
  /** Null for ads and other items Spotify does not describe. */
  itemId: string | null;
  title: string;
  artist: string;
  coverUrl: string | null;
  durationMs: number;
  progressMs: number;
  isPlaying: boolean;
  deviceName: string;
}

export interface Device {
  id: string;
  name: string;
  active: boolean;
  /** Spotify accepts no commands for such a device. */
  restricted: boolean;
}

export type ApiError =
  | {
      kind:
        | 'noDevice'
        | 'restricted'
        | 'forbidden'
        /** The logged-in account cannot control playback. */
        | 'premium'
        /** The developer account behind the app has no Premium. */
        | 'ownerPremium'
        | 'unauthorized'
        | 'offline'
        | 'server';
    }
  | { kind: 'rateLimited' | 'quota'; retryAfterMs: number };

export type Result<T> = { ok: true; value: T } | { ok: false; error: ApiError };

export type Command = 'play' | 'pause' | 'next' | 'previous';

export interface SpotifyClient {
  /** Null when no device is active. */
  getPlayback(): Promise<Result<Playback | null>>;
  send(command: Command): Promise<Result<null>>;
  seek(positionMs: number): Promise<Result<null>>;
  getDevices(): Promise<Result<Device[]>>;
  /** Moves playback to the device and keeps it playing or paused. */
  transfer(deviceId: string): Promise<Result<null>>;
}

const BASE = 'https://api.spotify.com/v1/me/player';
const TIMEOUT_MS = 8000;

const METHODS: Record<Command, 'PUT' | 'POST'> = {
  play: 'PUT',
  pause: 'PUT',
  next: 'POST',
  previous: 'POST',
};

export function parsePlayback(body: any): Playback {
  const item = body.item;
  // Podcast episodes carry their images and show where tracks carry an album and artists.
  const images: { url: string }[] = item?.album?.images ?? item?.images ?? [];
  const artists: { name: string }[] = item?.artists ?? [];
  const fallbackTitle = body.currently_playing_type === 'ad' ? 'Reklama' : 'Neznámá skladba';
  return {
    itemId: item?.id ?? null,
    title: item?.name ?? fallbackTitle,
    artist: item?.show?.name ?? artists.map((artist) => artist.name).join(', '),
    // Spotify lists the widest image first.
    coverUrl: images[0]?.url ?? null,
    durationMs: item?.duration_ms ?? 0,
    progressMs: body.progress_ms ?? 0,
    isPlaying: body.is_playing === true,
    deviceName: body.device?.name ?? '',
  };
}

async function toError(response: Response): Promise<ApiError> {
  // Some refusals come as plain text rather than the documented JSON.
  const text = await response.text().catch(() => '');
  let reason: string | undefined;
  try {
    reason = JSON.parse(text).error?.reason;
  } catch {
    reason = undefined;
  }
  switch (response.status) {
    case 401:
      return { kind: 'unauthorized' };
    case 403:
      if (reason === 'PREMIUM_REQUIRED') {
        return { kind: 'premium' };
      }
      return {
        kind: /owner of the app/i.test(text) ? 'ownerPremium' : 'restricted',
      };
    case 404:
      return { kind: 'noDevice' };
    case 429: {
      const seconds = Number(response.headers.get('Retry-After'));
      return {
        kind: reason === 'QUOTA_EXCEEDED' ? 'quota' : 'rateLimited',
        retryAfterMs: (seconds > 0 ? seconds : 5) * 1000,
      };
    }
    default:
      return { kind: 'server' };
  }
}

export function createSpotifyClient(
  getAccessToken: (forceRefresh?: boolean) => Promise<string | null>,
  fetchFn: typeof fetch,
): SpotifyClient {
  async function request(method: string, url: string, body?: unknown): Promise<Result<Response>> {
    for (const forceRefresh of [false, true]) {
      const token = await getAccessToken(forceRefresh);
      if (!token) {
        return { ok: false, error: { kind: 'offline' } };
      }
      // A hanging request would stall polling for good.
      const abort = new AbortController();
      const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
      let response: Response;
      try {
        response = await fetchFn(url, {
          method,
          headers: {
            Authorization: `Bearer ${token}`,
            ...(body ? { 'Content-Type': 'application/json' } : null),
          },
          body: body ? JSON.stringify(body) : undefined,
          signal: abort.signal,
        });
      } catch {
        return { ok: false, error: { kind: 'offline' } };
      } finally {
        clearTimeout(timer);
      }
      if (response.status !== 401) {
        return response.ok
          ? { ok: true, value: response }
          : { ok: false, error: await toError(response) };
      }
    }
    return { ok: false, error: { kind: 'unauthorized' } };
  }

  // Reading is never "restricted": the account itself was refused.
  const readError = (error: ApiError): Result<never> => ({
    ok: false,
    error: error.kind === 'restricted' ? { kind: 'forbidden' } : error,
  });

  return {
    getPlayback: async () => {
      // A player that reports no playback answers 204 without a body.
      const result = await request('GET', `${BASE}?additional_types=episode`);
      if (!result.ok) {
        return readError(result.error);
      }
      if (result.value.status === 204) {
        return { ok: true, value: null };
      }
      try {
        return { ok: true, value: parsePlayback(await result.value.json()) };
      } catch {
        return { ok: false, error: { kind: 'server' } };
      }
    },

    getDevices: async () => {
      const result = await request('GET', `${BASE}/devices`);
      if (!result.ok) {
        return readError(result.error);
      }
      try {
        const { devices } = await result.value.json();
        return {
          ok: true,
          // A device without an ID cannot be chosen.
          value: devices
            .filter((device: any) => device.id)
            .map((device: any) => ({
              id: device.id,
              name: device.name,
              active: device.is_active === true,
              restricted: device.is_restricted === true,
            })),
        };
      } catch {
        return { ok: false, error: { kind: 'server' } };
      }
    },

    transfer: async (deviceId) => {
      const result = await request('PUT', BASE, { device_ids: [deviceId] });
      return result.ok ? { ok: true, value: null } : result;
    },

    send: async (command) => {
      const result = await request(METHODS[command], `${BASE}/${command}`);
      return result.ok ? { ok: true, value: null } : result;
    },

    seek: async (positionMs) => {
      const result = await request('PUT', `${BASE}/seek?position_ms=${Math.round(positionMs)}`);
      return result.ok ? { ok: true, value: null } : result;
    },
  };
}
