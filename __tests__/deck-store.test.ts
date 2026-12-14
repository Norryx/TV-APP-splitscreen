import { createDeckStore } from '../src/decks/deckStore';
import { DriveError, type DriveDeck } from '../src/drive/driveClient';
import { memoryStorage } from './memoryStorage';

const source = { apiKey: 'key', folderId: 'folder1' };
const deck = (id: string, modifiedTime = 't1'): DriveDeck => ({ id, name: id, modifiedTime });

function setup(storage = memoryStorage(), decks = [deck('a'), deck('b')]) {
  const listDecks = jest.fn(async () => decks);
  const store = createDeckStore({ storage, source, listDecks });
  return { storage, listDecks, state: () => store.getState() };
}

describe('deck store', () => {
  it('po startu stáhne a otevře první prezentaci', async () => {
    const { storage, state } = setup();
    await state().start();
    expect(state().current?.id).toBe('a');
    expect(storage.downloads).toBe(1);
  });

  it('stahuje znovu jen po změně modifiedTime', async () => {
    const { storage, listDecks, state } = setup();
    await state().start();
    await state().refresh();
    expect(storage.downloads).toBe(1);

    listDecks.mockResolvedValue([deck('a', 't2')]);
    await state().refresh();
    expect(storage.downloads).toBe(2);
    expect(state().current?.version).toBe('t2');
  });

  it('smaže soubory prezentací, které ze složky zmizely', async () => {
    const { storage, listDecks, state } = setup();
    await state().start();
    await state().openDeck('b');
    listDecks.mockResolvedValue([deck('b')]);
    await state().refresh();
    expect([...storage.files]).toEqual(['b']);
  });

  it('pamatuje si prezentaci a stránku a přehraje je bez sítě', async () => {
    const first = setup();
    await first.state().start();
    await first.state().openDeck('b');
    first.state().setPageCount(10);
    first.state().stepPage(1);
    first.state().stepPage(1);

    const second = setup(first.storage);
    second.storage.offline = true;
    second.listDecks.mockRejectedValue(new DriveError('Bez připojení k internetu.'));
    await second.state().start();
    expect(second.state().current?.id).toBe('b');
    expect(second.state().page).toBe(3);
    expect(second.state().error).toBe('Bez připojení k internetu.');
  });

  it('nepřejde mimo rozsah stránek', async () => {
    const { state } = setup();
    await state().start();
    state().setPageCount(2);
    state().stepPage(-1);
    expect(state().page).toBe(1);
    state().stepPage(1);
    state().stepPage(1);
    expect(state().page).toBe(2);
  });

  it('automatický posun se na konci vrací na začátek', async () => {
    const { state } = setup();
    await state().start();
    state().setPageCount(2);
    state().autoAdvance();
    state().autoAdvance();
    expect(state().page).toBe(1);
  });

  it('poškozený soubor zahodí a příště stáhne znovu', async () => {
    const { storage, state } = setup();
    await state().start();
    state().reportBrokenDeck();
    expect(state().current).toBeNull();
    expect(state().error).toContain('poškozený');
    await state().openDeck('a');
    expect(storage.downloads).toBe(2);
  });

  it('prázdná složka skončí hláškou', async () => {
    const { state } = setup(memoryStorage(), []);
    await state().start();
    expect(state().error).toBe('Ve složce není žádné PDF.');
  });

  it('pamatuje si rozložení i po změně složky v .env', async () => {
    const first = setup();
    await first.state().start();
    expect(first.state().layout).toBe('split');
    first.state().toggleLayout();

    const store = createDeckStore({
      storage: first.storage,
      source: { ...source, folderId: 'folder2' },
      listDecks: first.listDecks,
    });
    await store.getState().start();
    expect(store.getState().layout).toBe('full');
  });

  it('po změně složky smaže staré prezentace a nastavení si nechá', async () => {
    const { storage, listDecks, state } = setup();
    await state().start();
    state().toggleLayout();
    listDecks.mockResolvedValue([deck('c')]);
    await state().setFolder('folder2');
    expect(listDecks).toHaveBeenLastCalledWith({ apiKey: 'key', folderId: 'folder2' });
    expect([...storage.files]).toEqual(['c']);
    expect(state().current?.id).toBe('c');
    expect(state().layout).toBe('full');
    expect(state().customFolder).toBe(true);

    const second = setup(storage, [deck('c')]);
    await second.state().start();
    expect(second.listDecks).toHaveBeenLastCalledWith({ apiKey: 'key', folderId: 'folder2' });

    await second.state().setFolder('');
    expect(second.listDecks).toHaveBeenLastCalledWith(source);
    expect(second.state().customFolder).toBe(false);
  });

  it('opožděný výpis staré složky nepřepíše novou', async () => {
    const { listDecks, state } = setup();
    await state().start();
    let answer: (decks: DriveDeck[]) => void = () => {};
    listDecks.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const slow = state().refresh();
    listDecks.mockResolvedValue([deck('c')]);
    await state().setFolder('folder2');
    answer([deck('a')]);
    await slow;
    expect(state().decks.map((item) => item.id)).toEqual(['c']);
  });

  it('nedostupná složka nechá staré prezentace být', async () => {
    const { storage, listDecks, state } = setup();
    await state().start();
    listDecks.mockRejectedValue(new DriveError('Složka nebyla nalezena.'));
    await state().setFolder('spatnaSlozka');
    expect(state().error).toBe('Složka nebyla nalezena.');
    expect(state().current?.id).toBe('a');
    expect(state().customFolder).toBe(false);
    expect([...storage.files]).toEqual(['a']);
  });

  it('přežije poškozený stavový soubor', async () => {
    const storage = memoryStorage();
    storage.state = '{nesmysl';
    const { state } = setup(storage);
    await state().start();
    expect(state().current?.id).toBe('a');
  });
});
