export type RemoteAction =
  | 'previousSlide'
  | 'nextSlide'
  | 'previousTrack'
  | 'nextTrack'
  | 'togglePlayback'
  | 'play'
  | 'pause'
  | 'openSettings';

export interface RemoteEvent {
  eventType: string;
  // Typed as string by React Native, sent as a number by Android.
  eventKeyAction?: number | string;
}

const KEY_UP = 1;

// Holding a key slightly longer turns "left" into "longLeft", so both do the same.
const ACTIONS: Record<string, RemoteAction> = {
  left: 'previousSlide',
  longLeft: 'previousSlide',
  right: 'nextSlide',
  longRight: 'nextSlide',
  up: 'previousTrack',
  longUp: 'previousTrack',
  channelUp: 'previousTrack',
  longChannelUp: 'previousTrack',
  down: 'nextTrack',
  longDown: 'nextTrack',
  channelDown: 'nextTrack',
  longChannelDown: 'nextTrack',
  previous: 'previousTrack',
  next: 'nextTrack',
  select: 'togglePlayback',
  longSelect: 'togglePlayback',
  playPause: 'togglePlayback',
  longPlayPause: 'togglePlayback',
  play: 'play',
  pause: 'pause',
  longBack: 'openSettings',
};

export function mapRemoteEvent(event: RemoteEvent): RemoteAction | null {
  // Long presses are reported on key down and key up; react once, on key up.
  if (Number(event.eventKeyAction) !== KEY_UP) {
    return null;
  }
  return Object.hasOwn(ACTIONS, event.eventType) ? ACTIONS[event.eventType] : null;
}
