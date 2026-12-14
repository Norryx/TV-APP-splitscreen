import { useDeckStore } from '../src/decks/useDeckStore';
import { useFolderPickupStore } from '../src/drive/useFolderPickupStore';
import { useAuthStore } from '../src/spotify/useAuthStore';
import { useDeviceStore } from '../src/spotify/useDeviceStore';
import { usePlayerStore } from '../src/spotify/usePlayerStore';
import { SEEK_REPEAT_MS, SEEK_STEP_MS, useDashboardStore } from '../src/state/dashboardStore';
import { menuRows } from '../src/state/menu';

jest.mock('../src/decks/expoStorage', () => ({
  expoStorage: jest.requireActual('./memoryStorage').memoryStorage(),
}));

jest.mock('../src/spotify/platform', () => ({ platform: {} }));

const state = () => useDashboardStore.getState();
/** Moves to a row of the open menu and presses OK. */
const choose = (key: string) => {
  const index = menuRows(state().menuView).findIndex((row) => row.key === key);
  expect(index).toBeGreaterThanOrEqual(0);
  useDashboardStore.setState({ menuIndex: index });
  state().handleAction('select');
};
const decks = [
  { id: 'a', name: 'a', modifiedTime: 't' },
  { id: 'b', name: 'b', modifiedTime: 't' },
];

beforeEach(() => {
  useDashboardStore.setState(useDashboardStore.getInitialState(), true);
  useDeckStore.setState(useDeckStore.getInitialState(), true);
  useAuthStore.setState(useAuthStore.getInitialState(), true);
  usePlayerStore.setState(usePlayerStore.getInitialState(), true);
  useDeviceStore.setState(useDeviceStore.getInitialState(), true);
  useFolderPickupStore.setState(useFolderPickupStore.getInitialState(), true);
});

