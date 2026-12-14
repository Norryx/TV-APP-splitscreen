import { Image, StyleSheet, Text, View } from 'react-native';

import type { Playback } from '../spotify/client';
import { useAuthStore } from '../spotify/useAuthStore';
import { usePlayerStore } from '../spotify/usePlayerStore';
import { colors } from '../theme';

function formatTime(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function NowPlaying({ playback }: { playback: Playback }) {
  const skipping = usePlayerStore((state) => state.skipping);
  const { title, artist, coverUrl, isPlaying, deviceName, durationMs } = playback;
  const progressMs = Math.min(playback.progressMs, durationMs);
  const share = durationMs > 0 ? progressMs / durationMs : 0;

  return (
    <View style={skipping && styles.dimmed}>
      {coverUrl ? (
        <Image source={{ uri: coverUrl }} style={styles.cover} />
      ) : (
        <View style={styles.cover} />
      )}
      <Text style={styles.title} numberOfLines={2}>
        {title}
      </Text>
      <Text style={styles.artist} numberOfLines={1}>
        {artist}
      </Text>
      <Text style={styles.status}>{isPlaying ? 'Hraje' : 'Pozastaveno'}</Text>
      <View style={styles.progress}>
        <View style={[styles.progressFill, { width: `${share * 100}%` }]} />
      </View>
      <View style={styles.times}>
        <Text style={styles.time}>{formatTime(progressMs)}</Text>
        <Text style={styles.time}>{formatTime(durationMs)}</Text>
      </View>
      <Text style={styles.note} numberOfLines={1}>
        {deviceName}
      </Text>
    </View>
  );
}

function Message({ title, hint }: { title: string; hint?: string }) {
  return (
    <View>
      <Text style={styles.title}>{title}</Text>
      {hint && <Text style={styles.status}>{hint}</Text>}
    </View>
  );
}

export function PlayerPanel() {
  const status = useAuthStore((state) => state.status);
  const authProblem = useAuthStore((state) => state.problem);
  const playback = usePlayerStore((state) => state.playback);
  const playerProblem = usePlayerStore((state) => state.problem);
  const problem = authProblem ?? playerProblem;

  let content = null;
  if (status === 'loggedOut') {
    content = <Message title="Spotify není připojené" hint="Stiskni OK pro přihlášení" />;
  } else if (playback) {
    content = <NowPlaying playback={playback} />;
  } else if (playback === null) {
    content = <Message title="Nic nehraje" hint="Spusť Spotify na TV nebo v mobilu" />;
  } else if (status === 'loggedIn' && !problem) {
    content = <Message title="Načítám Spotify…" />;
  }

  return (
    <View style={styles.panel}>
      {content}
      {status === 'loggedIn' && problem && <Text style={styles.note}>{problem}</Text>}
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
  dimmed: { opacity: 0.5 },
  cover: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 12,
    backgroundColor: colors.track,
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
  note: {
    marginTop: 16,
    color: colors.textMuted,
    fontSize: 16,
  },
});
