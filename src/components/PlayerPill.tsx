import { Image, StyleSheet, Text, View } from 'react-native';

import { useAuthStore } from '../spotify/useAuthStore';
import { usePlayerStore } from '../spotify/usePlayerStore';
import { colors } from '../theme';
import { formatTime } from './formatTime';

/** The full screen layout shows Spotify as a floating bar over the slide. */
export function PlayerPill() {
  const status = useAuthStore((state) => state.status);
  const authProblem = useAuthStore((state) => state.problem);
  const playback = usePlayerStore((state) => state.playback);
  const playerProblem = usePlayerStore((state) => state.problem);
  const skipping = usePlayerStore((state) => state.skipping);
  const problem = status === 'loggedIn' ? (authProblem ?? playerProblem) : null;

  let title = 'Spotify';
  let subtitle = '';
  if (status === 'loggedOut') {
    title = 'Spotify není připojené';
    subtitle = 'Stiskni OK pro přihlášení';
  } else if (playback) {
    title = playback.title;
    subtitle = playback.artist;
  } else if (playback === null) {
    title = 'Nic nehraje';
    subtitle = 'Spusť Spotify, zařízení vybereš v Nastavení';
  } else if (status === 'loggedIn' && !problem) {
    title = 'Načítám Spotify…';
  }

  const progressMs = playback ? Math.min(playback.progressMs, playback.durationMs) : 0;
  const share = playback && playback.durationMs > 0 ? progressMs / playback.durationMs : 0;

  return (
    <View style={styles.anchor}>
      <View style={[styles.pill, skipping && styles.dimmed]}>
        {playback?.coverUrl ? (
          <Image source={{ uri: playback.coverUrl }} style={styles.cover} />
        ) : (
          <View style={styles.cover} />
        )}
        <View style={styles.text}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {problem ?? subtitle}
          </Text>
          {playback ? (
            <View style={styles.progress}>
              <View style={[styles.progressFill, { width: `${share * 100}%` }]} />
            </View>
          ) : null}
        </View>
        {playback ? (
          <View style={styles.side}>
            <Text style={styles.status}>{playback.isPlaying ? 'Hraje' : 'Pozastaveno'}</Text>
            <Text style={styles.time}>
              {formatTime(progressMs)} / {formatTime(playback.durationMs)}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  anchor: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 20,
    alignItems: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 560,
    height: 80,
    paddingLeft: 12,
    paddingRight: 24,
    borderRadius: 40,
    backgroundColor: colors.panel,
  },
  dimmed: { opacity: 0.5 },
  cover: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.track,
  },
  text: {
    flex: 1,
    marginHorizontal: 14,
  },
  title: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 14,
  },
  progress: {
    height: 4,
    marginTop: 6,
    borderRadius: 2,
    overflow: 'hidden',
    backgroundColor: colors.track,
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.accent,
  },
  side: { alignItems: 'flex-end' },
  status: {
    color: colors.accent,
    fontSize: 14,
    fontWeight: '700',
  },
  time: {
    marginTop: 4,
    color: colors.textMuted,
    fontSize: 14,
  },
});
