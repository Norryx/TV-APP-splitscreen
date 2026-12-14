import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';

export default function App() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>TV Dashboard</Text>
      <Text style={styles.subtitle}>Prezentace a Spotify na jedné obrazovce</Text>
      <StatusBar hidden />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#101014',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#ffffff',
    fontSize: 48,
    fontWeight: '700',
  },
  subtitle: {
    color: '#c8c8d0',
    fontSize: 24,
    marginTop: 12,
  },
});
