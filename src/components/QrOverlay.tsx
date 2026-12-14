import { StyleSheet, Text, View } from 'react-native';

import type { Login } from '../spotify/authStore';
import { colors } from '../theme';
import { QrCode } from './QrCode';

interface Props {
  state: Login;
  heading: string;
  hint: string;
}

const MESSAGES = {
  preparing: 'Připravuji kód…',
  expired: 'Platnost kódu vypršela. Stiskni OK pro nový.',
  unconfigured: 'V souboru .env chybí EXPO_PUBLIC_AUTH_WORKER_URL.',
};

/** A full screen QR code that the phone continues from. */
export function QrOverlay({ state, heading, hint }: Props) {
  return (
    <View style={styles.overlay}>
      {state.step === 'waiting' ? (
        <View style={styles.row}>
          <QrCode value={state.url} size={360} />
          <View style={styles.text}>
            <Text style={styles.heading}>{heading}</Text>
            <Text style={styles.body}>Naskenuj kód telefonem a zkontroluj, že ukazuje:</Text>
            <Text style={styles.code}>{state.code}</Text>
            <Text style={styles.hint}>{hint}</Text>
          </View>
        </View>
      ) : (
        <Text style={styles.body}>{MESSAGES[state.step]}</Text>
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
