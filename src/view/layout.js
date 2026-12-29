// World units around the path and spots; the top one leaves room for the HUD.
const MARGIN = { left: 50, right: 50, top: 100, bottom: 50 };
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
