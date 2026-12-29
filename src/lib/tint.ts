/**
 * The room takes on the colour of the screen: each page is lit by its artwork.
 * The colour comes from a 92px thumbnail drawn onto a 16×24 canvas, so it costs
 * well under a millisecond even on slow phones.
 */
import { useEffect } from 'preact/hooks';
import { createStore } from './store';
import { imageUrl } from '../ui/Img';

/** "r g b", already darkened to sit behind white text. */
export const tint = createStore<string | null>(null);

const known = new Map<string, Promise<string | null>>();
const W = 16;
const H = 24;
const BRIGHTEST = 88;

const extract = (img: HTMLImageElement): string | null => {
  const ctx = Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, W, H);
  const { data } = ctx.getImageData(0, 0, W, H);

  // Vote for a hue, weighted by saturation, so skin and black bars don't win over a poster's real colour.
  const buckets = Array.from({ length: 12 }, () => [0, 0, 0, 0]);
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    const max = Math.max(r, g, b);
    const range = max - Math.min(r, g, b);
    if (max < 30 || !range) continue;
    const hue = max === r ? ((g - b) / range + 6) % 6 : max === g ? (b - r) / range + 2 : (r - g) / range + 4;
    const weight = (range / max) ** 1.5 * max;
    const bucket = buckets[Math.floor(hue * 2) % 12];
    bucket[0] += weight;
    bucket[1] += r * weight;
    bucket[2] += g * weight;
    bucket[3] += b * weight;
  }
  const [weight, ...sum] = buckets.reduce((best, b) => (b[0] > best[0] ? b : best));
  if (!weight) return null;
  const rgb = sum.map((c) => c / weight);
  const scale = BRIGHTEST / Math.max(...rgb);
  const grey = (rgb[0] + rgb[1] + rgb[2]) / 3;
  return rgb.map((c) => Math.round((c * 0.82 + grey * 0.18) * scale)).join(' ');
};

const tintOf = (path: string) => {
  let job = known.get(path);
  if (!job) {
    job = new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          resolve(extract(img));
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => {
        img.onerror = () => resolve(null);
        img.src = imageUrl(`w92${path}`, true);
      };
      img.src = imageUrl(`w92${path}`);
    });
    known.set(path, job);
  }
  return job;
};

/** Light the page with this artwork while the component is mounted. */
export const useTint = (path: string | null | undefined) =>
  useEffect(() => {
    if (!path) return;
    let live = true;
    void tintOf(path).then((colour) => live && tint.set(colour));
    return () => {
      live = false;
      tint.set(null);
    };
  }, [path]);
