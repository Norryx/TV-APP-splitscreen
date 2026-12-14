import { create } from 'zustand';

import { useDeckStore } from '../decks/useDeckStore';
import { parseFolderId } from '../drive/driveClient';
import { useFolderPickupStore } from '../drive/useFolderPickupStore';
import type { RemoteAction } from '../input/remoteKeys';
import { useAuthStore } from '../spotify/useAuthStore';
import { usePlayerStore } from '../spotify/usePlayerStore';
import { menuRows, PARENT, type MenuView } from './menu';

interface DashboardState {
  menuOpen: boolean;
  menuView: MenuView;
  menuIndex: number;
  /** Why the typed folder was not accepted. */
  folderProblem: string | null;
  submitFolder: (text: string) => void;
  handleAction: (action: RemoteAction) => void;
  closeMenu: () => void;
  /** Short Back: one level up, then out of the menu. */
  menuBack: () => void;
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

export const useDashboardStore = create<DashboardState>()((set, get) => {
  const handleMenuAction = (action: RemoteAction) => {
    const view = get().menuView;
    const rows = menuRows(view, () => {
      // The user may have left this view while Spotify was answering.
      if (get().menuView === view) {
        set({ menuOpen: false });
      }
    });
    // The list can shrink while the menu is open.
    const index = Math.min(get().menuIndex, rows.length - 1);
    const step = MENU_STEPS[action];

    if (step) {
      set({ menuIndex: wrap(index + step, rows.length) });
    } else if (action === 'select') {
      const next = rows[index].select();
      if (next === 'close') {
        set({ menuOpen: false });
      } else if (next && next === PARENT[view]?.view) {
        goUp();
      } else if (next) {
        set({ menuView: next, menuIndex: 0, folderProblem: null });
      }
    }
  };

  const goUp = () => {
    const parent = PARENT[get().menuView];
    if (!parent) {
      set({ menuOpen: false });
      return;
    }
    const index = menuRows(parent.view).findIndex((item) => item.key === parent.row);
    set({ menuView: parent.view, menuIndex: Math.max(index, 0) });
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
    menuView: 'main',
    menuIndex: 0,
    folderProblem: null,
    submitFolder: (text) => {
      const folderId = parseFolderId(text);
      // Drive IDs are around 33 characters, so anything very short is a slip.
      if (folderId.length < 10) {
        set({ folderProblem: 'Tohle není ID ani odkaz na složku.' });
        return;
      }
      set({ menuOpen: false, folderProblem: null });
      void useDeckStore.getState().setFolder(folderId);
    },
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
      const folder = useFolderPickupStore.getState();
      if (folder.pickup) {
        if (action === 'openSettings') {
          folder.close();
        } else if (action === 'select' && folder.pickup.step === 'expired') {
          void folder.open();
        }
        return;
      }
      if (menuOpen) {
        // While typing, the keys belong to the on-screen keyboard.
        if (get().menuView !== 'folderId') {
          handleMenuAction(action);
        }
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
          set({ menuOpen: true, menuView: 'main', menuIndex: Math.max(index, 0) });
          break;
        }
      }
    },
    closeMenu: () => set({ menuOpen: false }),
    menuBack: goUp,
  };
});
