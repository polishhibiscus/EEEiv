// Dates describe the group's booked boarding segment, not necessarily the train's origin date.
export const runs = [
  ['16317','2027-01-22','2027-01-22T19:05','2027-01-24T16:50'],
  ['12249','2027-01-25','2027-01-25T21:14','2027-01-26T09:00'],
  ['14088','2027-01-27','2027-01-27T19:00','2027-01-28T10:35'],
  ['12646','2027-02-02','2027-02-02T05:10','2027-02-04T03:10'],
].map(([number, boardingDate, departure, arrival]) => ({
  number, boardingDate, departure: Date.parse(departure + ':00+05:30'),
  arrival: Date.parse(arrival + ':00+05:30'), key: number + ':' + boardingDate,
}));

export const activeRuns = now => runs.filter(r => now >= r.departure - 3_600_000 && now <= r.arrival + 10_800_000);
const time = v => typeof v === 'string' && /(?:Z|[+-]\d\d:\d\d)$/.test(v) && Number.isFinite(Date.parse(v)) ? new Date(v).toISOString() : null;
const str = v => typeof v === 'string' && v.trim() ? v.trim().slice(0,80) : null;
const states = new Set(['running','waiting','arrived','cancelled','diverted','unknown']);
export function normalize(raw, run, now) {
  if (!raw || raw.trainNumber !== run.number || raw.boardingDate !== run.boardingDate || !states.has(raw.state)) return null;
  const observedAt = time(raw.observedAt);
  if (!observedAt || Date.parse(observedAt) > now + 60_000 || Date.parse(observedAt) < run.departure - 7_200_000) return null;
  return {
    trainNumber: run.number, boardingDate: run.boardingDate, observedAt, state: raw.state,
    source: str(raw.source),
    currentStation: str(raw.currentStation), nextStation: str(raw.nextStation),
    // ETA must be for the group's booked arrival station, not the train terminus.
    arrivalEta: time(raw.arrivalEta),
    delayMinutes: Number.isInteger(raw.delayMinutes) && Math.abs(raw.delayMinutes) <= 2880 ? raw.delayMinutes : null,
    stale: raw.stale === true,
  };
}

export function freshness(snapshot, now) {
  if (!snapshot) return 'schedule';
  const age = now - Date.parse(snapshot.observedAt);
  if (!Number.isFinite(age) || age < -60_000 || age > 45 * 60_000) return 'schedule';
  return age > 10 * 60_000 || snapshot.stale ? 'stale' : 'live';
}
