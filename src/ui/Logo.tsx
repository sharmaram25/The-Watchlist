/** A bookmark with a play notch: a list of things to watch. */
export const Mark = ({ size = 24 }: { size?: number }) => (
  <svg class="mark" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path fill="currentColor" fill-rule="evenodd" d="M6.5 2h11A2.5 2.5 0 0 1 20 4.500v16.300a1 1 0 0 1-1.6.800L12 16.900l-6.4 4.700a1 1 0 0 1-1.6-.800V4.500A2.5 2.5 0 0 1 6.5 2ZM10 6.800v6.400l5.2-3.200L10 6.800Z" />
  </svg>
);

export const Logo = () => (
  <>
    <Mark />
    <span>The Watchlist</span>
  </>
);
