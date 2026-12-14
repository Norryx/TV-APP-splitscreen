export interface Slide {
  title: string;
  color: string;
}

export interface Track {
  title: string;
  artist: string;
  durationMs: number;
  coverColor: string;
}

export const MOCK_SLIDES: Slide[] = [
  { title: 'Vítejte', color: '#1f3a5f' },
  { title: 'Program dne', color: '#5f2a1f' },
  { title: 'Novinky', color: '#23512f' },
  { title: 'Kontakty', color: '#46245c' },
];

export const MOCK_TRACKS: Track[] = [
  { title: 'Ranní káva', artist: 'Testovací kapela', durationMs: 214000, coverColor: '#c2571a' },
  {
    title: 'Dlouhá cesta domů',
    artist: 'Ukázkový orchestr',
    durationMs: 187000,
    coverColor: '#1a6fc2',
  },
  { title: 'Noční tramvaj', artist: 'Zkušební trio', durationMs: 251000, coverColor: '#7a1ac2' },
];
