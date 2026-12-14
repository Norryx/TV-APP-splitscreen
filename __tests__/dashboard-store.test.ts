import { useDeckStore } from '../src/decks/useDeckStore';
import { useAuthStore } from '../src/spotify/useAuthStore';
import { useDashboardStore } from '../src/state/dashboardStore';
import { MOCK_TRACKS } from '../src/state/mockData';

jest.mock('../src/decks/expoStorage', () => ({
  expoStorage: jest.requireActual('./memoryStorage').memoryStorage(),
}));

jest.mock('../src/spotify/platform', () => ({ platform: {} }));

const state = () => useDashboardStore.getState();
const decks = [
  { id: 'a', name: 'a', modifiedTime: 't' },
  { id: 'b', name: 'b', modifiedTime: 't' },
];

beforeEach(() => {
  useDashboardStore.setState(useDashboardStore.getInitialState(), true);
  useDeckStore.setState(useDeckStore.getInitialState(), true);
  useAuthStore.setState(useAuthStore.getInitialState(), true);
});

describe('dashboard store', () => {
  it('skladby se točí dokola', () => {
    state().handleAction('previousTrack');
    expect(state().trackIndex).toBe(MOCK_TRACKS.length - 1);
    state().handleAction('nextTrack');
    expect(state().trackIndex).toBe(0);
  });

  it('OK i media klávesy přepínají přehrávání', () => {
    state().handleAction('select');
    expect(state().isPlaying).toBe(false);
    state().handleAction('play');
    expect(state().isPlaying).toBe(true);
    state().handleAction('togglePlayback');
    expect(state().isPlaying).toBe(false);
  });

  it('odhlášený: OK otevře přihlášení, ostatní klávesy ho neovlivní', () => {
    const openLogin = jest.fn();
    const closeLogin = jest.fn();
    useAuthStore.setState({ status: 'loggedOut', openLogin, closeLogin });
    state().handleAction('select');
    expect(openLogin).toHaveBeenCalled();

    useAuthStore.setState({ login: { step: 'preparing' } });
    state().handleAction('nextTrack');
    expect(state().trackIndex).toBe(0);
    state().handleAction('openSettings');
    expect(closeLogin).toHaveBeenCalled();
    expect(state().menuOpen).toBe(false);
  });

  it('v seznamu vybírá šipkami a nemění hudbu ani slidy', () => {
    const openDeck = jest.fn();
    useDeckStore.setState({ decks, openDeck });
    state().handleAction('openSettings');
    state().handleAction('nextTrack');
    state().handleAction('select');
    expect(openDeck).toHaveBeenCalledWith('b');
    expect(state().menuOpen).toBe(false);
    expect(state().trackIndex).toBe(0);
    expect(state().isPlaying).toBe(true);
  });

  it('řádky pod seznamem obnoví složku a mění automatický posun', () => {
    const refresh = jest.fn();
    const cycleAutoAdvance = jest.fn();
    useDeckStore.setState({ decks, refresh, cycleAutoAdvance });
    state().handleAction('openSettings');
    state().handleAction('previousTrack');
    state().handleAction('select');
    expect(cycleAutoAdvance).toHaveBeenCalled();
    state().handleAction('previousTrack');
    state().handleAction('select');
    expect(refresh).toHaveBeenCalled();
    expect(state().menuOpen).toBe(true);
  });
});
