import { useEffect, useRef, useState } from 'preact/hooks';
import { GENRES, LANGUAGES } from '../data/catalog';
import { load } from '../data/query';
import { charadesQuery } from '../data/tmdb';
import type { Title } from '../data/types';
import { buzz } from '../lib/device';
import { plural, shuffled, year } from '../lib/format';
import { disk } from '../lib/store';
import { usePageTitle } from '../lib/usePageTitle';
import { Icon } from '../ui/Icon';
import { Img } from '../ui/Img';
import { Mark } from '../ui/Logo';
import { Failure } from '../ui/Notice';
import { Segments } from '../ui/Segments';

const RULES_KEY = 'wl:charades';
const LENGTHS = { '30': '30s', '60': '1 min', '90': '1:30', '120': '2 min' };
const WORDS = { '': 'Any', '1': '1', '2': '2', '3': '3', '4': '4+' };

interface Rules {
  words: keyof typeof WORDS;
  seconds: keyof typeof LENGTHS;
  language: string;
  genre: string;
}

const wordsIn = (name: string) => name.split(/[\s:–—-]+/).filter(Boolean);
const fits = (name: string, { words }: Rules) => !words || (words === '4' ? wordsIn(name).length >= 4 : wordsIn(name).length === +words);

/** A shuffled deck that refills itself in the background, so the next card is always ready. */
const useDeck = (rules: Rules) => {
  const deck = useRef<{ cards: Title[]; pages: number[]; dealt: Set<string> }>(undefined);
  const [error, setError] = useState<unknown>();
  const id = `${rules.words}|${rules.language}|${rules.genre}`;

  const refill = async () => {
    const d = deck.current!;
    while (d === deck.current && d.cards.length < 4 && d.pages.length) {
      const pages = await Promise.all(d.pages.splice(0, 2).map((page) => load(charadesQuery(rules.language, rules.genre, page))));
      // The first answer says how many pages really exist.
      d.pages = d.pages.filter((p) => p <= pages[0].pages);
      d.cards.push(...shuffled(pages.flatMap((p) => p.items).filter((t) => fits(t.name, rules) && !d.dealt.has(t.ref))));
    }
  };

  useEffect(() => {
    // Stay at the popular end of the catalogue, so titles are guessable.
    deck.current = { cards: [], pages: [1, ...shuffled(Array.from({ length: 24 }, (_, i) => i + 2))], dealt: new Set() };
    setError(undefined);
    refill().catch(setError);
  }, [id]);

  const draw = async (): Promise<Title | undefined> => {
    const d = deck.current!;
    setError(undefined);
    try {
      if (!d.cards.length) await refill();
      const card = d.cards.pop();
      if (card) d.dealt.add(card.ref);
      refill().catch(() => undefined);
      return card;
    } catch (e) {
      setError(e);
    }
  };
  return { draw, error };
};

const chime = () => {
  try {
    const audio = new AudioContext();
    const gain = audio.createGain();
    gain.connect(audio.destination);
    gain.gain.setValueAtTime(0.25, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 1.2);
    [660, 495].forEach((pitch, i) => {
      const note = audio.createOscillator();
      note.frequency.value = pitch;
      note.connect(gain);
      note.start(audio.currentTime + i * 0.22);
      note.stop(audio.currentTime + 1.2);
    });
    setTimeout(() => void audio.close(), 1500);
  } catch {
    /* no audio */
  }
  buzz([200, 80, 200]);
};

/** Counts down against the clock, so a throttled tab can't slow it. The screen stays on meanwhile. */
const useCountdown = (total: number, running: boolean, onEnd: () => void) => {
  const [left, setLeft] = useState(total);
  useEffect(() => setLeft(total), [total]);
  useEffect(() => {
    if (!running) return;
    const end = Date.now() + left * 1000;
    const lock = navigator.wakeLock?.request('screen').catch(() => null);
    const timer = setInterval(() => {
      const now = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(now);
      if (!now) {
        clearInterval(timer);
        chime();
        onEnd();
      }
    }, 200);
    return () => {
      clearInterval(timer);
      void lock?.then((l) => l?.release());
    };
  }, [running]);
  return [left, () => setLeft(total)] as const;
};

type Phase = 'ready' | 'hidden' | 'acting' | 'paused' | 'over';

