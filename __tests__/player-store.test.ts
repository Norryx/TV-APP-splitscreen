import type { Playback, Result, SpotifyClient } from '../src/spotify/client';
import {
  createPlayerStore,
  POLL_MS,
  REFUSED_RETRY_MS,
  SETTLE_MS,
} from '../src/spotify/playerStore';

const playing: Playback = {
  itemId: 'a',
  title: 'A',
  artist: 'X',
  coverUrl: null,
  durationMs: 10_000,
  progressMs: 500,
  isPlaying: true,
  deviceName: 'TV',
};
const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const tick = (ms = 0) => jest.advanceTimersByTimeAsync(ms);

function setup() {
  let current: Playback | null = playing;
  const getPlayback = jest.fn(async (): Promise<Result<Playback | null>> => ok(current));
  const send = jest.fn(async (): Promise<Result<null>> => ok(null));
  const seek = jest.fn(async (_positionMs: number): Promise<Result<null>> => ok(null));
  const onUnauthorized = jest.fn();
  const client = { getPlayback, send, seek } as unknown as SpotifyClient;
  const store = createPlayerStore(client, onUnauthorized);
  return {
    store,
    getPlayback,
    send,
    seek,
    onUnauthorized,
    set: (next: Playback | null) => (current = next),
  };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('player store', () => {
  it('při přehrávání se ptá každou sekundu, po pauze pomaleji a po stop vůbec', async () => {
    const { store, getPlayback, set } = setup();
    store.getState().start();
    store.getState().start();
    await tick();
    expect(getPlayback).toHaveBeenCalledTimes(1);
    await tick(POLL_MS.playing);
    expect(getPlayback).toHaveBeenCalledTimes(2);

    set({ ...playing, isPlaying: false });
    await tick(POLL_MS.playing);
    await tick(POLL_MS.playing);
    expect(getPlayback).toHaveBeenCalledTimes(3);

    store.getState().stop();
    await tick(10 * POLL_MS.idle);
    expect(getPlayback).toHaveBeenCalledTimes(3);
  });

  it('pauza se ukáže hned a starý stav ze Spotify ji nepřebije', async () => {
    const { store, send } = setup();
    store.getState().start();
    await tick();
    void store.getState().toggle();
    expect(store.getState().playback?.isPlaying).toBe(false);
    expect(send).toHaveBeenCalledWith('pause');
    await tick(POLL_MS.playing);
    expect(store.getState().playback?.isPlaying).toBe(false);
    // Spotify still says "playing" after the settle time: believe it.
    await tick(SETTLE_MS + POLL_MS.paused);
    expect(store.getState().playback?.isPlaying).toBe(true);
  });

  it('dotaz rozjetý před příkazem se zahodí', async () => {
    const { store, getPlayback } = setup();
    store.getState().start();
    await tick();
    let answer!: (result: Result<Playback | null>) => void;
    getPlayback.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    await tick(POLL_MS.playing);
    await store.getState().pause();
    answer(ok(null));
    await tick();
    expect(store.getState().playback?.isPlaying).toBe(false);
  });

  it('po přeskočení čeká na novou skladbu', async () => {
    const { store, set } = setup();
    store.getState().start();
    await tick();
    await store.getState().next();
    await tick(400);
    expect(store.getState().skipping).toBe(true);
    set({ ...playing, itemId: 'b', title: 'B' });
    await tick(POLL_MS.playing);
    expect(store.getState().skipping).toBe(false);
    expect(store.getState().playback?.title).toBe('B');
  });

  it('neúspěšný příkaz vrátí stav a bez zařízení to řekne', async () => {
    const { store, send } = setup();
    store.getState().start();
    await tick();
    send.mockResolvedValueOnce({ ok: false, error: { kind: 'offline' } });
    await store.getState().pause();
    expect(store.getState().playback?.isPlaying).toBe(true);
    expect(store.getState().problem).toBe('Spotify není dostupné.');

    send.mockResolvedValueOnce({ ok: false, error: { kind: 'noDevice' } });
    await store.getState().next();
    expect(store.getState().playback).toBeNull();
  });

  it('po 429 mlčí po dobu Retry-After', async () => {
    const { store, getPlayback, send } = setup();
    getPlayback.mockResolvedValueOnce({
      ok: false,
      error: { kind: 'rateLimited', retryAfterMs: 30_000 },
    });
    store.getState().start();
    await tick();
    await store.getState().next();
    await tick(29_000);
    expect(send).not.toHaveBeenCalled();
    expect(getPlayback).toHaveBeenCalledTimes(1);
    await tick(1000);
    expect(getPlayback).toHaveBeenCalledTimes(2);
    expect(store.getState().problem).toBeNull();
  });

  it('odmítnutý příkaz nezastaví obnovování a hláška chvíli zůstane', async () => {
    const { store, getPlayback, send } = setup();
    store.getState().start();
    await tick();
    send.mockResolvedValueOnce({ ok: false, error: { kind: 'premium' } });
    await store.getState().pause();
    await tick(2000);
    expect(getPlayback.mock.calls.length).toBeGreaterThan(1);
    expect(store.getState().problem).toContain('Premium');
    await tick(10_000);
    expect(store.getState().problem).toBeNull();
  });

  it('bez Premium to řekne a ptá se méně často', async () => {
    const { store, getPlayback } = setup();
    getPlayback.mockResolvedValue({ ok: false, error: { kind: 'premium' } });
    store.getState().start();
    await tick();
    expect(store.getState().problem).toContain('Premium');
    await tick(REFUSED_RETRY_MS - 1000);
    expect(getPlayback).toHaveBeenCalledTimes(1);
    await tick(1000);
    expect(getPlayback).toHaveBeenCalledTimes(2);
  });

  it('odmítnutý token po obnově odhlásí', async () => {
    const { store, getPlayback, onUnauthorized } = setup();
    getPlayback.mockResolvedValueOnce({ ok: false, error: { kind: 'unauthorized' } });
    store.getState().start();
    await tick();
    expect(onUnauthorized).toHaveBeenCalled();
  });

  it('posun jde dopředu od odhadované pozice a stará odpověď ho nevrátí', async () => {
    const { store, seek, set } = setup();
    set({ ...playing, durationMs: 100_000 });
    store.getState().start();
    await tick();
    await tick(400);
    await store.getState().seekBy(10_000);
    expect(seek).toHaveBeenLastCalledWith(10_900);
    await tick(400);
    expect(store.getState().playback?.progressMs).toBeGreaterThanOrEqual(10_900);
    await store.getState().seekBy(10_000);
    expect(seek.mock.calls[1][0]).toBeGreaterThanOrEqual(21_300);
  });

  it('posun nepřeskočí přes konec skladby', async () => {
    const { store, seek } = setup();
    store.getState().start();
    await tick();
    await store.getState().seekBy(60_000);
    expect(seek).toHaveBeenLastCalledWith(9_000);
    await store.getState().seekBy(60_000);
    expect(seek).toHaveBeenCalledTimes(1);
  });

  it('posun zpět skončí na začátku a stará odpověď ho nevrátí', async () => {
    const { store, seek, set } = setup();
    set({ ...playing, durationMs: 100_000, progressMs: 30_000, isPlaying: false });
    store.getState().start();
    await tick();
    await store.getState().seekBy(-10_000);
    expect(seek).toHaveBeenLastCalledWith(20_000);
    await tick(400);
    expect(store.getState().playback?.progressMs).toBe(20_000);
    await store.getState().seekBy(-60_000);
    expect(seek).toHaveBeenLastCalledWith(0);
    await store.getState().seekBy(-10_000);
    expect(seek).toHaveBeenCalledTimes(2);
  });

  it('po odhlášení pozdní odpověď nevrátí starou skladbu', async () => {
    const { store, getPlayback } = setup();
    let answer: (result: Result<Playback | null>) => void = () => {};
    getPlayback.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    store.getState().start();
    await tick();
    store.getState().reset();
    answer(ok(playing));
    await tick(POLL_MS.idle);
    expect(store.getState().playback).toBeUndefined();
    expect(getPlayback).toHaveBeenCalledTimes(1);
  });
});
