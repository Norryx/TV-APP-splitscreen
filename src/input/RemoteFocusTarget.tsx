import { Pressable, StyleSheet } from 'react-native';

// Android delivers key events to React Native only while some view holds focus.
// It is tiny so that the system focus highlight stays invisible.
export function RemoteFocusTarget() {
  return <Pressable focusable hasTVPreferredFocus style={styles.target} />;
}

const styles = StyleSheet.create({
  target: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 1,
    height: 1,
  },
});
