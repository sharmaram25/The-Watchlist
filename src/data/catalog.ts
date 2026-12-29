import type { Kind } from './types';

type GenreTable = Record<Kind, Record<number, string>>;

const SHARED = { 16: 'Animation', 35: 'Comedy', 80: 'Crime', 99: 'Documentary', 18: 'Drama', 10751: 'Family', 9648: 'Mystery', 37: 'Western' };

export const GENRES: GenreTable = {
  movie: { 28: 'Action', 12: 'Adventure', ...SHARED, 14: 'Fantasy', 36: 'History', 27: 'Horror', 10402: 'Music', 10749: 'Romance', 878: 'Sci-fi', 53: 'Thriller', 10752: 'War' },
  tv: { 10759: 'Action & adventure', ...SHARED, 10762: 'Kids', 10764: 'Reality', 10765: 'Sci-fi & fantasy', 10768: 'War & politics' },
};

interface Mood {
  name: string;
  blurb: string;
  /** The page takes on this colour while the mood is picked. */
  tint: string;
  with: Record<Kind, number[]>;
  /** What would break the mood. A comedy that is also a horror film isn't light-hearted. */
  without: Record<Kind, number[]>;
}

export const MOODS: Record<string, Mood> = {
  lighthearted: { name: 'Lighthearted', blurb: 'Easy laughs, warm endings', tint: '78 58 20', with: { movie: [35, 16], tv: [35, 16] }, without: { movie: [27, 53, 80, 10752], tv: [80, 9648, 10768] } },
  emotional: { name: 'Emotional', blurb: 'Bring tissues', tint: '82 34 58', with: { movie: [18, 10749], tv: [18] }, without: { movie: [28, 27, 53, 35], tv: [35, 10759, 10764] } },
  intense: { name: 'Intense', blurb: 'Edge of your seat', tint: '92 36 20', with: { movie: [28, 53, 10752], tv: [10759, 80] }, without: { movie: [35, 10751, 16], tv: [35, 10751, 10762, 16] } },
  dark: { name: 'Dark', blurb: 'Crime, dread and mystery', tint: '38 34 72', with: { movie: [80, 9648, 27], tv: [80, 9648] }, without: { movie: [35, 10751, 16], tv: [35, 10751, 10762] } },
  family: { name: 'Family', blurb: 'Something everyone agrees on', tint: '26 66 58', with: { movie: [10751], tv: [10751, 10762] }, without: { movie: [27, 53, 80], tv: [80] } },
  nostalgic: { name: 'Nostalgic', blurb: 'Westerns, history, music', tint: '80 52 32', with: { movie: [37, 36, 10402], tv: [37] }, without: { movie: [27, 878], tv: [10765] } },
  adventurous: { name: 'Adventurous', blurb: 'Far-off worlds and quests', tint: '20 64 78', with: { movie: [12, 14], tv: [10759, 10765] }, without: { movie: [27], tv: [80] } },
  'sci-fi': { name: 'Sci-fi', blurb: 'Big ideas, bigger worlds', tint: '30 50 92', with: { movie: [878], tv: [10765] }, without: { movie: [10751], tv: [10762] } },
  thrilling: { name: 'Thrilling', blurb: 'Twists and jump scares', tint: '66 28 76', with: { movie: [53, 27, 9648], tv: [9648] }, without: { movie: [35, 10751], tv: [35, 10751] } },
};

export const ERAS: Record<string, [name: string, from: number, to: number | undefined]> = {
  '2020s': ['2020s', 2020, undefined],
  '2010s': ['2010s', 2010, 2019],
  '2000s': ['2000s', 2000, 2009],
  '1990s': ['1990s', 1990, 1999],
  '1980s': ['1980s', 1980, 1989],
  classics: ['Before 1980', 1900, 1979],
};

export const LANGUAGES: Record<string, string> = {
  en: 'English', hi: 'Hindi', ta: 'Tamil', te: 'Telugu', ml: 'Malayalam', bn: 'Bengali', ko: 'Korean', ja: 'Japanese',
  es: 'Spanish', fr: 'French', de: 'German', it: 'Italian', pt: 'Portuguese', zh: 'Chinese', ru: 'Russian',
};
