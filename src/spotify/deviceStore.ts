import { create } from 'zustand';

import type { ApiError, Device, SpotifyClient } from './client';

export interface DeviceState {
  /** Null while the list is being fetched. */
  devices: Device[] | null;
  problem: string | null;
  load: () => Promise<void>;
  /** True when Spotify accepted the move. */
  transfer: (id: string) => Promise<boolean>;
}

const messageOf = (error: ApiError) => {
  switch (error.kind) {
    case 'premium':
      return 'Přepnutí vyžaduje Spotify Premium.';
    case 'noDevice':
      return 'Zařízení už není dostupné.';
    case 'rateLimited':
    case 'quota':
      return 'Spotify omezuje požadavky, zkus to za chvíli.';
    case 'offline':
      return 'Spotify není dostupné.';
    default:
      return 'Spotify požadavek odmítlo.';
  }
};

export function createDeviceStore(client: SpotifyClient) {
  // Only the latest request for the list may fill it.
  let request = 0;

  return create<DeviceState>()((set) => ({
    devices: null,
    problem: null,

    load: async () => {
      const current = ++request;
      set({ devices: null, problem: null });
      const result = await client.getDevices();
      if (current !== request) {
        return;
      }
      set(
        result.ok ? { devices: result.value } : { devices: [], problem: messageOf(result.error) },
      );
    },

    transfer: async (id) => {
      set({ problem: null });
      const result = await client.transfer(id);
      if (!result.ok) {
        set({ problem: messageOf(result.error) });
      }
      return result.ok;
    },
  }));
}
