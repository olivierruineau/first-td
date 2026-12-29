import { ELEMENTS } from '../data/rules.js';
import { damageEnemy } from './enemy.js';
import { distance, f32 } from './math.js';

export function createProjectile(tower, target) {
  return { x: tower.x, y: tower.y, target, damage: tower.damage, element: tower.element };
}

function impact({ target, damage, element }, enemies, onDeath) {
  damageEnemy(target, damage, onDeath);
  if (element === 'ice') {
    target.slow = ELEMENTS.ice.multiplier;
    target.slowTime = ELEMENTS.ice.duration;
  } else if (element === 'fire') {
    target.dps = ELEMENTS.fire.dps;
    target.dotTime = ELEMENTS.fire.duration;
  } else if (element === 'electric') {
    const { radius, splashRatio } = ELEMENTS.electric;
    for (const other of enemies) {
      if (other !== target && distance(other, target) <= radius) {
        damageEnemy(other, damage * splashRatio, onDeath);
      }
    }
  }
}

/** Returns true once the projectile is spent. */
export function stepProjectile(projectile, speed, dt, enemies, onDeath) {
  const { target } = projectile;
  if (target.gone) return true;
  const length = distance(target, projectile);
  const step = speed * dt;
  if (length <= step) {
    impact(projectile, enemies, onDeath);
    return true;
  }
  const dx = f32(target.x - projectile.x);
  const dy = f32(target.y - projectile.y);
  projectile.x = f32(projectile.x + f32(f32(dx / length) * f32(step)));
  projectile.y = f32(projectile.y + f32(f32(dy / length) * f32(step)));
  return false;
}
