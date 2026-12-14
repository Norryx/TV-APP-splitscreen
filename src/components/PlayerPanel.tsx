import { StyleSheet, Text, View } from 'react-native';

import { useAuthStore } from '../spotify/useAuthStore';
import { useDashboardStore } from '../state/dashboardStore';
import { MOCK_TRACKS } from '../state/mockData';
import { colors } from '../theme';

const MOCK_PROGRESS = 0.4;

function formatTime(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function PlayerPanel() {
  const trackIndex = useDashboardStore((state) => state.trackIndex);
  const isPlaying = useDashboardStore((state) => state.isPlaying);
  const track = MOCK_TRACKS[trackIndex];
  const status = useAuthStore((state) => state.status);
  const problem = useAuthStore((state) => state.problem);

  if (status === 'loggedOut') {
    return (
      <View style={styles.panel}>
        <Text style={styles.title}>Spotify není připojené</Text>
        <Text style={styles.status}>Stiskni OK pro přihlášení</Text>
      </View>
    );
  }

  return (
    <View style={styles.panel}>
      <View style={[styles.cover, { backgroundColor: track.coverColor }]} />
      <Text style={styles.title} numberOfLines={2}>
        {track.title}
      </Text>
      <Text style={styles.artist} numberOfLines={1}>
        {track.artist}
      </Text>
      <Text style={styles.status}>{isPlaying ? 'Hraje' : 'Pozastaveno'}</Text>
      <View style={styles.progress}>
        <View style={styles.progressFill} />
      </View>
      <View style={styles.times}>
        <Text style={styles.time}>{formatTime(track.durationMs * MOCK_PROGRESS)}</Text>
        <Text style={styles.time}>{formatTime(track.durationMs)}</Text>
      </View>
      {status === 'loggedIn' && (
        <Text style={styles.account}>{problem ?? 'Spotify připojeno (ukázková data)'}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    width: '25%',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: colors.panel,
  },
  cover: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 12,
  },
  title: {
    marginTop: 20,
    color: colors.text,
    fontSize: 26,
    fontWeight: '700',
  },
  artist: {
    marginTop: 4,
    color: colors.textMuted,
    fontSize: 20,
  },
  status: {
    marginTop: 16,
    color: colors.accent,
    fontSize: 20,
    fontWeight: '700',
  },
  progress: {
    height: 8,
    marginTop: 12,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: colors.track,
  },
  progressFill: {
    width: `${MOCK_PROGRESS * 100}%`,
    height: '100%',
    backgroundColor: colors.accent,
  },
  times: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  time: {
    color: colors.textMuted,
    fontSize: 16,
  },
  account: {
    marginTop: 16,
    color: colors.textMuted,
    fontSize: 16,
  },
});
