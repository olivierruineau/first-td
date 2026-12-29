import { ARMOR, ELEMENTS, ENEMY_RADIUS, ENEMY_SCALE } from '../data/rules.js';

export function createEnemy(path, stats) {
  const { type = 'standard', hp, speed, gold, livesCost, final = false } = stats;
  return {
    type,
    final,
    hp,
    maxHp: hp,
    speed,
    gold,
    livesCost,
    radius: ENEMY_RADIUS * ENEMY_SCALE[type],
    progress: 0,
    ...path.sample(0),
    slow: 1,
    slowTime: 0,
    dps: 0,
    dotTime: 0,
    // Set as soon as the enemy dies or escapes; it leaves the lists at the end of the tick.
    removed: false,
  };
}

/** `pierce` is for burns, which armour does not stop. */
export function damageEnemy(enemy, amount, onDeath, { pierce = false } = {}) {
  if (enemy.removed) return;
  // A frozen enemy is brittle: everything hurts it more, whichever tower hits.
  const brittle = enemy.slowTime > 0 ? 1 + ELEMENTS.ice.vulnerability : 1;
  const armor = pierce ? 1 : (ARMOR[enemy.type] ?? 1);
  enemy.hp -= amount * brittle * armor;
  if (enemy.hp <= 0) {
    enemy.removed = true;
    onDeath(enemy);
  }
}

export function slowEnemy(enemy, multiplier, duration) {
  enemy.slow = multiplier;
  enemy.slowTime = Math.max(enemy.slowTime, duration);
}

/** Burns do not add up: the strongest one wins and each hit restarts it. */
export function burnEnemy(enemy, dps, duration) {
  enemy.dps = enemy.dotTime > 0 ? Math.max(enemy.dps, dps) : dps;
  enemy.dotTime = duration;
}

export function stepEnemy(enemy, path, dt, { onDeath, onEscape }) {
  if (enemy.slowTime > 0) {
    enemy.slowTime -= dt;
    if (enemy.slowTime <= 0) enemy.slow = 1;
  }
  if (enemy.dotTime > 0) {
    enemy.dotTime -= dt;
    damageEnemy(enemy, enemy.dps * dt, onDeath, { pierce: true });
    if (enemy.removed) return;
    if (enemy.dotTime <= 0) enemy.dps = 0;
  }
  enemy.progress += enemy.speed * enemy.slow * dt;
  if (enemy.progress >= path.length) {
    enemy.removed = true;
    onEscape(enemy);
    return;
  }
  Object.assign(enemy, path.sample(enemy.progress));
}
