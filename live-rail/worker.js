import { activeRuns, normalize } from './model.js';

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
});

function retryMs(response, now) {
  const after = response.headers.get('retry-after');
  const delay = after && /^\d+$/.test(after) ? Number(after) * 1000 : Date.parse(after || '') - now;
  return Math.max(300_000, Number.isFinite(delay) ? delay : 0);
}

export async function refresh(env, scheduledTime, request = fetch) {
  if (env.RAIL_SOURCE_PUBLIC_DISPLAY_ALLOWED !== 'true' || !env.RAIL_SOURCE_URL || !env.RAIL_SOURCE_TOKEN) return;
  const endpoint = new URL(env.RAIL_SOURCE_URL);
  if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password) throw new Error('Rail source must be an HTTPS endpoint');
  const now = scheduledTime;
  const every = env.RAIL_POLL_MINUTES === '1' ? 1 : 5;
  const minute = Math.floor(now / 60_000);
  if (minute % every) return;
  const active = activeRuns(now);
  if (!active.length) return;

  // An atomic slot claim prevents retries/duplicate cron invocations from spending quota twice.
  const claim = await env.RAIL_DB.prepare(`
    INSERT INTO rail_refresh (id, last_slot) VALUES (1, ?1)
    ON CONFLICT(id) DO UPDATE SET last_slot=excluded.last_slot
      WHERE rail_refresh.last_slot < excluded.last_slot AND rail_refresh.retry_at <= ?2
  `).bind(minute, now).run();
  if (!claim.meta.changes) return;

  for (const run of active) {
    const url = new URL(endpoint);
    url.searchParams.set('train', run.number);
    url.searchParams.set('boardingDate', run.boardingDate);
    try {
      const res = await request(url, {
        headers: { authorization: 'Bearer ' + env.RAIL_SOURCE_TOKEN, accept: 'application/json' },
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
      });
      if (res.status === 429 || res.status === 503) {
        await env.RAIL_DB.prepare('UPDATE rail_refresh SET retry_at=MAX(retry_at, ?1) WHERE id=1')
          .bind(now + retryMs(res, now)).run();
        break;
      }
      if (!res.ok) continue;
      const snapshot = normalize(await res.json(), run, now);
      if (!snapshot) continue;
      await env.RAIL_DB.prepare(`
        INSERT INTO rail_snapshot (run_key, observed_at, payload) VALUES (?1, ?2, ?3)
        ON CONFLICT(run_key) DO UPDATE SET observed_at=excluded.observed_at, payload=excluded.payload
        WHERE excluded.observed_at >= rail_snapshot.observed_at
      `).bind(run.key, snapshot.observedAt, JSON.stringify(snapshot)).run();
    } catch {
      // A failed network fetch or malformed response must not erase the last valid observation.
      console.warn('Rail update failed for trip train', run.number);
    }
  }
}

export default {
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(refresh(env, controller.scheduledTime));
  },
  async fetch(req, env) {
    if (req.method !== 'GET' || new URL(req.url).pathname !== '/snapshot') return json({}, 404);
    if (!env.RAIL_READ_TOKEN || req.headers.get('authorization') !== 'Bearer ' + env.RAIL_READ_TOKEN) return json({}, 401);
    const now = Date.now();
    const results = await Promise.all(activeRuns(now).map(run =>
      env.RAIL_DB.prepare('SELECT payload FROM rail_snapshot WHERE run_key = ?1 AND observed_at >= ?2')
        .bind(run.key, new Date(now - 45 * 60_000).toISOString()).first('payload')
    ));
    return json({version: 1, snapshots: results.filter(Boolean).map(JSON.parse)});
  }
};
