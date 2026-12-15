export type CityId = 'lisbon' | 'tbilisi';

export interface Piece {
  name: string;
  playing: boolean;
}

export interface Credit {
  title: string;
  url: string;
  author: string;
  license: string;
}

export interface City {
  id: CityId;
  name: string;
  side: string;
  time: string;
  phase: string;
  description: string;
  nowPlaying: string;
  pieces: Piece[];
  /** Shown quietly when a data source is estimated, never as an error. */
  note?: string;
  image: string;
  imageAlt: string;
  credit: Credit;
}

export type ConversationMode = 'answering' | 'sharing' | 'apart';

export interface Conversation {
  mode: ConversationMode;
  /** Only used when mode is 'answering'. */
  answerer?: CityId;
  caller?: CityId;
  key?: string;
}

export interface Programme {
  credit: string;
  edition: string;
  heading: string;
  tagline: string;
}

// Fixture data. Replace with live city signals once the backend exists.
export const programme: Programme = {
  credit: 'Rodion Proskuriakov',
  edition: 'Live tonight · No. 01',
  heading: 'Sound-Place',
  tagline: 'Two cities, one orchestra of strings',
};

export const conversation: Conversation = {
  mode: 'answering',
  answerer: 'lisbon',
  caller: 'tbilisi',
  key: 'D minor',
};

export const cities: City[] = [
  {
    id: 'lisbon',
    name: 'Lisbon',
    side: 'Side I',
    time: '19:42',
    phase: 'Golden hour',
    description: 'Busy streets, a soft breeze, the light going low.',
    nowPlaying: 'Warm, slow strings',
    pieces: [
      { name: 'Amber motif', playing: true },
      { name: 'Low tide texture', playing: true },
      { name: 'Rooftop pizzicato', playing: false },
    ],
    image: '/images/lisbon.jpg',
    imageAlt: 'Lisbon rooftops and the Tagus at dusk',
    credit: {
      title: 'Lisbon Dusk',
      url: 'https://commons.wikimedia.org/wiki/File:Lisbon_Dusk_(8568457136).jpg',
      author: 'silvar.net',
      license: 'CC BY 2.0',
    },
  },
  {
    id: 'tbilisi',
    name: 'Tbilisi',
    side: 'Side II',
    time: '22:42',
    phase: 'Night',
    description: 'Quiet streets, still air, city lights.',
    nowPlaying: 'Low, dark drone',
    pieces: [
      { name: 'Narikala drone', playing: true },
      { name: 'Kura at night', playing: false },
      { name: 'Sparse harmonics', playing: false },
    ],
    note: 'Tonight’s traffic is estimated.',
    image: '/images/tbilisi.jpg',
    imageAlt: 'Tbilisi at night seen from Narikala',
    credit: {
      title: 'View from Narikala, Tbilisi at night',
      url: 'https://commons.wikimedia.org/wiki/File:View_from_Narikala,_Tbilisi_at_night.jpg',
      author: 'Saskia Heijltjes',
      license: 'CC BY-SA 2.0',
    },
  },
];

export function captionFor(c: Conversation, all: City[]): string {
  const name = (id?: CityId) => all.find((x) => x.id === id)?.name ?? '';
  if (c.mode === 'answering') {
    const tail = c.key ? `, both in ${c.key}` : '';
    return `${name(c.answerer)} is answering ${name(c.caller)}${tail}`;
  }
  if (c.mode === 'sharing') return `Both cities in ${c.key ?? 'one key'}`;
  return 'Each city in its own light';
}
