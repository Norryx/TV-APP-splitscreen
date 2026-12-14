import { StyleSheet, Text, View } from 'react-native';

import { useDeckStore } from '../decks/useDeckStore';
import { useAuthStore } from '../spotify/useAuthStore';
import { useDeviceStore } from '../spotify/useDeviceStore';
import { useDashboardStore } from '../state/dashboardStore';
import { menuRows, menuTitle } from '../state/menu';
import { colors } from '../theme';
import { FolderInput } from './FolderInput';

/** As many as fit on a 540 dp high screen. */
const VISIBLE_ROWS = 8;

function DeckMenuContent() {
  const menuIndex = useDashboardStore((state) => state.menuIndex);
  const view = useDashboardStore((state) => state.menuView);
  const deckError = useDeckStore((state) => state.error);
  const deviceProblem = useDeviceStore((state) => state.problem);
  const folderProblem = useDashboardStore((state) => state.folderProblem);
  const error =
    view === 'devices' ? deviceProblem : view === 'folderId' ? folderProblem : deckError;
  // The rows are built from these stores, so redraw when they change.
  useDeckStore();
  useAuthStore();
  useDeviceStore();

  const rows = menuRows(view);
  const selected = Math.min(menuIndex, rows.length - 1);
  // An error message takes the place of one row.
  const visible = error ? VISIBLE_ROWS - 1 : VISIBLE_ROWS;
  const first = Math.max(0, Math.min(selected - 2, rows.length - visible));

  return (
    <View style={styles.overlay}>
      <Text style={styles.title}>{menuTitle(view)}</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {view === 'folderId' ? <FolderInput /> : null}
      {rows.slice(first, first + visible).map((row, offset) => {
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
      {first + visible < rows.length ? <Text style={styles.more}>Další položky níže</Text> : null}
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
    paddingVertical: 24,
    backgroundColor: colors.panel,
  },
  title: {
    marginBottom: 12,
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
    height: 48,
    marginBottom: 4,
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
  more: {
    color: colors.textMuted,
    fontSize: 16,
    textAlign: 'center',
  },
  textFocused: {
    color: colors.background,
  },
});
