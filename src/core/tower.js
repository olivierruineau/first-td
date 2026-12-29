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
    power: 1,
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

export function specializeTower(tower, element, power = 1) {
  if (canEvolve(tower) || tower.element) return false;
  tower.element = element;
  tower.power = power;
  return true;
}

/** Keeps enemies in the order they entered range, which decides ties between targets. */
export function updateInRange(tower, enemies) {
  const reaches = (enemy) => distance(tower, enemy) <= f32(f32(tower.range) + enemy.radius);
  tower.inRange = tower.inRange.filter((enemy) => !enemy.removed && reaches(enemy));
  for (const enemy of enemies) {
    if (reaches(enemy) && !tower.inRange.includes(enemy)) tower.inRange.push(enemy);
  }
}

/** The enemy closest to the end of the path. */
export function pickTarget(tower) {
  let best = null;
  for (const enemy of tower.inRange) {
    if (!best || enemy.progress > best.progress) best = enemy;
  }
  return best;
}
