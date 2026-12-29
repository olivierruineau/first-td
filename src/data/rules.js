// Balance constants, identical to godot-final. Level-specific values are in levels.json.
export const DIFFICULTY_HP = { simple: 0.75, medium: 1, hard: 1.5 };

export const ENEMY_RADIUS = 8;
export const ENEMY_SCALE = { standard: 1, fast: 0.8, boss: 1.8 };

export const TOWER = {
  maxLevel: 2,
  evolveDamage: 1.5,
  evolveRange: 1.2,
  evolveFireRate: 1.3,
  elementDamage: 0.85,
};

// Share of the gold spent on a tower given back when selling it.
export const SELL_REFUND = 0.7;

export const ELEMENTS = {
  ice: { multiplier: 0.5, duration: 1.5 },
  fire: { dps: 4, duration: 3 },
  electric: { radius: 70, splashRatio: 0.5 },
};

export const PERMANENT_UPGRADE = { damageBonus: 0.15, maxLevel: 5, baseCost: 15 };
export const ELEMENT_UNLOCK_COST = 40;
