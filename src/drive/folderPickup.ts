import { create } from 'zustand';

import type { AuthDeps, Login } from '../spotify/authStore';
import { parseFolderId } from './driveClient';

export type PickupDeps = Pick<
  AuthDeps,
  'workerUrl' | 'randomHex' | 'sha256Hex' | 'fetch' | 'sleep' | 'now'
>;

export interface FolderPickupState {
  /** Not null while the QR code screen is open. */
  pickup: Login | null;
  open: () => Promise<void>;
  close: () => void;
}

const POLL_MS = 3000;
const TIMEOUT_MS = 10 * 60 * 1000;

/** Gets a Drive folder link that the phone sends through the Worker. */
export function createFolderPickupStore(deps: PickupDeps, onFolder: (folderId: string) => void) {
  // Bumped whenever the screen opens or closes, so an old poll loop stops.
  let run = 0;

  return create<FolderPickupState>()((set) => ({
    pickup: null,

    open: async () => {
      if (!deps.workerUrl) {
        set({ pickup: { step: 'unconfigured' } });
        return;
      }
      const current = ++run;
      set({ pickup: { step: 'preparing' } });
      const secret = deps.randomHex();
      const sid = await deps.sha256Hex(secret);
      if (current !== run) {
        return;
      }
      set({
        pickup: {
          step: 'waiting',
          url: `${deps.workerUrl}/folder?s=${sid}`,
          code: sid.slice(0, 6).toUpperCase(),
        },
      });

      const deadline = deps.now() + TIMEOUT_MS;
      while (current === run && deps.now() < deadline) {
        await deps.sleep(POLL_MS);
        if (current !== run) {
          return;
        }
        try {
          const response = await deps.fetch(`${deps.workerUrl}/folder-session`, {
            headers: { Authorization: `Bearer ${secret}` },
          });
          const body = await response.json();
          const folderId = body.status === 'ready' ? parseFolderId(String(body.folderId)) : '';
          if (current === run && folderId) {
            run++;
            set({ pickup: null });
            onFolder(folderId);
            return;
          }
        } catch {
          // The network or the Worker may be briefly unreachable; keep asking.
        }
      }
      if (current === run) {
        set({ pickup: { step: 'expired' } });
      }
    },

    close: () => {
      run++;
      set({ pickup: null });
    },
  }));
}
