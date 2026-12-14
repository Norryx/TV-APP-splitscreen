import { create } from 'zustand';

import type { RemoteAction } from '../input/remoteKeys';
import { MOCK_SLIDES, MOCK_TRACKS } from './mockData';

interface DashboardState {
  slideIndex: number;
  trackIndex: number;
  isPlaying: boolean;
  settingsOpen: boolean;
  handleAction: (action: RemoteAction) => void;
  closeSettings: () => void;
}

const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max);
const wrap = (value: number, length: number) => (value + length) % length;

export const useDashboardStore = create<DashboardState>()((set, get) => ({
  slideIndex: 0,
  trackIndex: 0,
  isPlaying: true,
  settingsOpen: false,
  handleAction: (action) => {
    const { slideIndex, trackIndex, isPlaying, settingsOpen } = get();
    // The settings overlay swallows all remote input until it is closed.
    if (settingsOpen) {
      return;
    }
    switch (action) {
      case 'previousSlide':
        set({ slideIndex: clamp(slideIndex - 1, MOCK_SLIDES.length - 1) });
        break;
      case 'nextSlide':
        set({ slideIndex: clamp(slideIndex + 1, MOCK_SLIDES.length - 1) });
        break;
      case 'previousTrack':
        set({ trackIndex: wrap(trackIndex - 1, MOCK_TRACKS.length) });
        break;
      case 'nextTrack':
        set({ trackIndex: wrap(trackIndex + 1, MOCK_TRACKS.length) });
        break;
      case 'togglePlayback':
        set({ isPlaying: !isPlaying });
        break;
      case 'play':
        set({ isPlaying: true });
        break;
      case 'pause':
        set({ isPlaying: false });
        break;
      case 'openSettings':
        set({ settingsOpen: true });
        break;
    }
  },
  closeSettings: () => set({ settingsOpen: false }),
}));
