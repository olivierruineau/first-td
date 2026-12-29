import { ARMOR, ELEMENTS, ENEMY_RADIUS, ENEMY_SCALE, MOLE, REGEN } from '../data/rules.js';

/** `route` is the path the enemy follows: the road, or a straight line for those that fly. */
export function createEnemy(route, stats) {
  const { type = 'standard', hp, speed, gold, livesCost, final = false } = stats;
  const { affinity = null } = stats;
  return {
    type,
    final,
    affinity,
    route,
    hp,
    maxHp: hp,
    speed,
    gold,
    livesCost,
    radius: ENEMY_RADIUS * ENEMY_SCALE[type],
    progress: 0,
    ...route.sample(0),
    slow: 1,
    slowTime: 0,
    dps: 0,
    dotTime: 0,
    // Set as soon as the enemy dies or escapes; it leaves the lists at the end of the tick.
    removed: false,
    // Time spent since it appeared, and whether it is out of sight underground.
    age: 0,
    hidden: false,
  };
}

/** How much of the ice gets to this enemy. */
const frostShare = (enemy) => 1 - (enemy.affinity?.resists?.ice ?? 0);

/** `pierce` is for burns, which armour does not stop; `element` for what deals the damage. */
export function damageEnemy(enemy, amount, onDeath, { pierce = false, element } = {}) {
  if (enemy.removed || enemy.hidden) return;
  // A frozen enemy is brittle: everything hurts it more, whichever tower hits.
  const brittle = enemy.slowTime > 0 ? 1 + ELEMENTS.ice.vulnerability * frostShare(enemy) : 1;
  const armor = pierce ? 1 : (ARMOR[enemy.type] ?? 1);
  const weak = 1 + (enemy.affinity?.weakness?.[element] ?? 0);
  // Resisting ice is about the slowing, handled above; other elements also lose some of their sting.
  const resisted = element && element !== 'ice' ? 1 - (enemy.affinity?.resists?.[element] ?? 0) : 1;
  enemy.hp -= amount * brittle * armor * weak * resisted;
  if (enemy.hp <= 0) {
    enemy.removed = true;
    onDeath(enemy);
  }
}

export function slowEnemy(enemy, multiplier, duration) {
  enemy.slow = 1 - (1 - multiplier) * frostShare(enemy);
  enemy.slowTime = Math.max(enemy.slowTime, duration);
}

/** Burns do not add up: the strongest one wins and each hit restarts it. */
export function burnEnemy(enemy, dps, duration) {
  enemy.dps = enemy.dotTime > 0 ? Math.max(enemy.dps, dps) : dps;
  enemy.dotTime = duration;
}

export function stepEnemy(enemy, dt, { onDeath, onEscape }) {
  if (enemy.type === 'mole') {
    enemy.age += dt;
    enemy.hidden = enemy.age % (MOLE.above + MOLE.below) >= MOLE.above;
  }
  if (enemy.slowTime > 0) {
    enemy.slowTime -= dt;
    if (enemy.slowTime <= 0) enemy.slow = 1;
  }
  if (enemy.type === 'regen' && enemy.dotTime <= 0) {
    enemy.hp = Math.min(enemy.maxHp, enemy.hp + enemy.maxHp * REGEN * dt);
  }
  if (enemy.dotTime > 0) {
    enemy.dotTime -= dt;
    damageEnemy(enemy, enemy.dps * dt, onDeath, { pierce: true, element: 'fire' });
    if (enemy.removed) return;
    if (enemy.dotTime <= 0) enemy.dps = 0;
  }
  enemy.progress += enemy.speed * enemy.slow * dt;
  if (enemy.progress >= enemy.route.length) {
    enemy.removed = true;
    onEscape(enemy);
    return;
  }
  Object.assign(enemy, enemy.route.sample(enemy.progress));
}
