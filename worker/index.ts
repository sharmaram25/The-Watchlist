/**
 * The app's server: two read-only routes in front of TMDB. Cloudflare serves
 * everything else as static files, without running this code.
 *
 *   /api/tmdb/movie/603?…     → JSON, trimmed to what the app uses, cached at the edge
 *   /api/image/w500/abc.jpg   → artwork, for visitors whose network blocks image.tmdb.org
 */
import { trim } from './trim';

interface Env {
  /** Either a v3 API key or a v4 read token. Set one with `wrangler secret put`. */
  TMDB_API_KEY?: string;
  TMDB_READ_TOKEN?: string;
}

/** The second is TMDB's official alias, reachable on some networks that block the first. */
const HOSTS = ['https://api.themoviedb.org/3', 'https://api.tmdb.org/3'];
const RACE_AFTER_MS = 1500;
const TIMEOUT_MS = 5000;

const ALLOWED =
  /^\/(trending\/(all|movie|tv)\/(day|week)|(movie|tv)\/(popular|top_rated|now_playing)|(movie|tv|person|collection)\/\d+|tv\/\d+\/season\/\d+|search\/multi|discover\/(movie|tv)|watch\/providers\/(movie|tv|regions))$/;
const IMAGE = /^\/(w92|w154|w185|w300|w342|w500|w780|w1280|h632)(\/[\w-]+\.(?:jpg|png|svg))$/;

const HOUR = 3600;
/** Seconds the edge may reuse a response. */
const ttlFor = (path: string) => (path.startsWith('/trending') ? HOUR / 2 : /^\/(search|discover)/.test(path) ? HOUR : 6 * HOUR);

const fail = (status: number, error: string) => Response.json({ error }, { status, headers: { 'cache-control': 'no-store' } });

/** Asks the first host; if it's slow or fails, races the second against it. */
const fromTmdb = async (pathAndQuery: string, headers: HeadersInit): Promise<Response> => {
  const ask = async (host: string) => {
    const res = await fetch(host + pathAndQuery, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (res.status === 429 || res.status >= 500) throw new Error(`TMDB answered ${res.status}`);
    return res;
  };
  const first = ask(HOSTS[0]);
  const second = new Promise<void>((go) => {
    setTimeout(go, RACE_AFTER_MS);
    first.catch(() => go());
  }).then(() => ask(HOSTS[1]));
  // If the first host wins, nobody is waiting on the second; its failure must not surface.
  second.catch(() => undefined);
  return Promise.any([first, second]);
};

const tmdb = async (path: string, search: URLSearchParams, env: Env): Promise<Response> => {
  if (!ALLOWED.test(path)) return fail(400, 'Unknown endpoint');
  if (!env.TMDB_API_KEY && !env.TMDB_READ_TOKEN) return fail(501, 'Set TMDB_API_KEY or TMDB_READ_TOKEN on this Worker');

  const params = new URLSearchParams(search);
  params.delete('api_key');
  if (!env.TMDB_READ_TOKEN) params.set('api_key', env.TMDB_API_KEY!);

  let res: Response;
  try {
    res = await fromTmdb(`${path}?${params}`, {
      accept: 'application/json',
      ...(env.TMDB_READ_TOKEN && { authorization: `Bearer ${env.TMDB_READ_TOKEN}` }),
    });
  } catch {
    return fail(502, 'TMDB is unreachable');
  }
  if (res.status === 401) return fail(501, 'TMDB rejected the key');
  if (!res.ok) return fail(res.status, 'TMDB refused the request');
  return Response.json(trim(await res.json()), {
    headers: { 'cache-control': `public, max-age=300, s-maxage=${ttlFor(path)}` },
  });
};

const image = async (path: string): Promise<Response> => {
  if (!IMAGE.test(path)) return fail(400, 'Unknown image');
  const res = await fetch(`https://image.tmdb.org/t/p${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS * 2) }).catch(() => null);
  if (!res?.ok) return fail(res?.status === 404 ? 404 : 502, 'Image unavailable');
  return new Response(res.body, {
    headers: { 'content-type': res.headers.get('content-type') ?? 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable' },
  });
};

export default {
  async fetch(request, env, ctx) {
    if (request.method !== 'GET') return fail(405, 'Read only');
    const url = new URL(request.url);
    const [, route, path] = url.pathname.match(/^\/api\/(tmdb|image)(\/.*)$/) ?? [];
    if (!route) return fail(404, 'Not found');

    const cache = caches.default;
    const hit = await cache.match(request);
    if (hit) return hit;

    const res = route === 'tmdb' ? await tmdb(path, url.searchParams, env) : await image(path);
    if (res.ok) ctx.waitUntil(cache.put(request, res.clone()));
    return res;
  },
} satisfies ExportedHandler<Env>;
