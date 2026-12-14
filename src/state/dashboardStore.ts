import { create } from 'zustand';

import { useDeckStore } from '../decks/useDeckStore';
import type { RemoteAction } from '../input/remoteKeys';
import { useAuthStore } from '../spotify/useAuthStore';
import { usePlayerStore } from '../spotify/usePlayerStore';

interface DashboardState {
  menuOpen: boolean;
  menuIndex: number;
  handleAction: (action: RemoteAction) => void;
  closeMenu: () => void;
}

export const SEEK_STEP_MS = 10_000;
export const SEEK_REPEAT_MS = 700;
/** Stops the repeating even if the release of the key never arrives. */
const SEEK_MAX_STEPS = 30;

const wrap = (value: number, length: number) => (value + length) % length;

/** How far each key moves the selection in the menu. */
const MENU_STEPS: Partial<Record<RemoteAction, number>> = {
  up: -1,
  upHoldEnd: -1,
  previousTrack: -1,
  down: 1,
  downHoldEnd: 1,
  nextTrack: 1,
};

/** The deck menu lists the decks followed by these rows. */
export const MENU_EXTRA_ROWS = ['refresh', 'autoAdvance', 'spotify'] as const;

export const useDashboardStore = create<DashboardState>()((set, get) => {
  const handleMenuAction = (action: RemoteAction) => {
    const { decks, openDeck, refresh, cycleAutoAdvance } = useDeckStore.getState();
    const rows = decks.length + MENU_EXTRA_ROWS.length;
    // The list can shrink while the menu is open.
    const index = Math.min(get().menuIndex, rows - 1);

    const step = MENU_STEPS[action];
    if (step) {
      set({ menuIndex: wrap(index + step, rows) });
    } else if (action === 'select') {
      if (index < decks.length) {
        set({ menuOpen: false });
        void openDeck(decks[index].id);
      } else if (MENU_EXTRA_ROWS[index - decks.length] === 'refresh') {
        void refresh();
      } else if (MENU_EXTRA_ROWS[index - decks.length] === 'autoAdvance') {
        cycleAutoAdvance();
      } else {
        const auth = useAuthStore.getState();
        set({ menuOpen: false });
        void (auth.status === 'loggedIn' ? auth.logout() : auth.openLogin());
      }
    }
  };

  let seekTimer: ReturnType<typeof setInterval> | undefined;

  const stopSeeking = () => {
    clearInterval(seekTimer);
    seekTimer = undefined;
  };

  const startSeeking = (deltaMs: number) => {
    stopSeeking();
    let steps = 0;
    const step = () => {
      void usePlayerStore.getState().seekBy(deltaMs);
      if (++steps >= SEEK_MAX_STEPS) {
        stopSeeking();
      }
    };
    seekTimer = setInterval(step, SEEK_REPEAT_MS);
    step();
  };

  return {
    menuOpen: false,
    menuIndex: 0,
    handleAction: (action) => {
      // Any other key, or releasing the held one, ends the seeking.
      stopSeeking();
      const { menuOpen } = get();
      const auth = useAuthStore.getState();
      if (auth.login) {
        if (action === 'openSettings') {
          auth.closeLogin();
        } else if (action === 'select' && auth.login.step === 'expired') {
          void auth.openLogin();
        }
        return;
      }
      if (menuOpen) {
        handleMenuAction(action);
        return;
      }
      if (action === 'select' && auth.status === 'loggedOut') {
        void auth.openLogin();
        return;
      }
      const loggedIn = auth.status === 'loggedIn';
      const player = usePlayerStore.getState();
      switch (action) {
        case 'previousSlide':
          useDeckStore.getState().stepPage(-1);
          break;
        case 'nextSlide':
          useDeckStore.getState().stepPage(1);
          break;
        case 'down':
        case 'previousTrack':
          if (loggedIn) void player.previous();
          break;
        case 'up':
        case 'nextTrack':
          if (loggedIn) void player.next();
          break;
        case 'upHoldStart':
          if (loggedIn) startSeeking(SEEK_STEP_MS);
          break;
        case 'downHoldStart':
          if (loggedIn) startSeeking(-SEEK_STEP_MS);
          break;
        case 'select':
        case 'togglePlayback':
          if (loggedIn) void player.toggle();
          break;
        case 'play':
          if (loggedIn) void player.play();
          break;
        case 'pause':
          if (loggedIn) void player.pause();
          break;
        case 'openSettings': {
          const { decks, current } = useDeckStore.getState();
          const index = decks.findIndex((deck) => deck.id === current?.id);
          set({ menuOpen: true, menuIndex: Math.max(index, 0) });
          break;
        }
      }
    },
    closeMenu: () => set({ menuOpen: false }),
  };
});
