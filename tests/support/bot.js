// Same strategy as tools/parity/godot_bot.gd: keep both in step.
import { distance } from '../../src/core/math.js';
import { createWorld } from '../../src/core/world.js';
import { canEvolve } from '../../src/core/tower.js';

const MAX_FRAMES = 60 * 900;

/** Spots sorted by the length of path they cover, best first. */
function rankSpots(world) {
  const { path, level } = world;
  const coverage = level.spots.map(([x, y]) => {
    let total = 0;
    for (let d = 0; d < path.length; d += 4) {
      const point = path.sample(d);
      // Half a pixel of margin: some samples sit exactly on the range limit.
      if (distance(point, { x, y }) <= level.towerRange + 0.5) total += 4;
    }
    return total;
  });
  return coverage.map((_, i) => i).sort((a, b) => coverage[b] - coverage[a] || a - b);
}

function act(world, spots, { maxTowers = 99, evolve = true, elements = [] }) {
  const built = spots.filter((s) => world.towers[s]);
  const free = spots.filter((s) => !world.towers[s]);
  const wantsBuild = free.length > 0 && built.length < maxTowers;
  if (wantsBuild && world.gold >= world.level.towerCost) return void world.build(free[0]);
  if (wantsBuild || !evolve) return;
  if (elements.length) {
    built.forEach((s, i) => world.specialize(s, elements[i % elements.length]));
  }
  const next = built.find((s) => canEvolve(world.towers[s]));
  if (next !== undefined) world.evolve(next);
}

export function playLevel(level, difficulty, strategy = {}, options = {}) {
  const world = createWorld(level, {
    difficulty,
    upgradeLevel: strategy.upgrade ?? 0,
    unlockedElements: strategy.elements ?? [],
    ...options,
  });
  const spots = rankSpots(world);
  const result = { kills: 0, leaks: 0, diamonds: 0, waves: [] };
  let frame = 0;
  let firstSpawn = null;
  let wave = -1;

  const collect = () => {
    for (const event of world.takeEvents()) {
      if (event.type === 'spawn') firstSpawn ??= frame;
      if (event.type === 'kill') result.kills++;
      if (event.type === 'leak') result.leaks++;
      if (event.type === 'diamonds') result.diamonds += event.amount;
    }
  };

  for (; !world.ended && frame < MAX_FRAMES; frame++) {
    act(world, spots, strategy);
    if (world.enemiesAlive === 0 && strategy.skip) world.callNextWave();
    world.step();
    collect();
    if (world.waveIndex !== wave) {
      wave = world.waveIndex;
      result.waves.push([firstSpawn === null ? 0 : frame - firstSpawn, world.gold, world.lives]);
    }
  }

  const towers = world.towers.filter(Boolean);
  return {
    ...result,
    win: world.lives > 0,
    lives: world.lives,
    gold: world.gold,
    wave: world.waveIndex + 1,
    towers: towers.length,
    maxed: towers.filter((t) => !canEvolve(t)).length,
    duration: frame - firstSpawn,
  };
}
