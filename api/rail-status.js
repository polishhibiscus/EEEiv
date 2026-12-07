export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).setHeader('Allow', 'GET').end();
  const empty = {version: 1, snapshots: []};
  const { RAIL_SNAPSHOT_URL, RAIL_READ_TOKEN } = process.env;
  if (!RAIL_SNAPSHOT_URL || !RAIL_READ_TOKEN) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json(empty);
  }
  try {
    const url = new URL(RAIL_SNAPSHOT_URL);
    if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/snapshot') throw new Error();
    const upstream = await fetch(url, {
      headers: { authorization: 'Bearer ' + RAIL_READ_TOKEN },
      redirect: 'error',
      signal: AbortSignal.timeout(4500),
    });
    if (!upstream.ok) throw new Error();
    const data = await upstream.json();
    if (data.version !== 1 || !Array.isArray(data.snapshots) || data.snapshots.length > 4) throw new Error();
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Vercel-CDN-Cache-Control', 's-maxage=45, stale-while-revalidate=15');
    return res.status(200).json(data);
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).json(empty);
  }
}
