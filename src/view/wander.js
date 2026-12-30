// Monsters strolling on the screens between levels, in the 1280×720 frame of the pictures they walk
// on. `random` returns a number in [0, 1).
export const AREA = { left: 70, right: 1210, top: 180, bottom: 610 };

const between = (random, from, to) => from + random() * (to - from);
const clamp = (value, from, to) => Math.min(Math.max(value, from), to);

const goalNear = (random, { x, y }) => ({
  x: clamp(x + between(random, -330, 330), AREA.left, AREA.right),
  y: clamp(y + between(random, -200, 200), AREA.top, AREA.bottom),
});

/** The `lane`th of `count` wanderers starts in its own part of the picture. */
export function createStroller(random, lane, count) {
  const width = (AREA.right - AREA.left) / count;
  const at = {
    x: AREA.left + width * (lane + random()),
    y: between(random, AREA.top, AREA.bottom),
  };
  return {
    ...at,
    goal: goalNear(random, at),
    speed: between(random, 26, 52),
    // Seconds left standing still.
    pause: between(random, 0, 1.5),
    walked: 0,
    phase: between(random, 0, 6),
    dx: 0,
    dy: 1,
  };
}

/** Walks towards the goal, weaving a little, then picks another one, sometimes after a rest. */
export function stepStroller(stroller, dt, random) {
  if (stroller.pause > 0) {
    stroller.pause -= dt;
    return;
  }
  const { goal } = stroller;
  const left = goal.x - stroller.x;
  const down = goal.y - stroller.y;
  const step = stroller.speed * dt;
  if (Math.hypot(left, down) <= Math.max(step, 8)) {
    stroller.goal = goalNear(random, stroller);
    if (random() < 0.45) stroller.pause = between(random, 0.6, 2.5);
    return;
  }
  const heading = Math.atan2(down, left) + Math.sin(stroller.walked / 55 + stroller.phase) * 0.6;
  stroller.dx = Math.cos(heading);
  stroller.dy = Math.sin(heading);
  stroller.x = clamp(stroller.x + stroller.dx * step, AREA.left, AREA.right);
  stroller.y = clamp(stroller.y + stroller.dy * step, AREA.top, AREA.bottom);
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
