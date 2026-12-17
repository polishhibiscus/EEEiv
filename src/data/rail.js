// Route distances are measured along the mapped track. All minutes use the
// origin date in India, including stops beyond the first midnight.
const minute = 60000;
const reports = new Map();

function decode(path) {
  let lat = 0, lon = 0, cursor = 0;
  function delta() {
    let n = 0, bits = 0, digit;
    do {
      digit = path.charCodeAt(cursor++) - 63;
      n |= (digit & 31) << bits;
      bits += 5;
    } while (digit >= 32);
    return n & 1 ? ~(n >> 1) : n >> 1;
  }
  const points = [];
  while (cursor < path.length) {
    lat += delta();
    lon += delta();
    points.push([lat / 1e5, lon / 1e5]);
  }
  return points;
}

export function buildRoute({ number, date, path, stops }) {
  const points = decode(path);
  const distance = [0];
  for (let i = 1; i < points.length; i++) {
    const [lat, lon] = points[i], [y, x] = points[i - 1];
    const dx = (lon - x) * Math.cos((lat + y) * Math.PI / 360);
    distance.push(distance[i - 1] + 111.195 * Math.hypot(dx, lat - y));
  }
  const calls = stops.map(([code, name, arr, dep, index, usualArrival, usualDeparture]) =>
    ({ code, name, arr, dep, index, km: distance[index], usualArrival, usualDeparture }));
  return { number, date, points, distance, calls, km: distance.at(-1),
    midnight: Date.parse(date + 'T00:00:00+05:30'), start: calls[0].dep, end: calls.at(-1).arr };
}

export const minutesAt = (route, now = Date.now()) => (now - route.midnight) / minute;

function atDistance(route, km) {
  const { distance, points } = route;
  let lo = 0, hi = distance.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (distance[mid] <= km) lo = mid;
    else hi = mid;
  }
  const fraction = (km - distance[lo]) / (distance[hi] - distance[lo]);
  return points[lo].map((v, i) => v + (points[hi][i] - v) * fraction);
}

export function position(route, time) {
  const calls = route.calls;
  const i = calls.findIndex(s => s.dep > time);
  if (time >= route.end || i < 0) {
    return { point: route.points.at(-1), km: route.km, speed: 0, stop: calls.at(-1), next: null };
  }
  const target = calls[i];
  if (i === 0 || time >= target.arr) {
    return { point: route.points[target.index], km: target.km, speed: 0, stop: target, next: calls[i+1] };
  }
  const prev = calls[i-1];
  const speed = (target.km - prev.km) * 60 / (target.arr - prev.dep);
  const km = prev.km + (time - prev.dep) * speed / 60;
  return { point: atDistance(route, km), km, speed, next: target };
}

export function readReport(body, route, now) {
  const data = body?.data ?? body;
  const date = String(data?.start_date ?? '');
  const stamp = Date.parse(data?.lastUpdateIsoDate);
  if (String(data?.train_number) !== route.number ||
      ![route.date, route.date.split('-').reverse().join('-')].includes(date) ||
      !Number.isFinite(stamp) || stamp > now + 120000 || now - stamp > 30 * minute) {
    throw Error('Unverified or outdated service');
  }
  if (data.cancelled || data.is_cancelled || data.status === 'CANCELLED') return { cancelled: true, stamp };
  const rows = data.days_schedule;
  if (!Array.isArray(rows)) throw Error('Missing stations');
  const code = row => String(row?.station_code ?? row?.stationCode ?? row?.stn_code ?? row?.code ?? '').trim().toUpperCase();
  const current = rows.findIndex(row => row.curStn === true || code(row) === data.curStn);
  if (current < 0) throw Error('No current station');
  for (let i = current; i >= 0; i--) {
    const row = rows[i];
    const stop = route.calls.find(s => s.code === code(row));
    if (!stop || row.skipped || row.cancelled || row.is_cancelled || row.eta ||
        String(row.source).toLowerCase() === 'eta' || (i === current && data.eta)) continue;
    for (const [key, flag, scheduled] of [['departure','departed',stop.dep],['arrival','arrived',stop.arr]]) {
      if (row[flag] === false) continue;
      const raw = Number(row['actual_' + key + '_tm']);
      const actual = raw < 1e12 ? raw * 1000 : raw;
      if (!Number.isFinite(actual) || actual > Math.min(stamp, now) || actual < route.midnight ||
          now - actual > 240 * minute) continue;
      const delay = Math.round(minutesAt(route, actual) - scheduled);
      if (delay < -120 || delay > 1440) continue;
      return { stamp, delay, stop, actual, key };
    }
  }
  throw Error('No recent actual stop on this leg');
}

export function recentReport(route, now = Date.now()) {
  const report = reports.get(route.number);
  if (report && now - report.stamp <= 30 * minute) return report;
}

// Only a deliberate button press calls Loko. Never poll it from a timer or server.
const checks = new Map();
export async function checkStatus(route, signal) {
  const now = Date.now();
  if (now - (checks.get(route.number) || 0) < minute) throw Error('cooldown');
  checks.set(route.number, now);
  const response = await fetch('https://lokox.devh.in/api/v1/train/live/status', {
    method: 'POST', signal, headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ train_number: route.number, date: route.date, provider: 'wimt' })
  });
  if (!response.ok) throw Error('Report unavailable');
  const report = readReport(await response.json(), route, Date.now());
  reports.set(route.number, report);
  return report;
}