describe('dashboard store', () => {
  const player = () => {
    const mocks = {
      next: jest.fn(),
      previous: jest.fn(),
      toggle: jest.fn(),
      play: jest.fn(),
      pause: jest.fn(),
    };
    usePlayerStore.setState(mocks);
    return mocks;
  };

  it('přihlášený: klávesy ovládají Spotify', () => {
    const mocks = player();
    useAuthStore.setState({ status: 'loggedIn' });
    state().handleAction('previousTrack');
    state().handleAction('nextTrack');
    state().handleAction('select');
    state().handleAction('togglePlayback');
    state().handleAction('play');
    state().handleAction('pause');
    expect(mocks.previous).toHaveBeenCalledTimes(1);
    expect(mocks.next).toHaveBeenCalledTimes(1);
    expect(mocks.toggle).toHaveBeenCalledTimes(2);
    expect(mocks.play).toHaveBeenCalledTimes(1);
    expect(mocks.pause).toHaveBeenCalledTimes(1);
  });

  it('nahoru přeskočí na další skladbu a dolů na předchozí', () => {
    const mocks = player();
    useAuthStore.setState({ status: 'loggedIn' });
    state().handleAction('up');
    expect(mocks.next).toHaveBeenCalledTimes(1);
    expect(mocks.previous).not.toHaveBeenCalled();
    state().handleAction('down');
    expect(mocks.previous).toHaveBeenCalledTimes(1);
  });

  it('v seznamu jde nahoru nahoru, i když ve hře znamená další skladbu', () => {
    useDeckStore.setState({ decks });
    state().handleAction('openSettings');
    state().handleAction('down');
    state().handleAction('downHoldEnd');
    expect(state().menuIndex).toBe(2);
    state().handleAction('up');
    state().handleAction('upHoldEnd');
    expect(state().menuIndex).toBe(0);
  });

  it('ze seznamu zařízení přepne přehrávání a Zpět vrací o úroveň výš', async () => {
    const load = jest.fn();
    const transfer = jest.fn(async () => true);
    useDeviceStore.setState({
      load,
      transfer,
      devices: [{ id: 'tv', name: 'Televize', active: false, restricted: false }],
    });
    useAuthStore.setState({ status: 'loggedIn' });
    state().handleAction('openSettings');
    choose('devices');
    expect(load).toHaveBeenCalled();
    state().menuBack();
    expect(state().menuView).toBe('main');
    expect(menuRows('main')[state().menuIndex].key).toBe('devices');

    choose('devices');
    choose('device:tv');
    await Promise.resolve();
    expect(transfer).toHaveBeenCalledWith('tv');
    expect(state().menuOpen).toBe(false);
  });

  it('složku jde zadat ručně; při psaní klávesy nic neovládají', () => {
    const setFolder = jest.fn();
    const mocks = player();
    useAuthStore.setState({ status: 'loggedIn' });
    useDeckStore.setState({ setFolder });
    state().handleAction('openSettings');
    choose('folder');
    choose('manual');
    state().handleAction('up');
    state().handleAction('select');
    expect(mocks.next).not.toHaveBeenCalled();
    expect(mocks.toggle).not.toHaveBeenCalled();

    state().submitFolder('není to ono');
    expect(state().folderProblem).not.toBeNull();
    expect(setFolder).not.toHaveBeenCalled();

    state().menuBack();
    expect(state().menuView).toBe('folder');
    choose('manual');
    state().submitFolder('https://drive.google.com/drive/folders/1AbCdEfGhIj?usp=sharing');
    expect(setFolder).toHaveBeenCalledWith('1AbCdEfGhIj');
    expect(state().menuOpen).toBe(false);
  });

  it('obrazovka s QR kódem pro složku zabere ovladač', () => {
    const close = jest.fn();
    const mocks = player();
    useAuthStore.setState({ status: 'loggedIn' });
    useFolderPickupStore.setState({ pickup: { step: 'preparing' }, close });
    state().handleAction('up');
    expect(mocks.next).not.toHaveBeenCalled();
    state().handleAction('openSettings');
    expect(close).toHaveBeenCalled();
  });

  it('podržení posouvá po 10 s, dokud se tlačítko nepustí', () => {
    jest.useFakeTimers();
    const mocks = player();
    const seekBy = jest.fn();
    usePlayerStore.setState({ seekBy });
    useAuthStore.setState({ status: 'loggedIn' });
    state().handleAction('upHoldStart');
    jest.advanceTimersByTime(2 * SEEK_REPEAT_MS);
    state().handleAction('upHoldEnd');
    jest.advanceTimersByTime(5 * SEEK_REPEAT_MS);
    expect(seekBy.mock.calls).toEqual([[SEEK_STEP_MS], [SEEK_STEP_MS], [SEEK_STEP_MS]]);
    expect(mocks.next).not.toHaveBeenCalled();
    seekBy.mockClear();
    state().handleAction('downHoldStart');
    state().handleAction('downHoldEnd');
    expect(seekBy.mock.calls).toEqual([[-SEEK_STEP_MS]]);
    expect(mocks.previous).not.toHaveBeenCalled();
    jest.useRealTimers();
  });

  it('odhlášený: OK otevře přihlášení, ostatní klávesy ho neovlivní', () => {
    const openLogin = jest.fn();
    const closeLogin = jest.fn();
    const mocks = player();
    useAuthStore.setState({ status: 'loggedOut', openLogin, closeLogin });
    state().handleAction('select');
    expect(openLogin).toHaveBeenCalled();

    useAuthStore.setState({ login: { step: 'preparing' } });
    state().handleAction('nextTrack');
    expect(mocks.next).not.toHaveBeenCalled();
    state().handleAction('openSettings');
    expect(closeLogin).toHaveBeenCalled();
    expect(state().menuOpen).toBe(false);
  });

  it('v seznamu vybírá šipkami a nemění hudbu ani slidy', () => {
    const openDeck = jest.fn();
    const mocks = player();
    useAuthStore.setState({ status: 'loggedIn' });
    useDeckStore.setState({ decks, openDeck });
    state().handleAction('openSettings');
    state().handleAction('nextTrack');
    state().handleAction('select');
    expect(openDeck).toHaveBeenCalledWith('b');
    expect(state().menuOpen).toBe(false);
    expect(mocks.next).not.toHaveBeenCalled();
    expect(mocks.toggle).not.toHaveBeenCalled();
  });

  it('řádky pod seznamem obnoví složku, mění posun a rozložení', () => {
    const refresh = jest.fn();
    const cycleAutoAdvance = jest.fn();
    const toggleLayout = jest.fn();
    useDeckStore.setState({ decks, refresh, cycleAutoAdvance, toggleLayout });
    state().handleAction('openSettings');
    choose('refresh');
    choose('autoAdvance');
    choose('layout');
    expect(refresh).toHaveBeenCalled();
    expect(cycleAutoAdvance).toHaveBeenCalled();
    expect(toggleLayout).toHaveBeenCalled();
    expect(state().menuOpen).toBe(true);
  });

  it('poslední řádek přihlášeného odhlásí a odhlášenému otevře přihlášení', () => {
    const logout = jest.fn();
    const openLogin = jest.fn();
    useAuthStore.setState({ status: 'loggedIn', logout, openLogin });
    state().handleAction('openSettings');
    state().handleAction('previousTrack');
    state().handleAction('select');
    expect(logout).toHaveBeenCalledTimes(1);
    expect(openLogin).not.toHaveBeenCalled();
    expect(state().menuOpen).toBe(false);

    useAuthStore.setState({ status: 'loggedOut' });
    state().handleAction('openSettings');
    state().handleAction('previousTrack');
    state().handleAction('select');
    expect(openLogin).toHaveBeenCalledTimes(1);
  });
});
