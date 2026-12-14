import { StyleSheet, Text, View } from 'react-native';

import { useDashboardStore } from '../state/dashboardStore';
import { colors } from '../theme';

export function SettingsOverlay() {
  const settingsOpen = useDashboardStore((state) => state.settingsOpen);
  if (!settingsOpen) {
    return null;
  }

  return (
    <View style={styles.overlay}>
      <Text style={styles.title}>Nastavení</Text>
      <Text style={styles.hint}>Zatím prázdné. Zavřete tlačítkem Zpět.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.panel,
  },
  title: {
    color: colors.text,
    fontSize: 48,
    fontWeight: '700',
  },
  hint: {
    marginTop: 12,
    color: colors.textMuted,
    fontSize: 24,
  },
});
