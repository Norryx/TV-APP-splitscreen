import { useDashboardStore } from '../src/state/dashboardStore';
import { MOCK_SLIDES, MOCK_TRACKS } from '../src/state/mockData';

const state = () => useDashboardStore.getState();

beforeEach(() => {
  useDashboardStore.setState(useDashboardStore.getInitialState(), true);
});

describe('dashboard store', () => {
  it('nepřejde před první ani za poslední slide', () => {
    state().handleAction('previousSlide');
    expect(state().slideIndex).toBe(0);
    MOCK_SLIDES.forEach(() => state().handleAction('nextSlide'));
    expect(state().slideIndex).toBe(MOCK_SLIDES.length - 1);
  });

  it('skladby se točí dokola', () => {
    state().handleAction('previousTrack');
    expect(state().trackIndex).toBe(MOCK_TRACKS.length - 1);
    state().handleAction('nextTrack');
    expect(state().trackIndex).toBe(0);
  });

  it('přepíná přehrávání', () => {
    state().handleAction('togglePlayback');
    expect(state().isPlaying).toBe(false);
    state().handleAction('play');
    expect(state().isPlaying).toBe(true);
  });

  it('v nastavení ignoruje ostatní tlačítka', () => {
    state().handleAction('openSettings');
    state().handleAction('nextSlide');
    expect(state().slideIndex).toBe(0);
    state().closeSettings();
    expect(state().settingsOpen).toBe(false);
  });
});
