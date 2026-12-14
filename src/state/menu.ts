import { useDeckStore } from '../decks/useDeckStore';
import { useAuthStore } from '../spotify/useAuthStore';
import { useDeviceStore } from '../spotify/useDeviceStore';

export type MenuView = 'main' | 'devices';

export interface MenuRow {
  key: string;
  label: string;
  detail: string;
  /** Returns where the menu goes next; nothing keeps it as it is. */
  select: () => MenuView | 'close' | void;
}

const formatDate = (iso: string) => {
  const date = new Date(iso);
  return `${date.getDate()}. ${date.getMonth() + 1}. ${date.getFullYear()}`;
};

function mainRows(): MenuRow[] {
  const deck = useDeckStore.getState();
  const loggedIn = useAuthStore.getState().status === 'loggedIn';

  return [
    ...deck.decks.map((item): MenuRow => ({
      key: `deck:${item.id}`,
      label: item.name,
      detail:
        item.id === deck.current?.id
          ? 'právě zobrazeno'
          : `upraveno ${formatDate(item.modifiedTime)}`,
      select: () => {
        void deck.openDeck(item.id);
        return 'close';
      },
    })),
    {
      key: 'refresh',
      label: 'Obnovit',
      detail: deck.busy ?? '',
      select: () => void deck.refresh(),
    },
    {
      key: 'autoAdvance',
      label: 'Automatický posun',
      detail: deck.autoAdvanceSec ? `po ${deck.autoAdvanceSec} s` : 'vypnuto',
      select: () => deck.cycleAutoAdvance(),
    },
    {
      key: 'layout',
      label: 'Rozložení',
      detail: deck.layout === 'split' ? 'Rozdělené' : 'Celá obrazovka',
      select: () => deck.toggleLayout(),
    },
    // The list needs a logged-in account.
    ...(loggedIn
      ? [
          {
            key: 'devices',
            label: 'Zařízení Spotify',
            detail: '',
            select: () => {
              void useDeviceStore.getState().load();
              return 'devices' as const;
            },
          },
        ]
      : []),
    {
      key: 'spotify',
      label: loggedIn ? 'Odhlásit Spotify' : 'Přihlásit Spotify',
      detail: '',
      select: () => {
        const auth = useAuthStore.getState();
        void (loggedIn ? auth.logout() : auth.openLogin());
        return 'close';
      },
    },
  ];
}

function deviceRows(close: () => void): MenuRow[] {
  const { devices, transfer, load } = useDeviceStore.getState();
  const rows: MenuRow[] = (devices ?? []).map((device) => ({
    key: `device:${device.id}`,
    label: device.name,
    detail: device.restricted ? 'nelze ovládat' : device.active ? 'právě hraje' : '',
    select: () => {
      if (!device.restricted) {
        // The menu closes only after Spotify accepts, so a refusal stays readable.
        void transfer(device.id).then((moved) => moved && close());
      }
    },
  }));
  return [
    ...rows,
    {
      key: 'reload',
      label: 'Načíst znovu',
      detail: devices === null ? 'Načítám…' : devices.length ? '' : 'Zapni Spotify na zařízení',
      select: () => void load(),
    },
    { key: 'back', label: 'Zpět', detail: '', select: () => 'main' },
  ];
}

const VIEWS: Record<MenuView, { title: string; rows: (close: () => void) => MenuRow[] }> = {
  main: { title: 'Nastavení', rows: mainRows },
  devices: { title: 'Zařízení Spotify', rows: deviceRows },
};

/** The row of the main menu that leads to a view. */
export const PARENT_ROW: Record<MenuView, string | null> = { main: null, devices: 'devices' };

export const menuTitle = (view: MenuView) => VIEWS[view].title;
export const menuRows = (view: MenuView, close: () => void = () => {}) => VIEWS[view].rows(close);
