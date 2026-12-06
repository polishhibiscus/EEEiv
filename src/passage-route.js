// Track distances in model units at the eight destination stops.
const stations = [0, 360, 432, 510, 590, 710, 810, 1080];
export const routeLength = stations.at(-1);

// Keep the same tangent on both sides of each station.
const speeds = stations.map((distance, i) => {
  if (i === 0) return stations[1] - distance;
  if (i === stations.length - 1) return distance - stations[i - 1];
  const before = distance - stations[i - 1], after = stations[i + 1] - distance;
  return 2 * before * after / (before + after);
});

export function routeDistance(progress) {
  const position = progress * (stations.length - 1);
  const i = Math.min(Math.floor(position), stations.length - 2);
  const t = position - i, u = 1 - t;
  return stations[i] + t * t * (3 - 2 * t) * (stations[i + 1] - stations[i])
    + t * u * (u * speeds[i] - t * speeds[i + 1]);
}

// Outer values are the banks above water. The inner two bound the channel.
export const crossings = [
  [-64, -36, 4, 33],
  [895, 917, 1101, 1128],
];

export function journeyFrame(progress, stopCount) {
  const position = progress * (stopCount - 1);
  const from = Math.min(Math.floor(position), stopCount - 2);
  const to = from + 1;
  const t = Math.min(1, Math.max(0, (position - from - .28) / .44));
  const blend = t * t * (3 - 2 * t);
  return { from, to, blend, activeStopIndex: blend < .5 ? from : to };
}
