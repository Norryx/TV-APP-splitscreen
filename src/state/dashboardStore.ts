import { create } from 'zustand';

import { useDeckStore } from '../decks/useDeckStore';
import type { RemoteAction } from '../input/remoteKeys';
import { useAuthStore } from '../spotify/useAuthStore';
import { MOCK_TRACKS } from './mockData';

interface DashboardState {
  trackIndex: number;
  isPlaying: boolean;
  menuOpen: boolean;
  menuIndex: number;
  handleAction: (action: RemoteAction) => void;
  closeMenu: () => void;
}

const wrap = (value: number, length: number) => (value + length) % length;

/** The deck menu lists the decks followed by these rows. */
export const MENU_EXTRA_ROWS = ['refresh', 'autoAdvance'] as const;

export const useDashboardStore = create<DashboardState>()((set, get) => {
  const handleMenuAction = (action: RemoteAction) => {
    const { decks, openDeck, refresh, cycleAutoAdvance } = useDeckStore.getState();
    const rows = decks.length + MENU_EXTRA_ROWS.length;
    // The list can shrink while the menu is open.
    const index = Math.min(get().menuIndex, rows - 1);

    if (action === 'previousTrack') {
      set({ menuIndex: wrap(index - 1, rows) });
    } else if (action === 'nextTrack') {
      set({ menuIndex: wrap(index + 1, rows) });
    } else if (action === 'select') {
      if (index < decks.length) {
        set({ menuOpen: false });
        void openDeck(decks[index].id);
      } else if (MENU_EXTRA_ROWS[index - decks.length] === 'refresh') {
        void refresh();
      } else {
        cycleAutoAdvance();
      }
    }
  };

  return {
    trackIndex: 0,
    isPlaying: true,
    menuOpen: false,
    menuIndex: 0,
    handleAction: (action) => {
      const { trackIndex, isPlaying, menuOpen } = get();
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
      switch (action) {
        case 'previousSlide':
          useDeckStore.getState().stepPage(-1);
          break;
        case 'nextSlide':
          useDeckStore.getState().stepPage(1);
          break;
        case 'previousTrack':
          set({ trackIndex: wrap(trackIndex - 1, MOCK_TRACKS.length) });
          break;
        case 'nextTrack':
          set({ trackIndex: wrap(trackIndex + 1, MOCK_TRACKS.length) });
          break;
        case 'select':
        case 'togglePlayback':
          set({ isPlaying: !isPlaying });
          break;
        case 'play':
          set({ isPlaying: true });
          break;
        case 'pause':
          set({ isPlaying: false });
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
