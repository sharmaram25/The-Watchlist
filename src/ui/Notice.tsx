import type { ComponentChildren } from 'preact';
import { ApiError, type FailureKind } from '../data/net';

interface Props {
  title: string;
  children?: ComponentChildren;
  action?: ComponentChildren;
}

/** A quiet full-width message: empty lists, missing pages, failures. */
export const Notice = ({ title, children, action }: Props) => (
  <div class="notice" role="status">
    <h2>{title}</h2>
    {children && <p>{children}</p>}
    {action}
  </div>
);

const FAILURES: Record<FailureKind, [title: string, body: string]> = {
  offline: ['You’re offline', 'Pages you’ve opened before still work. This one will load as soon as you reconnect.'],
  missing: ['Title not found', 'TMDB has no record of it. It may have been removed or merged.'],
  setup: [
    'The film database isn’t connected',
    import.meta.env.DEV
      ? 'Paste your TMDB key after TMDB_API_KEY= in the .dev.vars file, then save it. No file yet? Copy .dev.vars.example.'
      : 'This site has no working TMDB key. Its owner can add one with: npx wrangler secret put TMDB_API_KEY',
  ],
  unreachable: ['Can’t reach the film database', 'Some networks block it. Try again, or switch between Wi-Fi and mobile data.'],
};

export const Failure = ({ error, retry }: { error: unknown; retry: () => void }) => {
  const kind = error instanceof ApiError ? error.kind : 'unreachable';
  const [title, body] = FAILURES[kind];
  return (
    <Notice
      title={title}
      action={
        kind !== 'missing' && (
          <button type="button" class="button" onClick={retry}>
            Try again
          </button>
        )
      }
    >
      {body}
    </Notice>
  );
};
