import { useEffect } from 'preact/hooks';
import { degraded } from '../data/query';
import { useRerender, useStore } from '../lib/store';
import { toast, toasts } from '../lib/toast';

/** One line of feedback at a time, plus a standing note while offline. */
export const Toasts = () => {
  const message = useStore(toasts);
  const stale = useStore(degraded);
  const rerender = useRerender();

  useEffect(() => {
    const update = () => rerender();
    addEventListener('online', update);
    addEventListener('offline', update);
    return () => {
      removeEventListener('online', update);
      removeEventListener('offline', update);
    };
  }, []);

  const status = !navigator.onLine ? 'Offline. Showing saved pages.' : stale ? 'Weak connection. Showing saved pages.' : null;
  const text = message?.text ?? status;

  return (
    <div class="toasts" aria-live="polite">
      {text && (
        <div class="toast" key={text}>
          <span>{text}</span>
          {message?.action && (
            <button
              type="button"
              onClick={() => {
                message.action!.run();
                toast(null);
              }}
            >
              {message.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
