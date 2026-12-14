import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useAuthStore } from './useAuthStore';
import { usePlayerStore } from './usePlayerStore';

/** Polls Spotify while logged in and the app is on screen. */
export function usePlayerPolling() {
  const loggedIn = useAuthStore((state) => state.status === 'loggedIn');

  useEffect(() => {
    if (!loggedIn) {
      usePlayerStore.getState().reset();
      return;
    }
    const follow = (appState: string | null | undefined) => {
      const { start, stop } = usePlayerStore.getState();
      if (appState === 'background') {
        stop();
      } else {
        start();
      }
    };
    follow(AppState.currentState);
    const subscription = AppState.addEventListener('change', follow);
    return () => {
      subscription.remove();
      usePlayerStore.getState().stop();
    };
  }, [loggedIn]);
}
