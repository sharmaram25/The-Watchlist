import { useState } from 'preact/hooks';
import { useData } from '../data/query';
import { personQuery } from '../data/tmdb';
import { day, today, year } from '../lib/format';
import type { PageProps } from '../lib/router';
import { useTint } from '../lib/tint';
import { usePageTitle } from '../lib/usePageTitle';
import { Card } from '../ui/Card';
import { Icon } from '../ui/Icon';
import { Img } from '../ui/Img';
import { Failure } from '../ui/Notice';
import { TitleRail } from '../ui/Rail';

const age = (born: string, until: string) => {
  const years = +year(until) - +year(born);
  return until.slice(5) < born.slice(5) ? years - 1 : years;
};

const Person = ({ params }: PageProps) => {
  const { data, error, retry } = useData(personQuery(params[0]));
  const [open, setOpen] = useState(false);
  useTint(data?.photo);
  usePageTitle(data?.name);

  if (!data) return <div class="page" aria-busy={!error}>{error ? <Failure error={error} retry={retry} /> : null}</div>;

  const byYear = [...data.work].sort((a, b) => (b.date || '9999').localeCompare(a.date || '9999'));
  return (
    <div class="page person-page">
      <header>
        <div class="art" data-name={data.name}>
          <Img path={data.photo} kind="profile" sizes="(min-width: 900px) 240px, 128px" eager />
        </div>
        <div>
          <h1>{data.name}</h1>
          <p class="facts">
            <span>{data.note}</span>
            {data.born && <span>{data.died ? `${year(data.born)} to ${year(data.died)}` : `Born ${day(data.born)}, age ${age(data.born, today())}`}</span>}
            {data.place && <span>{data.place}</span>}
          </p>
          {data.bio && (
            <button type="button" class={`bio ${open ? 'open' : ''}`} aria-expanded={open} onClick={() => setOpen(!open)}>
              {data.bio}
            </button>
          )}
          {data.imdb && (
            <a class="link" href={`https://www.imdb.com/name/${data.imdb}/`} target="_blank" rel="noreferrer">
              Open on IMDb <Icon name="out" size={15} />
            </a>
          )}
        </div>
      </header>
      <TitleRail title="Best known for" items={data.work.slice(0, 12)} />
      <section>
        <h2>Everything, newest first</h2>
        <div class="grid-box">
          <div class="grid">
            {byYear.map((t) => (
              <Card key={t.ref} title={t} note={[year(t.date) || 'Announced', t.role].filter(Boolean).join(', ')} />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default Person;
