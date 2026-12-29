import { PERMANENT_UPGRADE, TOWER } from '../data/rules.js';
import { distance, f32 } from './math.js';

export function createTower([x, y], level, upgradeLevel = 0) {
  return {
    x,
    y,
    damage: level.towerDamage * (1 + PERMANENT_UPGRADE.damageBonus * upgradeLevel),
    range: level.towerRange,
    fireRate: level.towerFireRate,
    level: 0,
    element: null,
    cooldown: 0,
    inRange: [],
  };
}

export const canEvolve = (tower) => tower.level < TOWER.maxLevel;

export function evolveTower(tower) {
  if (!canEvolve(tower)) return false;
  tower.level += 1;
  tower.damage *= TOWER.evolveDamage;
  tower.fireRate *= TOWER.evolveFireRate;
  tower.range *= TOWER.evolveRange;
  return true;
}

export function specializeTower(tower, element) {
  if (canEvolve(tower) || tower.element) return false;
  tower.element = element;
  tower.damage *= TOWER.elementDamage;
  return true;
}

/** Keeps enemies in the order they entered range, which decides ties between targets. */
export function updateInRange(tower, enemies, range = tower.range) {
  const reaches = (enemy) => distance(tower, enemy) <= f32(f32(range) + enemy.radius);
  tower.inRange = tower.inRange.filter((enemy) => !enemy.removed && reaches(enemy));
  for (const enemy of enemies) {
    if (reaches(enemy) && !tower.inRange.includes(enemy)) tower.inRange.push(enemy);
  }
}

/** Most advanced enemy; ice towers prefer the fastest one first. */
export function pickTarget(tower) {
  const speedOf = tower.element === 'ice' ? (e) => e.speed * e.slow : () => 0;
  let best = null;
  for (const enemy of tower.inRange) {
    if (
      !best ||
      speedOf(enemy) > speedOf(best) ||
      (speedOf(enemy) === speedOf(best) && enemy.progress > best.progress)
    ) {
      best = enemy;
    }
  }
  return best;
}
