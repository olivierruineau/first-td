// Monsters strolling on the screens between levels, in the 1280×720 frame of the pictures they walk
// on. `random` returns a number in [0, 1).
export const AREA = { left: 70, right: 1210, top: 180, bottom: 610 };

const between = (random, from, to) => from + random() * (to - from);
const clamp = (value, from, to) => Math.min(Math.max(value, from), to);

/** Side of the squares the ground is cut into. */
export const CELL = 24;
// A stroll is this many squares long.
const WALK = { min: 4, max: 15 };
// Pockets of ground smaller than this are not worth strolling in.
const ROOM = 14;

/** What can be walked on: the picture minus the `obstacles`, ellipses given as [x, y, rx, ry]. */
export function createGround(obstacles = []) {
  const cols = Math.floor((AREA.right - AREA.left) / CELL) + 1;
  const rows = Math.floor((AREA.bottom - AREA.top) / CELL) + 1;
  const open = (x, y) =>
    obstacles.every(([ox, oy, rx, ry]) => ((x - ox) / rx) ** 2 + ((y - oy) / ry) ** 2 >= 1);
  const point = (cell) => ({
    x: AREA.left + (cell % cols) * CELL,
    y: AREA.top + Math.floor(cell / cols) * CELL,
  });
  const free = Array.from({ length: cols * rows }, (_, cell) => {
    const { x, y } = point(cell);
    return open(x, y);
  });
  /** Whether one can walk straight from a to b. */
  const clear = (a, b) =>
    obstacles.every(([ox, oy, rx, ry]) => {
      // Stretched so that the ellipse is a circle of radius 1: how close does the segment come?
      const x = (a.x - ox) / rx;
      const y = (a.y - oy) / ry;
      const dx = (b.x - a.x) / rx;
      const dy = (b.y - a.y) / ry;
      const t = clamp(-(x * dx + y * dy) / (dx * dx + dy * dy || 1), 0, 1);
      return (x + t * dx) ** 2 + (y + t * dy) ** 2 >= 1;
    });
  // The squares next to `cell` that can be stepped to; corners are never cut.
  const neighbours = (cell) => {
    const col = cell % cols;
    const row = Math.floor(cell / cols);
    const found = [];
    for (const dr of [-1, 0, 1]) {
      for (const dc of [-1, 0, 1]) {
        const c = col + dc;
        const r = row + dr;
        if ((!dc && !dr) || c < 0 || c >= cols || r < 0 || r >= rows) continue;
        const next = r * cols + c;
        if (free[next] && clear(point(cell), point(next))) found.push(next);
      }
    }
    return found;
  };
  const links = free.map((ok, cell) => (ok ? neighbours(cell) : []));

  /** Squares reached from `start`, nearest first, each with the one it was reached from. */
  const spread = (start) => {
    const from = new Map([[start, null]]);
    const distance = new Map([[start, 0]]);
    const queue = [start];
    for (const cell of queue) {
      for (const next of links[cell]) {
        if (from.has(next)) continue;
        from.set(next, cell);
        distance.set(next, distance.get(cell) + 1);
        queue.push(next);
      }
    }
    return { queue, from, distance };
  };

  const seen = new Set();
  const roomy = [];
  free.forEach((ok, cell) => {
    if (!ok || seen.has(cell)) return;
    const { queue } = spread(cell);
    queue.forEach((c) => seen.add(c));
    if (queue.length >= ROOM) roomy.push(...queue);
  });

  return { point, open, clear, spread, roomy };
}

/** A walk from `cell` to somewhere near, as the points to go through in turn. */
function stroll(ground, cell, random) {
  const { queue, from, distance } = ground.spread(cell);
  const far = queue.filter((c) => distance.get(c) >= WALK.min && distance.get(c) <= WALK.max);
  const choices = far.length ? far : queue;
  const goal = choices[Math.floor(random() * choices.length)];
  const cells = [];
  for (let c = goal; c !== null; c = from.get(c)) cells.unshift(c);
  // Straight lines where the ground allows, rather than square by square.
  const route = [];
  let here = ground.point(cell);
  for (let i = 1; i < cells.length; i++) {
    const beyond = cells[i + 1];
    if (beyond !== undefined && ground.clear(here, ground.point(beyond))) continue;
    here = ground.point(cells[i]);
    route.push(here);
  }
  return { goal, route };
}

/** The `lane`th of `count` wanderers starts in its own part of the ground. */
export function createStroller(random, ground, lane, count) {
  const width = (AREA.right - AREA.left) / count;
  const left = AREA.left + width * lane;
  const inLane = ground.roomy.filter((cell) => {
    const { x } = ground.point(cell);
    return x >= left && x < left + width;
  });
  const choices = inLane.length ? inLane : ground.roomy;
  const cell = choices[Math.floor(random() * choices.length)];
  return {
    ...ground.point(cell),
    cell,
    route: [],
    speed: between(random, 26, 52),
    // Seconds left standing still.
    pause: between(random, 0, 1.5),
    walked: 0,
    dx: 0,
    dy: 1,
  };
}

/** Follows its route, then picks another one, sometimes after a rest. */
export function stepStroller(stroller, dt, ground, random) {
  if (stroller.pause > 0) {
    stroller.pause -= dt;
    return;
  }
  if (!stroller.route.length) {
    const { goal, route } = stroll(ground, stroller.cell, random);
    stroller.cell = goal;
    stroller.route = route;
    return;
  }
  const next = stroller.route[0];
  const left = next.x - stroller.x;
  const down = next.y - stroller.y;
  const distance = Math.hypot(left, down);
  const step = stroller.speed * dt;
  if (distance > 0) {
    stroller.dx = left / distance;
    stroller.dy = down / distance;
  }
  if (distance <= step) {
    stroller.x = next.x;
    stroller.y = next.y;
    stroller.route.shift();
    if (!stroller.route.length && random() < 0.45) stroller.pause = between(random, 0.6, 2.5);
  } else {
    stroller.x += stroller.dx * step;
    stroller.y += stroller.dy * step;
  }
  stroller.walked += step;
}

// The road of the title scene, as drawn by tools/generate_sprites.py: two Bézier curves.
const ROAD = [
  [
    [-60, 620],
    [200, 560],
    [330, 690],
    [560, 640],
  ],
  [
    [560, 640],
    [790, 590],
    [920, 560],
    [1340, 630],
  ],
];
const at = (values, t) => {
  const [a, b, c, d] = values;
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
};
const samples = ROAD.flatMap((curve) =>
  Array.from({ length: 41 }, (_, i) =>
    [0, 1].map((k) =>
      at(
        curve.map((p) => p[k]),
        i / 40,
      ),
    ),
  ),
);

/** The height of the title road at `x`. */
export function roadY(x) {
  const next = samples.findIndex(([sx]) => sx >= x);
  if (next <= 0) return samples.at(next)[1];
  const [x0, y0] = samples[next - 1];
  const [x1, y1] = samples[next];
  return x1 === x0 ? y1 : y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
}

// Marchers leave on the right and come back on the left, out of sight.
const START = -90;
const LOOP = 1460;

export function createMarcher(random, lane, count) {
  return {
    x: START + (LOOP / count) * (lane + random() * 0.35),
    // A step to the side of the middle of the road.
    offset: between(random, -16, 16),
    speed: between(random, 46, 54),
    walked: between(random, 0, 40),
  };
}

export function stepMarcher(marcher, dt) {
  marcher.x += marcher.speed * dt;
  marcher.walked += marcher.speed * dt;
  if (marcher.x > START + LOOP) marcher.x -= LOOP;
}
