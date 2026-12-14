import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { DeckMenu } from './src/components/DeckMenu';
import { DeckView } from './src/components/DeckView';
import { PlayerPanel } from './src/components/PlayerPanel';
import { useAutoAdvance } from './src/decks/useAutoAdvance';
import { useDeckStore } from './src/decks/useDeckStore';
import { RemoteFocusTarget } from './src/input/RemoteFocusTarget';
import { useRemoteControls } from './src/input/useRemoteControls';
import { colors } from './src/theme';

export default function App() {
  useRemoteControls();
  useAutoAdvance();

  useEffect(() => {
    void useDeckStore.getState().start();
  }, []);

  return (
    <View style={styles.screen}>
      <RemoteFocusTarget />
      <DeckView />
      <PlayerPanel />
      <DeckMenu />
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
