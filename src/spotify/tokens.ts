export interface Tokens {
  accessToken: string;
  refreshToken: string;
  /** Epoch milliseconds. */
  expiresAt: number;
  clientId: string;
}

export type RefreshResult =
  | { kind: 'ok'; tokens: Tokens }
  /** The refresh token expired or was revoked; only a new login helps. */
  | { kind: 'loginRequired' }
  /** Spotify rejects the app itself; a new login would not help. */
  | { kind: 'config' }
  /** Network or server trouble; the stored tokens may still be good. */
  | { kind: 'temporary' };

export function isTokens(value: unknown): value is Tokens {
  const tokens = value as Partial<Tokens> | null;
  return (
    typeof tokens?.accessToken === 'string' &&
    typeof tokens.refreshToken === 'string' &&
    typeof tokens.expiresAt === 'number' &&
    typeof tokens.clientId === 'string'
  );
}

export async function refreshTokens(
  tokens: Tokens,
  fetchFn: typeof fetch,
  now: () => number,
): Promise<RefreshResult> {
  try {
    const response = await fetchFn('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: tokens.refreshToken,
        client_id: tokens.clientId,
      }).toString(),
    });
    const body = await response.json();
    if (response.ok && typeof body.access_token === 'string') {
      return {
        kind: 'ok',
        tokens: {
          accessToken: body.access_token,
          // Spotify may rotate the refresh token; the old one then stops working.
          refreshToken: body.refresh_token ?? tokens.refreshToken,
          expiresAt: now() + body.expires_in * 1000,
          clientId: tokens.clientId,
        },
      };
    }
    if (body.error === 'invalid_grant') {
      return { kind: 'loginRequired' };
    }
    if (body.error === 'invalid_client') {
      return { kind: 'config' };
    }
    return { kind: 'temporary' };
  } catch {
    return { kind: 'temporary' };
  }
}
