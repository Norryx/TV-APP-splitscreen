import { Directory, File, Paths } from 'expo-file-system';

import type { DeckStorage } from './deckCache';

const directory = () => {
  const decks = new Directory(Paths.document, 'decks');
  decks.create({ idempotent: true, intermediates: true });
  return decks;
};
const deckFile = (id: string) => new File(directory(), `${id}.pdf`);
const stateFile = () => new File(directory(), 'state.json');

export const expoStorage: DeckStorage = {
  readState: () => {
    const file = stateFile();
    return file.exists ? file.textSync() : null;
  },
  writeState: (json) => stateFile().writeSync(json),
  deckUri: (id) => deckFile(id).uri,
  hasDeck: (id) => deckFile(id).exists,
  download: async (url, id) => {
    // A partial download must never look like a finished deck.
    const part = new File(directory(), `${id}.pdf.part`);
    try {
      await File.downloadFileAsync(url, part, { idempotent: true });
      await part.move(deckFile(id), { overwrite: true });
    } finally {
      const leftover = new File(directory(), `${id}.pdf.part`);
      if (leftover.exists) {
        leftover.delete();
      }
    }
  },
  removeDeck: (id) => {
    const file = deckFile(id);
    if (file.exists) {
      file.delete();
    }
  },
  storedIds: () =>
    directory()
      .list()
      .filter((entry) => entry.name.endsWith('.pdf'))
      .map((entry) => entry.name.slice(0, -'.pdf'.length)),
};
