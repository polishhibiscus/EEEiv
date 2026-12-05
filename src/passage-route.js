// Distances are in the train model's units. Leave room for the last coach
// (roughly 160 units behind the cab) to clear a crossing before a city appears.
const stations = [0, 360, 432, 510, 590, 710, 810, 1080];
export const routeLength = stations.at(-1);

// Share a tangent at each station so the tracking shot keeps a continuous
// speed when a long approach meets a shorter stretch of track.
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

// Outer values are the banks above water. The inner two bound the deep channel.
export const crossings = [
  [-64, -36, 4, 33],
  [779, 798, 814, 838],
  [1032, 1058, 1094, 1124],
];

// Each dissolve occupies a physical stretch of track and runs in either direction.
export const vistaChanges = [
  [62, 108, 'lowlands'],
  [210, 256, 'agra'],
  [388, 412, 'dausa'],
  [461, 483, 'jaisalmer'],
  [542, 564, 'delhi'],
  [636, 666, 'manali'],
  [748, 771, 'kasol'],
  [895, 940, 'lowlands'],
  [986, 1022, 'ernakulam'],
];

const stopCues = vistaChanges.filter(([, , stop]) => stop !== 'lowlands')
  .map(([start, end]) => (start + end) / 2);

export function stopAtDistance(distance) {
  const next = stopCues.findIndex(cue => distance < cue);
  return next < 0 ? stopCues.length : next;
}
