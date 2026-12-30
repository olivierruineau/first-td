// The road of each world: an outline, an edge, the material, its worn middle, and details along the
// way. Drawn once when a level opens.
const INK = 0x1d1b26;
const ROADS = {
  forest: { edge: 0x5d432f, fill: 0xc9a26b, light: 0xe2c08e, deco: 'pebbles', stone: 0x9a8b78 },
  mountain: { edge: 0x5f6c80, fill: 0xe9eef4, light: 0xffffff, deco: 'ruts', stone: 0xa9b6c6 },
  plains: { edge: 0x8a6a3a, fill: 0xe3c98f, light: 0xf3e0b0, deco: 'grass', stone: 0xb59a62 },
  swamp: { edge: 0x3b2a1e, fill: 0x9b6a3c, light: 0xb98a55, deco: 'planks', stone: 0x6b4225 },
  volcano: { edge: 0x221a20, fill: 0x6e5a62, light: 0x857078, deco: 'slabs', stone: 0x3a2f36 },
};

const sequence = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** Planks of the swamp, or slabs of basalt: lines across the road. */
function across(g, road, { length, at }, k, random) {
  const planks = road.deco === 'planks';
  for (let d = 0; d < length; d += (planks ? 11 : 17) * k) {
    const skew = planks ? 0 : (random() - 0.5) * 7 * k;
    const a = at(d, 14 * k);
    const b = at(d + skew, -14 * k);
    g.lineStyle(2.5 * k, planks ? 0x5a3a22 : 0x2a2026, 0.9).lineBetween(a.x, a.y, b.x, b.y);
    if (random() < 0.24) {
      if (planks) {
        const nail = at(d + 5 * k, 9 * k);
        g.fillStyle(0x5a3a22).fillCircle(nail.x, nail.y, 1.7 * k);
      } else {
        const off = (random() - 0.5) * 16 * k;
        const from = at(d + 3 * k, off);
        const to = at(d + 11 * k, off + 5 * k);
        g.lineStyle(2 * k, 0xff8a2a).lineBetween(from.x, from.y, to.x, to.y);
      }
    }
  }
}

/** Pebbles, ice or tufts of grass near the edges. */
function scattered(g, road, { length, at }, k, random) {
  for (let d = 8; d < length - 8; d += (18 + random() * 18) * k) {
    const side = random() < 0.5 ? -1 : 1;
    if (road.deco === 'grass' && random() < 0.6) {
      const root = at(d, 17 * side * k);
      g.lineStyle(2.4 * k, 0x4f8a3a);
      for (const lean of [-3, 3]) {
        const tip = at(d + lean * k, 10 * side * k);
        g.lineBetween(root.x, root.y, tip.x, tip.y);
      }
      continue;
    }
    const stone = at(d, (9 + random() * 4) * side * k);
    const r = (1.8 + random() * 1.8) * k;
    g.fillStyle(INK, 0.9).fillEllipse(stone.x, stone.y, r * 2 + 2.4 * k, r * 1.6 + 2.4 * k);
    g.fillStyle(road.stone).fillEllipse(stone.x, stone.y, r * 2, r * 1.6);
  }
}

export function drawRoad(g, points, world, k) {
  const road = ROADS[world];
  const stroke = (width, color, alpha = 1) => {
    g.fillStyle(color, alpha).lineStyle(width, color, alpha);
    points.forEach(([x, y], i) => {
      g.fillCircle(x, y, width / 2);
      if (i) g.lineBetween(...points[i - 1], x, y);
    });
  };
  stroke(42 * k, INK);
  stroke(36 * k, road.edge);
  stroke(29 * k, road.fill);
  stroke(12 * k, road.light, 0.5);

  const random = sequence(7);
  points.slice(1).forEach(([bx, by], i) => {
    const [ax, ay] = points[i];
    const length = Math.hypot(bx - ax, by - ay);
    if (!length) return;
    const ux = (bx - ax) / length;
    const uy = (by - ay) / length;
    // A point `along` the segment and `aside` from its middle.
    const at = (along, aside) => ({
      x: ax + ux * along - uy * aside,
      y: ay + uy * along + ux * aside,
    });
    const segment = { length, at };
    if (road.deco === 'planks' || road.deco === 'slabs') return across(g, road, segment, k, random);
    if (road.deco === 'ruts') {
      for (const side of [-7, 7]) {
        const from = at(0, side * k);
        const to = at(length, side * k);
        g.lineStyle(3 * k, 0x9fb3c8, 0.6).lineBetween(from.x, from.y, to.x, to.y);
      }
    }
    scattered(g, road, segment, k, random);
  });
}
