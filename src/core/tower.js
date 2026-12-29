import { PERMANENT_UPGRADE, RANGE_UPGRADE, TOWER } from '../data/rules.js';
import { distance } from './math.js';

export const baseRange = (level, rangeLevel = 0) =>
  level.towerRange * (1 + RANGE_UPGRADE.bonus * rangeLevel);

export function createTower([x, y], level, upgradeLevel = 0, rangeLevel = 0) {
  return {
    x,
    y,
    damage: level.towerDamage * (1 + PERMANENT_UPGRADE.damageBonus * upgradeLevel),
    range: baseRange(level, rangeLevel),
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
  const reaches = (enemy) => distance(tower, enemy) <= tower.range + enemy.radius;
  tower.inRange = tower.inRange.filter((enemy) => !enemy.removed && reaches(enemy));
  for (const enemy of enemies) {
    if (reaches(enemy) && !tower.inRange.includes(enemy)) tower.inRange.push(enemy);
  }
}

const remaining = (enemy) => enemy.route.length - enemy.progress;

/** The enemy closest to getting out. */
export function pickTarget(tower) {
  let best = null;
  for (const enemy of tower.inRange) {
    if (!best || remaining(enemy) < remaining(best)) best = enemy;
  }
  return best;
}
