// Walk sheets have one row per heading, from coming towards us to walking away, and one column per
// pose. Only rightward headings are drawn: the leftward ones are their mirror images.
const COLUMNS = 3;
// Left foot, both, right foot, both.
const CYCLE = [0, 1, 2, 1];

/** The row showing a creature heading (dx, dy) on screen, and whether to mirror it. */
export function facing(dx, dy) {
  // Eighths of a turn: 0 is rightwards, 2 downwards, -2 upwards.
  const octant = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
  const flip = Math.abs(octant) > 2;
  // 0 when level, 1 when diagonal, 2 when straight up or down.
  const slope = flip ? 4 - Math.abs(octant) : Math.abs(octant);
  return { row: octant > 0 ? 2 - slope : 2 + slope, flip };
}

/** The frame after walking `progress`, changing pose every `stride`. */
export const walkFrame = (row, progress, stride) =>
  row * COLUMNS + CYCLE[Math.floor(progress / stride) % CYCLE.length];
