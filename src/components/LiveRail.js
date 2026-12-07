import { activeRuns, freshness, normalize, runs } from '../../live-rail/model.js';

const clock = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false });
const stateLabels = {
  running: 'Running', waiting: 'Awaiting departure', arrived: 'Arrived',
  cancelled: 'Cancelled', diverted: 'Diverted', unknown: 'Status unknown',
};

export function railSummary(legs, data, now) {
  const active = activeRuns(now);
  const run = active[0] ?? runs.find(r => now < r.departure);
  const leg = legs.find(l => l.mode === 'rail' && l.number === run?.number);
  if (!leg) return { badge: 'Schedule', title: 'No upcoming train legs', detail: 'See the itinerary for the planned rail timings.' };
  const match = active.length && data?.version === 1 && Array.isArray(data.snapshots)
    ? data.snapshots.find(s => s?.trainNumber === run.number && s?.boardingDate === run.boardingDate) : null;
  const snapshot = normalize(match, run, now);
  const mode = freshness(snapshot, now);
  const title = leg.number + ' · ' + leg.name;
  const planned = leg.dep[0] + ' ' + leg.dep[3] + ', ' + leg.dep[2] + ' IST → ' + leg.arr[0] + ' ' + leg.arr[3] + ', ' + leg.arr[2] + ' IST';
  if (mode === 'schedule') return {
    badge: active.length ? 'Live update unavailable' : 'Scheduled',
    title,
    detail: 'Planned: ' + planned,
  };
  const bits = [stateLabels[snapshot.state]];
  if (snapshot.currentStation) bits.push('Last reported: ' + snapshot.currentStation);
  if (snapshot.nextStation) bits.push('Next: ' + snapshot.nextStation);
  if (snapshot.delayMinutes !== null) bits.push(snapshot.delayMinutes > 0 ? snapshot.delayMinutes + ' min late' : snapshot.delayMinutes < 0 ? -snapshot.delayMinutes + ' min early' : 'On time');
  if (snapshot.arrivalEta && !['cancelled','diverted'].includes(snapshot.state)) bits.push('ETA ' + leg.arr[0] + ' ' + clock.format(new Date(snapshot.arrivalEta)) + ' IST');
  bits.push('Observed ' + clock.format(new Date(snapshot.observedAt)) + ' IST');
  if (snapshot.source) bits.push(snapshot.source);
  return { badge: mode === 'live' ? 'Live report' : 'Last known · stale', title, detail: bits.join(' · ') };
}

export function mountLiveRail(root, legs, { request = fetch, time = Date.now } = {}) {
  const fields = ['badge','title','detail'].map(key => root.querySelector('[data-rail-' + key + ']'));
  let latest;
  let pending = false;
  let nextRead = 0;
  const render = () => {
    const summary = railSummary(legs, latest, time());
    ['badge','title','detail'].forEach((key, i) => {
      if (fields[i].textContent !== summary[key]) fields[i].textContent = summary[key];
    });
  };
  async function tick() {
    render();
    if (document.hidden || pending || time() < nextRead || !activeRuns(time()).length) return;
    pending = true;
    nextRead = time() + 60_000;
    try {
      const res = await request('/api/rail-status', { signal: AbortSignal.timeout(6000) });
      if (res.ok) {
        const data = await res.json();
        if (data.version === 1 && Array.isArray(data.snapshots)) latest = data;
      }
    } catch { /* Keep the last observation until it ages out. */ }
    finally { pending = false; render(); }
  }
  tick();
  const interval = setInterval(tick, 15_000);
  document.addEventListener('visibilitychange', tick);
  return () => {
    clearInterval(interval);
    document.removeEventListener('visibilitychange', tick);
  };
}
