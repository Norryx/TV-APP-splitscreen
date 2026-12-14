import { create } from 'zustand';

import { DriveError, downloadUrl, type DriveDeck, type DriveSource } from '../drive/driveClient';
import {
  emptyState,
  isUpToDate,
  loadState,
  removeStale,
  type DeckStorage,
  type Layout,
  type PersistedState,
} from './deckCache';

export const AUTO_ADVANCE_OPTIONS = [0, 10, 30, 60];

export interface OpenDeck {
  id: string;
  name: string;
  version: string;
  uri: string;
}

export interface DeckState {
  decks: DriveDeck[];
  current: OpenDeck | null;
  page: number;
  /** 0 until the viewer has loaded the document. */
  pageCount: number;
  autoAdvanceSec: number;
  layout: Layout;
  customFolder: boolean;
  /** True after a manual page change, which postpones the next automatic one. */
  manualHold: boolean;
  busy: string | null;
  error: string | null;
  start: () => Promise<void>;
  refresh: () => Promise<void>;
  openDeck: (id: string) => Promise<void>;
  stepPage: (delta: number) => void;
  autoAdvance: () => void;
  setPageCount: (count: number) => void;
  reportBrokenDeck: () => void;
  cycleAutoAdvance: () => void;
  toggleLayout: () => void;
  /** An empty ID goes back to the folder from .env. */
  setFolder: (folderId: string) => Promise<void>;
}

export interface DeckDependencies {
  storage: DeckStorage;
  source: DriveSource;
  listDecks: (source: DriveSource) => Promise<DriveDeck[]>;
}

const messageOf = (error: unknown, fallback: string) =>
  error instanceof DriveError ? error.message : fallback;

