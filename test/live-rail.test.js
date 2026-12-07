import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { activeRuns, runs } from '../live-rail/model.js';
import worker, { refresh } from '../live-rail/worker.js';
import { railSummary } from '../src/components/LiveRail.js';
import { legs } from '../src/data/tripData.js';
import api from '../api/rail-status.js';

const clock = Date.parse('2027-01-22T20:00:00+05:30');
const datum = { trainNumber: '16317', boardingDate: '2027-01-22', state:'running', currentStation:'Example Junction', delayMinutes:8 };
const report = (now = clock) => ({...datum, observedAt:new Date(now).toISOString() });
function db() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync(new URL('../live-rail/schema.sql', import.meta.url), 'utf8'));
  return {
    prepare(query) {
      return { bind(...args) {
        const stmt = sql.prepare(query);
        const bind = Object.fromEntries(args.map((v,i) => [String(i+1),v]));
        return {
          run: async () => ({ meta:stmt.run(bind) }),
          first: async col => stmt.get(bind)?.[col] ?? null,
        };
      }};
    }
  };
}
const config = () => ({ RAIL_DB:db(), RAIL_SOURCE_PUBLIC_DISPLAY_ALLOWED:'true', RAIL_SOURCE_URL:'https://example.test/train', RAIL_SOURCE_TOKEN:'test', RAIL_READ_TOKEN:'reader' });

test('only trip trains, only near each booked segment', () => {
  assert.deepEqual(activeRuns(Date.parse('2026-12-07T00:00Z')), []);
  assert.deepEqual(activeRuns(clock).map(r => r.number), ['16317']);
  for (const run of runs) {
    assert.deepEqual(activeRuns(run.departure), [run]);
    assert.ok(!activeRuns(run.arrival + 10_800_001).includes(run));
  }
});

test('cron slot dedupes, honors five-minute cadence and never fetches before trip or without approval', async () => {
  const env = config();
  let calls = 0;
  const source = url => {
    calls++;
    assert.equal(url.searchParams.get('train'), '16317');
    assert.equal(url.searchParams.get('boardingDate'), '2027-01-22');
    return Response.json(report());
  };
  await Promise.all([refresh(env,clock,source),refresh(env,clock,source)]);
  await refresh(env,clock+60_000,source);
  await refresh(env,clock-86_400_000,source);
  await refresh({...env, RAIL_SOURCE_PUBLIC_DISPLAY_ALLOWED:'false'},clock+300_000,source);
  assert.equal(calls,1);
  await refresh({...env, RAIL_POLL_MINUTES:'1'},clock+60_000,source);
  assert.equal(calls,2);
});

test('429 backs off and poorer observations do not replace good data', async () => {
  const env = config();
  await refresh(env,clock,() => Response.json(report()));
  await refresh(env,clock+300_000,() => new Response('',{status:429, headers:{'Retry-After':'700'}}));
  await refresh(env,clock+600_000,() => assert.fail('Requested during cooldown'));
  await refresh(env,clock+1_200_000,() => Response.json(report(clock-60_000)));
  await refresh(env,clock+1_500_000,() => Response.json({...report(clock+1_500_000), boardingDate:'2027-01-23'}));
  const saved = await env.RAIL_DB.prepare('SELECT payload FROM rail_snapshot WHERE run_key=?1').bind(runs[0].key).first('payload');
  assert.equal(JSON.parse(saved).observedAt, report().observedAt);
  assert.equal((await worker.fetch(new Request('https://example.test/snapshot'),env)).status,401);
});

test('UI keeps scheduled times when missing or expired and labels stale reports', () => {
  const data = {version:1,snapshots:[report()]};
  assert.equal(railSummary(legs,null,clock).badge, 'Live update unavailable');
  const live = railSummary(legs,data,clock);
  assert.equal(live.badge, 'Live report');
  assert.match(live.detail,/8 min late/);
  assert.match(live.detail,/Example Junction/);
  assert.equal(railSummary(legs,data,clock+11*60_000).badge, 'Last known · stale');
  assert.match(railSummary(legs,data,clock+46*60_000).detail,/19:05 IST/);
});

test('public API fails safe with no cloud configuration', async () => {
  const res = { headers:{}, setHeader(k,v){this.headers[k]=v;return this;}, status(n){this.code=n;return this;}, json(v){this.body=v;return this;} };
  await api({method:'GET'},res);
  assert.equal(res.code,200);
  assert.deepEqual(res.body, {version:1,snapshots:[]});
  assert.equal(res.headers['Cache-Control'],'no-store');
});
