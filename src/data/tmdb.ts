/** Every TMDB request the app makes, as a typed query. */
import { settings, regionName } from '../lib/settings';
import { currency, day, today } from '../lib/format';
import type { Page, Query } from './query';
import type { Details, Episode, Kind, Named, Offers, Person, PersonDetails, Provider, Title } from './types';

const MIN = 6e4;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

const query = <T>(path: string, params: Record<string, string>, ttl: number, shape: Query<T>['shape'], scope = ''): Query<T> => ({
  key: `${path}?${new URLSearchParams(params)}${scope}`,
  path,
  params,
  ttl,
  shape,
});

/* ---------- Shaping ---------- */

const shapeTitle = (raw: any, kind: Kind = raw.media_type ?? (raw.first_air_date !== undefined ? 'tv' : 'movie')): Title => ({
  ref: `${kind}/${raw.id}`,
  kind,
  name: raw.title || raw.name || 'Untitled',
  date: raw.release_date || raw.first_air_date || '',
  poster: raw.poster_path ?? null,
  backdrop: raw.backdrop_path ?? null,
  score: raw.vote_average ?? 0,
  genres: raw.genre_ids ?? raw.genres?.map((g: Named) => g.id) ?? [],
  overview: raw.overview ?? '',
});

const shapePerson = (raw: any, note: string): Person => ({
  ref: `person/${raw.id}`,
  kind: 'person',
  name: raw.name,
  photo: raw.profile_path ?? null,
  note,
});

const shapePage =
  <T>(item: (raw: any) => T | null) =>
  (raw: any): Page<T> => ({
    items: (raw.results ?? []).map(item).filter(Boolean),
    pages: Math.min(raw.total_pages ?? 1, 500), // TMDB refuses pages past 500
    total: raw.total_results ?? 0,
  });

const titles = (kind?: Kind) => shapePage((raw) => (raw.media_type === 'person' ? null : shapeTitle(raw, kind)));

/* ---------- Lists ---------- */

type TitleList = Query<Page<Title>>;

const list = (path: string, kind?: Kind, params: Record<string, string> = {}, ttl = 3 * HOUR): TitleList =>
  query(path, params, ttl, titles(kind));

const discover = (kind: Kind, params: Record<string, string>, ttl = 3 * HOUR) =>
  list(`/discover/${kind}`, kind, { include_adult: 'false', sort_by: 'popularity.desc', ...params }, ttl);

const onServices = (services: number[]) => ({
  with_watch_providers: services.join('|'),
  watch_region: settings.get().region,
  with_watch_monetization_types: 'flatrate|free|ads',
});

/** Named lists: each is a rail on Home and a full page at /browse/:slug. */
export const LISTS: Record<string, { title: string; query: () => TitleList }> = {
  trending: { title: 'Trending today', query: () => list('/trending/all/day', undefined, {}, 30 * MIN) },
  'in-cinemas': { title: 'In cinemas now', query: () => list('/movie/now_playing', 'movie', { region: settings.get().region }) },
  'your-services': {
    title: 'On your services',
    query: () => discover('movie', { ...onServices(settings.get().services), 'vote_count.gte': '50' }),
  },
  'popular-tv': { title: 'Top series this week', query: () => list('/trending/tv/week', 'tv') },
  // TMDB's own "upcoming" list includes films that are already out.
  upcoming: { title: 'Coming soon', query: () => discover('movie', { 'primary_release_date.gte': today(1) }) },
  'popular-movies': { title: 'Top films this week', query: () => list('/trending/movie/week', 'movie') },
  'top-rated': { title: 'Best-rated films', query: () => list('/movie/top_rated', 'movie', {}, DAY) },
  'top-rated-tv': { title: 'Best-rated series', query: () => list('/tv/top_rated', 'tv', {}, DAY) },
};

/* ---------- Discover ---------- */

export interface Filters {
  kind: Kind;
  genres: number[];
  without: number[];
  from?: number;
  to?: number;
  language?: string;
  minScore?: number;
  maxRuntime?: number;
  services?: number[];
  keyword?: string;
  sort: 'popular' | 'rated' | 'newest';
}

export const discoverQuery = (f: Filters): TitleList => {
  const date = f.kind === 'movie' ? 'primary_release_date' : 'first_air_date';
  const params: Record<string, string> = {
    sort_by: { popular: 'popularity', rated: 'vote_average', newest: date }[f.sort] + '.desc',
    'vote_count.gte': f.sort === 'rated' ? '300' : f.sort === 'newest' ? '10' : '40',
    [`${date}.lte`]: f.to ? `${f.to}-12-31` : today(),
  };
  if (f.from) params[`${date}.gte`] = `${f.from}-01-01`;
  if (f.genres.length) params.with_genres = f.genres.join('|'); // "|" is OR; "," would demand every genre at once
  if (f.without.length) params.without_genres = f.without.join(',');
  if (f.language) params.with_original_language = f.language;
  if (f.minScore) params['vote_average.gte'] = String(f.minScore);
  if (f.maxRuntime) Object.assign(params, { 'with_runtime.lte': String(f.maxRuntime), 'with_runtime.gte': '1' });
  if (f.keyword) params.with_keywords = f.keyword;
  if (f.services?.length) Object.assign(params, onServices(f.services));
  return discover(f.kind, params, HOUR);
};

