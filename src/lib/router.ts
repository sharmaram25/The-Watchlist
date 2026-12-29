/**
 * A small router built around how this app moves:
 *  - Every same-origin <a> navigates in-app. There is no Link component.
 *  - The next page's code is loaded before the old page leaves, so there are
 *    no blank screens or spinners between pages.
 *  - The poster you tap grows into the title page, and shrinks back on return.
 *  - Scroll position is restored on back/forward, even after a reload.
 */
import { options, type ComponentType } from 'preact';
import { prefetch, warm, type Query } from '../data/query';
import { createStore } from './store';
import { isCalm, saveData } from './device';
import { toast } from './toast';

export interface PageProps {
  /** Capture groups of the route pattern. */
  params: string[];
  query: URLSearchParams;
}

export interface Route {
  match: RegExp;
  load: () => Promise<{ default: ComponentType<PageProps> }>;
  /** The data this URL needs: prefetched on hover or touch, and read from disk before the first paint. */
  queries?: (params: string[]) => Query<any>[];
  Page?: ComponentType<PageProps>;
}

interface View extends PageProps {
  Page: ComponentType<PageProps>;
  path: string;
}

type Kind = 'push' | 'replace' | 'pop';
interface NavigateOptions {
  kind?: Kind;
  /** The artwork being tapped, to morph into the next page. */
  art?: HTMLElement | null;
}

let routes: Route[] = [];
export const view = createStore<View | null>(null);
/** True while the next page's code is still downloading. */
export const pending = createStore(false);

/* ---------- Scroll memory ---------- */

const SCROLL_KEY = 'wl:scroll';
let scrolls: Record<string, number> = {};
try {
  scrolls = JSON.parse(sessionStorage.getItem(SCROLL_KEY) ?? '{}');
} catch {
  /* start fresh */
}
const entryKey = (): string => history.state?.key ?? 'first';
let current = entryKey();

/* ---------- URLs ---------- */

const resolve = (url: URL) => {
  for (const route of routes) {
    const hit = url.pathname.match(route.match);
    if (hit) return { route, params: hit.slice(1) };
  }
  throw new Error('No catch-all route');
};

/* ---------- Committing a page ---------- */

const flush = (fn: () => void) => {
  const previous = options.debounceRendering;
  options.debounceRendering = (render) => render();
  fn();
  options.debounceRendering = previous;
};

const onScreen = (el?: HTMLElement | null) => {
  if (!el) return null;
  const { top, bottom, left, right } = el.getBoundingClientRect();
  return bottom > 0 && right > 0 && top < innerHeight && left < innerWidth ? el : null;
};

const commit = (next: View, kind: Kind, art?: HTMLElement | null, animate = true) => {
  const leaving = view.get()?.path;
  const samePage = leaving === next.path;
  const apply = () => {
    flush(() => view.set(next));
    if (!samePage) scrollTo({ top: kind === 'pop' ? (scrolls[current] ?? 0) : 0, behavior: 'instant' });
  };

  if (!leaving || samePage || !animate || isCalm() || !document.startViewTransition) return apply();

  // Name exactly one element per snapshot; duplicate names would cancel the transition.
  let named: HTMLElement | null = null;
  const mark = (el: HTMLElement | null, on: boolean) => {
    if (!el) return;
    el.style.viewTransitionName = on ? 'art' : '';
    // Cards and rails skip rendering until the browser finds them on screen, which is too late for the snapshot.
    for (let box = el.closest<HTMLElement>('.card, .lazy'); box; box = box.parentElement!.closest('.card, .lazy')) box.style.contentVisibility = on ? 'visible' : '';
  };
  const name = (el: HTMLElement | null) => {
    mark(named, false);
    mark((named = el), true);
  };
  const mainArt = () => onScreen(document.querySelector<HTMLElement>('[data-art-main]'));

  name(onScreen(art) ?? (kind === 'pop' ? mainArt() : null));
  const transition = document.startViewTransition(() => {
    const morphing = !!named;
    apply();
    const card = [...document.querySelectorAll<HTMLElement>(`[data-art="${leaving.slice(1)}"]`)].find(onScreen);
    name(morphing ? (kind === 'pop' && card ? card : mainArt()) : null);
  });
  transition.finished.finally(() => name(null));
};

/* ---------- Navigation ---------- */

let latest = 0;

