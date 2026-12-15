export interface City {
  id: 'lisbon' | 'tbilisi';
  name: string;
  side: string;
  time: string;
  phase: string;
  description: string;
  nowPlaying: string;
  color: string;
  image: string;
  imageAlt: string;
  credit: {
    title: string;
    url: string;
    author: string;
    license: string;
  };
}

export interface Programme {
  credit: string;
  edition: string;
  heading: string;
  tagline: string;
  caption: string;
}

// Fixture data. Replace with live city signals once the backend exists.
export const programme: Programme = {
  credit: 'Rodion Proskuriakov',
  edition: 'Live tonight · No. 01',
  heading: 'Sound-Place',
  tagline: 'Two cities, one orchestra of strings',
  caption: 'Lisbon is answering Tbilisi',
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
    color: '#e39a4a',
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
    color: '#6fb3d2',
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
