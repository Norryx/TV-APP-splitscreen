import { existsSync } from 'fs';
import { resolve } from 'path';

import appConfig from '../app.json';

describe('TV konfigurace', () => {
  const [plugin, options] = appConfig.expo.plugins[0] as [
    string,
    { isTV: boolean; androidTVBanner: string; androidTVIcon: string },
  ];

  it('vynucuje TV build bez proměnné EXPO_TV', () => {
    expect(plugin).toBe('@react-native-tvos/config-tv');
    expect(options.isTV).toBe(true);
  });

  it('odkazuje na existující banner a ikonu', () => {
    expect(existsSync(resolve(__dirname, '..', options.androidTVBanner))).toBe(true);
    expect(existsSync(resolve(__dirname, '..', options.androidTVIcon))).toBe(true);
  });
});
