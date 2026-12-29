import { useState } from 'preact/hooks';
import { useData } from '../data/query';
import { providersQuery } from '../data/tmdb';
import type { Offers, Provider } from '../data/types';
import { regionName, settings, toggleService } from '../lib/settings';
import { useStore } from '../lib/store';
import { Img } from './Img';

const Logo = ({ provider }: { provider: Provider }) =>
  <Img path={provider.logo} kind="service" sizes="46px" />;

/** Toggles for the streaming services available in the user's country. */
export const ServicePicker = ({ limit = 24 }: { limit?: number }) => {
  const { services } = useStore(settings);
  const { data } = useData(providersQuery());
  return (
    <div class="services">
      {data
        ? data.slice(0, limit).map((p) => (
            <button type="button" key={p.id} class="service" aria-pressed={services.includes(p.id)} onClick={() => toggleService(p.id)}>
              <Logo provider={p} />
              <span>{p.name}</span>
            </button>
          ))
        : Array.from({ length: limit }, (_, i) => <span key={i} class="service skeleton" />)}
    </div>
  );
};

/** Where a title can be streamed, rented or bought in the user's country. */
export const WhereToWatch = ({ offers }: { offers?: Offers }) => {
  const { region, services } = useStore(settings);
  const [all, setAll] = useState(false);
  const mine = (p: Provider) => services.includes(p.id);
  const rows = ([['Stream', offers?.stream], ['Rent', offers?.rent], ['Buy', offers?.buy]] as const)
    .map(([label, list]) => [label, [...new Map((list ?? []).map((p) => [p.id, p])).values()].sort((a, b) => +mine(b) - +mine(a))] as const)
    .filter(([, list]) => list.length);
  const included = rows[0]?.[0] === 'Stream' && rows[0][1].find(mine);

  return (
    <section class="panel watch" aria-label="Where to watch">
      <header>
        <h2>{included ? `Included with your ${included.name}` : 'Where to watch'}</h2>
        <a href="/settings">{regionName(region)}</a>
      </header>
      {rows.length ? (
        <>
          <dl>
            {rows.slice(0, all ? 3 : 2).map(([label, list]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>
                  {list.slice(0, 6).map((p) => (
                    <a key={p.id} class={mine(p) ? 'mine' : ''} href={offers!.link} target="_blank" rel="noreferrer" title={p.name} aria-label={`${label} on ${p.name}`}>
                      <Logo provider={p} />
                    </a>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
          <footer>
            <small>Availability from JustWatch</small>
            {rows.length > 2 && !all && (
              <button type="button" class="link" onClick={() => setAll(true)}>
                Show all options
              </button>
            )}
          </footer>
        </>
      ) : (
        <p>Not on any streaming, rental or purchase service in {regionName(region)} right now.</p>
      )}
    </section>
  );
};
