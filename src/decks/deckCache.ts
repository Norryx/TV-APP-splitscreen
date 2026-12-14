import type { DriveDeck } from '../drive/driveClient';

export interface DeckStorage {
  readState(): string | null;
  writeState(json: string): void;
  deckUri(id: string): string;
  hasDeck(id: string): boolean;
  /** Must leave no file behind when the download fails. */
  download(url: string, id: string): Promise<void>;
  removeDeck(id: string): void;
  storedIds(): string[];
}

export type Layout = 'split' | 'full';

export interface PersistedState {
  folderId: string;
  decks: DriveDeck[];
  /** modifiedTime of the version that is on disk, by deck id. */
  cached: Record<string, string>;
  lastDeckId: string | null;
  pages: Record<string, number>;
  autoAdvanceSec: number;
  layout: Layout;
  /** Chosen on the TV; empty means the folder from .env. */
  folderOverride: string;
}

export const emptyState = (): PersistedState => ({
  folderId: '',
  decks: [],
  cached: {},
  lastDeckId: null,
  pages: {},
  autoAdvanceSec: 0,
  layout: 'split',
  folderOverride: '',
});

export function loadState(storage: DeckStorage): PersistedState {
  try {
    const json = storage.readState();
    return json ? { ...emptyState(), ...JSON.parse(json) } : emptyState();
  } catch {
    return emptyState();
  }
}

/** Deletes files of decks that are no longer in the folder. */
export function removeStale(storage: DeckStorage, state: PersistedState): PersistedState {
  const listed = new Set(state.decks.map((deck) => deck.id));
  storage
    .storedIds()
    .filter((id) => !listed.has(id))
    .forEach((id) => storage.removeDeck(id));
  const keep = <T>(record: Record<string, T>) =>
    Object.fromEntries(Object.entries(record).filter(([id]) => listed.has(id)));
  return { ...state, cached: keep(state.cached), pages: keep(state.pages) };
}

export const isUpToDate = (storage: DeckStorage, state: PersistedState, deck: DriveDeck) =>
  state.cached[deck.id] === deck.modifiedTime && storage.hasDeck(deck.id);
