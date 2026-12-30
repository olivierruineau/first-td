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

// What a world is made of: groves of tall pieces, undergrowth around them, small things elsewhere.
export const FOREST = {
  landmark: 'pond',
  trees: ['tree_pine', 'tree_pine_b', 'tree_oak', 'tree_oak_b'],
  undergrowth: ['bush', 'fern_a', 'mushroom_a', 'stump', 'log_a'],
  small: ['rock_a', 'rock_b', 'flowers', 'mushroom_a', 'fern_a'],
  groves: 9,
  perGrove: 16,
};
export const MOUNTAIN = {
  landmark: 'cabin',
  trees: ['pine_snow', 'pine_snow_b', 'peak', 'peak_b'],
  undergrowth: ['boulder_snow', 'rocks_snow', 'snowdrift'],
  small: ['crystal', 'rocks_snow', 'snowdrift', 'dead_tree'],
  groves: 8,
  perGrove: 11,
};
export const PLAINS = {
  landmark: 'cart',
  trees: ['wheat', 'wheat_b', 'wheat', 'apple_tree', 'haystack'],
  undergrowth: ['fence', 'sunflowers', 'bush_flower'],
  small: ['flowers_p', 'rock_p', 'sunflowers'],
  groves: 8,
  perGrove: 12,
};
export const SWAMP = {
  landmark: 'stilt_hut',
  trees: ['willow', 'willow', 'bog_tree', 'cattails', 'toadstool'],
  undergrowth: ['cattails', 'bubbles', 'bog_rock'],
  small: ['lilypads', 'bubbles', 'bog_rock', 'toadstool'],
  groves: 8,
  perGrove: 11,
};
export const VOLCANO = {
  landmark: 'lava_pool',
  trees: ['basalt', 'obsidian', 'charred_tree', 'cone', 'vent'],
  undergrowth: ['ash_pile', 'obsidian', 'ember_crystal'],
  small: ['ash_pile', 'ember_crystal', 'lava_pool'],
  groves: 8,
  perGrove: 10,
};
// Distance kept from the middle of the road and from the tower spots.
const CLEAR = { tree: { path: 58, spot: 66 }, small: { path: 44, spot: 52 } };

/** The point inside the screen furthest from the road and the spots, if there is room enough. */
function clearing(level, view) {
  let best = null;
  let room = 90;
  for (let x = view.x + 90; x <= view.x + view.width - 90; x += 24) {
    for (let y = view.y + 110; y <= view.y + view.height - 90; y += 24) {
      const gap = Math.min(
        ...level.path.slice(1).map((to, i) => distanceToSegment([x, y], level.path[i], to)),
        ...level.spots.map(([sx, sy]) => Math.hypot(x - sx, y - sy)),
      );
      if (gap > room) {
        room = gap;
        best = { x, y };
      }
    }
  }
  return best;
}

/**
 * Scenery of a level: trees or peaks packed in groves and along the edges, undergrowth around them,
 * a few small things in the clearings. The same at every play, and nothing on the road or
 * the spots. Pieces come sorted from back to front.
 */
export function growForest(level, view, world = FOREST) {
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
    if (landmark && Math.hypot(x - landmark.x, y - landmark.y) < 60) return false;
    if (pieces.some((p) => Math.hypot(x - p.x, y - p.y) < spacing)) return false;
    pieces.push({ name, x, y, scale, flip: random() < 0.5 });
    return true;
  };

  // One thing to remember the level by, in the widest clearing.
  const landmark = clearing(level, view);
  if (landmark) pieces.push({ name: world.landmark, ...landmark, scale: 0.62, flip: false });

  // Grove centres: spread out, where there is room for a tree.
  const groves = [];
  for (let i = 0; i < 400 && groves.length < world.groves; i++) {
    const x = view.x + between(0, view.width);
    const y = view.y + between(0, view.height);
    if (!clear(x, y, 'tree')) continue;
    if (landmark && Math.hypot(x - landmark.x, y - landmark.y) < 130) continue;
    if (groves.some((g) => Math.hypot(x - g.x, y - g.y) < 150)) continue;
    groves.push({ x, y, radius: between(55, 90) });
  }

  for (const grove of groves) {
    // Mostly one kind of tree per grove, as in a real wood.
    const main = pick(world.trees);
    let planted = 0;
    for (let i = 0; i < 90 && planted < world.perGrove; i++) {
      const angle = between(0, Math.PI * 2);
      const reach = Math.sqrt(random()) * grove.radius;
      const x = grove.x + Math.cos(angle) * reach;
      const y = grove.y + Math.sin(angle) * reach * 0.75;
      const name = random() < 0.7 ? main : pick(world.trees);
      if (plant(name, x, y, between(0.32, 0.46), 'tree', 22)) planted++;
    }
    for (let i = 0; i < 12; i++) {
      const angle = between(0, Math.PI * 2);
      const x = grove.x + Math.cos(angle) * (grove.radius + between(0, 24));
      const y = grove.y + Math.sin(angle) * (grove.radius * 0.75 + between(0, 18));
      plant(pick(world.undergrowth), x, y, between(0.22, 0.32), 'small', 26);
    }
  }

  // A wall of trees all around the screen.
  for (let x = view.x; x <= view.x + view.width; x += 30) {
    for (const y of [view.y + 8, view.y + view.height - 6]) {
      plant(
        pick(world.trees),
        x + between(-9, 9),
        y + between(-8, 8),
        between(0.34, 0.46),
        'tree',
        20,
      );
    }
  }
  for (let y = view.y + 40; y <= view.y + view.height - 30; y += 30) {
    for (const x of [view.x + 8, view.x + view.width - 8]) {
      plant(
        pick(world.trees),
        x + between(-8, 8),
        y + between(-9, 9),
        between(0.34, 0.46),
        'tree',
        20,
      );
    }
  }

  for (let i = 0; i < 200; i++) {
    const x = view.x + between(0, view.width);
    const y = view.y + between(0, view.height);
    plant(pick(world.small), x, y, between(0.18, 0.28), 'small', 58);
  }

  pieces.sort((a, b) => a.y - b.y);
  return { groves, pieces };
}
