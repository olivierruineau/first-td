import { ENEMY_RADIUS, ENEMY_SCALE } from '../data/rules.js';
import { f32 } from './math.js';

export function createEnemy(path, stats) {
  const { type = 'standard', hp, speed, gold, livesCost, diamonds = 0 } = stats;
  return {
    type,
    hp,
    maxHp: hp,
    speed,
    gold,
    livesCost,
    diamonds,
    radius: f32(ENEMY_RADIUS * ENEMY_SCALE[type]),
    progress: 0,
    ...path.sample(0),
    slow: 1,
    slowTime: 0,
    dps: 0,
    dotTime: 0,
    // Set as soon as the enemy dies or escapes; it stays hittable until the end of the tick.
    removed: false,
  };
}

/** Reports every lethal hit, even on an already dead enemy: the world decides what counts. */
export function damageEnemy(enemy, amount, onDeath) {
  enemy.hp -= amount;
  if (enemy.hp <= 0) {
    enemy.removed = true;
    onDeath(enemy);
  }
}

export function stepEnemy(enemy, path, dt, { onDeath, onEscape }) {
  if (enemy.slowTime > 0) {
    enemy.slowTime -= dt;
    if (enemy.slowTime <= 0) enemy.slow = 1;
  }
  if (enemy.dotTime > 0) {
    enemy.dotTime -= dt;
    damageEnemy(enemy, enemy.dps * dt, onDeath);
    if (enemy.hp <= 0) return;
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
