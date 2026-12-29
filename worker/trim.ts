/**
 * Cuts TMDB's title payload down to what the app reads, keeping its structure.
 * A blockbuster is about 200 KB, mostly crew, foreign artwork and 60 countries
 * of streaming links. Phones shouldn't have to download and parse that.
 */
const CREW = new Set(['Director', 'Screenplay', 'Writer', 'Story', 'Novel', 'Book', 'Comic Book', 'Characters', 'Original Music Composer', 'Director of Photography']);

const pick = (from: any, ...keys: string[]) => Object.fromEntries(keys.filter((k) => from[k] != null).map((k) => [k, from[k]]));

export const trim = (raw: any): any => {
  if (!raw.credits) return raw;
  const { credits, videos, images, reviews, ...rest } = raw;
  const list = (part: any) => part?.results && { results: part.results.slice(0, 20) };
  return {
    ...rest,
    credits: {
      cast: credits.cast.slice(0, 18).map((c: any) => pick(c, 'id', 'name', 'character', 'profile_path')),
      crew: credits.crew.filter((c: any) => CREW.has(c.job)).map((c: any) => pick(c, 'id', 'name', 'job')),
    },
    videos: { results: (videos?.results ?? []).filter((v: any) => v.site === 'YouTube' && /^(Trailer|Teaser)$/.test(v.type)).map((v: any) => pick(v, 'key', 'site', 'type', 'official')) },
    images: { logos: (images?.logos ?? []).filter((l: any) => l.iso_639_1 === 'en').slice(0, 1) },
    reviews: { results: (reviews?.results ?? []).slice(0, 4) },
    recommendations: list(raw.recommendations),
    similar: raw.recommendations?.results?.length ? undefined : list(raw.similar),
  };
};
