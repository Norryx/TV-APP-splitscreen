import { StyleSheet, Text, View } from 'react-native';

import { useAuthStore } from '../spotify/useAuthStore';
import { colors } from '../theme';
import { QrCode } from './QrCode';

const MESSAGES = {
  preparing: 'Připravuji přihlášení…',
  expired: 'Platnost kódu vypršela. Stiskni OK pro nový.',
  unconfigured: 'V souboru .env chybí EXPO_PUBLIC_AUTH_WORKER_URL.',
};

export function LoginOverlay() {
  const login = useAuthStore((state) => state.login);
  if (!login) {
    return null;
  }

  return (
    <View style={styles.overlay}>
      {login.step === 'waiting' ? (
        <View style={styles.row}>
          <QrCode value={login.url} size={360} />
          <View style={styles.text}>
            <Text style={styles.heading}>Přihlášení ke Spotify</Text>
            <Text style={styles.body}>Naskenuj kód telefonem a zkontroluj, že ukazuje:</Text>
            <Text style={styles.code}>{login.code}</Text>
            <Text style={styles.hint}>
              Po přihlášení to může trvat až minutu. Zpět (podržet) zavře.
            </Text>
          </View>
        </View>
      ) : (
        <Text style={styles.body}>{MESSAGES[login.step]}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 48 },
  text: { width: 420 },
  heading: { color: colors.text, fontSize: 36, fontWeight: '700' },
  body: { marginTop: 16, color: colors.text, fontSize: 24 },
  code: {
    marginTop: 12,
    color: colors.accent,
    fontSize: 56,
    fontWeight: '700',
    letterSpacing: 8,
  },
  hint: { marginTop: 24, color: colors.textMuted, fontSize: 18 },
});
