// Automated players used to check the balance of the levels.
import { distance } from '../../src/core/math.js';
import { createPath } from '../../src/core/path.js';
import { canEvolve } from '../../src/core/tower.js';
import { createWorld } from '../../src/core/world.js';
import { ELEMENTS } from '../../src/data/rules.js';

const MAX_FRAMES = 60 * 900;

/** Diamonds of one win of each earlier level, spent along the way, per level id. */
export const FIRST_CAMPAIGN = {
  1: { upgradeLevel: 0, elementLevels: {} },
  2: { upgradeLevel: 0, elementLevels: {} },
  3: { upgradeLevel: 1, elementLevels: {} },
  4: { upgradeLevel: 1, elementLevels: {} },
  5: { upgradeLevel: 1, elementLevels: { ice: 1 } },
  6: { upgradeLevel: 2, elementLevels: { ice: 1 } },
  7: { upgradeLevel: 3, rangeLevel: 0, elementLevels: { ice: 1 } },
  8: { upgradeLevel: 3, rangeLevel: 1, elementLevels: { ice: 1 } },
  9: { upgradeLevel: 3, rangeLevel: 1, elementLevels: { ice: 1, fire: 1 } },
  10: { upgradeLevel: 3, rangeLevel: 2, elementLevels: { ice: 1, fire: 1 } },
  11: { upgradeLevel: 4, rangeLevel: 2, elementLevels: { ice: 1, fire: 1, electric: 1 } },
  12: { upgradeLevel: 4, rangeLevel: 2, elementLevels: { ice: 1, fire: 1, electric: 1 } },
  13: {
    upgradeLevel: 4,
    rangeLevel: 2,
    rateLevel: 0,
    elementLevels: { ice: 1, fire: 1, electric: 1 },
  },
  14: {
    upgradeLevel: 4,
    rangeLevel: 2,
    rateLevel: 1,
    elementLevels: { ice: 1, fire: 1, electric: 1 },
  },
  15: {
    upgradeLevel: 4,
    rangeLevel: 3,
    rateLevel: 1,
    elementLevels: { ice: 1, fire: 1, electric: 1 },
  },
  16: {
    upgradeLevel: 4,
    rangeLevel: 3,
    rateLevel: 1,
    elementLevels: { ice: 1, fire: 1, electric: 1 },
  },
  17: {
    upgradeLevel: 4,
    rangeLevel: 3,
    rateLevel: 2,
    elementLevels: { ice: 1, fire: 1, electric: 1 },
  },
  18: {
    upgradeLevel: 4,
    rangeLevel: 3,
    rateLevel: 2,
    elementLevels: { ice: 1, fire: 1, electric: 1 },
  },
  19: {
    upgradeLevel: 5,
    rangeLevel: 3,
    rateLevel: 2,
    purseLevel: 0,
    elementLevels: { ice: 1, fire: 1, electric: 1 },
  },
  20: {
    upgradeLevel: 5,
    rangeLevel: 3,
    rateLevel: 2,
    purseLevel: 1,
    elementLevels: { ice: 1, fire: 1, electric: 1 },
  },
  21: {
    upgradeLevel: 5,
    rangeLevel: 3,
    rateLevel: 2,
    purseLevel: 1,
    elementLevels: { ice: 1, fire: 1, electric: 1 },
  },
  22: {
    upgradeLevel: 5,
    rangeLevel: 3,
    rateLevel: 2,
    purseLevel: 1,
    elementLevels: { ice: 1, fire: 1, electric: 1 },
  },
  23: {
    upgradeLevel: 5,
    rangeLevel: 3,
    rateLevel: 2,
    purseLevel: 2,
    elementLevels: { ice: 1, fire: 1, electric: 1 },
  },
  24: {
    upgradeLevel: 5,
    rangeLevel: 3,
    rateLevel: 2,
    purseLevel: 2,
    elementLevels: { ice: 1, fire: 1, electric: 1 },
  },
  25: {
    upgradeLevel: 5,
    rangeLevel: 3,
    rateLevel: 2,
    purseLevel: 2,
    heartLevel: 0,
    elementLevels: { ice: 1, fire: 1, electric: 1 },
  },
  26: {
    upgradeLevel: 5,
    rangeLevel: 3,
    rateLevel: 3,
    purseLevel: 2,
    heartLevel: 1,
    elementLevels: { ice: 1, fire: 1, electric: 1 },
  },
  27: {
    upgradeLevel: 5,
    rangeLevel: 3,
    rateLevel: 3,
    purseLevel: 2,
    heartLevel: 1,
    elementLevels: { ice: 1, fire: 1, electric: 1 },
  },
  28: {
    upgradeLevel: 5,
    rangeLevel: 3,
    rateLevel: 3,
    purseLevel: 2,
    heartLevel: 1,
    elementLevels: { ice: 1, fire: 1, electric: 1 },
  },
  29: {
    upgradeLevel: 5,
    rangeLevel: 3,
    rateLevel: 3,
    purseLevel: 3,
    heartLevel: 2,
    elementLevels: { ice: 1, fire: 1, electric: 1 },
  },
  30: {
    upgradeLevel: 5,
    rangeLevel: 3,
    rateLevel: 3,
    purseLevel: 3,
    heartLevel: 2,
    elementLevels: { ice: 1, fire: 1, electric: 1 },
  },
};

