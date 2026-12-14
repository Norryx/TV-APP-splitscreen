import { useDeckStore } from '../decks/useDeckStore';
import { useAuthStore } from '../spotify/useAuthStore';

export type MenuView = 'main';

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

const VIEWS: Record<MenuView, { title: string; rows: () => MenuRow[] }> = {
  main: { title: 'Nastavení', rows: mainRows },
};

export const menuTitle = (view: MenuView) => VIEWS[view].title;
export const menuRows = (view: MenuView) => VIEWS[view].rows();
