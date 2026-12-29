import { distance } from './math.js';

/** Polyline through `points` ([x, y] pairs), sampled by distance travelled. */
export function createPath(points) {
  const segments = [];
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    const from = { x: points[i - 1][0], y: points[i - 1][1] };
    const to = { x: points[i][0], y: points[i][1] };
    const size = distance(from, to);
    if (size === 0) continue;
    segments.push({ from, to, start: length, size });
    length += size;
  }

  function sample(travelled) {
    // Called for every enemy at every tick: a plain loop, much cheaper than findLast.
    let index = segments.length - 1;
    while (index > 0 && segments[index].start > travelled) index--;
    const segment = segments[index];
    const t = Math.min(Math.max((travelled - segment.start) / segment.size, 0), 1);
    const { from, to } = segment;
    return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
  }

  return { length, sample };
}
