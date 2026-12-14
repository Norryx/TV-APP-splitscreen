import type { DeckStorage } from '../src/decks/deckCache';

export function memoryStorage() {
  const files = new Set<string>();
  const storage = {
    files,
    state: null as string | null,
    downloads: 0,
    offline: false,
    readState: () => storage.state,
    writeState: (json: string) => {
      storage.state = json;
    },
    deckUri: (id: string) => `file:///decks/${id}.pdf`,
    hasDeck: (id: string) => files.has(id),
    download: async (_url: string, id: string) => {
      if (storage.offline) {
        throw new Error('offline');
      }
      storage.downloads += 1;
      files.add(id);
    },
    removeDeck: (id: string) => {
      files.delete(id);
    },
    storedIds: () => [...files],
  };
  return storage satisfies DeckStorage;
}
