import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

import type { AuthDeps } from './authStore';

const KEY = 'spotify-tokens';

export const platform: AuthDeps = {
  workerUrl: process.env.EXPO_PUBLIC_AUTH_WORKER_URL?.replace(/\/+$/, ''),
  storage: {
    load: () => SecureStore.getItemAsync(KEY),
    save: (value) => SecureStore.setItemAsync(KEY, value),
    clear: () => SecureStore.deleteItemAsync(KEY),
  },
  randomHex: () =>
    Array.from(Crypto.getRandomBytes(32), (byte) => byte.toString(16).padStart(2, '0')).join(''),
  sha256Hex: (value) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, value),
  fetch: (input, init) => fetch(input, init),
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};
