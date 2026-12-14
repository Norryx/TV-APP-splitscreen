import { DriveError, listDecks, parseFolderId } from '../src/drive/driveClient';

const source = { apiKey: 'key', folderId: 'folder1' };
const folder = { mimeType: 'application/vnd.google-apps.folder' };

const respond = (...replies: [number, unknown][]) => {
  const mock = jest.fn();
  replies.forEach(([status, body]) =>
    mock.mockResolvedValueOnce({ ok: status < 300, status, json: async () => body }),
  );
  return mock;
};

describe('parseFolderId', () => {
  it('přijme ID i celý odkaz', () => {
    expect(parseFolderId(' abc_1-2 ')).toBe('abc_1-2');
    expect(parseFolderId('https://drive.google.com/drive/folders/abc123?usp=sharing')).toBe(
      'abc123',
    );
    expect(parseFolderId("x' or '1")).toBe('');
  });
});

describe('listDecks', () => {
  it('projde všechny stránky výsledků', async () => {
    const fetchMock = respond(
      [200, folder],
      [200, { files: [{ id: 'a' }], nextPageToken: 'next' }],
      [200, { files: [{ id: 'b' }] }],
    );
    await expect(listDecks(source, fetchMock)).resolves.toEqual([{ id: 'a' }, { id: 'b' }]);
    expect(fetchMock.mock.calls[2][0]).toContain('pageToken=next');
  });

  it.each([
    [404, 'nebyla nalezena'],
    [403, 'API klíč'],
    [500, 'chybu 500'],
  ])('přeloží stav %i na srozumitelnou hlášku', async (status, message) => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    await expect(listDecks(source, respond([status, {}]))).rejects.toThrow(message);
  });

  it('pozná ID, které není složka', async () => {
    const fetchMock = respond([200, { mimeType: 'application/pdf' }]);
    await expect(listDecks(source, fetchMock)).rejects.toThrow('nepatří složce');
  });

  it('hlásí výpadek sítě', async () => {
    const fetchMock = jest.fn().mockRejectedValue(new TypeError('Network request failed'));
    await expect(listDecks(source, fetchMock)).rejects.toThrow(DriveError);
  });

  it('bez nastavení nic nevolá', async () => {
    const fetchMock = jest.fn();
    await expect(listDecks({ apiKey: '', folderId: '' }, fetchMock)).rejects.toThrow('.env');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
