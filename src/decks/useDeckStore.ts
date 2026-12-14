import { listDecks, parseFolderId } from '../drive/driveClient';
import { createDeckStore } from './deckStore';
import { expoStorage } from './expoStorage';

// Expo inlines these only when they are read by their full static name.
export const useDeckStore = createDeckStore({
  storage: expoStorage,
  listDecks,
  source: {
    apiKey: process.env.EXPO_PUBLIC_GOOGLE_API_KEY ?? '',
    folderId: parseFolderId(process.env.EXPO_PUBLIC_DRIVE_FOLDER_ID ?? ''),
  },
});
