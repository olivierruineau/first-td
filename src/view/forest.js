function seededRandom(seed) {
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

const TREES = ['tree_pine', 'tree_pine_b', 'tree_oak', 'tree_oak_b'];
const UNDERGROWTH = ['bush', 'fern_a', 'mushroom_a', 'stump', 'log_a'];
const SMALL = ['rock_a', 'rock_b', 'flowers', 'mushroom_a', 'fern_a'];
// Distance kept from the middle of the road and from the tower spots.
const CLEAR = { tree: { path: 58, spot: 66 }, small: { path: 44, spot: 52 } };
const GROVES = 9;
const TREES_PER_GROVE = 16;

/**
 * Scenery of a forest level: trees packed in groves and along the edges, undergrowth around them,
 * a few stones and flowers in the clearings. The same at every play, and nothing on the road or
 * the spots. Pieces come sorted from back to front.
 */
export function growForest(level, view) {
  const random = seededRandom(level.id);
  const between = (low, high) => low + random() * (high - low);
  const pick = (names) => names[Math.floor(random() * names.length)];
  const pieces = [];

  const clear = (x, y, kind) =>
    level.path
      .slice(1)
      .every((to, i) => distanceToSegment([x, y], level.path[i], to) >= CLEAR[kind].path) &&
    level.spots.every(([sx, sy]) => Math.hypot(x - sx, y - sy) >= CLEAR[kind].spot);

  const plant = (name, x, y, scale, kind, spacing) => {
    if (!clear(x, y, kind)) return false;
    if (pieces.some((p) => Math.hypot(x - p.x, y - p.y) < spacing)) return false;
    pieces.push({ name, x, y, scale, flip: random() < 0.5 });
    return true;
  };

  // Grove centres: spread out, where there is room for a tree.
  const groves = [];
  for (let i = 0; i < 400 && groves.length < GROVES; i++) {
    const x = view.x + between(0, view.width);
    const y = view.y + between(0, view.height);
    if (!clear(x, y, 'tree')) continue;
    if (groves.some((g) => Math.hypot(x - g.x, y - g.y) < 150)) continue;
    groves.push({ x, y, radius: between(55, 90) });
  }

  for (const grove of groves) {
    // Mostly one kind of tree per grove, as in a real wood.
    const main = pick(TREES);
    let planted = 0;
    for (let i = 0; i < 90 && planted < TREES_PER_GROVE; i++) {
      const angle = between(0, Math.PI * 2);
      const reach = Math.sqrt(random()) * grove.radius;
      const x = grove.x + Math.cos(angle) * reach;
      const y = grove.y + Math.sin(angle) * reach * 0.75;
      const name = random() < 0.7 ? main : pick(TREES);
      if (plant(name, x, y, between(0.32, 0.46), 'tree', 22)) planted++;
    }
    for (let i = 0; i < 12; i++) {
      const angle = between(0, Math.PI * 2);
      const x = grove.x + Math.cos(angle) * (grove.radius + between(0, 24));
      const y = grove.y + Math.sin(angle) * (grove.radius * 0.75 + between(0, 18));
      plant(pick(UNDERGROWTH), x, y, between(0.22, 0.32), 'small', 26);
    }
  }

  // A wall of trees all around the screen.
  for (let x = view.x; x <= view.x + view.width; x += 30) {
    for (const y of [view.y + 8, view.y + view.height - 6]) {
      plant(pick(TREES), x + between(-9, 9), y + between(-8, 8), between(0.34, 0.46), 'tree', 20);
    }
  }
  for (let y = view.y + 40; y <= view.y + view.height - 30; y += 30) {
    for (const x of [view.x + 8, view.x + view.width - 8]) {
      plant(pick(TREES), x + between(-8, 8), y + between(-9, 9), between(0.34, 0.46), 'tree', 20);
    }
  }

  for (let i = 0; i < 200; i++) {
    const x = view.x + between(0, view.width);
    const y = view.y + between(0, view.height);
    plant(pick(SMALL), x, y, between(0.18, 0.28), 'small', 58);
  }

  pieces.sort((a, b) => a.y - b.y);
  return { groves, pieces };
}
