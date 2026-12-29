import { useEffect, useState } from 'preact/hooks';
import { useData } from '../data/query';
import { collectionQuery, seasonQuery, titleQuery } from '../data/tmdb';
import type { Details, Named, Review, Season, Title as TitleInfo } from '../data/types';
import { count, day, duration, isUpcoming, plural, today, year } from '../lib/format';
import { markViewed, nextEpisode, setProgress, setStars, setWatched, toggleSaved, useItem } from '../lib/library';
import type { PageProps } from '../lib/router';
import { useTint } from '../lib/tint';
import { toast } from '../lib/toast';
import { usePageTitle } from '../lib/usePageTitle';
import { PersonCard, previewOf, Score } from '../ui/Card';
import { Icon, type IconName } from '../ui/Icon';
import { Img } from '../ui/Img';
import { Failure } from '../ui/Notice';
import { Rail, TitleRail } from '../ui/Rail';
import { WhereToWatch } from '../ui/Services';
import { playTrailer } from '../ui/Trailer';

const share = async (name: string) => {
  const data = { title: name, url: location.href };
  try {
    if (navigator.share) await navigator.share(data);
    else {
      await navigator.clipboard.writeText(data.url);
      toast({ text: 'Link copied' });
    }
  } catch {
    /* the user closed the share sheet */
  }
};

/* ---------- Actions ---------- */

const Action = ({ icon, label, on, onClick }: { icon: IconName; label: string; on?: boolean; onClick: () => void }) => (
  <button type="button" class="action" aria-pressed={on} onClick={onClick}>
    <Icon name={icon} size={22} filled={on && icon !== 'check'} />
    {label}
  </button>
);

const Stars = ({ title, value = 0 }: { title: TitleInfo; value?: number }) => (
  <fieldset class="stars">
    <legend>{value ? 'Your rating' : 'How was it?'}</legend>
    {[1, 2, 3, 4, 5].map((n) => (
      <button type="button" key={n} aria-pressed={n <= value} aria-label={plural(n, 'star')} onClick={() => setStars(title, n === value ? undefined : n)}>
        <Icon name="star" size={26} filled={n <= value} />
      </button>
    ))}
  </fieldset>
);

const Actions = ({ title, trailer }: { title: TitleInfo; trailer?: string }) => {
  const item = useItem(title.ref);
  return (
    <>
      <div class="actions">
        {trailer && (
          <button type="button" class="button primary" onClick={() => playTrailer(trailer, title.name)}>
            <Icon name="play" size={18} filled /> Trailer
          </button>
        )}
        <Action icon="bookmark" label={item ? 'Saved' : 'Save'} on={!!item} onClick={() => toggleSaved(title)} />
        {!isUpcoming(title) && <Action icon="check" label={item?.watched ? 'Watched' : 'Seen it'} on={!!item?.watched} onClick={() => setWatched(title, !item?.watched)} />}
        <Action icon="share" label="Share" onClick={() => void share(title.name)} />
      </div>
      {item?.watched && <Stars title={title} value={item.stars} />}
    </>
  );
};

/* ---------- Series ---------- */

const Episodes = ({ title, season, seasons }: { title: TitleInfo; season: Season; seasons: Season[] }) => {
  const { data, error, retry } = useData(seasonQuery(title.ref, season.number));
  const at = useItem(title.ref)?.progress;
  if (error) return <Failure error={error} retry={retry} />;
  return (
    <ol class="episodes">
      {data
        ? data.map((e) => {
            const seen = !!at && (season.number < at.season || (season.number === at.season && e.number <= at.episode));
            const isLast = seen && season.number === at.season && e.number === at.episode;
            const before = e.number > 1 ? { season: season.number, episode: e.number - 1 } : undefined;
            return (
              <li key={e.number}>
                <div class="still">
                  <Img path={e.still} kind="backdrop" sizes="160px" />
                </div>
                <div>
                  <h3>
                    {e.number}. {e.name}
                  </h3>
                  <p class="facts">
                    <span>{day(e.date)}</span>
                    {e.runtime && <span>{duration(e.runtime)}</span>}
                  </p>
                  <p class="overview">{e.overview}</p>
                </div>
                <button
                  type="button"
                  class="round"
                  aria-pressed={seen}
                  disabled={!e.date || e.date > today()}
                  aria-label={seen ? `Episode ${e.number} watched` : `Watched up to episode ${e.number}`}
                  onClick={() => setProgress(title, seasons, isLast ? before : { season: season.number, episode: e.number })}
                >
                  <Icon name="check" size={18} />
                </button>
              </li>
            );
          })
        : Array.from({ length: season.episodes }, (_, i) => <li key={i} class="skeleton" />)}
    </ol>
  );
};

