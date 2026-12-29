import { toChildArray, type ComponentChildren, type RefObject } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { firstPage, useData } from '../data/query';
import { LISTS } from '../data/tmdb';
import type { Title } from '../data/types';
import { isCalm } from '../lib/device';
import { Card, CardSkeletons } from './Card';
import { Failure } from './Notice';
import { Icon } from './Icon';

/** Becomes true, once, when the element comes near the viewport. */
export const useNear = (ref: RefObject<Element | null>, margin = '600px') => {
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near || !ref.current) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: margin });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [near]);
  return near;
};

interface RailProps {
  title: string;
  href?: string;
  note?: ComponentChildren;
  class?: string;
  children: ComponentChildren;
}

/** Enough cards to fill the screen and hint at more. */
const FIRST = Math.ceil(innerWidth / 110) + 1;

export const Rail = ({ title, href, note, class: cls = '', children }: RailProps) => {
  const track = useRef<HTMLDivElement>(null);
  // Most rails are scrolled past, so the cards beyond the screen edge wait until someone moves this one.
  const [whole, setWhole] = useState(false);
  const cards = toChildArray(children);
  const unfold = () => setWhole(true);
  // Hides the arrow that would lead nowhere; a short rail is at both ends.
  const markEnds = () => {
    const { scrollLeft, clientWidth, scrollWidth, parentElement } = track.current!;
    parentElement!.dataset.at = `${scrollLeft < 8 ? 'start' : ''} ${scrollLeft + clientWidth > scrollWidth - 8 ? 'end' : ''}`;
  };
  useLayoutEffect(markEnds, [whole]);
  const slide = (direction: number) => track.current?.scrollBy({ left: direction * track.current.clientWidth * 0.85, behavior: isCalm() ? 'instant' : 'smooth' });

  return (
    <section class={`rail ${cls}`} aria-label={title} onFocusIn={unfold} onPointerEnter={(e) => e.pointerType === 'mouse' && unfold()}>
      <header>
        <h2>{href ? <a href={href}>{title}<Icon name="right" size={18} /></a> : title}</h2>
        {note}
      </header>
      <div class="track" ref={track} onScroll={() => (unfold(), markEnds())}>
        {whole ? cards : cards.slice(0, FIRST)}
      </div>
      <button type="button" class="round slide prev" aria-label={`Scroll ${title} back`} onClick={() => slide(-1)}>
        <Icon name="left" />
      </button>
      <button type="button" class="round slide next" aria-label={`Scroll ${title} forward`} onClick={() => slide(1)}>
        <Icon name="right" />
      </button>
    </section>
  );
};

interface TitleRailProps extends Omit<RailProps, 'children'> {
  /** Undefined while loading. */
  items?: Title[];
  /** Number the titles: their order is the information. */
  ranked?: boolean;
  eager?: boolean;
}

export const TitleRail = ({ items, ranked, eager, ...rail }: TitleRailProps) =>
  items && !items.length ? null : (
    <Rail {...rail} class={ranked ? 'ranked' : ''}>
      {items ? items.slice(0, ranked ? 10 : 20).map((t, i) => <Card key={t.ref} title={t} eager={eager && i < 4} />) : <CardSkeletons count={ranked ? 10 : 8} />}
    </Rail>
  );

/** One of the named lists. Fetches when it nears the viewport, and fails on its own without taking the page down. */
export const ListRail = ({ slug, eager, ranked, note }: { slug: string; eager?: boolean; ranked?: boolean; note?: ComponentChildren }) => {
  const ref = useRef<HTMLDivElement>(null);
  const near = useNear(ref);
  const { title, query } = LISTS[slug];
  const wanted = near || eager;
  const { data, error, retry } = useData(wanted ? firstPage(query()) : null);
  return (
    <div class="lazy" ref={ref}>
      {!wanted ? null : error ? (
        <section class="rail">
          <header>
            <h2>{title}</h2>
          </header>
          <Failure error={error} retry={retry} />
        </section>
      ) : (
        <TitleRail title={title} href={`/browse/${slug}`} items={data?.items} eager={eager} ranked={ranked} note={note} />
      )}
    </div>
  );
};
