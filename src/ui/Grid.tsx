import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { usePages } from '../data/query';
import type { Person, Title } from '../data/types';
import { Card, CardSkeletons, PersonCard } from './Card';
import { Failure } from './Notice';

type Entry = Title | Person;

export const Grid = ({ items, children }: { items: Entry[]; children?: ComponentChildren }) => (
  <div class="grid-box">
    <div class="grid">
      {items.map((item, i) => (item.kind === 'person' ? <PersonCard key={item.ref} person={item} /> : <Card key={item.ref} title={item} eager={i < 6} />))}
      {children}
    </div>
  </div>
);

type Feed<T extends Entry> = ReturnType<typeof usePages<T>>;

/** Loads the next page before the user reaches the end. */
const LoadMore = ({ more }: { more?: () => void }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!more || !ref.current) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && more(), { rootMargin: '1200px' });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [more]);
  return <div ref={ref} class="load-more" />;
};

interface FeedProps<T extends Entry> {
  feed: Feed<T>;
  keep?: (item: T) => boolean;
  empty: ComponentChildren;
}

export const FeedGrid = <T extends Entry>({ feed, keep = () => true, empty }: FeedProps<T>) => {
  const items = feed.items.filter(keep);
  if (feed.error && !feed.items.length) return <Failure error={feed.error} retry={feed.retry} />;
  if (!items.length && !feed.loading && !feed.more) return <>{empty}</>;
  return (
    <>
      <Grid items={items}>{feed.loading && <CardSkeletons count={items.length ? 6 : 18} />}</Grid>
      {feed.error ? <Failure error={feed.error} retry={feed.retry} /> : <LoadMore more={feed.more} />}
    </>
  );
};
