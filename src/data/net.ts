export type FailureKind = 'offline' | 'missing' | 'setup' | 'unreachable';

export class ApiError extends Error {
  constructor(readonly kind: FailureKind) {
    super(kind);
  }
}

const TIMEOUT_MS = 12_000;
const RETRY_AFTER_MS = [500, 1500];

/**
 * TMDB through our own Worker, which holds the key and handles failover
 * between TMDB's hosts. All that's left to survive here is the user's connection.
 */
export const request = async (path: string, params: Record<string, string>): Promise<unknown> => {
  for (let attempt = 0; ; attempt++) {
    if (!navigator.onLine) throw new ApiError('offline');
    try {
      const res = await fetch(`/api/tmdb${path}?${new URLSearchParams(params)}`, { signal: AbortSignal.timeout?.(TIMEOUT_MS) });
      if (res.ok) return await res.json();
      if (res.status === 404) throw new ApiError('missing');
      if (res.status === 501) throw new ApiError('setup');
    } catch (error) {
      if (error instanceof ApiError) throw error;
    }
    if (attempt === RETRY_AFTER_MS.length) throw new ApiError('unreachable');
    await new Promise((done) => setTimeout(done, RETRY_AFTER_MS[attempt] * (0.75 + Math.random() / 2)));
  }
};
