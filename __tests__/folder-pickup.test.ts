import { createFolderPickupStore, type PickupDeps } from '../src/drive/folderPickup';

function setup(...bodies: unknown[]) {
  let now = 0;
  const fetchFn = jest.fn(async () => ({ json: async () => bodies.shift() ?? {} }) as Response);
  const deps: PickupDeps = {
    workerUrl: 'https://auth.example',
    randomHex: () => 'secret',
    sha256Hex: async () => 'abcdef1234',
    fetch: fetchFn,
    now: () => now,
    sleep: async (ms) => {
      now += ms;
    },
  };
  const onFolder = jest.fn();
  return { store: createFolderPickupStore(deps, onFolder), onFolder, fetchFn };
}

describe('folder pickup', () => {
  it('počká na složku z mobilu, předá ji a zavře se', async () => {
    const { store, onFolder, fetchFn } = setup(
      { status: 'pending' },
      { status: 'ready', folderId: '1AbCdEfGhIj' },
    );
    await store.getState().open();
    expect(onFolder).toHaveBeenCalledWith('1AbCdEfGhIj');
    expect(store.getState().pickup).toBeNull();
    expect(fetchFn).toHaveBeenLastCalledWith('https://auth.example/folder-session', {
      headers: { Authorization: 'Bearer secret' },
    });
  });

  it('bez odpovědi kód vyprší', async () => {
    const { store, onFolder } = setup();
    await store.getState().open();
    expect(store.getState().pickup).toEqual({ step: 'expired' });
    expect(onFolder).not.toHaveBeenCalled();
  });
});
