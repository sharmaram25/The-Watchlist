import { useEffect, useState } from 'preact/hooks';
import { usePages } from '../data/query';
import { discoverQuery, type Filters } from '../data/tmdb';
import { ERAS, GENRES, LANGUAGES, MOODS } from '../data/catalog';
import type { Kind } from '../data/types';
import { plural } from '../lib/format';
import { setQuery, type PageProps } from '../lib/router';
import { settings } from '../lib/settings';
import { useStore } from '../lib/store';
import { tint } from '../lib/tint';
import { usePageTitle } from '../lib/usePageTitle';
import { Dialog } from '../ui/Dialog';
import { FeedGrid } from '../ui/Grid';
import { Icon } from '../ui/Icon';
import { Notice } from '../ui/Notice';
import { Picker } from '../ui/Picker';
import { Segments } from '../ui/Segments';
import { ServicePicker } from '../ui/Services';

const SORTS = { popular: 'Popular', rated: 'Best rated', newest: 'Newest' };
const SCORES = { '': 'Any', '6': '6+', '7': '7+', '8': '8+' };
const LENGTHS = { '': 'Any', '90': 'Under 1h 30m', '120': 'Under 2h' };

const csv = (value: string | null) => value?.split(',').filter(Boolean) ?? [];
const toggled = (list: string[], item: string) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]).join(',') || null;

/** The URL is the filter state, so results can be shared, reloaded and returned to. */
const readFilters = (query: URLSearchParams, services: number[]): Filters => {
  const kind: Kind = query.get('kind') === 'tv' ? 'tv' : 'movie';
  const moods = csv(query.get('mood')?.toLowerCase() ?? null).map((m) => MOODS[m]).filter(Boolean);
  const wanted = new Set([...moods.flatMap((m) => m.with[kind]), ...csv(query.get('genres')).map(Number).filter((g) => g in GENRES[kind])]);
  const [, from, to] = ERAS[query.get('era') ?? ''] ?? [];
  return {
    kind,
    genres: [...wanted],
    without: [...new Set(moods.flatMap((m) => m.without[kind]))].filter((g) => !wanted.has(g)),
    from,
    to,
    language: query.get('language') ?? undefined,
    minScore: Number(query.get('score')) || undefined,
    maxRuntime: kind === 'movie' ? Number(query.get('length')) || undefined : undefined,
    services: query.get('mine') ? services : undefined,
    keyword: query.get('keyword') ?? undefined,
    sort: (query.get('sort') as Filters['sort']) ?? 'popular',
  };
};

const FILTER_KEYS = ['genres', 'era', 'language', 'score', 'length', 'mine', 'keyword', 'theme'];

