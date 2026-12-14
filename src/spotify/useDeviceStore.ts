import { createDeviceStore } from './deviceStore';
import { spotifyClient } from './usePlayerStore';

export const useDeviceStore = createDeviceStore(spotifyClient);
