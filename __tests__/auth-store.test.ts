import { createAuthStore, type AuthDeps } from '../src/spotify/authStore';
import type { Tokens } from '../src/spotify/tokens';

const NOW = 1_000_000;
const fresh: Tokens = {
  accessToken: 'a1',
  refreshToken: 'r1',
  expiresAt: NOW + 3_600_000,
  clientId: 'cid',
};
const expired: Tokens = { ...fresh, expiresAt: NOW - 1 };

const answer = (body: unknown, ok = true) =>
  ({ ok, json: async () => body }) as unknown as Response;

function setup(stored: Tokens | null, fetchFn: jest.Mock = jest.fn(), workerUrl = 'https://w') {
  let value: string | null = stored ? JSON.stringify(stored) : null;
  let time = NOW;
  const deps: AuthDeps = {
    workerUrl,
    storage: {
      load: async () => value,
      save: async (next) => void (value = next),
      clear: async () => void (value = null),
    },
    randomHex: () => 'pickup',
    sha256Hex: async () => 'abcdef0123',
    fetch: fetchFn as unknown as typeof fetch,
    now: () => time,
    sleep: async (ms) => void (time += ms),
  };
  return {
    store: createAuthStore(deps),
    saved: () => (value ? (JSON.parse(value) as Tokens) : null),
    fetchFn,
  };
}

describe('auth store', () => {
  it('po restartu zůstane přihlášený a platný token neobnovuje', async () => {
    const { store, fetchFn } = setup(fresh);
    await store.getState().start();
    expect(store.getState().status).toBe('loggedIn');
    expect(await store.getState().getAccessToken()).toBe('a1');
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('obnoví prošlý token a uloží nový refresh token', async () => {
    const fetchFn = jest.fn(async () =>
      answer({ access_token: 'a2', refresh_token: 'r2', expires_in: 3600 }),
    );
    const { store, saved } = setup(expired, fetchFn);
    await store.getState().start();
    expect(saved()).toMatchObject({ accessToken: 'a2', refreshToken: 'r2' });
  });

  it('bez nového refresh tokenu si nechá starý a souběžné obnovy sloučí', async () => {
    const fetchFn = jest.fn(async () => answer({ access_token: 'a2', expires_in: 3600 }));
    const { store, saved } = setup(fresh, fetchFn);
    await store.getState().start();
    const { getAccessToken } = store.getState();
    expect(await Promise.all([getAccessToken(true), getAccessToken(true)])).toEqual(['a2', 'a2']);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(saved()?.refreshToken).toBe('r1');
  });

  it('invalid_grant odhlásí', async () => {
    const fetchFn = jest.fn(async () => answer({ error: 'invalid_grant' }, false));
    const { store, saved } = setup(expired, fetchFn);
    await store.getState().start();
    expect(store.getState().status).toBe('loggedOut');
    expect(saved()).toBeNull();
  });

  it('invalid_client tokeny nechá a ohlásí chybu nastavení', async () => {
    const fetchFn = jest.fn(async () => answer({ error: 'invalid_client' }, false));
    const { store, saved } = setup(expired, fetchFn);
    await store.getState().start();
    expect(store.getState().status).toBe('loggedIn');
    expect(store.getState().problem).toContain('Client ID');
    expect(saved()).not.toBeNull();
  });

  it('výpadek sítě neodhlásí', async () => {
    const fetchFn = jest.fn(async () => {
      throw new Error('offline');
    });
    const { store, saved } = setup(expired, fetchFn);
    await store.getState().start();
    expect(await store.getState().getAccessToken()).toBeNull();
    expect(store.getState().status).toBe('loggedIn');
    expect(saved()).not.toBeNull();
  });

  it('přihlášení: ukáže kód, počká na Worker a uloží tokeny', async () => {
    const fetchFn = jest
      .fn()
      .mockResolvedValueOnce(answer({ status: 'pending' }))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(answer({ status: 'ready', tokens: fresh }));
    const { store, saved } = setup(null, fetchFn);
    await store.getState().start();
    const done = store.getState().openLogin();
    await Promise.resolve();
    await Promise.resolve();
    expect(store.getState().login).toEqual({
      step: 'waiting',
      url: 'https://w/login?s=abcdef0123',
      code: 'ABCDEF',
    });
    await done;
    expect(store.getState().status).toBe('loggedIn');
    expect(store.getState().login).toBeNull();
    expect(saved()).toEqual(fresh);
    expect(fetchFn).toHaveBeenLastCalledWith('https://w/session', {
      headers: { Authorization: 'Bearer pickup' },
    });
  });

  it('po deseti minutách kód vyprší a zavření obrazovky dotazování zastaví', async () => {
    const fetchFn = jest.fn(async () => answer({ status: 'pending' }));
    const { store } = setup(null, fetchFn);
    await store.getState().openLogin();
    expect(store.getState().login).toEqual({ step: 'expired' });

    fetchFn.mockClear();
    const done = store.getState().openLogin();
    store.getState().closeLogin();
    await done;
    expect(store.getState().login).toBeNull();
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('bez adresy Workeru to řekne', async () => {
    const { store } = setup(null, jest.fn(), '');
    await store.getState().openLogin();
    expect(store.getState().login).toEqual({ step: 'unconfigured' });
  });
});
