export type Kind = 'movie' | 'tv';

/** A film or series as it appears in lists. `ref` ("movie/603") is its identity and its URL. */
export interface Title {
  ref: string;
  kind: Kind;
  name: string;
  /** ISO date, or '' when unannounced. */
  date: string;
  poster: string | null;
  backdrop: string | null;
  score: number;
  genres: number[];
  overview: string;
}

export interface Person {
  ref: string;
  kind: 'person';
  name: string;
  photo: string | null;
  note: string;
}

export interface Named {
  id: number;
  name: string;
}

export interface Provider extends Named {
  logo: string | null;
}

export interface Offers {
  link: string;
  stream: Provider[];
  rent: Provider[];
  buy: Provider[];
}

export interface Season {
  number: number;
  name: string;
  episodes: number;
  date: string;
}

export interface Episode {
  number: number;
  name: string;
  date: string;
  runtime?: number;
  overview: string;
  still: string | null;
}

export interface Review {
  id: string;
  author: string;
  text: string;
  score?: number;
  url: string;
}

export interface Details extends Title {
  tagline: string;
  status: string;
  /** Minutes; per episode for series. */
  runtime?: number;
  votes: number;
  genreNames: string[];
  certificate?: string;
  /** YouTube key. */
  trailer?: string;
  /** Transparent title artwork, as used on posters. */
  logo?: { path: string; ratio: number };
  offers?: Offers;
  credits: { label: string; people: Named[] }[];
  cast: Person[];
  reviews: Review[];
  keywords: Named[];
  similar: Title[];
  facts: [label: string, value: string][];
  collection?: Named;
  seasons: Season[];
  next?: { season: number; episode: number; name: string; date: string };
  imdb?: string;
}

export interface PersonDetails extends Person {
  bio: string;
  born: string;
  died: string;
  place: string;
  imdb?: string;
  /** Sorted by how well known each title is. */
  work: (Title & { role: string })[];
}
