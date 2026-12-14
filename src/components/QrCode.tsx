import createQrCode from 'qrcode-generator';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

const QUIET_MODULES = 4;

/** Draws a QR code with plain views; neighbouring dark modules share one view. */
export function QrCode({ value, size }: { value: string; size: number }) {
  const { count, runs } = useMemo(() => {
    const code = createQrCode(0, 'M');
    code.addData(value);
    code.make();
    const modules = code.getModuleCount();
    const dark: { row: number; start: number; length: number }[] = [];
    for (let row = 0; row < modules; row++) {
      for (let column = 0; column < modules; column++) {
        if (!code.isDark(row, column)) {
          continue;
        }
        const start = column;
        while (column + 1 < modules && code.isDark(row, column + 1)) {
          column++;
        }
        dark.push({ row, start, length: column - start + 1 });
      }
    }
    return { count: modules, runs: dark };
  }, [value]);

  const cell = Math.floor(size / (count + 2 * QUIET_MODULES));
  const side = cell * (count + 2 * QUIET_MODULES);

  return (
    <View style={[styles.background, { width: side, height: side }]}>
      {runs.map(({ row, start, length }) => (
        <View
          key={`${row}-${start}`}
          style={[
            styles.module,
            {
              top: cell * (row + QUIET_MODULES),
              left: cell * (start + QUIET_MODULES),
              width: cell * length,
              height: cell,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  background: { backgroundColor: '#ffffff' },
  module: { position: 'absolute', backgroundColor: '#000000' },
});