const Charades = () => {
  usePageTitle('Charades');
  const [rules, setRules] = useState<Rules>(() => ({ words: '', seconds: '60', language: 'en', genre: '', ...disk.read<Partial<Rules>>(RULES_KEY) }));
  const [phase, setPhase] = useState<Phase>('ready');
  const [card, setCard] = useState<Title>();
  const [empty, setEmpty] = useState(false);
  const [scores, setScores] = useState([0, 0]);
  const [team, setTeam] = useState(0);
  const { draw, error } = useDeck(rules);
  const seconds = +rules.seconds;
  const [left, rewind] = useCountdown(seconds, phase === 'acting', () => setPhase('over'));

  const change = (patch: Partial<Rules>) => {
    const next = { ...rules, ...patch };
    setRules(next);
    setPhase('ready');
    disk.write(RULES_KEY, next);
  };

  const deal = async () => {
    const next = await draw();
    setEmpty(!next);
    if (!next) return setPhase('ready');
    setCard(next);
    rewind();
    setPhase('hidden');
  };

  const finish = (guessed: boolean) => {
    if (guessed) setScores(scores.map((s, i) => s + +(i === team)));
    setTeam(1 - team);
    void deal();
  };

  const faceUp = phase === 'acting' || phase === 'paused' || phase === 'over';
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;

  return (
    <div class="page charades">
      <header class="list-head">
        <h1>Charades</h1>
        <div class="teams" aria-label="Score">
          {scores.map((score, i) => (
            <button type="button" key={i} aria-pressed={team === i} onClick={() => setTeam(i)}>
              Team {i + 1} <b>{score}</b>
            </button>
          ))}
        </div>
      </header>

      <div class="table">
        <div class="stage" aria-live="polite">
          {phase === 'ready' ? (
            <div class="felt">
              {error ? (
                <Failure error={error} retry={() => void deal()} />
              ) : (
                <>
                  <h2>{empty ? 'No titles fit those rules' : `Team ${team + 1}, who’s acting?`}</h2>
                  <p>{empty ? 'Try another word count, genre or language.' : 'Pass them the phone. The clock starts when they turn the card over.'}</p>
                  <button type="button" class="button primary" onClick={() => void deal()}>
                    Deal a card
                  </button>
                </>
              )}
            </div>
          ) : (
            card && (
              <div class={`flip ${faceUp ? 'up' : ''}`} key={card.ref}>
                <button type="button" class="back" inert={faceUp} onClick={() => setPhase('acting')}>
                  <Mark size={52} />
                  <b>Tap to turn over</b>
                  <span>Team {team + 1}, for the actor’s eyes only</span>
                </button>
                <div class="front" inert={!faceUp}>
                  <Img path={card.backdrop} kind="backdrop" sizes="(min-width: 900px) 760px, 100vw" />
                  <p class="facts">
                    <span>{year(card.date)}</span>
                    {card.genres.slice(0, 2).map((g) => (
                      <span key={g}>{GENRES.movie[g]}</span>
                    ))}
                    <span>{plural(wordsIn(card.name).length, 'word')}</span>
                  </p>
                  <h2>{card.name}</h2>
                  {phase === 'over' && <p class="time-up">Time’s up</p>}
                </div>
              </div>
            )
          )}
        </div>

        {faceUp && (
          <div class="turn">
            <button type="button" class="clock" data-low={left <= 10 || undefined} disabled={phase === 'over'} aria-label={phase === 'acting' ? 'Pause' : 'Resume'} onClick={() => setPhase(phase === 'acting' ? 'paused' : 'acting')}>
              <Icon name={phase === 'acting' ? 'pause' : 'play'} filled />
              <span role="timer">{clock}</span>
              <i style={{ transform: `scaleX(${left / seconds})` }} />
            </button>
            <button type="button" class="button" onClick={() => finish(false)}>
              {phase === 'over' ? 'No point' : 'Pass'}
            </button>
            <button type="button" class="button primary" onClick={() => finish(true)}>
              <Icon name="check" /> Got it
            </button>
          </div>
        )}
      </div>

      <section class="panel rules">
        <h2>Rules</h2>
        <div>
          <h3>Words in the title</h3>
          <Segments label="Words in the title" options={WORDS} value={rules.words} onChange={(words) => change({ words })} />
        </div>
        <div>
          <h3>Round length</h3>
          <Segments label="Round length" options={LENGTHS} value={rules.seconds} onChange={(s) => change({ seconds: s })} />
        </div>
        <label>
          Genre
          <select value={rules.genre} onChange={(e) => change({ genre: e.currentTarget.value })}>
            <option value="">Any genre</option>
            {Object.entries(GENRES.movie).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Language
          <select value={rules.language} onChange={(e) => change({ language: e.currentTarget.value })}>
            <option value="">Any language</option>
            {Object.entries(LANGUAGES).map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {(scores[0] > 0 || scores[1] > 0) && (
          <button type="button" class="link" onClick={() => setScores([0, 0])}>
            Reset scores
          </button>
        )}
      </section>
    </div>
  );
};

export default Charades;
