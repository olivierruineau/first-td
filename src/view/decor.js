const DEFAULT_DECOR = [
  'tree_a',
  'tree_b',
  'tree_c',
  'tree_a',
  'tree_b',
  'tree_c',
  'rock_a',
  'rock_b',
  'rock_c',
  'ruin_a',
  'ruin_b',
];
const ATTEMPTS = 120;
const MAX_COUNT = 26;
const CLEARANCE = { path: 46, spot: 60, decor: 52 };
// Share of the view covered by the HUD buttons, and half the height of a piece of scenery at scale 1.
const HUD_BAND = 0.15;
const HALF_SPRITE = 80;

export function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function distanceToSegment([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const length = dx * dx + dy * dy;
  const t = length ? Math.min(Math.max(((px - ax) * dx + (py - ay) * dy) / length, 0), 1) : 0;
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}

/** Scenery for a level, the same at every play, kept clear of the path, spots and HUD. */
export function scatterDecor(level, view) {
  const random = seededRandom(level.id);
  const names = level.decor ?? DEFAULT_DECOR;
  const placed = [];
  const near = (point, others, limit) =>
    others.some((o) => Math.hypot(point[0] - o[0], point[1] - o[1]) < limit);

  for (let i = 0; i < ATTEMPTS && placed.length < MAX_COUNT; i++) {
    const name = names[Math.floor(random() * names.length)];
    const scale = 0.3 + random() * 0.14;
    const top = view.y + view.height * HUD_BAND + HALF_SPRITE * scale;
    const point = [view.x + random() * view.width, top + random() * (view.y + view.height - top)];
    const flip = random() < 0.5;
    const onPath = level.path
      .slice(1)
      .some((to, k) => distanceToSegment(point, level.path[k], to) < CLEARANCE.path);
    if (onPath || near(point, level.spots, CLEARANCE.spot)) continue;
    const others = placed.map((d) => [d.x, d.y]);
    if (near(point, others, CLEARANCE.decor)) continue;
    placed.push({ name, x: point[0], y: point[1], scale, flip });
  }
  return placed;
}
