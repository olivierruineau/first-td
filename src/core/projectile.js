import { ELEMENTS } from '../data/rules.js';
import { burnEnemy, damageEnemy, slowEnemy } from './enemy.js';
import { distance, f32 } from './math.js';

export function createProjectile({ x, y, damage, element, power }, target) {
  return { x, y, target, damage, element, power };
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
      if (struck.has(enemy) || enemy.removed || distance(enemy, from) > range) continue;
      if (!next || distance(enemy, from) < distance(next, from)) next = enemy;
    }
    if (!next) break;
    struck.add(next);
    points.push({ x: next.x, y: next.y });
    damageEnemy(next, damage * damageRatio * power, onDeath);
    from = next;
  }
  if (points.length > 1) onEffect('chain', { points });
}

function impact(projectile, enemies, handlers) {
  const { target, damage, element, power } = projectile;
  damageEnemy(target, damage, handlers.onDeath);
  if (element === 'ice') {
    frost(projectile, enemies, handlers);
  } else if (element === 'fire') {
    const { burnRatio, duration } = ELEMENTS.fire;
    burnEnemy(target, damage * burnRatio * power, duration);
  } else if (element === 'electric') {
    lightning(projectile, enemies, handlers);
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
  const dx = f32(target.x - projectile.x);
  const dy = f32(target.y - projectile.y);
  projectile.x = f32(projectile.x + f32(f32(dx / length) * f32(step)));
  projectile.y = f32(projectile.y + f32(f32(dy / length) * f32(step)));
  return null;
}
