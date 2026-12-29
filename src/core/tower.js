import {
  DIAMOND_UPGRADES,
  ELEMENT_UPGRADE,
  ELEMENTS,
  PERMANENT_UPGRADE,
  TOWER,
} from '../data/rules.js';
import { distance } from './math.js';

export const baseRange = (level, rangeLevel = 0) =>
  level.towerRange * (1 + DIAMOND_UPGRADES.range.bonus * rangeLevel);

/** `upgrades` are the levels bought with diamonds. */
export function createTower([x, y], level, upgrades = {}) {
  const { upgradeLevel = 0, rangeLevel = 0, rateLevel = 0 } = upgrades;
  return {
    x,
    y,
    damage: level.towerDamage * (1 + PERMANENT_UPGRADE.damageBonus * upgradeLevel),
    range: baseRange(level, rangeLevel),
    fireRate: level.towerFireRate * (1 + DIAMOND_UPGRADES.rate.bonus * rateLevel),
    level: 0,
    element: null,
    power: 1,
    cooldown: 0,
    // Time before a teleporter can send an enemy back again.
    recharge: 0,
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
  const { rangeMultiplier = 1, damageMultiplier, fireRateMultiplier = 1 } = ELEMENTS[element];
  tower.element = element;
  tower.power = power;
  tower.range *= rangeMultiplier;
  tower.fireRate *= fireRateMultiplier;
  // Every upgrade bought with diamonds is felt on the blows themselves; those that hit harder gain
  // the full share.
  tower.damage *= damageMultiplier
    ? damageMultiplier * power
    : 1 + (power - 1) * ELEMENT_UPGRADE.damageShare;
  return true;
}

/** What a magic tower nearby adds to the shots of `tower`: the strongest one counts. */
export function magicBoost(tower, towers) {
  const { radius, boost } = ELEMENTS.magic;
  let best = 0;
  for (const other of towers) {
    if (other === tower || other.element !== 'magic' || distance(other, tower) > radius) continue;
    best = Math.max(best, boost * other.power);
  }
  return 1 + best;
}

/** Keeps enemies in the order they entered range, which decides ties between targets. */
export function updateInRange(tower, enemies) {
  const { inRange } = tower;
  // Trimmed in place: this runs for every tower at every tick.
  let kept = 0;
  for (const enemy of inRange) {
    if (!enemy.removed && reaches(tower, enemy)) inRange[kept++] = enemy;
  }
  inRange.length = kept;
  for (const enemy of enemies) {
    if (reaches(tower, enemy) && !inRange.includes(enemy)) inRange.push(enemy);
  }
}

const reaches = (tower, enemy) =>
  !enemy.hidden && distance(tower, enemy) <= tower.range + enemy.radius;

const remaining = (enemy) => enemy.route.length - enemy.progress;

/** The enemy closest to getting out; a sniper goes for the toughest one first. */
export function pickTarget(tower) {
  const toughness = tower.element === 'sniper' ? (enemy) => enemy.hp : () => 0;
  let best = null;
  for (const enemy of tower.inRange) {
    const harder = best && toughness(enemy) - toughness(best);
    if (!best || harder > 0 || (harder === 0 && remaining(enemy) < remaining(best))) best = enemy;
  }
  return best;
}
