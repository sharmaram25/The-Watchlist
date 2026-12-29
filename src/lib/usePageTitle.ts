import { useEffect } from 'preact/hooks';

export const usePageTitle = (title?: string) =>
  useEffect(() => {
    document.title = title ? `${title} · The Watchlist` : 'The Watchlist';
  }, [title]);
