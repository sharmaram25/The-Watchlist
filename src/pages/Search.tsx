import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { usePages } from '../data/query';
import { searchQuery } from '../data/tmdb';
import type { Person, Title } from '../data/types';
import { setQuery, type PageProps } from '../lib/router';
import { disk } from '../lib/store';
import { usePageTitle } from '../lib/usePageTitle';
import { FeedGrid } from '../ui/Grid';
import { Icon } from '../ui/Icon';
import { Notice } from '../ui/Notice';
import { ListRail } from '../ui/Rail';
import { Segments } from '../ui/Segments';

const RECENT_KEY = 'wl:searches';
const RECENT_MAX = 8;
const KINDS = { all: 'All', movie: 'Films', tv: 'Series', person: 'People' };
type Scope = keyof typeof KINDS;

const remember = (text: string) => {
  const rest = (disk.read<string[]>(RECENT_KEY) ?? []).filter((s) => s.toLowerCase() !== text.toLowerCase());
  disk.write(RECENT_KEY, [text, ...rest].slice(0, RECENT_MAX));
};

const Results = ({ text, scope }: { text: string; scope: Scope }) => (
  <FeedGrid
    feed={usePages<Title | Person>(searchQuery(text))}
    keep={(item) => scope === 'all' || item.kind === scope}
    empty={<Notice title={`Nothing found for “${text}”`}>Check the spelling, or try the original-language title.</Notice>}
  />
);

const Start = ({ onPick }: { onPick: (text: string) => void }) => {
  const [recent, setRecent] = useState(() => disk.read<string[]>(RECENT_KEY) ?? []);
  return (
    <>
      {recent.length > 0 && (
        <section class="recent">
          <header>
            <h2>Recent searches</h2>
            <button
              type="button"
              class="link"
              onClick={() => {
                disk.write(RECENT_KEY, []);
                setRecent([]);
              }}
            >
              Clear
            </button>
          </header>
          <div class="chips">
            {recent.map((r) => (
              <button type="button" class="chip" key={r} onClick={() => onPick(r)}>
                <Icon name="history" size={15} /> {r}
              </button>
            ))}
          </div>
        </section>
      )}
      <div class="bleed">
        <ListRail slug="trending" eager />
        <ListRail slug="top-rated" />
      </div>
    </>
  );
};

/** Arrow keys move through results by position, whatever the column count. */
const moveFocus = (e: KeyboardEvent) => {
  const step = { ArrowDown: [0, 1], ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowLeft: [-1, 0] }[e.key];
  const from = document.activeElement as HTMLElement;
  if (!step || (from.tagName === 'INPUT' && e.key !== 'ArrowDown')) return;
  const cards = [...document.querySelectorAll<HTMLElement>('.search-page .card > a')];
  if (!cards.length) return;
  e.preventDefault();
  if (from.tagName === 'INPUT') return cards[0].focus();
  const at = from.getBoundingClientRect();
  const target = cards
    .map((el) => ({ el, box: el.getBoundingClientRect() }))
    .map(({ el, box }) => ({ el, dx: box.left - at.left, dy: box.top - at.top }))
    .filter(({ dx, dy }) => (step[0] ? Math.sign(dx) === step[0] && Math.abs(dy) < 8 : Math.sign(Math.round(dy)) === step[1] && Math.abs(dx) < at.width))
    .sort((a, b) => Math.hypot(a.dx, a.dy) - Math.hypot(b.dx, b.dy))[0];
  target ? target.el.focus() : e.key === 'ArrowUp' && document.querySelector<HTMLElement>('.search-page input')?.focus();
};

const Search = ({ query }: PageProps) => {
  const text = query.get('q')?.trim() ?? '';
  const scope = (query.get('in') ?? 'all') as Scope;
  const [draft, setDraft] = useState(text);
  const input = useRef<HTMLInputElement>(null);
  usePageTitle(text ? `“${text}”` : 'Search');

  // In a layout effect, still inside the tap that opened the page, so phones raise the keyboard.
  useLayoutEffect(() => {
    if (!text) input.current?.focus();
  }, []);

  useEffect(() => {
    if (draft.trim() === text) return;
    const timer = setTimeout(() => setQuery({ q: draft.trim() || null }), 220);
    return () => clearTimeout(timer);
  }, [draft]);

  const submit = (e: Event) => {
    e.preventDefault();
    if (!draft.trim()) return;
    setQuery({ q: draft.trim() });
    remember(draft.trim());
    input.current?.blur();
  };

  return (
    <div class="page search-page" onKeyDown={moveFocus} onClick={(e) => text && (e.target as Element).closest('.card a') && remember(text)}>
      <h1 class="sr">Search</h1>
      <form role="search" onSubmit={submit}>
        <Icon name="search" size={22} />
        <input
          ref={input}
          type="search"
          enterkeyhint="search"
          autocomplete="off"
          spellcheck={false}
          placeholder="Films, series, people"
          aria-label="Search films, series and people"
          value={draft}
          onInput={(e) => setDraft(e.currentTarget.value)}
        />
        {draft && (
          <button
            type="button"
            class="round"
            aria-label="Clear"
            onClick={() => {
              setDraft('');
              input.current?.focus();
            }}
          >
            <Icon name="close" size={18} />
          </button>
        )}
      </form>
      {text ? (
        <>
          <Segments label="Show" options={KINDS} value={scope} onChange={(s) => setQuery({ in: s === 'all' ? null : s })} />
          <h2 class="sr">Results</h2>
          <Results text={text} scope={scope} />
        </>
      ) : (
        <Start
          onPick={(t) => {
            setDraft(t);
            setQuery({ q: t });
          }}
        />
      )}
    </div>
  );
};

export default Search;
