import { ELEMENTS } from '../data/rules.js';
import { burnEnemy, damageEnemy, slowEnemy } from './enemy.js';
import { distance } from './math.js';

/** `boost` is what a magic neighbour adds. */
export function createProjectile(tower, target, boost = 1) {
  const { x, y, level, damage, element, power } = tower;
  // What it looks like: the crossbow shoots bolts, the cannons balls, elements their own.
  const kind = element ?? (level === 0 ? 'bolt' : 'ball');
  return { x, y, target, damage: damage * boost, element, power, kind, tower };
}

function frost({ target, power }, enemies, { onEffect }) {
  const { radius, multiplier, duration } = ELEMENTS.ice;
  for (const enemy of enemies) {
    if (distance(enemy, target) <= radius) slowEnemy(enemy, multiplier, duration * power);
  }
  onEffect('frost', { x: target.x, y: target.y, radius });
}

/** Jumps from the target to the nearest enemy not yet struck, a few times. */
function lightning({ target, damage, power }, enemies, { onDeath, onEffect }) {
  const { jumps, range, damageRatio } = ELEMENTS.electric;
  const struck = new Set([target]);
  const points = [{ x: target.x, y: target.y }];
  let from = target;
  for (let jump = 0; jump < jumps; jump++) {
    let next = null;
    for (const enemy of enemies) {
      if (struck.has(enemy) || enemy.removed || enemy.hidden) continue;
      if (distance(enemy, from) > range) continue;
      if (!next || distance(enemy, from) < distance(next, from)) next = enemy;
    }
    if (!next) break;
    struck.add(next);
    points.push({ x: next.x, y: next.y });
    damageEnemy(next, damage * damageRatio * power, onDeath, { element: 'electric' });
    from = next;
  }
  if (points.length > 1) onEffect('chain', { points });
}

/** Everything close to the target takes part of the blow. */
function blast({ target, damage, power }, enemies, { onDeath, onEffect }) {
  const { radius, damageRatio } = ELEMENTS.bomb;
  const reach = radius * power;
  for (const enemy of enemies) {
    if (enemy !== target && distance(enemy, target) <= reach) {
      damageEnemy(enemy, damage * damageRatio, onDeath);
    }
  }
  onEffect('blast', { x: target.x, y: target.y, radius: reach });
}

/** Sends the target back down the road, when the gate has recharged. Final bosses stay put. */
function teleport({ target, tower, power }, { onEffect }) {
  if (tower.recharge > 0 || target.final || target.removed || target.hidden) return;
  const { distance: reach, cooldown } = ELEMENTS.teleport;
  // Bosses are heavy: half the way.
  const back = reach * power * (target.type === 'boss' ? 0.5 : 1);
  const from = { x: target.x, y: target.y };
  target.progress = Math.max(0, target.progress - back);
  Object.assign(target, target.route.sample(target.progress));
  tower.recharge = cooldown;
  onEffect('warp', { from, to: { x: target.x, y: target.y } });
}

function impact(projectile, enemies, handlers) {
  const { target, damage, element, power } = projectile;
  const pierce = ELEMENTS[element]?.pierce ?? false;
  damageEnemy(target, damage, handlers.onDeath, { element, pierce });
  if (element === 'ice') {
    frost(projectile, enemies, handlers);
  } else if (element === 'fire') {
    const { burnRatio, duration } = ELEMENTS.fire;
    burnEnemy(target, damage * burnRatio * power, duration);
  } else if (element === 'electric') {
    lightning(projectile, enemies, handlers);
  } else if (element === 'bomb') {
    blast(projectile, enemies, handlers);
  } else if (element === 'teleport') {
    teleport(projectile, handlers);
  }
}

/** Returns 'hit' or 'lost' once the projectile is spent, null while it flies. */
export function stepProjectile(projectile, speed, dt, enemies, handlers) {
  const { target } = projectile;
  if (target.gone) return 'lost';
  const length = distance(target, projectile);
  const step = speed * dt;
  if (length <= step) {
    impact(projectile, enemies, handlers);
    return 'hit';
  }
  projectile.x += ((target.x - projectile.x) / length) * step;
  projectile.y += ((target.y - projectile.y) / length) * step;
  return null;
}