const Seasons = ({ title, details }: { title: TitleInfo; details: Details }) => {
  const item = useItem(title.ref);
  const next = item && nextEpisode(item);
  const [open, setOpen] = useState<number | undefined>(next?.season);
  const upcoming = details.next;
  return (
    <section class="block seasons">
      <h2>Episodes</h2>
      <p class="hint">
        {next ? `Up next: season ${next.season}, episode ${next.episode}. ` : 'Tick an episode to keep your place. '}
        {upcoming && `New episode ${day(upcoming.date, true)}: S${upcoming.season} E${upcoming.episode}, “${upcoming.name}”.`}
      </p>
      {details.seasons.map((s) => (
        <details key={s.number} open={open === s.number} onToggle={(e) => e.currentTarget.open ? setOpen(s.number) : setOpen((o) => (o === s.number ? undefined : o))}>
          <summary>
            <b>{s.name}</b>
            <span>{[year(s.date), plural(s.episodes, 'episode')].filter(Boolean).join(', ')}</span>
            <Icon name="down" />
          </summary>
          {open === s.number && <Episodes title={title} season={s} seasons={details.seasons} />}
        </details>
      ))}
    </section>
  );
};

/* ---------- Sections ---------- */

const Collection = ({ collection, current }: { collection: Named; current: string }) => {
  const { data } = useData(collectionQuery(collection.id));
  return data && data.length > 1 ? <TitleRail title={collection.name.replace(/ collection$/i, ' films, in order')} items={data.filter((t) => t.ref !== current || data.length < 3)} /> : null;
};

const ReviewCard = ({ review }: { review: Review }) => (
  <details class="review">
    <summary>
      <b>{review.author}</b>
      {review.score && <Score value={review.score} />}
      <p>{review.text}</p>
    </summary>
    <a href={review.url} target="_blank" rel="noreferrer">
      Read on TMDB
    </a>
  </details>
);

/* ---------- Page ---------- */

const Title = ({ params }: PageProps) => {
  const ref = params[0];
  const { data, error, retry } = useData(titleQuery(ref));
  // Everything the tapped card knew is on screen at once; the rest fills in around it.
  const title: TitleInfo | undefined = data ?? previewOf(ref);

  useTint(title && (title.poster ?? title.backdrop));
  usePageTitle(title && `${title.name}${title.date ? ` (${year(title.date)})` : ''}`);
  useEffect(() => {
    if (data) markViewed(data);
  }, [data?.ref]);

  if (!title) {
    return error ? (
      <div class="page">
        <Failure error={error} retry={retry} />
      </div>
    ) : (
      <div class="title-page loading" aria-busy="true" />
    );
  }

  const facts = [
    title.kind === 'tv' ? 'Series' : 'Film',
    isUpcoming(title) ? day(title.date) : year(title.date),
    data?.runtime && duration(data.runtime),
    data?.certificate,
  ].filter(Boolean);

  return (
    <div class="title-page">
      <div class="scene">
        <Img path={title.backdrop} kind="backdrop" sizes="(min-width: 900px) 78vw, 100vw" eager />
      </div>

      <header class="title-head">
        <div class="art" data-art-main data-name={title.name}>
          <Img path={title.poster} kind="poster" sizes="(min-width: 900px) 270px, 116px" eager />
        </div>
        <div class="title-name">
          <h1>{title.name}</h1>
          <p class="facts">
            {facts.map((f) => (
              <span key={f}>{f}</span>
            ))}
          </p>
          <p class="facts">
            <Score value={title.score} />
            {data && data.votes > 0 && <span>{count(data.votes)} votes</span>}
            {data?.genreNames.slice(0, 3).map((g) => <span key={g}>{g}</span>)}
          </p>
        </div>
        <Actions title={title} trailer={data?.trailer} />
      </header>

      <div class="title-body">
        <div class="lead">
          {data?.tagline && <p class="tagline">{data.tagline}</p>}
          <p class="synopsis">{title.overview || (data && 'No synopsis has been written for this one yet.')}</p>
          {data && (
            <dl class="credits">
              {data.credits.map((c) => (
                <div key={c.label}>
                  <dt>{c.label}</dt>
                  <dd>
                    {c.people.map((p) => (
                      <a key={p.id} href={`/person/${p.id}`}>
                        {p.name}
                      </a>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        {data ? <WhereToWatch offers={data.offers} /> : !error && <div class="panel watch skeleton" />}
      </div>

      {error && <Failure error={error} retry={retry} />}
      {data && (
        <>
          {data.seasons.length > 0 && <Seasons title={title} details={data} />}
          {data.cast.length > 0 && (
            <Rail title="Cast">
              {data.cast.map((p) => (
                <PersonCard key={p.ref} person={p} />
              ))}
            </Rail>
          )}
          {data.collection && <Collection collection={data.collection} current={ref} />}
          <TitleRail title="More like this" items={data.similar} />
          <div class="title-foot">
            {data.reviews.length > 0 && (
              <section class="block">
                <h2>Reviews</h2>
                {data.reviews.map((r) => (
                  <ReviewCard key={r.id} review={r} />
                ))}
              </section>
            )}
            <section class="block">
              <h2>Details</h2>
              <dl class="fact-list">
                {data.facts.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              {data.keywords.length > 0 && (
                <div class="chips" aria-label="Themes">
                  {data.keywords.map((k) => (
                    <a class="chip" key={k.id} href={`/discover?kind=${title.kind}&keyword=${k.id}&theme=${encodeURIComponent(k.name)}`}>
                      {k.name}
                    </a>
                  ))}
                </div>
              )}
              {data.imdb && (
                <a class="link" href={`https://www.imdb.com/title/${data.imdb}/`} target="_blank" rel="noreferrer">
                  Open on IMDb <Icon name="out" size={15} />
                </a>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
};

export default Title;
