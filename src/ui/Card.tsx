import type { ComponentChildren } from 'preact';
import type { Person, Title } from '../data/types';
import { isUpcoming, day, year } from '../lib/format';
import { toggleSaved, useItem } from '../lib/library';
import { Icon } from './Icon';
import { Img } from './Img';

/** What a tapped card already knows, so its title page can render before any request finishes. */
let tapped: Title | null = null;
export const previewOf = (ref: string) => (tapped?.ref === ref ? tapped : undefined);
export const setPreview = (title: Title) => {
  tapped = title;
};

export const Score = ({ value }: { value: number }) =>
  value > 0 ? (
    <span class="score">
      <Icon name="star" size={11} filled />
      <span class="sr">Rated </span>
      {value.toFixed(1)}
    </span>
  ) : null;

const SaveIcon = ({ title }: { title: Title }) => {
  const saved = !!useItem(title.ref);
  return (
    <button type="button" class="save" aria-pressed={saved} aria-label={`${saved ? 'Remove' : 'Save'} ${title.name}`} onClick={() => toggleSaved(title)}>
      <Icon name="bookmark" size={19} filled={saved} />
    </button>
  );
};

const CARD_SIZES = '(min-width: 1920px) 220px, (min-width: 640px) 180px, 32vw';

interface CardProps {
  title: Title;
  eager?: boolean;
  /** Replaces the year and score line. */
  note?: ComponentChildren;
}

export const Card = ({ title, eager, note }: CardProps) => (
  <article class="card">
    <a href={`/${title.ref}`} onClick={() => setPreview(title)}>
      <div class="art" data-art={title.ref} data-name={title.name}>
        <Img path={title.poster} kind="poster" sizes={CARD_SIZES} eager={eager} />
      </div>
      <h3>{title.name}</h3>
      <p>
        {note ?? (
          <>
            <Score value={title.score} />
            <span>{isUpcoming(title) ? day(title.date, true) : year(title.date)}</span>
            {title.kind === 'tv' && <span>Series</span>}
          </>
        )}
      </p>
    </a>
    <SaveIcon title={title} />
  </article>
);

const initials = (name: string) => name.split(' ').map((word) => word[0]).join('').slice(0, 2);

export const PersonCard = ({ person }: { person: Person }) => (
  <article class="card person">
    <a href={`/${person.ref}`}>
      <div class="art" data-name={initials(person.name)}>
        <Img path={person.photo} kind="profile" sizes="140px" />
      </div>
      <h3>{person.name}</h3>
      <p>{person.note}</p>
    </a>
  </article>
);

export const CardSkeletons = ({ count }: { count: number }) => (
  <>
    {Array.from({ length: count }, (_, i) => (
      <div class="card skeleton" key={i} aria-hidden="true">
        <div class="art" />
        <h3>&nbsp;</h3>
        <p>&nbsp;</p>
      </div>
    ))}
  </>
);
