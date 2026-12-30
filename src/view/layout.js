// World units around the path and spots; the top one leaves room for the HUD, the bottom one for the
// preview of the next wave.
const MARGIN = { left: 50, right: 50, top: 100, bottom: 100 };
export const ASPECT = 16 / 9;

/** The 16:9 world rectangle that frames a level as closely as possible. */
export function frameLevel(level) {
  const points = [...level.path, ...level.spots];
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const left = Math.min(...xs) - MARGIN.left;
  const right = Math.max(...xs) + MARGIN.right;
  const top = Math.min(...ys) - MARGIN.top;
  const bottom = Math.max(...ys) + MARGIN.bottom;
  const width = Math.max(right - left, (bottom - top) * ASPECT);
  const height = width / ASPECT;
  return { x: (left + right - width) / 2, y: (top + bottom - height) / 2, width, height };
}

/**
 * Where to stand the cave or the house at the end `end` of a road coming from `next`: a little
 * beyond it, but wholly on screen.
 */
export function markerPoint(end, next, view, size) {
  const length = Math.hypot(next[0] - end[0], next[1] - end[1]) || 1;
  const beyond = 8 * size;
  const x = end[0] - ((next[0] - end[0]) / length) * beyond;
  const y = end[1] - ((next[1] - end[1]) / length) * beyond - 22 * size;
  const margin = 52 * size;
  return [
    Math.min(Math.max(x, view.x + margin), view.x + view.width - margin),
    // The counters and buttons of the HUD take the top of the screen.
    Math.min(Math.max(y, view.y + view.height * 0.14 + 40 * size), view.y + view.height - margin),
  ];
}
