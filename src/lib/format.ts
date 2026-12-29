import type { Title } from '../data/types';

export const year = (date: string) => date.slice(0, 4);

/** Local ISO date, offset by whole days. (Swedish formatting is ISO formatting.) */
export const today = (plus = 0) => new Date(Date.now() + plus * 864e5).toLocaleDateString('sv');

/** "2024-02-27" → "27 Feb 2024" (or "27 Feb" when `short`). */
export const day = (iso?: string | null, short = false) =>
  iso ? new Date(`${iso}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: short ? undefined : 'numeric' }) : '';

export const duration = (minutes: number) =>
  minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}m` : ''}`;

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 });
export const currency = (n: number) => usd.format(n);

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
export const count = (n: number) => compact.format(n);

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

export const isUpcoming = (t: Pick<Title, 'date'>) => t.date > today();

export const shuffled = <T>(list: T[]): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};