const FilterSheet = ({ query, kind, total, onClose }: { query: URLSearchParams; kind: Kind; total?: number; onClose: () => void }) => {
  const get = (key: string) => query.get(key) ?? '';
  const genres = csv(query.get('genres'));
  const { services } = useStore(settings);
  return (
    <Dialog title="Filters" onClose={onClose}>
      <div class="filters">
        <section>
          <h3>Genre</h3>
          <div class="chips">
            {Object.entries(GENRES[kind]).sort(([, a], [, b]) => a.localeCompare(b)).map(([id, name]) => (
              <button type="button" class="chip" key={id} aria-pressed={genres.includes(id)} onClick={() => setQuery({ genres: toggled(genres, id) })}>
                {name}
              </button>
            ))}
          </div>
        </section>
        <section>
          <h3>Era</h3>
          <div class="chips">
            {Object.entries(ERAS).map(([id, [name]]) => (
              <button type="button" class="chip" key={id} aria-pressed={get('era') === id} onClick={() => setQuery({ era: get('era') === id ? null : id })}>
                {name}
              </button>
            ))}
          </div>
        </section>
        <section>
          <h3>Audience score</h3>
          <Segments label="Audience score" options={SCORES} value={get('score') as keyof typeof SCORES} onChange={(score) => setQuery({ score })} />
        </section>
        {kind === 'movie' && (
          <section>
            <h3>Length</h3>
            <Segments label="Length" options={LENGTHS} value={get('length') as keyof typeof LENGTHS} onChange={(length) => setQuery({ length })} />
          </section>
        )}
        <section>
          <h3>Language</h3>
          <select aria-label="Original language" value={get('language')} onChange={(e) => setQuery({ language: e.currentTarget.value })}>
            <option value="">Any language</option>
            {Object.entries(LANGUAGES).map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </section>
        <section>
          <label class="switch">
            <input type="checkbox" checked={!!get('mine')} onChange={(e) => setQuery({ mine: e.currentTarget.checked ? '1' : null })} />
            <h3>Only on my services</h3>
          </label>
          {get('mine') && <ServicePicker limit={12} />}
          {get('mine') && !services.length && <p class="hint">Pick at least one service to filter by it.</p>}
        </section>
      </div>
      <footer>
        <button type="button" class="button plain" onClick={() => setQuery(Object.fromEntries(FILTER_KEYS.map((k) => [k, null])))}>
          Clear
        </button>
        <button type="button" class="button primary" onClick={(e) => e.currentTarget.closest('dialog')?.close()}>
          {total === undefined ? 'Show titles' : `Show ${plural(total, 'title')}`}
        </button>
      </footer>
    </Dialog>
  );
};

const Discover = ({ query }: PageProps) => {
  const { services } = useStore(settings);
  const filters = readFilters(query, services);
  const { kind } = filters;
  const feed = usePages(discoverQuery(filters));
  const [sheet, setSheet] = useState(false);
  const [picking, setPicking] = useState(false);
  const moods = csv(query.get('mood')).map((m) => m.toLowerCase());
  const active = FILTER_KEYS.filter((k) => k !== 'theme' && query.get(k));
  usePageTitle('Discover');

  const colour = MOODS[moods[moods.length - 1]]?.tint;
  useEffect(() => {
    tint.set(colour ?? null);
    return () => tint.set(null);
  }, [colour]);

  const labels: Record<string, string | undefined> = {
    genres: csv(query.get('genres')).map((g) => GENRES[kind][+g]).filter(Boolean).join(', '),
    era: ERAS[query.get('era') ?? '']?.[0],
    language: LANGUAGES[query.get('language') ?? ''],
    score: `${query.get('score')}+`,
    length: kind === 'movie' ? LENGTHS[query.get('length') as keyof typeof LENGTHS] : undefined,
    mine: 'On my services',
    keyword: query.get('theme') ?? 'Theme',
  };

  return (
    <div class="page discover">
      <header>
        <h1>What are you in the mood for?</h1>
        <Segments label="Type" options={{ movie: 'Films', tv: 'Series' }} value={kind} onChange={(k) => setQuery({ kind: k === 'tv' ? 'tv' : null, genres: null, keyword: null, theme: null })} />
      </header>

      <div class="moods">
        {Object.entries(MOODS).map(([id, mood]) => (
          <button type="button" key={id} class="mood" style={{ '--tint': `rgb(${mood.tint})` }} aria-pressed={moods.includes(id)} onClick={() => setQuery({ mood: toggled(moods, id) })}>
            <b>{mood.name}</b>
            <span>{mood.blurb}</span>
          </button>
        ))}
      </div>

      <div class="toolbar">
        <button type="button" class="chip" onClick={() => setSheet(true)}>
          <Icon name="sliders" size={16} /> Filters
        </button>
        {active.map(
          (k) =>
            labels[k] && (
              <button type="button" class="chip" aria-pressed key={k} aria-label={`Remove filter: ${labels[k]}`} onClick={() => setQuery({ [k]: null })}>
                {labels[k]} <Icon name="close" size={14} />
              </button>
            ),
        )}
        <select aria-label="Sort by" value={filters.sort} onChange={(e) => setQuery({ sort: e.currentTarget.value === 'popular' ? null : e.currentTarget.value })}>
          {Object.entries(SORTS).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <button type="button" class="chip" disabled={!feed.items.length} onClick={() => setPicking(true)}>
          <Icon name="dice" size={16} /> Surprise me
        </button>
      </div>

      <FeedGrid
        feed={feed}
        empty={
          <Notice
            title="Nothing matches all of that"
            action={
              <a class="button" href="/discover">
                Start over
              </a>
            }
          >
            Remove a filter or widen the era.
          </Notice>
        }
      />
      {sheet && <FilterSheet query={query} kind={kind} total={feed.total} onClose={() => setSheet(false)} />}
      {picking && <Picker pool={feed.items} onClose={() => setPicking(false)} />}
    </div>
  );
};

export default Discover;
