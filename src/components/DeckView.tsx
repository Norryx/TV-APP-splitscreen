import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Pdf, { type PdfRef } from 'react-native-pdf';

import type { OpenDeck } from '../decks/deckStore';
import { useDeckStore } from '../decks/useDeckStore';
import { colors } from '../theme';

function DeckDocument({ deck }: { deck: OpenDeck }) {
  const viewer = useRef<PdfRef>(null);
  const page = useDeckStore((state) => state.page);
  const pageCount = useDeckStore((state) => state.pageCount);
  // The page prop stays fixed; later changes go through setPage so nothing reloads.
  const [initialPage] = useState(page);
  const source = useMemo(() => ({ uri: deck.uri, cache: false }), [deck.uri]);

  useEffect(() => {
    if (pageCount) {
      viewer.current?.setPage(page);
    }
  }, [page, pageCount]);

  return (
    <Pdf
      ref={viewer}
      source={source}
      page={initialPage}
      horizontal
      enablePaging
      fitPolicy={2}
      spacing={0}
      minScale={1}
      maxScale={1}
      scrollEnabled={false}
      enableDoubleTapZoom={false}
      trustAllCerts={false}
      style={styles.document}
      onLoadComplete={(count) => useDeckStore.getState().setPageCount(count)}
      onError={() => useDeckStore.getState().reportBrokenDeck()}
    />
  );
}

const BANNER_MS = 10_000;

// Over a slide the message steps aside after a while; the deck menu still shows the error.
function Banner({ message }: { message: string }) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), BANNER_MS);
    return () => clearTimeout(timer);
  }, []);

  return visible ? (
    <View style={styles.banner}>
      <Text style={styles.bannerText}>{message}</Text>
    </View>
  ) : null;
}

export function DeckView() {
  const current = useDeckStore((state) => state.current);
  const page = useDeckStore((state) => state.page);
  const pageCount = useDeckStore((state) => state.pageCount);
  const busy = useDeckStore((state) => state.busy);
  const error = useDeckStore((state) => state.error);
  const layout = useDeckStore((state) => state.layout);
  const message = error ?? busy;

  return (
    <View style={[styles.panel, layout === 'full' && styles.full]}>
      {/* The viewer does not refit after a resize, so a new layout gets a new one. */}
      {current ? (
        <DeckDocument key={`${current.id}:${current.version}:${layout}`} deck={current} />
      ) : null}
      {message && current ? <Banner key={message} message={message} /> : null}
      {message && !current ? (
        <View style={styles.center}>
          <Text style={styles.centerText}>{message}</Text>
          <Text style={styles.hint}>Podržením tlačítka Zpět otevřete nastavení.</Text>
        </View>
      ) : null}
      {current && pageCount ? (
        <Text style={styles.counter}>
          {page} / {pageCount}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    width: '75%',
    backgroundColor: colors.background,
  },
  full: {
    width: '100%',
  },
  document: {
    flex: 1,
    width: '100%',
    backgroundColor: colors.background,
  },
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 48,
  },
  centerText: {
    color: colors.text,
    fontSize: 32,
    fontWeight: '700',
    textAlign: 'center',
  },
  hint: {
    marginTop: 16,
    color: colors.textMuted,
    fontSize: 20,
    textAlign: 'center',
  },
  banner: {
    position: 'absolute',
    top: 24,
    left: 24,
    right: 24,
    padding: 12,
    borderRadius: 8,
    backgroundColor: colors.panel,
  },
  bannerText: {
    color: colors.text,
    fontSize: 20,
    textAlign: 'center',
  },
  counter: {
    position: 'absolute',
    right: 24,
    bottom: 24,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: colors.panel,
    color: colors.text,
    fontSize: 22,
  },
});
