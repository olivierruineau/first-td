// Automated players used to check the balance of the levels.
import { distance } from '../../src/core/math.js';
import { createPath } from '../../src/core/path.js';
import {
  buyDiamondUpgrade,
  buyElementUpgrade,
  buyUpgrade,
  createProfile,
  recordVictory,
} from '../../src/core/profile.js';
import { canEvolve } from '../../src/core/tower.js';
import { createWorld } from '../../src/core/world.js';
import { ELEMENTS } from '../../src/data/rules.js';
import levels from '../../src/data/levels.json' with { type: 'json' };

const MAX_FRAMES = 60 * 900;

// What a player buys first with their diamonds.
const SHOPPING = [
  (profile) => buyUpgrade(profile),
  ...['ice', 'bomb', 'electric', 'sniper'].map((id) => (profile) => buyElementUpgrade(profile, id)),
  (profile) => buyDiamondUpgrade(profile, 'range'),
  (profile) => buyDiamondUpgrade(profile, 'rate'),
  ...['fire', 'teleport', 'magic'].map((id) => (profile) => buyElementUpgrade(profile, id)),
  (profile) => buyDiamondUpgrade(profile, 'purse'),
  (profile) => buyDiamondUpgrade(profile, 'hearts'),
];

/**
 * What a good player owns on arriving at each level: every level before won with three stars, and
 * the diamonds spent as they come.
 */
function campaign() {
  const profile = createProfile();
  return Object.fromEntries(
    levels.levels.map((level) => {
      const owned = {
        upgradeLevel: profile.upgradeLevel,
        rangeLevel: profile.rangeLevel,
        rateLevel: profile.rateLevel,
        purseLevel: profile.purseLevel,
        heartLevel: profile.heartLevel,
        elementLevels: { ...profile.elementLevels },
      };
      recordVictory(profile, level, 'medium', 1, 1);
      while (SHOPPING.some((buy) => buy(profile)));
      return [level.id, owned];
    }),
  );
}
export const FIRST_CAMPAIGN = campaign();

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
 * Orders a thoughtful player might fill the spots in: by the road each covers once upgraded, packed
 * around the best one so that powers combine, and a few others that are the same at every run.
 */
export function spotOrders(level) {
  const path = createPath(level.path);
  const road = [];
  for (let d = 0; d < path.length; d += 6) road.push(path.sample(d));
  const all = inOrder(level);
  const covered = level.spots.map(([x, y]) =>
    road.map((point) => distance(point, { x, y }) <= level.towerRange * 1.4),
  );
  const count = (flags) => flags.filter(Boolean).length;
  const byReach = [...all].sort((a, b) => count(covered[b]) - count(covered[a]) || a - b);

  const packed = [byReach[0]];
  while (packed.length < all.length) {
    const shared = (i) =>
      count(covered[i].map((yes, k) => yes && packed.some((j) => covered[j][k])));
    const rest = all.filter((i) => !packed.includes(i));
    packed.push(rest.sort((a, b) => shared(b) - shared(a) || a - b)[0]);
  }

  let seed = level.id * 7919;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const shuffled = Array.from({ length: 8 }, () =>
    all
      .map((i) => [random() + byReach.indexOf(i) / all.length, i])
      .sort((a, b) => a[0] - b[0])
      .map(([, i]) => i),
  );
  return [byReach, packed, ...shuffled];
}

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
  const { delay, spots } = PLAYERS[player];
  const towersBeforeUpgrading =
    options.towersBeforeUpgrading ?? PLAYERS[player].towersBeforeUpgrading;
  const order = options.order ?? spots(level);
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
    // A player who never waits is paid for it.
    if (options.callEarly && world.waveIndex >= 0) world.callNextWave();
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