/** Films well known enough to act out. Smaller industries get a lower bar. */
export const charadesQuery = (language: string, genre: string, page: number): TitleList =>
  discover(
    'movie',
    {
      'vote_count.gte': language === 'en' || !language ? '1000' : '60',
      page: String(page),
      ...(language && { with_original_language: language }),
      ...(genre && { with_genres: genre }),
    },
    DAY,
  );

/* ---------- Search ---------- */

export const searchQuery = (text: string): Query<Page<Title | Person>> =>
  query(
    '/search/multi',
    { query: text, include_adult: 'false' },
    HOUR,
    shapePage((raw) =>
      raw.media_type === 'person'
        ? shapePerson(raw, (raw.known_for ?? []).map((t: any) => t.title || t.name).slice(0, 2).join(', ') || raw.known_for_department || '')
        : shapeTitle(raw),
    ),
  );

/* ---------- One title ---------- */

const JOBS: [label: string, jobs: string[]][] = [
  ['Director', ['Director']],
  ['Writer', ['Screenplay', 'Writer', 'Story']],
  ['Based on', ['Novel', 'Book', 'Comic Book', 'Characters']],
  ['Music', ['Original Music Composer']],
  ['Cinematography', ['Director of Photography']],
];

const provider = (raw: any): Provider => ({ id: raw.provider_id, name: raw.provider_name, logo: raw.logo_path });

const shapeOffers = (raw: any): Offers | undefined =>
  raw && {
    link: raw.link,
    stream: [...(raw.flatrate ?? []), ...(raw.free ?? []), ...(raw.ads ?? [])].map(provider),
    rent: (raw.rent ?? []).map(provider),
    buy: (raw.buy ?? []).map(provider),
  };

const findTrailer = (videos: any[] = []) => {
  const onYouTube = videos.filter((v) => v.site === 'YouTube');
  return (
    onYouTube.find((v) => v.type === 'Trailer' && v.official) ??
    onYouTube.find((v) => v.type === 'Trailer') ??
    onYouTube.find((v) => v.type === 'Teaser')
  )?.key;
};

const certificateIn = (raw: any, country: string): string | undefined =>
  raw.release_dates?.results.find((r: any) => r.iso_3166_1 === country)?.release_dates.find((d: any) => d.certification)?.certification ??
  raw.content_ratings?.results.find((r: any) => r.iso_3166_1 === country)?.rating;

const languageNames = new Intl.DisplayNames(['en'], { type: 'language' });

const shapeDetails = (kind: Kind, region: string) => (raw: any): Details => {
  const crew: any[] = raw.credits?.crew ?? [];
  const credits = JOBS.map(([label, jobs]) => {
    const people = new Map<number, Named>(crew.filter((c) => jobs.includes(c.job)).map((c) => [c.id, { id: c.id, name: c.name }]));
    return { label, people: [...people.values()].slice(0, 3) };
  });
  if (raw.created_by?.length) credits.unshift({ label: 'Created by', people: raw.created_by.slice(0, 3).map(({ id, name }: Named) => ({ id, name })) });

  const related = raw.recommendations?.results?.length ? raw.recommendations : raw.similar;
  const logo = raw.images?.logos?.find((l: any) => l.iso_639_1 === 'en') ?? raw.images?.logos?.[0];
  const next = raw.next_episode_to_air;

  return {
    ...shapeTitle(raw, kind),
    tagline: raw.tagline ?? '',
    status: raw.status ?? '',
    runtime: raw.runtime || raw.episode_run_time?.[0] || raw.last_episode_to_air?.runtime || undefined,
    votes: raw.vote_count ?? 0,
    genreNames: raw.genres?.map((g: Named) => g.name) ?? [],
    certificate: certificateIn(raw, region) || certificateIn(raw, 'US'),
    trailer: findTrailer(raw.videos?.results),
    logo: logo && { path: logo.file_path.replace(/\.svg$/, '.png'), ratio: logo.aspect_ratio },
    offers: shapeOffers(raw['watch/providers']?.results?.[region]),
    credits: credits.filter((c) => c.people.length),
    cast: (raw.credits?.cast ?? []).slice(0, 18).map((p: any) => shapePerson(p, p.character ?? '')),
    reviews: (raw.reviews?.results ?? []).slice(0, 4).map((r: any) => ({ id: r.id, author: r.author, text: r.content.trim(), score: r.author_details?.rating ?? undefined, url: r.url })),
    keywords: (raw.keywords?.keywords ?? raw.keywords?.results ?? []).slice(0, 12).map(({ id, name }: Named) => ({ id, name })),
    similar: related ? titles(kind)(related).items : [],
    facts: (
      [
        ['Original title', (raw.original_title ?? raw.original_name) !== (raw.title ?? raw.name) && (raw.original_title ?? raw.original_name)],
        [kind === 'tv' ? 'First aired' : 'Released', day(raw.release_date || raw.first_air_date)],
        ['Status', raw.status !== 'Released' && raw.status],
        ['Language', raw.original_language && languageNames.of(raw.original_language)],
        ['Network', raw.networks?.map((n: Named) => n.name).slice(0, 2).join(', ')],
        ['Budget', raw.budget && currency(raw.budget)],
        ['Box office', raw.revenue && currency(raw.revenue)],
        ['Studio', raw.production_companies?.map((c: Named) => c.name).slice(0, 2).join(', ')],
      ] as [string, string | false | 0 | undefined][]
    ).filter((f): f is [string, string] => !!f[1]),
    collection: raw.belongs_to_collection ? { id: raw.belongs_to_collection.id, name: raw.belongs_to_collection.name } : undefined,
    seasons: (raw.seasons ?? [])
      .filter((s: any) => s.season_number > 0 && s.episode_count > 0)
      .map((s: any) => ({ number: s.season_number, name: s.name, episodes: s.episode_count, date: s.air_date ?? '' })),
    next: next ? { season: next.season_number, episode: next.episode_number, name: next.name, date: next.air_date } : undefined,
    imdb: raw.imdb_id ?? raw.external_ids?.imdb_id ?? undefined,
  };
};