export function createDeckStore({ storage, source, listDecks }: DeckDependencies) {
  let persisted: PersistedState = emptyState();
  // Only the latest request to open a deck may change what is on screen.
  let openRequest = 0;
  let folderRequest = 0;

  const save = (change: Partial<PersistedState>) => {
    persisted = { ...persisted, ...change };
    storage.writeState(JSON.stringify(persisted));
  };

  return create<DeckState>()((set, get) => {
    const show = (deck: DriveDeck, version: string) => {
      const page = persisted.pages[deck.id] ?? 1;
      const current = { id: deck.id, name: deck.name, version, uri: storage.deckUri(deck.id) };
      const same = get().current?.id === deck.id && get().current?.version === version;
      set(same ? { current } : { current, page, pageCount: 0 });
      save({ lastDeckId: deck.id });
    };

    const goTo = (page: number) => {
      const { current } = get();
      if (!current) {
        return;
      }
      set({ page });
      save({ pages: { ...persisted.pages, [current.id]: page } });
    };

    /** Forgets the decks of the previous folder but keeps the settings. */
    const switchFolder = (folderId: string) => {
      const { autoAdvanceSec, layout, folderOverride } = persisted;
      persisted = { ...emptyState(), autoAdvanceSec, layout, folderOverride, folderId };
    };

    return {
      decks: [],
      current: null,
      page: 1,
      pageCount: 0,
      autoAdvanceSec: 0,
      layout: 'split',
      customFolder: false,
      manualHold: false,
      busy: null,
      error: null,

      start: async () => {
        persisted = loadState(storage);
        const folderId = persisted.folderOverride || source.folderId;
        if (persisted.folderId !== folderId) {
          switchFolder(folderId);
        }
        const { decks, autoAdvanceSec, layout, folderOverride } = persisted;
        set({ decks, autoAdvanceSec, layout, customFolder: folderOverride !== '' });
        // Show the cached deck right away, the network may be slow or missing.
        const last = persisted.decks.find((deck) => deck.id === persisted.lastDeckId);
        if (last && storage.hasDeck(last.id)) {
          show(last, persisted.cached[last.id] ?? last.modifiedTime);
        }
        await get().refresh();
      },

      refresh: async () => {
        set({ busy: 'Načítám složku...', error: null });
        const folderId = persisted.folderId || source.folderId;
        // The folder may be switched while Drive is still answering.
        const switched = () => folderId !== (persisted.folderId || source.folderId);
        let decks: DriveDeck[];
        try {
          decks = await listDecks({ ...source, folderId });
        } catch (error) {
          if (switched()) {
            return;
          }
          set({ busy: null, error: messageOf(error, 'Seznam prezentací se nepodařilo načíst.') });
          return;
        }
        if (switched()) {
          return;
        }
        persisted = removeStale(storage, { ...persisted, decks });
        save({});
        set({ decks, busy: null });

        const wanted = decks.find((deck) => deck.id === persisted.lastDeckId) ?? decks[0];
        if (!wanted) {
          set({ current: null, page: 1, pageCount: 0, error: 'Ve složce není žádné PDF.' });
          return;
        }
        await get().openDeck(wanted.id);
      },

      openDeck: async (id) => {
        const deck = get().decks.find((item) => item.id === id);
        if (!deck) {
          return;
        }
        const request = ++openRequest;
        set({ error: null });
        if (isUpToDate(storage, persisted, deck)) {
          set({ busy: null });
          show(deck, deck.modifiedTime);
          return;
        }
        set({ busy: `Stahuji ${deck.name}...` });
        try {
          await storage.download(downloadUrl(deck.id, source.apiKey), deck.id);
        } catch {
          if (request !== openRequest) {
            return;
          }
          set({ busy: null, error: 'Prezentaci se nepodařilo stáhnout.' });
          // An older copy is better than nothing.
          if (storage.hasDeck(deck.id)) {
            show(deck, persisted.cached[deck.id] ?? deck.modifiedTime);
          }
          return;
        }
        if (!get().decks.some((item) => item.id === deck.id)) {
          // The deck left the list, for example with a folder switch.
          storage.removeDeck(deck.id);
          return;
        }
        save({ cached: { ...persisted.cached, [deck.id]: deck.modifiedTime } });
        if (request === openRequest) {
          set({ busy: null });
          show(deck, deck.modifiedTime);
        }
      },

      stepPage: (delta) => {
        const { page, pageCount } = get();
        set({ manualHold: true });
        const next = Math.min(Math.max(page + delta, 1), pageCount);
        if (pageCount && next !== page) {
          goTo(next);
        }
      },

      autoAdvance: () => {
        const { page, pageCount } = get();
        set({ manualHold: false });
        if (pageCount > 1) {
          goTo(page >= pageCount ? 1 : page + 1);
        }
      },

      setPageCount: (pageCount) => {
        set({ pageCount, error: null });
        if (get().page > pageCount) {
          goTo(pageCount);
        }
      },

      reportBrokenDeck: () => {
        const { current } = get();
        if (!current) {
          return;
        }
        // Drop the file so that the next attempt downloads it again.
        storage.removeDeck(current.id);
        const cached = { ...persisted.cached };
        delete cached[current.id];
        save({ cached });
        set({ current: null, pageCount: 0, error: `Soubor ${current.name} je poškozený.` });
      },

      cycleAutoAdvance: () => {
        const index = AUTO_ADVANCE_OPTIONS.indexOf(get().autoAdvanceSec);
        const autoAdvanceSec = AUTO_ADVANCE_OPTIONS[(index + 1) % AUTO_ADVANCE_OPTIONS.length];
        set({ autoAdvanceSec, manualHold: false });
        save({ autoAdvanceSec });
      },

      toggleLayout: () => {
        const layout = get().layout === 'split' ? 'full' : 'split';
        set({ layout });
        save({ layout });
      },

      setFolder: async (chosen) => {
        const folderOverride = chosen === source.folderId ? '' : chosen;
        const folderId = folderOverride || source.folderId;
        const request = ++folderRequest;
        const changed = folderId !== persisted.folderId;
        if (changed) {
          // Look first: a mistyped folder must not cost the decks kept for offline use.
          set({ busy: 'Načítám složku...', error: null });
          try {
            await listDecks({ ...source, folderId });
          } catch (error) {
            if (request === folderRequest) {
              set({ busy: null, error: messageOf(error, 'Složku se nepodařilo načíst.') });
            }
            return;
          }
          if (request !== folderRequest) {
            return;
          }
        }
        persisted = { ...persisted, folderOverride };
        set({ customFolder: folderOverride !== '' });
        if (changed) {
          openRequest++;
          // Close the viewer before its file is deleted.
          set({ decks: [], current: null, page: 1, pageCount: 0 });
          switchFolder(folderId);
          persisted = removeStale(storage, persisted);
        }
        save({});
        await get().refresh();
      },
    };
  });
}
