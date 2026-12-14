import { createSpotifyClient, parsePlayback } from '../src/spotify/client';

const reply = (status: number, body?: unknown, headers: Record<string, string> = {}) =>
  ({
    status,
    ok: status >= 200 && status < 300,
    headers: { get: (name: string) => headers[name] ?? null },
    json: async () => {
      if (body === undefined) {
        throw new Error('no body');
      }
      return body;
    },
    text: async () =>
      typeof body === 'string' ? body : body === undefined ? '' : JSON.stringify(body),
  }) as unknown as Response;

function setup(...replies: Response[]) {
  const fetchFn = jest.fn();
  replies.forEach((response) => fetchFn.mockResolvedValueOnce(response));
  const getToken = jest.fn(async (force?: boolean) => (force ? 'new' : 'old'));
  return { client: createSpotifyClient(getToken, fetchFn), fetchFn, getToken };
}

const track = {
  is_playing: true,
  progress_ms: 1000,
  currently_playing_type: 'track',
  device: { name: 'Bed TV' },
  item: {
    id: 't1',
    name: 'Song',
    duration_ms: 2000,
    artists: [{ name: 'A' }, { name: 'B' }],
    album: { images: [{ url: 'big' }, { url: 'small' }] },
  },
};

describe('spotify client', () => {
  it('čte skladbu, podcast i reklamu', () => {
    expect(parsePlayback(track)).toMatchObject({
      itemId: 't1',
      artist: 'A, B',
      coverUrl: 'big',
      deviceName: 'Bed TV',
    });
    const episode = { id: 'e', name: 'Ep', images: [{ url: 'ep' }], show: { name: 'Show' } };
    expect(parsePlayback({ item: episode })).toMatchObject({ artist: 'Show', coverUrl: 'ep' });
    expect(parsePlayback({ item: null, currently_playing_type: 'ad' })).toMatchObject({
      itemId: null,
      title: 'Reklama',
    });
  });

  it('204 znamená žádné aktivní zařízení', async () => {
    const { client } = setup(reply(204));
    expect(await client.getPlayback()).toEqual({ ok: true, value: null });
  });

  it('po 401 obnoví token a zkusí to jednou znovu', async () => {
    const { client, fetchFn, getToken } = setup(reply(401), reply(200, track));
    expect(await client.getPlayback()).toMatchObject({ ok: true });
    expect(getToken).toHaveBeenLastCalledWith(true);
    expect(fetchFn.mock.calls[1][1].headers.Authorization).toBe('Bearer new');

    const twice = setup(reply(401), reply(401));
    expect(await twice.client.send('next')).toEqual({
      ok: false,
      error: { kind: 'unauthorized' },
    });
    expect(twice.fetchFn).toHaveBeenCalledTimes(2);
  });

  it('rozlišuje chyby příkazů', async () => {
    const cases = [
      [reply(404, { error: { reason: 'NO_ACTIVE_DEVICE' } }), { kind: 'noDevice' }],
      [reply(403, { error: { reason: 'UNKNOWN' } }), { kind: 'restricted' }],
      [reply(403, { error: { reason: 'PREMIUM_REQUIRED' } }), { kind: 'premium' }],
      [
        reply(403, 'Active premium subscription required for the owner of the app.'),
        { kind: 'ownerPremium' },
      ],
      [reply(429, {}, { 'Retry-After': '7' }), { kind: 'rateLimited', retryAfterMs: 7000 }],
      [reply(429, { error: { reason: 'QUOTA_EXCEEDED' } }), { kind: 'quota' }],
      [reply(502), { kind: 'server' }],
    ] as const;
    for (const [response, error] of cases) {
      expect(await setup(response).client.send('pause')).toMatchObject({ ok: false, error });
    }
  });

  it('403 při čtení stavu je odmítnutý účet', async () => {
    const { client } = setup(reply(403, 'User not registered'));
    expect(await client.getPlayback()).toEqual({ ok: false, error: { kind: 'forbidden' } });
  });

  it('vypíše zařízení s ID a přepne na vybrané', async () => {
    const list = {
      devices: [
        { id: 'tv', name: 'Televize', is_active: true, is_restricted: false },
        { id: null, name: 'Bez ID' },
      ],
    };
    const { client, fetchFn } = setup(reply(200, list), reply(204));
    expect(await client.getDevices()).toEqual({
      ok: true,
      value: [{ id: 'tv', name: 'Televize', active: true, restricted: false }],
    });
    await client.transfer('tv');
    expect(fetchFn).toHaveBeenLastCalledWith(
      'https://api.spotify.com/v1/me/player',
      expect.objectContaining({ method: 'PUT', body: '{"device_ids":["tv"]}' }),
    );
  });

  it('posun pošle pozici v celých milisekundách', async () => {
    const { client, fetchFn } = setup(reply(204));
    expect(await client.seek(12_345.6)).toEqual({ ok: true, value: null });
    expect(fetchFn).toHaveBeenCalledWith(
      'https://api.spotify.com/v1/me/player/seek?position_ms=12346',
      expect.objectContaining({ method: 'PUT' }),
    );
  });

  it('pošle správnou metodu a přijme i 200', async () => {
    const { client, fetchFn } = setup(reply(200), reply(204));
    expect(await client.send('play')).toEqual({ ok: true, value: null });
    await client.send('previous');
    expect(fetchFn.mock.calls.map(([url, init]) => [init.method, url.split('/v1')[1]])).toEqual([
      ['PUT', '/me/player/play'],
      ['POST', '/me/player/previous'],
    ]);
  });
});
