import { StyleSheet, Text, View } from 'react-native';

import { useDashboardStore } from '../state/dashboardStore';
import { MOCK_SLIDES } from '../state/mockData';
import { colors } from '../theme';

export function SlidePanel() {
  const slideIndex = useDashboardStore((state) => state.slideIndex);
  const slide = MOCK_SLIDES[slideIndex];

  return (
    <View style={[styles.panel, { backgroundColor: slide.color }]}>
      <Text style={styles.title}>{slide.title}</Text>
      <Text style={styles.counter}>
        {slideIndex + 1} / {MOCK_SLIDES.length}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    width: '75%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: colors.text,
    fontSize: 64,
    fontWeight: '700',
  },
  counter: {
    position: 'absolute',
    right: 24,
    bottom: 24,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: colors.background,
    color: colors.text,
    fontSize: 22,
  },
});
