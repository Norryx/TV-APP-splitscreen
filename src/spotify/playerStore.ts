import { create } from 'zustand';

import type { ApiError, Playback, SpotifyClient } from './client';

export interface PlayerState {
  /** Undefined until the first answer, null when no device is active. */
  playback: Playback | null | undefined;
  /** True from a skip until Spotify reports another item. */
  skipping: boolean;
  problem: string | null;
  start: () => void;
  stop: () => void;
  reset: () => void;
  toggle: () => Promise<void>;
  play: () => Promise<void>;
  pause: () => Promise<void>;
  next: () => Promise<void>;
  previous: () => Promise<void>;
  seekBy: (deltaMs: number) => Promise<void>;
}

// Spotify does not publish its quota, so only a playing track is polled every second.
export const POLL_MS = { playing: 1000, paused: 2000, idle: 3000 };
const AFTER_COMMAND_MS = 300;
/** A refused account is asked less often; Spotify may still be updating its status. */
export const REFUSED_RETRY_MS = 15_000;
/** A failed command stays explained this long, even while polls succeed. */
const NOTICE_MS = 8000;
/** How long Spotify may keep reporting the state from before a command. */
export const SETTLE_MS = 1500;

export function createPlayerStore(client: SpotifyClient, onUnauthorized: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false;
  // Bumped by start and stop, so answers from an earlier run are dropped.
  let run = 0;
  // Bumped around commands: a poll overlapping one may hold the old state.
  let commands = 0;
  let blockedUntil = 0;
  let noticeUntil = 0;
  let expected: { isPlaying: boolean; until: number } | null = null;
  let skip: { from: string | null; until: number } | null = null;
  let seek: {
    itemId: string | null;
    from: number;
    position: number;
    at: number;
    until: number;
  } | null = null;
  let seeking = false;
  /** When the shown progress was true, to estimate the position between polls. */
  let progressAt = 0;

  /** Where a track that was at `progressMs` at time `at` is now. */
  const advanced = (progressMs: number, at: number, playback: Playback) =>
    playback.isPlaying ? Math.min(progressMs + Date.now() - at, playback.durationMs) : progressMs;

  return create<PlayerState>()((set, get) => {
    const schedule = (delay: number) => {
      clearTimeout(timer);
      if (running) {
        timer = setTimeout(poll, Math.max(delay, blockedUntil - Date.now()));
      }
    };

    const interval = () => {
      const { playback } = get();
      if (!playback) {
        return POLL_MS.idle;
      }
      return playback.isPlaying ? POLL_MS.playing : POLL_MS.paused;
    };

    const refused = (problem: string, fromCommand: boolean) => {
      // A refused command must not freeze the panel: reading may still work.
      if (fromCommand) {
        noticeUntil = Date.now() + NOTICE_MS;
      } else {
        blockedUntil = Date.now() + REFUSED_RETRY_MS;
      }
      set({ problem });
    };

    const fail = (error: ApiError, fromCommand = false) => {
      switch (error.kind) {
        case 'noDevice':
          set({ playback: null, problem: null });
          break;
        case 'restricted':
          // For example pausing what is already paused; the next poll corrects the panel.
          break;
        case 'premium':
          refused('Ovládání vyžaduje Spotify Premium u přihlášeného účtu.', fromCommand);
          break;
        case 'ownerPremium':
          refused('Spotify vyžaduje Premium u účtu, který vlastní aplikaci.', fromCommand);
          break;
        case 'forbidden':
          refused('Spotify odmítá přístup. Přidej účet do User Management.', fromCommand);
          break;
        case 'unauthorized':
          onUnauthorized();
          break;
        case 'rateLimited':
          blockedUntil = Date.now() + error.retryAfterMs;
          set({ problem: 'Spotify omezuje požadavky, chvíli počkám.' });
          break;
        case 'quota':
          blockedUntil = Date.now() + error.retryAfterMs;
          set({ problem: 'Limit Spotify API je vyčerpaný.' });
          break;
        default:
          set({ problem: 'Spotify není dostupné.' });
      }
    };

    const apply = (fresh: Playback | null) => {
      if (skip) {
        if (fresh && fresh.itemId === skip.from && Date.now() < skip.until) {
          return;
        }
        skip = null;
      }
      let playback = fresh;
      if (
        expected &&
        fresh &&
        fresh.isPlaying !== expected.isPlaying &&
        Date.now() < expected.until
      ) {
        playback = { ...fresh, isPlaying: expected.isPlaying };
      } else {
        expected = null;
      }
      // Right after a seek Spotify may still report the position from before it.
      if (seek && playback && playback.itemId === seek.itemId && Date.now() < seek.until) {
        // Stale means still on the old side of the jump, whichever way it went.
        const stale =
          seek.position > seek.from
            ? playback.progressMs < seek.position
            : playback.progressMs > (seek.from + seek.position) / 2;
        if (stale) {
          playback = { ...playback, progressMs: advanced(seek.position, seek.at, playback) };
        } else {
          seek = null;
        }
      } else {
        seek = null;
      }
      progressAt = Date.now();
      set({ playback, skipping: false });
      if (Date.now() >= noticeUntil) {
        set({ problem: null });
      }
    };

    async function poll() {
      const currentRun = run;
      const commandsBefore = commands;
      const result = await client.getPlayback();
      if (currentRun !== run) {
        return;
      }
      if (commandsBefore === commands) {
        if (result.ok) {
          apply(result.value);
        } else {
          fail(result.error);
        }
      }
      schedule(interval());
    }

    const send = async (
      command: () => ReturnType<SpotifyClient['send']>,
      optimistic: (playback: Playback) => Playback,
    ) => {
      if (Date.now() < blockedUntil) {
        return;
      }
      const currentRun = run;
      const before = get().playback;
      commands++;
      if (before) {
        set({ playback: optimistic(before) });
      }
      const result = await command();
      commands++;
      if (currentRun !== run) {
        return;
      }
      if (!result.ok) {
        expected = null;
        skip = null;
        seek = null;
        set({ playback: before, skipping: false });
        fail(result.error, true);
      }
      schedule(AFTER_COMMAND_MS);
    };

    const setPlaying = async (isPlaying: boolean) => {
      expected = { isPlaying, until: Date.now() + SETTLE_MS };
      await send(
        () => client.send(isPlaying ? 'play' : 'pause'),
        (playback) => ({ ...playback, isPlaying }),
      );
    };

    const skipTo = async (command: 'next' | 'previous') => {
      const { playback } = get();
      if (playback && Date.now() >= blockedUntil) {
        skip = { from: playback.itemId, until: Date.now() + SETTLE_MS };
        set({ skipping: true });
      }
      seek = null;
      await send(
        () => client.send(command),
        (current) => ({ ...current, progressMs: 0 }),
      );
    };

    const seekBy = async (deltaMs: number) => {
      const { playback } = get();
      // Seeks are not guaranteed to arrive in order, so only one is under way.
      if (!running || !playback || skip || seeking || Date.now() < blockedUntil) {
        return;
      }
      const from = advanced(playback.progressMs, progressAt, playback);
      // Seeking past the end would start the next track.
      const position = Math.max(0, Math.min(from + deltaMs, playback.durationMs - 1000));
      // Nothing to do at either end of the track.
      if (deltaMs > 0 ? position <= from : position >= from) {
        return;
      }
      seek = {
        itemId: playback.itemId,
        from,
        position,
        at: Date.now(),
        until: Date.now() + SETTLE_MS,
      };
      progressAt = Date.now();
      seeking = true;
      await send(
        () => client.seek(position),
        (current) => ({ ...current, progressMs: position }),
      );
      seeking = false;
    };

    const halt = () => {
      running = false;
      run++;
      clearTimeout(timer);
      expected = null;
      skip = null;
      seek = null;
    };

    return {
      playback: undefined,
      skipping: false,
      problem: null,

      start: () => {
        if (running) {
          return;
        }
        running = true;
        run++;
        schedule(0);
      },
      stop: () => {
        halt();
        set({ skipping: false });
      },
      reset: () => {
        halt();
        blockedUntil = 0;
        noticeUntil = 0;
        set({ playback: undefined, skipping: false, problem: null });
      },

      toggle: () => setPlaying(!get().playback?.isPlaying),
      play: () => setPlaying(true),
      pause: () => setPlaying(false),
      next: () => skipTo('next'),
      previous: () => skipTo('previous'),
      seekBy,
    };
  });
}
