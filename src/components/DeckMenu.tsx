import { StyleSheet, Text, View } from 'react-native';

import { useDeckStore } from '../decks/useDeckStore';
import { useAuthStore } from '../spotify/useAuthStore';
import { MENU_EXTRA_ROWS, useDashboardStore } from '../state/dashboardStore';
import { colors } from '../theme';

const VISIBLE_ROWS = 6;

const formatDate = (iso: string) => {
  const date = new Date(iso);
  return `${date.getDate()}. ${date.getMonth() + 1}. ${date.getFullYear()}`;
};

function DeckMenuContent() {
  const menuIndex = useDashboardStore((state) => state.menuIndex);
  const decks = useDeckStore((state) => state.decks);
  const currentId = useDeckStore((state) => state.current?.id);
  const autoAdvanceSec = useDeckStore((state) => state.autoAdvanceSec);
  const busy = useDeckStore((state) => state.busy);
  const error = useDeckStore((state) => state.error);
  const loggedIn = useAuthStore((state) => state.status === 'loggedIn');

  const extras = {
    refresh: { label: 'Obnovit', detail: busy ?? '' },
    autoAdvance: {
      label: 'Automatický posun',
      detail: autoAdvanceSec ? `po ${autoAdvanceSec} s` : 'vypnuto',
    },
    spotify: {
      label: loggedIn ? 'Odhlásit Spotify' : 'Přihlásit Spotify',
      detail: '',
    },
  };
  const rows = [
    ...decks.map((deck) => ({
      key: deck.id,
      label: deck.name,
      detail:
        deck.id === currentId ? 'právě zobrazeno' : `upraveno ${formatDate(deck.modifiedTime)}`,
    })),
    ...MENU_EXTRA_ROWS.map((key) => ({ key, ...extras[key] })),
  ];
  const selected = Math.min(menuIndex, rows.length - 1);
  const first = Math.max(0, Math.min(selected - 2, rows.length - VISIBLE_ROWS));

  return (
    <View style={styles.overlay}>
      <Text style={styles.title}>Nastavení</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {rows.slice(first, first + VISIBLE_ROWS).map((row, offset) => {
        const focused = first + offset === selected;
        return (
          <View key={row.key} style={[styles.row, focused && styles.rowFocused]}>
            <Text style={[styles.label, focused && styles.textFocused]} numberOfLines={1}>
              {row.label}
            </Text>
            <Text style={[styles.detail, focused && styles.textFocused]} numberOfLines={1}>
              {row.detail}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

export function DeckMenu() {
  const menuOpen = useDashboardStore((state) => state.menuOpen);
  return menuOpen ? <DeckMenuContent /> : null;
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    paddingHorizontal: 96,
    paddingVertical: 32,
    backgroundColor: colors.panel,
  },
  title: {
    marginBottom: 16,
    color: colors.text,
    fontSize: 36,
    fontWeight: '700',
  },
  error: {
    marginBottom: 12,
    color: colors.text,
    fontSize: 20,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: 56,
    marginBottom: 6,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  rowFocused: {
    backgroundColor: colors.text,
  },
  label: {
    flexShrink: 1,
    marginRight: 16,
    color: colors.text,
    fontSize: 24,
    fontWeight: '700',
  },
  detail: {
    color: colors.textMuted,
    fontSize: 20,
  },
  textFocused: {
    color: colors.background,
  },
});