/** The diamond upgrades a child is expected to have bought: not the elements. */
export const childUpgrades = (level) => {
  const upgrades = { ...FIRST_CAMPAIGN[level.id] };
  delete upgrades.elementLevels;
  return upgrades;
};

const byCoverage = (level) => {
  const path = createPath(level.path);
  const coverage = level.spots.map(([x, y]) => {
    let total = 0;
    for (let d = 0; d < path.length; d += 4) {
      if (distance(path.sample(d), { x, y }) <= level.towerRange) total += 4;
    }
    return total;
  });
  return coverage.map((_, i) => i).sort((a, b) => coverage[b] - coverage[a] || a - b);
};

const inOrder = (level) => level.spots.map((_, i) => i);

/**
 * `child` players act every 3 seconds and pick spots without thinking about coverage;
 * `expert` players act at once on the best spots.
 */
export const PLAYERS = {
  childFromStart: { delay: 3, spots: inOrder },
  childFromEnd: { delay: 3, spots: (level) => inOrder(level).reverse() },
  childScattered: {
    delay: 3,
    spots: (level) => inOrder(level).sort((a, b) => (a % 2) - (b % 2) || a - b),
  },
  expert: { delay: 0, spots: byCoverage, towersBeforeUpgrading: 99 },
  expertUpgrader: { delay: 0, spots: byCoverage, towersBeforeUpgrading: 3 },
};
export const CHILDREN = ['childFromStart', 'childFromEnd', 'childScattered'];
export const EXPERTS = ['expert', 'expertUpgrader'];

function act(world, spots, elements, towersBeforeUpgrading = 99, maxElements = Infinity) {
  const built = spots.filter((s) => world.towers[s]);
  const free = spots.find((s) => !world.towers[s]);
  const next = built.find((s) => canEvolve(world.towers[s]));
  const mayBuild =
    free !== undefined && (built.length < towersBeforeUpgrading || next === undefined);
  // Once enough towers stand, an element is bought as soon as it can be paid for.
  const settled = free === undefined || built.length >= towersBeforeUpgrading;
  const specialized = built.filter((s) => world.towers[s].element).length;
  const bought =
    settled &&
    specialized < maxElements &&
    built.some((s, k) => world.specialize(s, elements[k % elements.length]));
  if (bought) return;
  if (mayBuild) world.build(free);
  else if (next !== undefined) world.evolve(next);
}

/** Plays a level to its end; `hpScale` makes every enemy tougher or weaker. */
export function playLevel(level, difficulty, player, options = {}) {
  const offered = Object.keys(ELEMENTS).filter((id) => ELEMENTS[id].introLevel <= level.id);
  // `choice` restricts which of the offered elements the player picks.
  // In the order of the choice: the first towers get the first powers.
  const elements = options.choice ? options.choice.filter((id) => offered.includes(id)) : offered;
  const world = createWorld(level, { ...options, difficulty, unlockedElements: offered });
  const { delay, spots, towersBeforeUpgrading } = PLAYERS[player];
  const order = spots(level);
  const period = Math.max(1, delay * 60);
  let bossEscaped = false;
  // Everything a player can do depends on the gold: with the same amount as last time, after doing
  // nothing, there is still nothing to do.
  let idleGold = null;
  for (let frame = 0; !world.ended && frame < MAX_FRAMES; frame++) {
    if (!options.idle && frame % period === 0 && world.gold !== idleGold) {
      const before = world.gold;
      act(world, order, elements, towersBeforeUpgrading, options.maxElements);
      idleGold = world.gold === before ? before : null;
    }
    world.step();
    if (world.events.length) {
      bossEscaped ||= world.takeEvents().some((e) => e.type === 'leak' && e.enemy.final);
    }
  }
  return {
    win: world.victory,
    lives: Math.max(world.lives, 0),
    wave: world.waveIndex + 1,
    bossEscaped,
    maxLives: world.maxLives,
  };
}

/** The largest enemy health multiplier every one of `players` still beats. */
export function margin(level, players, options = {}, difficulty = 'medium') {
  // One loss settles it: whoever lost last plays first.
  const order = [...players];
  const beats = (hpScale) => {
    const loser = order.findIndex(
      (p) => !playLevel(level, difficulty, p, { ...options, hpScale }).win,
    );
    if (loser > 0) order.unshift(...order.splice(loser, 1));
    return loser < 0;
  };
  let low = 0.1;
  let high = 6;
  for (let i = 0; i < 9; i++) {
    const middle = (low + high) / 2;
    if (beats(middle)) low = middle;
    else high = middle;
  }
  return low;
}
