import { useDeckStore } from '../decks/useDeckStore';
import { platform } from '../spotify/platform';
import { createFolderPickupStore } from './folderPickup';

export const useFolderPickupStore = createFolderPickupStore(platform, (folderId) => {
  void useDeckStore.getState().setFolder(folderId);
});
