import { useState } from 'preact/hooks';
import type { Kind } from '../data/types';
import { day, isUpcoming, plural, year } from '../lib/format';
import { clearViewed, library, nextEpisode, viewed, type Item } from '../lib/library';
import { setQuery, type PageProps } from '../lib/router';
import { useStore } from '../lib/store';
import { usePageTitle } from '../lib/usePageTitle';
import { Card } from '../ui/Card';
import { Icon } from '../ui/Icon';
import { Notice } from '../ui/Notice';
import { Picker } from '../ui/Picker';
import { TitleRail } from '../ui/Rail';
import { Segments } from '../ui/Segments';

const SORTS: Record<string, [name: string, compare: (a: Item, b: Item) => number]> = {
  recent: ['Recently added', (a, b) => (b.watched ?? b.added) - (a.watched ?? a.added)],
  score: ['Best rated', (a, b) => (b.stars ?? 0) - (a.stars ?? 0) || b.title.score - a.title.score],
  name: ['A to Z', (a, b) => a.title.name.localeCompare(b.title.name)],
  date: ['Newest release', (a, b) => b.title.date.localeCompare(a.title.date)],
};

const noteFor = (item: Item) => {
  const next = nextEpisode(item);
  if (item.stars) return <span class="mine">{'★'.repeat(item.stars)}</span>;
  if (next && !item.watched) return <span class="mine">{`Next: S${next.season} E${next.episode}`}</span>;
  if (isUpcoming(item.title)) return `Out ${day(item.title.date, true)}`;
  return `${year(item.title.date)}${item.title.kind === 'tv' ? ' Series' : ''}`;
};

const Watchlist = ({ query }: PageProps) => {
  usePageTitle('Your watchlist');
  const items = Object.values(useStore(library));
  const recent = useStore(viewed);
  const [picking, setPicking] = useState(false);

  const watched = query.get('tab') === 'watched';
  const kind = (query.get('kind') ?? 'all') as Kind | 'all';
  const sort = query.get('sort') ?? 'recent';
  const waiting = items.filter((i) => !i.watched);
  const shown = (watched ? items.filter((i) => i.watched) : waiting).filter((i) => kind === 'all' || i.title.kind === kind).sort((SORTS[sort] ?? SORTS.recent)[1]);
  const ready = shown.filter((i) => !isUpcoming(i.title)).map((i) => i.title);

  return (
    <div class="page">
      <header class="list-head">
        <h1>Your watchlist</h1>
        {!watched && ready.length > 1 && (
          <button type="button" class="button primary" onClick={() => setPicking(true)}>
            <Icon name="dice" /> Pick for me
          </button>
        )}
      </header>

      {items.length ? (
        <>
          <div class="toolbar">
            <Segments
              label="List"
              options={{ waiting: `To watch ${waiting.length}`, watched: `Watched ${items.length - waiting.length}` }}
              value={watched ? 'watched' : 'waiting'}
              onChange={(tab) => setQuery({ tab: tab === 'watched' ? tab : null })}
            />
            <select aria-label="Type" value={kind} onChange={(e) => setQuery({ kind: e.currentTarget.value === 'all' ? null : e.currentTarget.value })}>
              <option value="all">Films and series</option>
              <option value="movie">Films</option>
              <option value="tv">Series</option>
            </select>
            <select aria-label="Sort by" value={sort} onChange={(e) => setQuery({ sort: e.currentTarget.value === 'recent' ? null : e.currentTarget.value })}>
              {Object.entries(SORTS).map(([id, [name]]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <h2 class="sr">{watched ? 'Watched' : 'To watch'}</h2>
          {shown.length ? (
            <div class="grid-box">
              <div class="grid">
                {shown.map((item) => (
                  <Card key={item.title.ref} title={item.title} note={noteFor(item)} />
                ))}
              </div>
            </div>
          ) : (
            <Notice title={watched ? 'Nothing watched yet' : 'All caught up'}>
              {watched ? 'Tap “Seen it” on a title and it moves here, with your rating.' : 'You’ve watched everything you saved. Time to add more.'}
            </Notice>
          )}
        </>
      ) : (
        <Notice title="Save something for later" action={<a class="button primary" href="/discover">Find something</a>}>
          Tap the bookmark on any poster. Your list stays on this device and works offline.
        </Notice>
      )}

      {recent.length > 0 && (
        <div class="bleed">
          <TitleRail
            title="Recently viewed"
            items={recent}
            note={
              <button type="button" class="link" onClick={clearViewed}>
                Clear
              </button>
            }
          />
        </div>
      )}
      {picking && <Picker pool={ready} onClose={() => setPicking(false)} />}
      {items.length > 0 && <p class="hint">{plural(items.length, 'title')} saved on this device. <a href="/settings">Back up your list</a></p>}
    </div>
  );
};

export default Watchlist;
