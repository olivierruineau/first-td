import { distance, f32 } from './math.js';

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
    length = f32(length + size);
  }

  function sample(travelled) {
    const segment = segments.findLast((s) => s.start <= travelled) ?? segments[0];
    const t = Math.min(Math.max((travelled - segment.start) / segment.size, 0), 1);
    const { from, to } = segment;
    return { x: f32(from.x + (to.x - from.x) * t), y: f32(from.y + (to.y - from.y) * t) };
  }

  return { length, sample };
}
