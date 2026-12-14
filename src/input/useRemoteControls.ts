import { useEffect } from 'react';
import { BackHandler, useTVEventHandler } from 'react-native';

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

  const settingsOpen = useDashboardStore((state) => state.settingsOpen);
  useEffect(() => {
    if (!settingsOpen) {
      return;
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      useDashboardStore.getState().closeSettings();
      return true;
    });
    return () => subscription.remove();
  }, [settingsOpen]);
}
