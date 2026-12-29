// Balance constants. Level-specific values are in levels.json.
// Enemy health. Set high on purpose: a real child did better than the bots of the balance test.
export const DIFFICULTY_HP = { simple: 0.95, medium: 1.3, hard: 1.65 };

export const ENEMY_RADIUS = 8;
export const ENEMY_SCALE = {
  standard: 1,
  fast: 0.8,
  armored: 1.15,
  swarm: 0.6,
  eagle: 1,
  mole: 0.9,
  regen: 1.1,
  split: 1.3,
  splitlet: 0.7,
  boss: 1.8,
};
// Share of a blow that gets through armour. Burns ignore it.
export const ARMOR = { armored: 0.5 };

export const TOWER = {
  maxLevel: 2,
  evolveDamage: 1.5,
  evolveRange: 1.2,
  evolveFireRate: 1.3,
};

// Some creatures of a world are made of its element: they shrug off a share of it (`resists`) and
// take extra damage from its opposite (`weakness`). Set monster by monster; the others are normal.
// `mark` is the sign drawn above them.
const FROST = { mark: 'snow', resists: { ice: 0.5 }, weakness: { fire: 0.5 } };
const WET = { mark: 'drop', resists: { fire: 0.5 }, weakness: { electric: 0.5 } };
const BURNING = { mark: 'flame', resists: { fire: 0.5 }, weakness: { ice: 0.5 } };
export const AFFINITIES = {
  mountain: { armored: FROST, boss: FROST },
  swamp: { armored: WET, boss: WET },
  volcano: { armored: BURNING, boss: BURNING },
};

// Diamonds: each world reached adds an upgrade to the market. `field` is where the profile keeps it.
export const DIAMOND_UPGRADES = {
  range: { field: 'rangeLevel', fromLevel: 7, bonus: 0.08, maxLevel: 3, baseCost: 30 },
  rate: { field: 'rateLevel', fromLevel: 13, bonus: 0.06, maxLevel: 3, baseCost: 30 },
  purse: { field: 'purseLevel', fromLevel: 19, bonus: 25, maxLevel: 3, baseCost: 30 },
  hearts: { field: 'heartLevel', fromLevel: 25, bonus: 3, maxLevel: 3, baseCost: 30 },
};

// Gold for each second of pause skipped by calling the next wave. The first wave pays nothing.
export const EARLY_CALL_GOLD = 0.5;

// Share of the gold spent on a tower given back when selling it.
export const SELL_REFUND = 0.7;

/**
 * A specialisation is offered once its `introLevel` is reached; giving it to a tower costs `cost`
 * gold. Ice slows everything around the target, fire burns it for a share of the tower's damage each
 * second, electricity jumps from enemy to enemy, the sniper reaches far and hits hard but slowly at
 * the toughest enemy, bombs hurt everything near the target, the teleporter sends an enemy back down
 * the road now and then, and magic strengthens the towers around it.
 */
export const ELEMENTS = {
  ice: { introLevel: 3, cost: 40, radius: 90, multiplier: 0.5, duration: 2.5, vulnerability: 0.4 },
  fire: { introLevel: 4, cost: 55, burnRatio: 0.8, duration: 3 },
  electric: { introLevel: 5, cost: 60, jumps: 2, range: 130, damageRatio: 0.55 },
  sniper: {
    introLevel: 13,
    cost: 70,
    rangeMultiplier: 1.6,
    damageMultiplier: 5,
    fireRateMultiplier: 0.5,
    pierce: true,
  },
  // Wide enough to reach the neighbours of a wave, which walk about 100 apart.
  bomb: { introLevel: 15, cost: 75, radius: 120, damageRatio: 1 },
  teleport: { introLevel: 19, cost: 80, distance: 180, cooldown: 2, damageMultiplier: 1.8 },
  magic: { introLevel: 21, cost: 70, radius: 170, boost: 0.5, damageMultiplier: 1.7 },
};

// A magma blob splits into two smaller ones: share of its health each gets, and how much faster.
export const SPLIT = { health: 0.35, speed: 1.15, spread: 14 };

// Share of its health a troll gets back each second, unless it is burning.
export const REGEN = 0.06;

// A mole walks above ground, then digs: hidden, it cannot be hit.
export const MOLE = { above: 3, below: 1.4 };

// A victory is rated by the share of lives left. Stars are kept per level and difficulty.
export const STAR_THRESHOLDS = [0.9, 0.5];
export const STAR_DIAMONDS = 5;

// Diamonds: each element upgrade makes its effect this much stronger.
// Elements that do not multiply the damage still gain `damageShare` of the bonus on their blows.
export const ELEMENT_UPGRADE = { bonus: 0.25, damageShare: 0.4, maxLevel: 3, baseCost: 20 };
export const PERMANENT_UPGRADE = { damageBonus: 0.15, maxLevel: 5, baseCost: 15 };
