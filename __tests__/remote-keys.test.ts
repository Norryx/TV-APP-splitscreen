import { mapRemoteEvent, type RemoteAction } from '../src/input/remoteKeys';

const release = (eventType: string) => mapRemoteEvent({ eventType, eventKeyAction: 1 });

describe('mapRemoteEvent', () => {
  it.each<[string, RemoteAction]>([
    ['left', 'previousSlide'],
    ['right', 'nextSlide'],
    ['up', 'up'],
    ['down', 'down'],
    ['channelUp', 'up'],
    ['channelDown', 'down'],
    ['previous', 'previousTrack'],
    ['next', 'nextTrack'],
    ['select', 'select'],
    ['playPause', 'togglePlayback'],
    ['play', 'play'],
    ['pause', 'pause'],
    ['longBack', 'openSettings'],
  ])('mapuje %s na %s', (eventType, action) => {
    expect(release(eventType)).toBe(action);
  });

  it('bere lehce podržené tlačítko jako obyčejný stisk', () => {
    expect(release('longRight')).toBe('nextSlide');
    expect(release('longSelect')).toBe('select');
  });

  it('podržení nahoru a dolů hlásí stisk i uvolnění', () => {
    const press = (eventType: string) => mapRemoteEvent({ eventType, eventKeyAction: 0 });
    expect(press('longUp')).toBe('upHoldStart');
    expect(release('longUp')).toBe('upHoldEnd');
    expect(press('longDown')).toBe('downHoldStart');
    expect(release('longDown')).toBe('downHoldEnd');
  });

  it('reaguje jen na uvolnění tlačítka', () => {
    expect(mapRemoteEvent({ eventType: 'longRight', eventKeyAction: 0 })).toBeNull();
  });

  it('ignoruje neznámé události', () => {
    expect(release('focus')).toBeNull();
    expect(release('toString')).toBeNull();
  });
});
