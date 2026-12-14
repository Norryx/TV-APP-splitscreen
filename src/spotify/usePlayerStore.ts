import { createSpotifyClient } from './client';
import { platform } from './platform';
import { createPlayerStore } from './playerStore';
import { useAuthStore } from './useAuthStore';

const client = createSpotifyClient(
  (forceRefresh) => useAuthStore.getState().getAccessToken(forceRefresh),
  (input, init) => platform.fetch(input, init),
);

// Spotify rejected a freshly refreshed token, so only a new login can help.
export const usePlayerStore = createPlayerStore(client, () => {
  void useAuthStore.getState().logout();
});
