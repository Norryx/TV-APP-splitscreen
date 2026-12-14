import { useEffect } from 'react';
import { BackHandler, useTVEventHandler } from 'react-native';

import { useFolderPickupStore } from '../drive/useFolderPickupStore';
import { useAuthStore } from '../spotify/useAuthStore';
import { useDashboardStore } from '../state/dashboardStore';
import { mapRemoteEvent, type RemoteEvent } from './remoteKeys';

// Module level keeps the identity stable, so the hook subscribes only once.
function handleRemoteEvent(event: RemoteEvent) {
  const action = mapRemoteEvent(event);
  if (action) {
    useDashboardStore.getState().handleAction(action);
  }
}

export function useRemoteControls() {
  useTVEventHandler(handleRemoteEvent);

  const menuOpen = useDashboardStore((state) => state.menuOpen);
  const loginOpen = useAuthStore((state) => state.login !== null);
  const pickupOpen = useFolderPickupStore((state) => state.pickup !== null);
  useEffect(() => {
    if (!menuOpen && !loginOpen && !pickupOpen) {
      return;
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      const auth = useAuthStore.getState();
      const folder = useFolderPickupStore.getState();
      if (auth.login) {
        auth.closeLogin();
      } else if (folder.pickup) {
        folder.close();
      } else {
        useDashboardStore.getState().menuBack();
      }
      return true;
    });
    return () => subscription.remove();
  }, [menuOpen, loginOpen, pickupOpen]);
}
