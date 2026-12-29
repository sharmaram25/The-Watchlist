/**
 * The app's only cache: memory in front of IndexedDB in front of the network.
 *
 * Reads are stale-while-revalidate. Whatever we have renders immediately,
 * expired copies refresh behind it, and every mounted view of that data
 * updates when the fresh copy lands. If the network fails, the saved copy stays.
 */
import { useEffect, useRef } from 'preact/hooks';
import { createStore, useRerender } from '../lib/store';
import { ApiError, request } from './net';
import { readEntries, writeEntry, type Entry } from './db';

export interface Query<T> {
  key: string;
  path: string;
  params: Record<string, string>;
  ttl: number;
  /** Turns TMDB's payload into the slim object we keep. Runs once, before caching. */
  shape: (raw: any) => T;
}

export interface Page<T> {
  items: T[];
  pages: number;
  total: number;
}

const MEMORY_MAX = 300;
const memory = new Map<string, Entry>();
const running = new Map<string, Promise<unknown>>();
const watchers = new Map<string, Set<() => void>>();

/** True while we're showing saved data because the network failed. */
export const degraded = createStore(false);

const remember = (key: string, entry: Entry) => {
  memory.delete(key);
  memory.set(key, entry);
  if (memory.size > MEMORY_MAX) memory.delete(memory.keys().next().value!);
};

const publish = (key: string, entry: Entry) => {
  const before = memory.get(key);
  // Unchanged refresh: keep the old object so nothing re-renders.
  const same = before && JSON.stringify(before.data) === JSON.stringify(entry.data);
  remember(key, same ? { data: before.data, at: entry.at } : entry);
  if (!same) watchers.get(key)?.forEach((fn) => fn());
};

const watch = (key: string, fn: () => void) => {
  const set = watchers.get(key) ?? new Set();
  watchers.set(key, set.add(fn));
  return () => {
    set.delete(fn);
    if (!set.size) watchers.delete(key);
  };
};

const peek = <T>(q: Query<T>) => memory.get(q.key)?.data as T | undefined;

export const load = <T>(q: Query<T>): Promise<T> => {
  const fresh = (entry?: Entry) => !!entry && Date.now() - entry.at < q.ttl;
  const held = memory.get(q.key);
  if (fresh(held)) return Promise.resolve(held!.data as T);

  let job = running.get(q.key) as Promise<T> | undefined;
  if (!job) {
    job = (async () => {
      const saved = held ?? (await readEntries([q.key])).get(q.key);
      if (saved && !held) publish(q.key, saved);
      if (fresh(saved)) return saved!.data as T;
      try {
        const entry = { data: q.shape(await request(q.path, q.params)), at: Date.now() };
        publish(q.key, entry);
        void writeEntry(q.key, entry);
        degraded.set(false);
        return entry.data;
      } catch (error) {
        if (!saved || (error as ApiError).kind === 'missing') throw error;
        degraded.set(true);
        return saved.data as T;
      }
    })().finally(() => running.delete(q.key));
    running.set(q.key, job);
  }
  return job;
};

/** Fire-and-forget load, for prefetching. */
export const prefetch = (q: Query<unknown>) => void load(q).catch(() => undefined);

/** Pull saved copies into memory in one transaction, so the first paint already has content. */
export const warm = async (queries: Query<unknown>[]) => {
  const saved = await readEntries(queries.map((q) => q.key));
  saved.forEach((entry, key) => memory.has(key) || remember(key, entry));
};

/** Keeps `queries` loaded and re-renders on change. Refreshes on reconnect and when the app is reopened. */
const useQueries = (queries: Query<unknown>[]) => {
  const rerender = useRerender();
  const errors = useRef(new Map<string, unknown>()).current;
  // What this render put on screen. Data can land between a render and its effects, before we're
  // subscribed; comparing against this, rather than against memory, is what catches that.
  const latest = useRef({ queries, shown: new Map<string, unknown>() });
  latest.current = { queries, shown: new Map(queries.map((q) => [q.key, peek(q)])) };

  const refresh = () => {
    for (const q of latest.current.queries) {
      load(q).then(
        () => (errors.delete(q.key) || latest.current.shown.get(q.key) !== peek(q)) && rerender(),
        (error) => {
          errors.set(q.key, error);
          rerender();
        },
      );
    }
  };

  useEffect(() => {
    const stop = queries.map((q) => watch(q.key, rerender));
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    refresh();
    addEventListener('online', refresh);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stop.forEach((fn) => fn());
      removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [queries.map((q) => q.key).join('\n')]);

  return {
    errorOf: (q?: Query<unknown>) => q && errors.get(q.key),
    retry: () => {
      errors.clear();
      rerender();
      refresh();
    },
  };
};

interface Result<T> {
  data: T | undefined;
  error: unknown;
  retry: () => void;
}

/** Pass `null` to wait (for example until a section nears the viewport). */
export const useData = <T>(q: Query<T> | null): Result<T> => {
  const { errorOf, retry } = useQueries(q ? [q] : []);
  const data = q ? peek(q) : undefined;
  return { data, error: data === undefined && q ? errorOf(q) : undefined, retry };
};

const atPage = <T>(q: Query<Page<T>>, page: number): Query<Page<T>> => ({
  ...q,
  key: `${q.key}#${page}`,
  params: { ...q.params, page: String(page) },
});

/** Page 1 of a paged query, sharing its cache entry with `usePages`. */
export const firstPage = <T>(q: Query<Page<T>>) => atPage(q, 1);

const MAX_PAGES = 25;
/** How far each list has been scrolled, so "back" restores the whole list at once. */
const depths = new Map<string, number>();

export const usePages = <T extends { ref: string }>(q: Query<Page<T>>) => {
  const rerender = useRerender();
  const depth = depths.get(q.key) ?? 1;
  const queries = Array.from({ length: depth }, (_, i) => atPage(q, i + 1));
  const { errorOf, retry } = useQueries(queries);

  const pages = queries.map(peek);
  const last = pages[depth - 1];
  const seen = new Set<string>(); // TMDB pages overlap as rankings shift
  const items = pages.flatMap((p) => p?.items ?? []).filter((item) => !seen.has(item.ref) && seen.add(item.ref));

  const error = last ? undefined : errorOf(queries[depth - 1]);
  const atEnd = !!last && depth >= Math.min(last.pages, MAX_PAGES);

  return {
    items,
    total: pages[0]?.total,
    loading: !last && !error,
    error,
    retry,
    /** Present only when another page can be loaded right now. */
    more:
      last && !atEnd
        ? () => {
            depths.set(q.key, depth + 1);
            rerender();
          }
        : undefined,
  };
};
