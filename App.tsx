import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { DeckMenu } from './src/components/DeckMenu';
import { DeckView } from './src/components/DeckView';
import { LoginOverlay } from './src/components/LoginOverlay';
import { PlayerPanel } from './src/components/PlayerPanel';
import { PlayerPill } from './src/components/PlayerPill';
import { useAutoAdvance } from './src/decks/useAutoAdvance';
import { useDeckStore } from './src/decks/useDeckStore';
import { RemoteFocusTarget } from './src/input/RemoteFocusTarget';
import { useRemoteControls } from './src/input/useRemoteControls';
import { useAuthStore } from './src/spotify/useAuthStore';
import { usePlayerPolling } from './src/spotify/usePlayerPolling';
import { colors } from './src/theme';

export default function App() {
  const layout = useDeckStore((state) => state.layout);
  useRemoteControls();
  useAutoAdvance();
  usePlayerPolling();

  useEffect(() => {
    void useDeckStore.getState().start();
    void useAuthStore.getState().start();
  }, []);

  return (
    <View style={styles.screen}>
      <RemoteFocusTarget />
      <DeckView />
      {layout === 'split' ? <PlayerPanel /> : <PlayerPill />}
      <DeckMenu />
      <LoginOverlay />
      <StatusBar hidden />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: colors.background,
  },
});
