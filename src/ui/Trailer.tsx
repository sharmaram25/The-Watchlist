import { useEffect } from 'preact/hooks';
import { view } from '../lib/router';
import { createStore, useStore } from '../lib/store';
import { Dialog } from './Dialog';

const playing = createStore<{ key: string; name: string } | null>(null);

export const playTrailer = (key: string, name: string) => playing.set({ key, name });

/** Mounted once, at the root. Any page can start a trailer. */
export const Trailer = () => {
  const video = useStore(playing);
  // Going back in the browser leaves the page the trailer belongs to.
  useEffect(() => view.sub(() => playing.set(null)), []);
  if (!video) return null;
  return (
    <Dialog title={video.name} look="cinema" onClose={() => playing.set(null)}>
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${video.key}?autoplay=1&rel=0&playsinline=1`}
        title={`${video.name} trailer`}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
      />
    </Dialog>
  );
};
