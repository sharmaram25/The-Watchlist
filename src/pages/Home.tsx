import { useEffect, useRef, useState } from 'preact/hooks';
import { useData, firstPage } from '../data/query';
import { LISTS, titleQuery } from '../data/tmdb';
import { GENRES, MOODS } from '../data/catalog';
import type { Title } from '../data/types';
import { isCalm } from '../lib/device';
import { day, duration, isUpcoming, year } from '../lib/format';
import { library, nextEpisode, progressShare, setProgress, viewed, type Item } from '../lib/library';
import { settings } from '../lib/settings';
import { useStore } from '../lib/store';
import { useTint } from '../lib/tint';
import { Score, setPreview } from '../ui/Card';
import { Icon } from '../ui/Icon';
import { Img } from '../ui/Img';
import { Failure } from '../ui/Notice';
import { ListRail, Rail, TitleRail, useNear } from '../ui/Rail';
import { SaveButton } from '../ui/SaveButton';
import { ServicePicker } from '../ui/Services';
import { playTrailer } from '../ui/Trailer';

const SLIDES = 5;
const SLIDE_SECONDS = 9;

/* ---------- Hero ---------- */

const Slide = ({ title, near, first }: { title: Title; near: boolean; first: boolean }) => {
  // The details bring the trailer, running time and the film's own title artwork.
  const { data, error } = useData(near ? titleQuery(title.ref) : null);
  const href = `/${title.ref}`;
  const facts = [
    title.kind === 'tv' ? 'Series' : isUpcoming(title) ? day(title.date) : year(title.date),
    ...title.genres.slice(0, 2).map((g) => GENRES[title.kind][g]),
    data?.runtime && duration(data.runtime),
  ].filter(Boolean);

  return (
    <article class="slide" aria-roledescription="slide" aria-label={title.name}>
      <div class="scene">{near && <Img path={title.backdrop} kind="backdrop" sizes="(min-width: 900px) 78vw, 100vw" eager={first} />}</div>
      <div class={`pitch ${data || error ? 'known' : ''}`}>
        <h2>
          <a href={href} onClick={() => setPreview(title)}>
            {data?.logo ? <Img class="logo" path={data.logo.path} kind="logo" sizes="380px" alt={title.name} eager={first} /> : title.name}
          </a>
        </h2>
        <p class="facts">
          <Score value={title.score} />
          {facts.map((f) => (
            <span key={f}>{f}</span>
          ))}
        </p>
        <p class="overview">{title.overview}</p>
        <div class="actions">
          {data?.trailer && (
            <button type="button" class="button primary" onClick={() => playTrailer(data.trailer!, title.name)}>
              <Icon name="play" size={18} filled /> Trailer
            </button>
          )}
          <SaveButton title={title} />
          <a class="button plain" href={href} onClick={() => setPreview(title)}>
            <Icon name="info" /> <span>Details</span>
          </a>
        </div>
      </div>
    </article>
  );
};

/**
 * A native scroll-snap track: swiping follows the finger on every device. Where
 * scroll-driven animation is supported, the artwork cross-fades in place as you drag.
 */
const Hero = ({ titles }: { titles: Title[] }) => {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(true);
  useTint(titles[index].backdrop);

  const go = (to: number) => {
    const el = track.current!;
    el.scrollTo({ left: ((to + titles.length) % titles.length) * el.clientWidth, behavior: isCalm() ? 'instant' : 'smooth' });
  };

  useEffect(() => {
    const observer = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.4 });
    observer.observe(track.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <section class="hero" aria-roledescription="carousel" aria-label="Trending today" data-paused={!visible || undefined}>
      <div class="slides" ref={track} onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {titles.map((t, i) => (
          <Slide key={t.ref} title={t} near={Math.abs(i - index) <= 1} first={i === 0} />
        ))}
      </div>
      <nav class="chapters" aria-label="Trending today">
        {titles.map((t, i) => (
          <button type="button" key={t.ref} aria-label={t.name} aria-current={i === index} onClick={() => go(i)}>
            <i style={{ animationDuration: `${SLIDE_SECONDS}s` }} onAnimationEnd={() => go(index + 1)} />
            <span>{t.name}</span>
          </button>
        ))}
      </nav>
    </section>
  );
};

