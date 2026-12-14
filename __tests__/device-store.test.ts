import type { Device, Result, SpotifyClient } from '../src/spotify/client';
import { createDeviceStore } from '../src/spotify/deviceStore';

const tv: Device = { id: 'tv', name: 'Televize', active: false, restricted: false };

function setup(overrides: Partial<SpotifyClient>) {
  const client = {
    getDevices: async (): Promise<Result<Device[]>> => ({ ok: true, value: [tv] }),
    transfer: async (): Promise<Result<null>> => ({ ok: true, value: null }),
    ...overrides,
  } as SpotifyClient;
  return createDeviceStore(client);
}

describe('device store', () => {
  it('načte zařízení', async () => {
    const store = setup({});
    await store.getState().load();
    expect(store.getState().devices).toEqual([tv]);
  });

  it('chybu přepnutí ukáže a vrátí false', async () => {
    const store = setup({
      transfer: async () => ({ ok: false, error: { kind: 'noDevice' } }),
    });
    expect(await store.getState().transfer('tv')).toBe(false);
    expect(store.getState().problem).toBe('Zařízení už není dostupné.');
  });

  it('opožděná odpověď nepřepíše novější seznam', async () => {
    let answer: (result: Result<Device[]>) => void = () => {};
    const getDevices = jest
      .fn<Promise<Result<Device[]>>, []>()
      .mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
      .mockResolvedValue({ ok: true, value: [tv] });
    const store = setup({ getDevices });
    const first = store.getState().load();
    await store.getState().load();
    answer({ ok: true, value: [] });
    await first;
    expect(store.getState().devices).toEqual([tv]);
  });
});