/** A page's code failed to load: either a new version was deployed, or we're offline. */
const recover = () => {
  const KEY = 'wl:reloaded-at';
  if (Date.now() - Number(sessionStorage.getItem(KEY)) > 20_000) {
    sessionStorage.setItem(KEY, String(Date.now()));
    location.reload();
  } else {
    toast({ text: 'That page couldn’t load. Check your connection.' });
    if (!view.get()) navigate('/', { kind: 'replace' }); // Home ships in the main bundle
  }
};

const show = async (url: URL, kind: Kind, art?: HTMLElement | null, animate?: boolean) => {
  const id = ++latest;
  const { route, params } = resolve(url);
  if (!route.Page) {
    pending.set(true);
    try {
      route.Page = (await route.load()).default;
    } catch {
      if (id === latest) recover();
      return;
    } finally {
      if (id === latest) pending.set(false);
    }
    if (id !== latest) return;
  }
  commit({ Page: route.Page, params, query: url.searchParams, path: url.pathname }, kind, art, animate);
};

export const navigate = (to: string, { kind = 'push', art }: NavigateOptions = {}) => {
  const url = new URL(to, location.href);
  const here = url.pathname === location.pathname && url.search === location.search;
  if (here) return scrollTo({ top: 0, behavior: isCalm() ? 'instant' : 'smooth' });

  scrolls[current] = scrollY;
  if (kind === 'push') {
    current = Math.random().toString(36).slice(2, 9);
    history.pushState({ key: current }, '', url);
  } else {
    history.replaceState(history.state, '', url);
  }
  // Search opens in the same tick as the tap, or iOS won't raise the keyboard.
  void show(url, kind, art, url.pathname !== '/search');
};

/** Go back inside the app; fall back to home when this is where the user came in. */
export const goBack = () => (current === 'first' ? navigate('/') : history.back());

/** Update query parameters in place, without a new history entry. */
export const setQuery = (patch: Record<string, string | null>) => {
  const query = new URLSearchParams(location.search);
  for (const [key, value] of Object.entries(patch)) value ? query.set(key, value) : query.delete(key);
  const search = query.toString();
  navigate(location.pathname + (search && `?${search}`), { kind: 'replace' });
};

const linkFrom = (e: Event) => {
  const a = (e.target as Element | null)?.closest?.('a');
  return a && a.origin === location.origin && !a.target && !a.hasAttribute('download') ? a : null;
};

const prepared = new Set<string>();
const prepare = (e: Event) => {
  const a = linkFrom(e);
  if (!a || prepared.has(a.pathname)) return;
  prepared.add(a.pathname);
  const { route, params } = resolve(new URL(a.href));
  route.load().catch(() => prepared.delete(a.pathname));
  route.queries?.(params).forEach(prefetch);
};

export const startRouter = async (table: Route[]) => {
  routes = table;
  history.scrollRestoration = 'manual';

  addEventListener('popstate', (e) => {
    scrolls[current] = scrollY;
    current = entryKey();
    // iOS already animated the back-swipe; don't animate it twice.
    void show(new URL(location.href), 'pop', null, !(e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition);
  });
  addEventListener('pagehide', () => {
    scrolls[current] = scrollY;
    try {
      sessionStorage.setItem(SCROLL_KEY, JSON.stringify(scrolls));
    } catch {
      /* ignore */
    }
  });
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = linkFrom(e);
    if (!a) return;
    e.preventDefault();
    navigate(a.href, { art: a.querySelector<HTMLElement>('[data-art]') });
  });

  // Start loading the moment intent shows: a finger landing, or a mouse coming to rest.
  document.addEventListener('pointerdown', prepare, { passive: true });
  if (!saveData && matchMedia('(hover: hover)').matches) {
    let timer = 0;
    document.addEventListener('pointerover', (e) => {
      clearTimeout(timer);
      if (linkFrom(e)) timer = window.setTimeout(prepare, 70, e);
    }, { passive: true });
  }

  const url = new URL(location.href);
  // Saved data usually arrives within a few milliseconds, which turns the first paint into real content.
  const { route, params } = resolve(url);
  const queries = route.queries?.(params) ?? [];
  queries.forEach(prefetch); // don't wait for the first render to ask
  await Promise.race([warm(queries), new Promise((done) => setTimeout(done, 150))]);
  await show(url, 'pop');
};

/**
 * Fetch every page's code, so navigation never waits on the network. It holds
 * off until the first screen is done, to leave the connection to its artwork.
 */
export const loadAllPages = () => {
  if (saveData) return;
  const idle = window.requestIdleCallback ?? ((fn: () => void) => setTimeout(fn));
  setTimeout(idle, 4000, () => routes.forEach((r) => r.load().then((m) => (r.Page = m.default), () => undefined)));
};

