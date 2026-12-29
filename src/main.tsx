import { render } from 'preact';
import { App } from './App';
import { pruneEntries } from './data/db';
import { firstPage } from './data/query';
import { LISTS, personQuery, titleQuery } from './data/tmdb';
import { initDevice } from './lib/device';
import { receiveMovedLibrary } from './lib/library';
import { initPwa } from './lib/pwa';
import { loadAllPages, startRouter, type Route } from './lib/router';
import Home from './pages/Home';

const routes: Route[] = [
  { match: /^\/$/, load: async () => ({ default: Home }), queries: () => ['trending', 'popular-movies'].map((slug) => firstPage(LISTS[slug].query())) },
  { match: /^\/((?:movie|tv)\/\d+)$/, load: () => import('./pages/Title'), queries: ([ref]) => [titleQuery(ref)] },
  { match: /^\/person\/(\d+)$/, load: () => import('./pages/Person'), queries: ([id]) => [personQuery(id)] },
  { match: /^\/discover$/, load: () => import('./pages/Discover') },
  { match: /^\/search$/, load: () => import('./pages/Search') },
  { match: /^\/browse\/([\w-]+)$/, load: () => import('./pages/Browse'), queries: ([slug]) => (LISTS[slug] ? [firstPage(LISTS[slug].query())] : []) },
  { match: /^\/watchlist$/, load: () => import('./pages/Watchlist') },
  { match: /^\/charades$/, load: () => import('./pages/Charades') },
  { match: /^\/settings$/, load: () => import('./pages/Settings') },
  { match: /^\/about$/, load: () => import('./pages/About') },
  { match: /^/, load: () => import('./pages/NotFound') },
];

initDevice();
initPwa();
receiveMovedLibrary();
void startRouter(routes).then(() => {
  render(<App />, document.body);
  loadAllPages();
  setTimeout(pruneEntries, 8000);
});
