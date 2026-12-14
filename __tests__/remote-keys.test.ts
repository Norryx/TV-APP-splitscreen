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
    ['select', 'togglePlayback'],
    ['playPause', 'togglePlayback'],
    ['play', 'play'],
    ['pause', 'pause'],
    ['longBack', 'openSettings'],
  ])('mapuje %s na %s', (eventType, action) => {
    expect(release(eventType)).toBe(action);
  });

  it('bere lehce podržené tlačítko jako obyčejný stisk', () => {
    expect(release('longRight')).toBe('nextSlide');
    expect(release('longSelect')).toBe('togglePlayback');
  });

  it('reaguje jen na uvolnění tlačítka', () => {
    expect(mapRemoteEvent({ eventType: 'longRight', eventKeyAction: 0 })).toBeNull();
  });

  it('ignoruje neznámé události', () => {
    expect(release('focus')).toBeNull();
    expect(release('toString')).toBeNull();
  });
});
