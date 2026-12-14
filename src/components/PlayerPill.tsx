import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { useAuthStore } from '../spotify/useAuthStore';
import { usePlayerStore } from '../spotify/usePlayerStore';
import { colors } from '../theme';
import { formatTime } from './formatTime';

const COLLAPSE_AFTER_MS = 10_000;

/** True for a while after the track changes. Without a track it stays true. */
function useExpanded(track: string | null) {
  const [state, setState] = useState({ track, hidden: false });
  if (state.track !== track) {
    setState({ track, hidden: false });
  }

  useEffect(() => {
    if (track === null) {
      return;
    }
    const timer = setTimeout(() => setState({ track, hidden: true }), COLLAPSE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [track]);

  return state.track !== track || !state.hidden;
}

/**
 * The full screen layout shows Spotify as a floating bar over the slide. Some time
 * after a new track starts it shrinks to the title and a progress line.
 */
export function PlayerPill() {
  const status = useAuthStore((state) => state.status);
  const authProblem = useAuthStore((state) => state.problem);
  const playback = usePlayerStore((state) => state.playback);
  const playerProblem = usePlayerStore((state) => state.problem);
  const skipping = usePlayerStore((state) => state.skipping);
  const problem = status === 'loggedIn' ? (authProblem ?? playerProblem) : null;
  // Ads and the like have no ID, so the title tells them apart.
  const track = status === 'loggedIn' && playback ? (playback.itemId ?? playback.title) : null;
  const expanded = useExpanded(track);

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

  // A problem has to be readable, so it brings the whole bar back.
  if (playback && !expanded && !problem) {
    return (
      <>
        <Text style={styles.label} numberOfLines={1}>
          {playback.title} · {formatTime(progressMs)} / {formatTime(playback.durationMs)}
        </Text>
        <View style={styles.line}>
          <View style={[styles.progressFill, { width: `${share * 100}%` }]} />
        </View>
      </>
    );
  }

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
    width: 440,
    height: 60,
    paddingLeft: 10,
    paddingRight: 18,
    borderRadius: 30,
    backgroundColor: colors.panel,
  },
  dimmed: { opacity: 0.5 },
  cover: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.track,
  },
  text: {
    flex: 1,
    marginHorizontal: 12,
  },
  title: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 12,
  },
  progress: {
    height: 3,
    marginTop: 4,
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
    fontSize: 12,
    fontWeight: '700',
  },
  time: {
    marginTop: 2,
    color: colors.textMuted,
    fontSize: 12,
  },
  label: {
    position: 'absolute',
    left: 16,
    bottom: 14,
    maxWidth: 420,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: colors.panel,
    color: colors.text,
    fontSize: 13,
  },
  line: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 5,
    backgroundColor: colors.track,
  },
});
