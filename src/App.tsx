import { Component, type ComponentChildren } from 'preact';
import { useEffect } from 'preact/hooks';
import { goBack, navigate, pending, view } from './lib/router';
import { useStore } from './lib/store';
import { tint } from './lib/tint';
import { library } from './lib/library';
import { Icon, type IconName } from './ui/Icon';
import { Logo } from './ui/Logo';
import { Notice } from './ui/Notice';
import { Toasts } from './ui/Toasts';
import { Trailer } from './ui/Trailer';

const TABS: [href: string, name: string, icon: IconName][] = [
  ['/', 'Home', 'home'],
  ['/discover', 'Discover', 'compass'],
  ['/search', 'Search', 'search'],
  ['/watchlist', 'Watchlist', 'bookmark'],
  ['/charades', 'Charades', 'masks'],
];

/** Keeps a crash in one page from taking the whole app down. */
class Boundary extends Component<{ children: ComponentChildren }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError = () => ({ broken: true });
  componentDidCatch(error: unknown) {
    console.error(error);
  }
  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <div class="page">
        <Notice title="This page hit a problem" action={<button type="button" class="button primary" onClick={() => location.reload()}>Reload</button>}>
          Your list is safe. Reloading usually fixes it.
        </Notice>
      </div>
    );
  }
}

/** Coloured light spilling from the current artwork. Each colour fades in over the last. */
const Room = () => {
  const colour = useStore(tint);
  return <div class="room">{colour && <i key={colour} style={{ '--tint': `rgb(${colour})` }} />}</div>;
};

const Tabs = ({ path }: { path: string }) => {
  const waiting = useStore(library, (all) => Object.values(all).filter((i) => !i.watched).length);
  return (
    <nav class="tabs" aria-label="Main">
      {TABS.map(([href, name, icon]) => (
        <a key={href} href={href} aria-current={path === href ? 'page' : undefined}>
          <Icon name={icon} size={22} filled={path === href && icon === 'bookmark'} />
          {name}
          {icon === 'bookmark' && waiting > 0 && <span class="count">{waiting}</span>}
        </a>
      ))}
    </nav>
  );
};

export const App = () => {
  const current = useStore(view);
  const loading = useStore(pending);

  // "/" or Ctrl/Cmd+K jumps to search from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as Element).closest('input, select, textarea, dialog');
      if ((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey))) {
        e.preventDefault();
        navigate('/search');
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  if (!current) return null;
  const { Page, path, params, query } = current;
  const isTab = TABS.some(([href]) => href === path);

  return (
    <>
      <a class="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>
        Skip to content
      </a>
      <Room />
      {loading && <div class="progress" role="progressbar" aria-label="Loading page" />}
      <header class="bar">
        {!isTab && (
          <button type="button" class="round" aria-label="Back" onClick={goBack}>
            <Icon name="back" />
          </button>
        )}
        <a class="brand" href="/" aria-label="The Watchlist, home">
          <Logo />
        </a>
        <Tabs path={path} />
        <a class="round" href="/settings" aria-label="Settings">
          <Icon name="gear" />
        </a>
      </header>
      <main id="main" tabIndex={-1}>
        <Boundary key={path}>
          <Page params={params} query={query} />
        </Boundary>
      </main>
      <footer class="foot">
        <p>
          Film data and images from <a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer">TMDB</a>, streaming availability from JustWatch. Not endorsed or certified by TMDB.
        </p>
        <p>
          Made by <a href="/about">Ram Sharma</a>
        </p>
      </footer>
      <Toasts />
      <Trailer />
    </>
  );
};
