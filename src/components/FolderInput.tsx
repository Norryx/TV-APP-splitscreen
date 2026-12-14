import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { useDashboardStore } from '../state/dashboardStore';
import { colors } from '../theme';

/** Typing the folder ID by hand, for when the phone cannot be used. */
export function FolderInput() {
  const [value, setValue] = useState('');

  return (
    <View>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={setValue}
        onSubmitEditing={() => useDashboardStore.getState().submitFolder(value)}
        placeholder="ID složky nebo odkaz"
        placeholderTextColor={colors.textMuted}
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="done"
      />
      <Text style={styles.hint}>Potvrď na klávesnici. Zpět se vrátí bez změny.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    height: 64,
    paddingHorizontal: 20,
    borderRadius: 8,
    backgroundColor: colors.track,
    color: colors.text,
    fontSize: 24,
  },
  hint: { marginTop: 16, color: colors.textMuted, fontSize: 20 },
});
