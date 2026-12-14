import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';

import { PlayerPanel } from './src/components/PlayerPanel';
import { SettingsOverlay } from './src/components/SettingsOverlay';
import { SlidePanel } from './src/components/SlidePanel';
import { RemoteFocusTarget } from './src/input/RemoteFocusTarget';
import { useRemoteControls } from './src/input/useRemoteControls';
import { colors } from './src/theme';

export default function App() {
  useRemoteControls();

  return (
    <View style={styles.screen}>
      <RemoteFocusTarget />
      <SlidePanel />
      <PlayerPanel />
      <SettingsOverlay />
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
