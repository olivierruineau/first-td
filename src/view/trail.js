/**
 * SVG path of each leg of a winding trail through `points`: a smooth curve (Catmull-Rom), so that
 * a leg can be drawn on its own to show how far the player has come.
 */
export function trailLegs(points) {
  return points.slice(1).map((to, i) => {
    const from = points[i];
    const before = points[i - 1] ?? from;
    const after = points[i + 2] ?? to;
    const first = [from[0] + (to[0] - before[0]) / 6, from[1] + (to[1] - before[1]) / 6];
    const second = [to[0] - (after[0] - from[0]) / 6, to[1] - (after[1] - from[1]) / 6];
    return `M${from.join(' ')} C${first.join(' ')} ${second.join(' ')} ${to.join(' ')}`;
  });
}