export const titleQuery = (ref: string): Query<Details> => {
  const kind = ref.split('/')[0] as Kind;
  const { region } = settings.get();
  return query(
    `/${ref}`,
    {
      append_to_response: `credits,videos,images,recommendations,similar,reviews,keywords,watch/providers,${kind === 'tv' ? 'content_ratings,external_ids' : 'release_dates'}`,
      include_image_language: 'en,null',
    },
    6 * HOUR,
    shapeDetails(kind, region),
    `@${region}`, // offers and certificate depend on where you are
  );
};

export const seasonQuery = (ref: string, season: number): Query<Episode[]> =>
  query(`/${ref}/season/${season}`, {}, 12 * HOUR, (raw) =>
    (raw.episodes ?? []).map((e: any) => ({
      number: e.episode_number,
      name: e.name,
      date: e.air_date ?? '',
      runtime: e.runtime ?? undefined,
      overview: e.overview ?? '',
      still: e.still_path ?? null,
    })),
  );

export const collectionQuery = (id: number): Query<Title[]> =>
  query(`/collection/${id}`, {}, DAY, (raw) =>
    raw.parts.map((p: any) => shapeTitle(p, 'movie')).sort((a: Title, b: Title) => (a.date || '9').localeCompare(b.date || '9')),
  );

/* ---------- People ---------- */

// Chat shows, news and award ceremonies would otherwise top every actor's list.
const NOT_A_ROLE = [10763, 10767];

export const personQuery = (id: string): Query<PersonDetails> =>
  query(`/person/${id}`, { append_to_response: 'combined_credits' }, DAY, (raw) => {
    const { cast = [], crew = [] } = raw.combined_credits ?? {};
    const byRef = new Map<string, Title & { role: string; weight: number }>();
    for (const credit of raw.known_for_department === 'Acting' ? [...cast, ...crew] : [...crew, ...cast]) {
      if (credit.genre_ids?.some((g: number) => NOT_A_ROLE.includes(g))) continue;
      const title = { ...shapeTitle(credit), overview: '' };
      if (!byRef.has(title.ref)) byRef.set(title.ref, { ...title, role: credit.character || credit.job || '', weight: credit.vote_count ?? 0 });
    }
    const work = [...byRef.values()].sort((a, b) => b.weight - a.weight).slice(0, 120).map(({ weight, ...title }) => title);
    return {
      ...shapePerson(raw, raw.known_for_department ?? ''),
      bio: raw.biography ?? '',
      born: raw.birthday ?? '',
      died: raw.deathday ?? '',
      place: raw.place_of_birth ?? '',
      imdb: raw.imdb_id ?? undefined,
      work,
    };
  });

/* ---------- Streaming services ---------- */

export const providersQuery = (): Query<Provider[]> => {
  const { region } = settings.get();
  return query('/watch/providers/movie', { watch_region: region }, 7 * DAY, (raw) =>
    raw.results
      .sort((a: any, b: any) => (a.display_priorities?.[region] ?? a.display_priority) - (b.display_priorities?.[region] ?? b.display_priority))
      .slice(0, 24)
      .map(provider),
  );
};

export const regionsQuery = (): Query<{ code: string; name: string }[]> =>
  query('/watch/providers/regions', {}, 30 * DAY, (raw) =>
    raw.results
      .map((r: any) => ({ code: r.iso_3166_1, name: regionName(r.iso_3166_1) }))
      .sort((a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name)),
  );
