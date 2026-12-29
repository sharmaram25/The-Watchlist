import { useEffect, useState } from 'preact/hooks';
import type { Title } from '../data/types';
import { isCalm, buzz } from '../lib/device';
import { shuffled, year } from '../lib/format';
import { Score, setPreview } from './Card';
import { Dialog } from './Dialog';
import { Icon } from './Icon';
import { Img } from './Img';

const SPIN = [70, 70, 80, 90, 110, 140, 180, 240];

/** Decides for you: flicks through the pool, slows down, and lands on one title. */
export const Picker = ({ pool, onClose }: { pool: Title[]; onClose: () => void }) => {
  const [deck, setDeck] = useState(() => shuffled(pool));
  const [step, setStep] = useState(isCalm() ? SPIN.length : 0);
  const landed = step >= SPIN.length || deck.length === 1;
  const title = deck[landed ? 0 : (step % (deck.length - 1)) + 1];

  useEffect(() => {
    if (landed) return buzz(20);
    const timer = setTimeout(() => setStep(step + 1), SPIN[step]);
    return () => clearTimeout(timer);
  }, [step, deck]);

  const again = () => {
    setDeck([...deck.slice(1), deck[0]]);
    setStep(isCalm() ? SPIN.length : 0);
  };

  return (
    <Dialog title={landed ? 'Tonight, watch this' : 'Choosing…'} onClose={onClose}>
      <div class={`picker ${landed ? 'landed' : ''}`} aria-live="polite">
        <div class="art" data-name={title.name}>
          <Img path={title.poster} kind="poster" sizes="200px" eager />
        </div>
        <h3>{landed ? title.name : '\u00a0'}</h3>
        <p class="facts">
          {landed && (
            <>
              <span>{title.kind === 'tv' ? 'Series' : 'Film'}</span>
              <span>{year(title.date)}</span>
              <Score value={title.score} />
            </>
          )}
        </p>
        <div class="actions">
          <a class="button primary" href={`/${title.ref}`} onClick={() => setPreview(title)}>
            See details
          </a>
          {deck.length > 1 && (
            <button type="button" class="button" onClick={again}>
              <Icon name="dice" /> Another
            </button>
          )}
        </div>
      </div>
    </Dialog>
  );
};
