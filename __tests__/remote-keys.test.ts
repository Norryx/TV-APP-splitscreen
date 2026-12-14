import { mapRemoteEvent, type RemoteAction } from '../src/input/remoteKeys';

const release = (eventType: string) => mapRemoteEvent({ eventType, eventKeyAction: 1 });

describe('mapRemoteEvent', () => {
  it.each<[string, RemoteAction]>([
    ['left', 'previousSlide'],
    ['right', 'nextSlide'],
    ['up', 'previousTrack'],
    ['down', 'nextTrack'],
    ['channelUp', 'previousTrack'],
    ['channelDown', 'nextTrack'],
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

  it('podržení další skladby přetáčí od stisku do uvolnění', () => {
    expect(mapRemoteEvent({ eventType: 'longDown', eventKeyAction: 0 })).toBe('seekForwardStart');
    expect(release('longDown')).toBe('seekForwardEnd');
    expect(release('down')).toBe('nextTrack');
  });

  it('reaguje jen na uvolnění tlačítka', () => {
    expect(mapRemoteEvent({ eventType: 'longRight', eventKeyAction: 0 })).toBeNull();
  });

  it('ignoruje neznámé události', () => {
    expect(release('focus')).toBeNull();
    expect(release('toString')).toBeNull();
  });
});
