import { page } from './pages';

export interface Env {
  SESSIONS: {
    get(key: string, options?: { cacheTtl?: number }): Promise<string | null>;
    put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
    delete(key: string): Promise<void>;
  };
  SPOTIFY_CLIENT_ID: string;
}

const SCOPES = 'user-read-playback-state user-modify-playback-state user-read-currently-playing';
const AUTHORIZE_URL = 'https://accounts.spotify.com/authorize';
const TOKEN_URL = 'https://accounts.spotify.com/api/token';
const COOKIE = 'tvd_auth';
/** How long the phone has to finish the Spotify login. */
const LOGIN_SECONDS = 600;
/** How long finished tokens wait for the TV to collect them. */
const TOKEN_SECONDS = 300;
const HEX_64 = /^[0-9a-f]{64}$/;

const encoder = new TextEncoder();

function base64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

const randomString = () => base64url(crypto.getRandomValues(new Uint8Array(48)));

async function sha256(value: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
}

const hex = (bytes: Uint8Array) =>
  [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');

interface LoginState {
  sid: string;
  state: string;
  verifier: string;
}

const cookie = (value: string, maxAge: number) =>
  `${COOKIE}=${value}; Path=/callback; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;

function readLoginState(request: Request): LoginState | null {
  const match = request.headers
    .get('Cookie')
    ?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([A-Za-z0-9_-]+)`));
  if (!match) {
    return null;
  }
  try {
    const value = JSON.parse(atob(match[1].replace(/-/g, '+').replace(/_/g, '/')));
    return HEX_64.test(value.sid) && value.state && value.verifier ? value : null;
  } catch {
    return null;
  }
}

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

const failed = (reason: string) =>
  page('Přihlášení se nezdařilo', `<p>${reason}</p><p class="muted">Zkus to znovu z TV.</p>`, 400);

/** The page the QR code opens. The code guards against logging in somebody else's TV. */
function confirmPage(sid: string): Response {
  return page(
    'TV Dashboard',
    `<p>Na televizi musí být stejný kód:</p>` +
      `<div class="code">${sid.slice(0, 6).toUpperCase()}</div>` +
      `<a href="/start?s=${sid}">Přihlásit ke Spotify</a>` +
      `<p class="muted">Pokud tento kód na své televizi nevidíš, stránku zavři.</p>`,
  );
}

async function start(sid: string, redirectUri: string, env: Env): Promise<Response> {
  const state = randomString();
  const verifier = randomString();
  const params = new URLSearchParams({
    client_id: env.SPOTIFY_CLIENT_ID,
    response_type: 'code',
    redirect_uri: redirectUri,
    scope: SCOPES,
    state,
    // Without this the phone's browser reuses its Spotify session without asking,
    // so there would be no way to pick another account after logging out.
    show_dialog: 'true',
    code_challenge_method: 'S256',
    code_challenge: base64url(await sha256(verifier)),
  });
  const login: LoginState = { sid, state, verifier };
  return new Response(null, {
    status: 302,
    headers: {
      Location: `${AUTHORIZE_URL}?${params}`,
      'Set-Cookie': cookie(base64url(encoder.encode(JSON.stringify(login))), LOGIN_SECONDS),
      'Cache-Control': 'no-store',
    },
  });
}

async function callback(request: Request, url: URL, env: Env): Promise<Response> {
  const login = readLoginState(request);
  if (!login || url.searchParams.get('state') !== login.state) {
    return failed('Platnost přihlášení vypršela nebo odkaz nesedí.');
  }
  const code = url.searchParams.get('code');
  if (!code) {
    return failed('Spotify přístup nepovolilo.');
  }

  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: `${url.origin}/callback`,
      client_id: env.SPOTIFY_CLIENT_ID,
      code_verifier: login.verifier,
    }).toString(),
  });
  if (!response.ok) {
    // Status only: the body of a token response must never reach the logs.
    console.log(`Token exchange failed with status ${response.status}`);
    return failed('Spotify odmítlo dokončit přihlášení.');
  }
  const token = (await response.json()) as {
    access_token: string;
    refresh_token: string;
    expires_in: number;
  };

  await env.SESSIONS.put(
    `session:${login.sid}`,
    JSON.stringify({
      accessToken: token.access_token,
      refreshToken: token.refresh_token,
      expiresAt: Date.now() + token.expires_in * 1000,
      clientId: env.SPOTIFY_CLIENT_ID,
    }),
    { expirationTtl: TOKEN_SECONDS },
  );

  const done = page('Hotovo', '<p>Jsi přihlášený. Vrať se k televizi.</p>');
  done.headers.set('Set-Cookie', cookie('', 0));
  return done;
}

/** The TV proves it created the session by sending the value the session ID is a hash of. */
async function collect(request: Request, env: Env): Promise<Response> {
  const pickup = request.headers.get('Authorization')?.match(/^Bearer ([0-9a-f]{64})$/)?.[1];
  if (!pickup) {
    return json({ error: 'unauthorized' }, 401);
  }
  const key = `session:${hex(await sha256(pickup))}`;
  const stored = await env.SESSIONS.get(key, { cacheTtl: 30 });
  if (!stored) {
    return json({ status: 'pending' });
  }
  await env.SESSIONS.delete(key);
  return json({ status: 'ready', tokens: JSON.parse(stored) });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (request.method !== 'GET') {
      return json({ error: 'method not allowed' }, 405);
    }
    if (!env.SPOTIFY_CLIENT_ID) {
      return page('Worker není nastavený', '<p>Chybí SPOTIFY_CLIENT_ID.</p>', 500);
    }

    if (url.pathname === '/session') {
      return collect(request, env);
    }
    if (url.pathname === '/callback') {
      return callback(request, url, env);
    }
    if (url.pathname === '/login' || url.pathname === '/start') {
      const sid = url.searchParams.get('s') ?? '';
      if (!HEX_64.test(sid)) {
        return failed('Neplatný odkaz.');
      }
      return url.pathname === '/login'
        ? confirmPage(sid)
        : start(sid, `${url.origin}/callback`, env);
    }
    return json({ error: 'not found' }, 404);
  },
};
