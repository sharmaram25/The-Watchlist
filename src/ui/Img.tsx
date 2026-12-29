import type { TargetedEvent } from 'preact';
import { isLite } from '../lib/device';
import { disk } from '../lib/store';

const DIRECT = 'https://image.tmdb.org/t/p/';
const PROXY = '/api/image/';

/**
 * Some networks block image.tmdb.org. Once our Worker delivers a picture the
 * direct route couldn't, all artwork comes through the Worker for a day.
 */
const BLOCKED_KEY = 'wl:images-blocked-until';
const HANGING_MS = 6000;
let blocked = (disk.read<number>(BLOCKED_KEY) ?? 0) > Date.now();
let reached = false;
let watchdog = 0;

export const imageUrl = (file: string, proxied = blocked) => (proxied ? PROXY : DIRECT) + file;

const WIDTHS = {
  poster: { w185: 185, w342: 342, w500: 500, w780: 780 },
  backdrop: { w300: 300, w780: 780, w1280: 1280, original: 2400 },
  profile: { w185: 185, h632: 421 },
  logo: { w185: 185, w500: 500 },
  service: { w92: 92 },
} as const;

interface Props {
  path: string | null;
  kind: keyof typeof WIDTHS;
  /** How wide it renders, in `sizes` syntax. */
  sizes: string;
  /** Above the fold: load now, at high priority. */
  eager?: boolean;
  alt?: string;
  class?: string;
}

const isDirect = (img: HTMLImageElement) => img.src.startsWith(DIRECT);

const onLoad = (e: TargetedEvent<HTMLImageElement>) => {
  const img = e.currentTarget;
  img.classList.add('on');
  if (isDirect(img)) reached = true;
  else if (!reached && !blocked) {
    blocked = true;
    disk.write(BLOCKED_KEY, Date.now() + 864e5);
  }
};

const viaProxy = (img: HTMLImageElement) => {
  const file = img.src.slice(DIRECT.length).replace('original', 'w1280');
  img.srcset = '';
  img.src = imageUrl(file, true);
};

const onError = (e: TargetedEvent<HTMLImageElement>) => {
  const img = e.currentTarget;
  isDirect(img) ? viaProxy(img) : img.classList.add('failed');
};

/** A blocked host often hangs instead of failing. */
const watchForHanging = () => {
  watchdog ||= window.setTimeout(() => {
    if (!reached) [...document.querySelectorAll<HTMLImageElement>('.img:not(.on, .failed)')].filter(isDirect).forEach(viaProxy);
  }, HANGING_MS);
};

/** Responsive TMDB image. Loading state is a class on the element, so images never re-render the page. */
export const Img = ({ path, kind, sizes, eager, alt = '', class: cls = '' }: Props) => {
  if (!path) return null;
  if (!blocked) watchForHanging();
  // The Worker serves up to 1280px; low-power devices get what they can decode quickly.
  const cap = !isLite() ? (blocked ? 1280 : Infinity) : kind === 'backdrop' ? 780 : 342;
  const sources = Object.entries(WIDTHS[kind]).filter(([, w]) => w <= cap);
  return (
    <img
      key={path}
      class={`img ${cls}`}
      crossOrigin="anonymous"
      loading={eager ? 'eager' : 'lazy'}
      fetchpriority={eager ? 'high' : 'auto'}
      decoding="async"
      sizes={sizes}
      srcset={sources.map(([size, w]) => `${imageUrl(size + path)} ${w}w`).join(', ')}
      src={imageUrl(sources[sources.length - 1][0] + path)}
      alt={alt}
      onLoad={onLoad}
      onError={onError}
    />
  );
};
