/**
 * One design, two rendering budgets. `lite` devices skip parallax and
 * page transitions; everything else is identical.
 *
 * The verdict comes from hardware hints at startup, then from measuring real
 * frames while the user scrolls. An idle page hits 60fps on any device, so
 * scrolling is the only honest benchmark.
 */
import { disk } from './store';
import { settings } from './settings';

const SLOW_KEY = 'wl:slow-until';
const WEEK = 7 * 864e5;
const root = document.documentElement;

type Hints = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } };
const { hardwareConcurrency: cores = 8, deviceMemory: memory = 8, connection } = navigator as Hints;

/** Data Saver or a 2G-class connection: never fetch speculatively. */
export const saveData = !!connection?.saveData || /2g/.test(connection?.effectiveType ?? '');

const looksWeak = saveData || memory <= 2 || cores <= 2 || (cores <= 4 && memory <= 4);

const applyTier = () => {
  const { effects } = settings.get();
  root.classList.toggle('lite', effects === 'lite' || (effects === 'auto' && (looksWeak || (disk.read<number>(SLOW_KEY) ?? 0) > Date.now())));
};

export const isLite = () => root.classList.contains('lite');
/** Skip decorative motion: low-power device, or the OS asks for less of it. */
export const isCalm = () => isLite() || matchMedia('(prefers-reduced-motion: reduce)').matches;

const watchScrolling = () => {
  const SAMPLE = 120;
  const SLOW_MS = 28; // about 35fps
  let frames: number[] = [];
  let last = 0;
  let scrolledAt = 0;

  const tick = (now: number) => {
    if (last) frames.push(now - last);
    last = now;
    if (frames.length >= SAMPLE) {
      removeEventListener('scroll', onScroll);
      frames.sort((a, b) => a - b);
      if (frames[Math.floor(SAMPLE * 0.75)] > SLOW_MS) {
        disk.write(SLOW_KEY, Date.now() + WEEK);
        applyTier();
      }
      return;
    }
    if (now - scrolledAt < 150) requestAnimationFrame(tick);
    else last = 0;
  };
  const onScroll = () => {
    scrolledAt = performance.now();
    if (!last) requestAnimationFrame(tick);
  };
  addEventListener('scroll', onScroll, { passive: true });
};

export const initDevice = () => {
  applyTier();
  settings.sub(applyTier);
  if (!isLite()) watchScrolling();
};

/** A short tap response, on phones that support it. */
export const buzz = (pattern: number | number[] = 8) => {
  if (matchMedia('(pointer: coarse)').matches) navigator.vibrate?.(pattern);
};