/* ---------- Personal rails ---------- */

const ContinueRail = () => {
  const items = Object.values(useStore(library))
    .filter((i) => i.progress && !i.watched)
    .sort((a, b) => b.added - a.added);
  if (!items.length) return null;

  const upNext = (item: Item) => {
    const next = nextEpisode(item)!;
    return (
      <article class="continue" key={item.title.ref}>
        <a href={`/${item.title.ref}`} onClick={() => setPreview(item.title)}>
          <div class="still" data-name={item.title.name}>
            <Img path={item.title.backdrop} kind="backdrop" sizes="300px" />
            <progress value={progressShare(item)} aria-label="Watched" />
          </div>
          <h3>{item.title.name}</h3>
          <p>
            Next: S{next.season} E{next.episode}
          </p>
        </a>
        <button type="button" class="round" aria-label={`Mark season ${next.season} episode ${next.episode} as watched`} onClick={() => setProgress(item.title, item.seasons, next)}>
          <Icon name="check" size={18} />
        </button>
      </article>
    );
  };
  return <Rail title="Continue watching">{items.map(upNext)}</Rail>;
};

/** Recommendations based on the title the user saved or finished most recently. */
const BecauseRail = () => {
  const ref = useRef<HTMLDivElement>(null);
  const near = useNear(ref);
  const all = useStore(library);
  const seed = Object.values(all).sort((a, b) => (b.watched ?? b.added) - (a.watched ?? a.added))[0]?.title;
  const { data } = useData(near && seed ? titleQuery(seed.ref) : null);
  const items = data?.similar.filter((t) => !all[t.ref]);
  return (
    <div class={seed ? 'lazy' : ''} ref={ref}>
      {seed && near && <TitleRail title={`Because of ${seed.name}`} items={items} />}
    </div>
  );
};

const ServicesRail = () => {
  const { services } = useStore(settings);
  return services.length ? (
    <ListRail key={services.join()} slug="your-services" note={<a href="/settings">Edit services</a>} />
  ) : (
    <section class="panel ask">
      <div>
        <h2>What do you subscribe to?</h2>
        <p>Pick your services and we’ll show what’s included, here and on every title.</p>
      </div>
      <ServicePicker limit={8} />
    </section>
  );
};

const MoodTiles = () => (
  <section class="moods-strip">
    <h2>What are you in the mood for?</h2>
    <div class="moods">
      {Object.entries(MOODS).map(([id, mood]) => (
        <a key={id} class="mood" href={`/discover?mood=${id}`} style={{ '--tint': `rgb(${mood.tint})` }}>
          <b>{mood.name}</b>
          <span>{mood.blurb}</span>
        </a>
      ))}
    </div>
  </section>
);

/* ---------- Page ---------- */

const Home = () => {
  const trending = useData(firstPage(LISTS.trending.query()));
  const slides = trending.data?.items.filter((t) => t.backdrop).slice(0, SLIDES);
  const recent = useStore(viewed);
  const recentRail = recent.length > 2 && <TitleRail title="Recently viewed" items={recent} />;

  // The rows below would all fail the same way: say it once, and keep what's on this device.
  if (trending.error) {
    return (
      <div class="home">
        <h1 class="sr">The Watchlist</h1>
        <div class="page">
          <Failure error={trending.error} retry={trending.retry} />
        </div>
        <ContinueRail />
        {recentRail}
      </div>
    );
  }

  return (
    <div class="home">
      <h1 class="sr">The Watchlist</h1>
      {slides?.length ? <Hero titles={slides} /> : <div class="hero loading" aria-busy="true" />}
      <ContinueRail />
      <ListRail slug="popular-movies" ranked eager />
      <ServicesRail />
      <ListRail slug="in-cinemas" />
      <BecauseRail />
      <MoodTiles />
      <ListRail slug="popular-tv" ranked />
      <ListRail slug="upcoming" />
      <ListRail slug="top-rated" />
      <ListRail slug="top-rated-tv" />
      {recentRail}
    </div>
  );
};

export default Home;
