import { create } from 'zustand';

import { isTokens, refreshTokens, type Tokens } from './tokens';

export interface AuthDeps {
  workerUrl: string | undefined;
  storage: {
    load(): Promise<string | null>;
    save(value: string): Promise<void>;
    clear(): Promise<void>;
  };
  /** 32 random bytes as hex. */
  randomHex(): string;
  sha256Hex(value: string): Promise<string>;
  fetch: typeof fetch;
  now(): number;
  sleep(ms: number): Promise<void>;
}

export type Login =
  | { step: 'preparing' }
  | { step: 'waiting'; url: string; code: string }
  | { step: 'expired' }
  | { step: 'unconfigured' };

export interface AuthState {
  status: 'loading' | 'loggedOut' | 'loggedIn';
  /** Not null while the login screen is open. */
  login: Login | null;
  problem: string | null;
  start: () => Promise<void>;
  openLogin: () => Promise<void>;
  closeLogin: () => void;
  logout: () => Promise<void>;
  /** A usable access token, or null. Pass true after the API answered 401. */
  getAccessToken: (forceRefresh?: boolean) => Promise<string | null>;
}

const POLL_MS = 3000;
const LOGIN_TIMEOUT_MS = 10 * 60 * 1000;
const EXPIRY_MARGIN_MS = 60 * 1000;

export function createAuthStore(deps: AuthDeps) {
  let tokens: Tokens | null = null;
  let refreshing: Promise<string | null> | null = null;
  // Bumped whenever the login screen opens or closes, so an old poll loop stops.
  let loginRun = 0;

  return create<AuthState>()((set, get) => {
    const persist = async (next: Tokens) => {
      tokens = next;
      try {
        await deps.storage.save(JSON.stringify(next));
      } catch {
        console.log('Saving Spotify tokens failed; they last until the app restarts.');
      }
    };

    const forget = async () => {
      tokens = null;
      set({ status: 'loggedOut' });
      await deps.storage.clear().catch(() => {});
    };

    const refresh = async (current: Tokens, forced: boolean) => {
      const result = await refreshTokens(current, deps.fetch, deps.now);
      // A logout or a new login happened while waiting.
      if (tokens !== current) {
        return tokens?.accessToken ?? null;
      }
      switch (result.kind) {
        case 'ok':
          set({ problem: null });
          await persist(result.tokens);
          return result.tokens.accessToken;
        case 'loginRequired':
          await forget();
          return null;
        case 'config':
          set({ problem: 'Spotify odmítá aplikaci. Zkontroluj Client ID ve Workeru.' });
          return null;
        case 'temporary':
          return !forced && current.expiresAt > deps.now() ? current.accessToken : null;
      }
    };

    const poll = async (run: number, pickup: string) => {
      const deadline = deps.now() + LOGIN_TIMEOUT_MS;
      while (run === loginRun && deps.now() < deadline) {
        await deps.sleep(POLL_MS);
        if (run !== loginRun) {
          return;
        }
        try {
          const response = await deps.fetch(`${deps.workerUrl}/session`, {
            headers: { Authorization: `Bearer ${pickup}` },
          });
          const body = await response.json();
          if (run === loginRun && body.status === 'ready' && isTokens(body.tokens)) {
            loginRun++;
            await persist(body.tokens);
            set({ status: 'loggedIn', login: null, problem: null });
            return;
          }
        } catch {
          // The network or the Worker may be briefly unreachable; keep asking.
        }
      }
      if (run === loginRun) {
        set({ login: { step: 'expired' } });
      }
    };

    return {
      status: 'loading',
      login: null,
      problem: null,

      start: async () => {
        try {
          const stored = JSON.parse((await deps.storage.load()) ?? 'null');
          tokens = isTokens(stored) ? stored : null;
        } catch {
          tokens = null;
        }
        set({ status: tokens ? 'loggedIn' : 'loggedOut' });
        await get().getAccessToken();
      },

      openLogin: async () => {
        const run = ++loginRun;
        if (!deps.workerUrl) {
          set({ login: { step: 'unconfigured' } });
          return;
        }
        set({ login: { step: 'preparing' } });
        const pickup = deps.randomHex();
        const sid = await deps.sha256Hex(pickup);
        if (run !== loginRun) {
          return;
        }
        set({
          login: {
            step: 'waiting',
            url: `${deps.workerUrl}/login?s=${sid}`,
            code: sid.slice(0, 6).toUpperCase(),
          },
        });
        await poll(run, pickup);
      },

      closeLogin: () => {
        loginRun++;
        set({ login: null });
      },

      logout: async () => {
        get().closeLogin();
        await forget();
      },

      getAccessToken: async (forceRefresh = false) => {
        const current = tokens;
        if (!current) {
          return null;
        }
        if (!forceRefresh && current.expiresAt - deps.now() > EXPIRY_MARGIN_MS) {
          return current.accessToken;
        }
        // One refresh at a time: a rotated refresh token must not be sent twice.
        refreshing ??= refresh(current, forceRefresh).finally(() => {
          refreshing = null;
        });
        return refreshing;
      },
    };
  });
}
