export type RemoteAction =
  | 'previousSlide'
  | 'nextSlide'
  | 'previousTrack'
  | 'nextTrack'
  /** The up and down keys, kept apart from the media keys: they also move in lists. */
  | 'up'
  | 'down'
  | 'upHoldStart'
  | 'upHoldEnd'
  | 'downHoldStart'
  | 'downHoldEnd'
  | 'select'
  | 'togglePlayback'
  | 'play'
  | 'pause'
  | 'openSettings';

export interface RemoteEvent {
  eventType: string;
  // Typed as string by React Native, sent as a number by Android.
  eventKeyAction?: number | string;
}

const KEY_DOWN = 0;
const KEY_UP = 1;

const HOLD_STARTS: Partial<Record<RemoteAction, RemoteAction>> = {
  upHoldEnd: 'upHoldStart',
  downHoldEnd: 'downHoldStart',
};

// Holding a key slightly longer turns "left" into "longLeft", so both do the same.
// The exception is holding up or down, which seeks within the track.
const ACTIONS: Record<string, RemoteAction> = {
  left: 'previousSlide',
  longLeft: 'previousSlide',
  right: 'nextSlide',
  longRight: 'nextSlide',
  up: 'up',
  longUp: 'upHoldEnd',
  channelUp: 'up',
  longChannelUp: 'upHoldEnd',
  down: 'down',
  longDown: 'downHoldEnd',
  channelDown: 'down',
  longChannelDown: 'downHoldEnd',
  previous: 'previousTrack',
  next: 'nextTrack',
  select: 'select',
  longSelect: 'select',
  playPause: 'togglePlayback',
  longPlayPause: 'togglePlayback',
  play: 'play',
  pause: 'pause',
  longBack: 'openSettings',
};

export function mapRemoteEvent(event: RemoteEvent): RemoteAction | null {
  const action = Object.hasOwn(ACTIONS, event.eventType) ? ACTIONS[event.eventType] : null;
  const keyAction = Number(event.eventKeyAction);
  // Long presses are reported on key down and key up. Only seeking needs both.
  if (keyAction === KEY_DOWN) {
    return (action && HOLD_STARTS[action]) ?? null;
  }
  return keyAction === KEY_UP ? action : null;
}
