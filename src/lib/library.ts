/** The user's own data: what they saved, watched and rated. It lives on this device. */
import type { Season, Title } from '../data/types';
import { createStore, disk, useStore } from './store';
import { buzz } from './device';
import { toast } from './toast';

interface Progress {
  season: number;
  episode: number;
}

export interface Item {
  title: Title;
  added: number;
  /** When it was marked as watched. */
  watched?: number;
  /** The user's own rating, 1 to 5. */
  stars?: number;
  /** Last episode watched. */
  progress?: Progress;
  /** Episode count per season, kept so "next episode" works offline. */
  seasons?: Pick<Season, 'number' | 'episodes'>[];
}

export type Library = Record<string, Item>;

const LIBRARY_KEY = 'wl:library';
const VIEWED_KEY = 'wl:viewed';
const VIEWED_MAX = 20;

/** Lists never show an overview, so it isn't stored. */
const slim = (t: Title): Title => ({ ref: t.ref, kind: t.kind, name: t.name, date: t.date, poster: t.poster, backdrop: t.backdrop, score: t.score, genres: t.genres, overview: '' });

export const library = createStore<Library>(disk.read<Library>(LIBRARY_KEY) ?? {});
export const viewed = createStore<Title[]>(disk.read<Title[]>(VIEWED_KEY) ?? []);

// Keep other open tabs in step.
addEventListener('storage', (e) => {
  if (e.key === LIBRARY_KEY) library.set(disk.read<Library>(LIBRARY_KEY) ?? {});
  if (e.key === VIEWED_KEY) viewed.set(disk.read<Title[]>(VIEWED_KEY) ?? []);
});

export const replaceLibrary = (next: Library) => {
  library.set(next);
  disk.write(LIBRARY_KEY, next);
};

const put = (title: Title, patch: Partial<Item>) => {
  const all = library.get();
  // Ask the browser not to evict this data when the device runs low on space.
  if (!Object.keys(all).length) void navigator.storage?.persist?.();
  replaceLibrary({ ...all, [title.ref]: { ...(all[title.ref] ?? { added: Date.now() }), title: slim(title), ...patch } });
};

const removeItem = (ref: string) => {
  const before = library.get();
  const { [ref]: removed, ...rest } = before;
  if (!removed) return;
  replaceLibrary(rest);
  toast({ text: `Removed ${removed.title.name}`, action: { label: 'Undo', run: () => replaceLibrary({ ...library.get(), [ref]: removed }) } });
};

export const toggleSaved = (title: Title) => {
  buzz();
  library.get()[title.ref] ? removeItem(title.ref) : put(title, {});
};

export const setWatched = (title: Title, watched: boolean) => {
  buzz();
  put(title, watched ? { watched: Date.now() } : { watched: undefined, stars: undefined, progress: undefined });
};

export const setStars = (title: Title, stars?: number) => {
  buzz();
  put(title, { stars, watched: library.get()[title.ref]?.watched ?? Date.now() });
};

/** Mark everything up to and including this episode as watched. */
export const setProgress = (title: Title, seasons: Item['seasons'], progress?: Progress) => {
  buzz();
  const counts = seasons?.map(({ number, episodes }) => ({ number, episodes }));
  const finished = progress && !nextEpisode({ seasons: counts, progress });
  put(title, { seasons: counts, progress, watched: finished ? Date.now() : undefined });
};

export const nextEpisode = ({ seasons = [], progress }: Pick<Item, 'seasons' | 'progress'>): Progress | undefined => {
  if (!progress) return undefined;
  const { season, episode } = progress;
  if (episode < (seasons.find((s) => s.number === season)?.episodes ?? 0)) return { season, episode: episode + 1 };
  const following = seasons.find((s) => s.number > season);
  return following && { season: following.number, episode: 1 };
};

/** Share of all episodes watched, 0 to 1. */
export const progressShare = ({ seasons = [], progress }: Item) => {
  if (!progress) return 0;
  const total = seasons.reduce((sum, s) => sum + s.episodes, 0);
  const done = seasons.reduce((sum, s) => sum + (s.number < progress.season ? s.episodes : 0), progress.episode);
  return total ? done / total : 0;
};

export const useItem = (ref: string) => useStore(library, (all) => all[ref]);

export const markViewed = (title: Title) => {
  viewed.set([slim(title), ...viewed.get().filter((t) => t.ref !== title.ref)].slice(0, VIEWED_MAX));
  disk.write(VIEWED_KEY, viewed.get());
};

export const clearViewed = () => {
  viewed.set([]);
  disk.write(VIEWED_KEY, []);
};

/**
 * The app moved here from Netlify, and browsers don't carry storage between
 * domains. The page left at the old address (see moved/) sends people here
 * with their list in the URL fragment, which never reaches a server.
 */
export const receiveMovedLibrary = () => {
  const [, payload] = location.hash.match(/^#moved=(.+)$/) ?? [];
  if (!payload) return;
  history.replaceState(null, '', location.pathname + location.search);
  if (Object.keys(library.get()).length) return;
  try {
    const items = (JSON.parse(decodeURIComponent(payload)) as [ref: string, name: string, date: string, poster: string | null, backdrop: string | null, score: number, genres: number[], at: number][])
      .filter(([ref, name]) => /^(movie|tv)\/\d+$/.test(ref) && typeof name === 'string')
      .map(([ref, name, date, poster, backdrop, score, genres, added]): [string, Item] => [
        ref,
        { added, title: { ref, kind: ref.startsWith('tv') ? 'tv' : 'movie', name, date, poster, backdrop, score, genres, overview: '' } },
      ]);
    if (!items.length) return;
    replaceLibrary(Object.fromEntries(items));
    toast({ text: `Welcome to the new address. Your ${items.length} saved titles came with you.`, sticky: true, action: { label: 'OK', run: () => undefined } });
  } catch {
    /* a damaged link: start with an empty list */
  }
};
