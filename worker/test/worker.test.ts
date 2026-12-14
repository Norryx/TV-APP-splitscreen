import { afterEach, describe, expect, it, vi } from 'vitest';

import worker, { type Env } from '../src/index';

const ORIGIN = 'https://auth.example';
const PICKUP = 'ab'.repeat(32);

async function sha256Hex(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Buffer.from(digest).toString('hex');
}

function makeEnv() {
  const data = new Map<string, string>();
  const env: Env = {
    SPOTIFY_CLIENT_ID: 'client-id',
    SESSIONS: {
      get: async (key) => data.get(key) ?? null,
      put: async (key, value) => void data.set(key, value),
      delete: async (key) => void data.delete(key),
    },
  };
  return { env, data };
}

const call = (env: Env, path: string, headers: Record<string, string> = {}) =>
  worker.fetch(new Request(`${ORIGIN}${path}`, { headers }), env);

async function beginLogin(env: Env) {
  const sid = await sha256Hex(PICKUP);
  const response = await call(env, `/start?s=${sid}`);
  const location = new URL(response.headers.get('Location')!);
  const cookie = response.headers.get('Set-Cookie')!.split(';')[0];
  return { sid, location, cookie };
}

const spotifyAnswers = (status: number) =>
  vi.fn(async () =>
    Response.json(
      { access_token: 'access', refresh_token: 'refresh', expires_in: 3600 },
      { status },
    ),
  );

afterEach(() => vi.unstubAllGlobals());

describe('auth worker', () => {
  it('confirmation page shows the code and rejects a malformed session', async () => {
    const { env } = makeEnv();
    const sid = await sha256Hex(PICKUP);
    const ok = await call(env, `/login?s=${sid}`);
    expect(await ok.text()).toContain(sid.slice(0, 6).toUpperCase());
    expect((await call(env, '/login?s=<script>')).status).toBe(400);
  });

  it('redirects to Spotify with a PKCE challenge matching the cookie verifier', async () => {
    const { env } = makeEnv();
    const { location, cookie } = await beginLogin(env);
    const login = JSON.parse(Buffer.from(cookie.split('=')[1], 'base64url').toString());
    const challenge = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(login.verifier),
    );
    expect(location.origin).toBe('https://accounts.spotify.com');
    expect(location.searchParams.get('redirect_uri')).toBe(`${ORIGIN}/callback`);
    expect(location.searchParams.get('code_challenge')).toBe(
      Buffer.from(challenge).toString('base64url'),
    );
    expect(location.searchParams.get('state')).toBe(login.state);
    expect(location.searchParams.get('show_dialog')).toBe('true');
  });

  it('hands the tokens to the TV exactly once', async () => {
    const { env } = makeEnv();
    const auth = { Authorization: `Bearer ${PICKUP}` };
    expect(await (await call(env, '/session', auth)).json()).toEqual({ status: 'pending' });

    const { location, cookie } = await beginLogin(env);
    vi.stubGlobal('fetch', spotifyAnswers(200));
    const state = location.searchParams.get('state');
    const done = await call(env, `/callback?code=c&state=${state}`, { Cookie: cookie });
    expect(done.status).toBe(200);
    expect(await done.text()).not.toContain('refresh');

    const ready = (await (await call(env, '/session', auth)).json()) as {
      status: string;
      tokens: { refreshToken: string; clientId: string };
    };
    expect(ready.status).toBe('ready');
    expect(ready.tokens).toMatchObject({ refreshToken: 'refresh', clientId: 'client-id' });
    expect(await (await call(env, '/session', auth)).json()).toEqual({ status: 'pending' });
  });

  it('knowing the session ID from the QR code is not enough to collect', async () => {
    const { env } = makeEnv();
    const sid = await sha256Hex(PICKUP);
    await env.SESSIONS.put(`session:${sid}`, '{}');
    const response = await call(env, '/session', { Authorization: `Bearer ${sid}` });
    expect(await response.json()).toEqual({ status: 'pending' });
    expect((await call(env, '/session')).status).toBe(401);
  });

  it('refuses a callback with a wrong state or without the cookie', async () => {
    const { env, data } = makeEnv();
    const { cookie } = await beginLogin(env);
    const exchange = spotifyAnswers(200);
    vi.stubGlobal('fetch', exchange);
    expect((await call(env, '/callback?code=c&state=other', { Cookie: cookie })).status).toBe(400);
    expect((await call(env, '/callback?code=c&state=other')).status).toBe(400);
    expect(exchange).not.toHaveBeenCalled();
    expect(data.size).toBe(0);
  });

  it('stores nothing when the user declines or Spotify rejects the code', async () => {
    const { env, data } = makeEnv();
    const { location, cookie } = await beginLogin(env);
    const state = location.searchParams.get('state');
    const declined = await call(env, `/callback?error=access_denied&state=${state}`, {
      Cookie: cookie,
    });
    expect(declined.status).toBe(400);
    vi.stubGlobal('fetch', spotifyAnswers(400));
    const rejected = await call(env, `/callback?code=c&state=${state}`, { Cookie: cookie });
    expect(rejected.status).toBe(400);
    expect(data.size).toBe(0);
  });
});

describe('folder link', () => {
  const submit = (env: Env, sid: string, link: string) =>
    worker.fetch(
      new Request(`${ORIGIN}/folder`, {
        method: 'POST',
        body: new URLSearchParams({ s: sid, link }),
      }),
      env,
    );
  const collect = async (env: Env) =>
    (await call(env, '/folder-session', { Authorization: `Bearer ${PICKUP}` })).json();

  it('předá ID složky z odkazu televizi, a to jen jednou', async () => {
    const { env } = makeEnv();
    const sid = await sha256Hex(PICKUP);
    expect(await (await call(env, `/folder?s=${sid}`)).text()).toContain(
      sid.slice(0, 6).toUpperCase(),
    );
    expect(await collect(env)).toEqual({ status: 'pending' });

    const link = 'https://drive.google.com/drive/folders/1AbCdEfGhIj_-klm?usp=sharing';
    expect((await submit(env, sid, link)).status).toBe(200);
    expect(await collect(env)).toEqual({ status: 'ready', folderId: '1AbCdEfGhIj_-klm' });
    expect(await collect(env)).toEqual({ status: 'pending' });
  });

  it('odmítne nesmysl a neplatný odkaz a neopíše je zpět', async () => {
    const { env, data } = makeEnv();
    const sid = await sha256Hex(PICKUP);
    const bad = await submit(env, sid, '<script>x</script>');
    expect(bad.status).toBe(400);
    expect(await bad.text()).not.toContain('<script>');
    expect((await submit(env, 'abc', '1AbCdEfGhIj_-klm')).status).toBe(400);
    expect(data.size).toBe(0);
  });
});
