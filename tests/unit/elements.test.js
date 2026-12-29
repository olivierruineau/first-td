import { describe, expect, it } from 'vitest';
import { createEnemy, damageEnemy, slowEnemy } from '../../src/core/enemy.js';
import { AFFINITIES } from '../../src/data/rules.js';
import { createPath } from '../../src/core/path.js';
import { createProjectile, stepProjectile } from '../../src/core/projectile.js';
import { createTower, evolveTower, magicBoost, specializeTower } from '../../src/core/tower.js';

const path = createPath([
  [0, 0],
  [1000, 0],
]);
const enemyAt = (x) => ({
  ...createEnemy(path, { hp: 100, speed: 80, gold: 1, livesCost: 1 }),
  x,
});

/** One shot of a fully evolved tower of this element at the first enemy. */
function strike(element, positions, power = 1) {
  const tower = createTower([0, 0], { towerDamage: 10, towerRange: 100, towerFireRate: 1 });
  evolveTower(tower);
  evolveTower(tower);
  specializeTower(tower, element, power);
  const enemies = positions.map(enemyAt);
  const effects = [];
  stepProjectile(createProjectile(tower, enemies[0]), 1e6, 1, enemies, {
    onDeath: () => {},
    onEffect: (type) => effects.push(type),
  });
  return { tower, enemies, effects };
}

describe('elements', () => {
  it('jumps with its bonus on wet creatures, and not to a mole underground', () => {
    const tower = createTower([0, 0], { towerDamage: 10, towerRange: 100, towerFireRate: 1 });
    evolveTower(tower);
    evolveTower(tower);
    specializeTower(tower, 'electric');
    const [target, hidden, wet] = [enemyAt(50), enemyAt(60), enemyAt(80)];
    hidden.hidden = true;
    wet.affinity = AFFINITIES.swamp.armored;
    stepProjectile(createProjectile(tower, target), 1e6, 1, [target, hidden, wet], {
      onDeath: () => {},
      onEffect: () => {},
    });
    expect(hidden.hp).toBe(100);
    expect(100 - wet.hp).toBeCloseTo((100 - target.hp) * 0.55 * 1.5);
  });

  it('looks like what fires it', () => {
    const tower = createTower([0, 0], { towerDamage: 10, towerRange: 100, towerFireRate: 1 });
    const kind = () => createProjectile(tower, enemyAt(50)).kind;
    expect(kind()).toBe('bolt');
    evolveTower(tower);
    expect(kind()).toBe('ball');
    evolveTower(tower);
    specializeTower(tower, 'ice');
    expect(kind()).toBe('ice');
  });

  it('keeps the full damage of the tower', () => {
    const { tower, enemies } = strike('ice', [500]);
    expect(tower.damage).toBe(22.5);
    expect(enemies[0].hp).toBe(77.5);
  });

  it('ice slows everything around the target', () => {
    const { enemies, effects } = strike('ice', [500, 580, 420, 700]);
    expect(enemies.map((e) => e.slow)).toEqual([0.5, 0.5, 0.5, 1]);
    expect(effects).toEqual(['frost']);
  });

  it('fire burns for a share of the tower damage', () => {
    const { enemies } = strike('fire', [500, 580]);
    expect(enemies[0].dps).toBeCloseTo(18);
    expect(enemies[1].dps).toBe(0);
  });

  it('electricity jumps to two neighbours, one after the other', () => {
    const { enemies, effects } = strike('electric', [500, 600, 700, 800]);
    expect(enemies.map((e) => e.hp)).toEqual([77.5, 87.625, 87.625, 100]);
    expect(effects).toEqual(['chain']);
  });

  it('gets stronger with its upgrades', () => {
    // Blows gain 20 % (40 % of the upgrade), and the burn follows them as well as its own bonus.
    expect(strike('fire', [500], 1.5).tower.damage).toBeCloseTo(22.5 * 1.2);
    expect(strike('fire', [500], 1.5).enemies[0].dps).toBeCloseTo(32.4);
    expect(strike('ice', [500], 1.5).enemies[0].slowTime).toBeCloseTo(3.75);
  });

  it('armour halves blows but not burns', () => {
    const tower = createTower([0, 0], { towerDamage: 10, towerRange: 100, towerFireRate: 1 });
    const armored = { ...enemyAt(500), type: 'armored' };
    damageEnemy(armored, tower.damage, () => {});
    expect(armored.hp).toBe(95);
    damageEnemy(armored, tower.damage, () => {}, { pierce: true });
    expect(armored.hp).toBe(85);
  });

  it('frost creatures shrug off half the ice and suffer more from fire', () => {
    const yeti = { ...enemyAt(500), affinity: AFFINITIES.mountain.boss };
    slowEnemy(yeti, 0.5, 2);
    expect(yeti.slow).toBe(0.75);
    damageEnemy(yeti, 10, () => {});
    expect(yeti.hp).toBeCloseTo(88);
    yeti.slowTime = 0;
    damageEnemy(yeti, 10, () => {}, { element: 'fire' });
    expect(yeti.hp).toBeCloseTo(73);
  });

  it('wet creatures shrug off fire and fear lightning', () => {
    const toad = { ...enemyAt(500), affinity: AFFINITIES.swamp.boss };
    damageEnemy(toad, 10, () => {}, { element: 'fire' });
    expect(toad.hp).toBeCloseTo(95);
    damageEnemy(toad, 10, () => {}, { element: 'electric' });
    expect(toad.hp).toBeCloseTo(80);
  });

  it('a teleporter sends its target back, then has to recharge', () => {
    const { tower, enemies } = strike('teleport', [500]);
    expect(tower.recharge).toBe(2);
    expect(enemies[0].progress).toBe(0);
  });

  it('magic strengthens its neighbours, not itself', () => {
    const tower = createTower([0, 0], { towerDamage: 10, towerRange: 100, towerFireRate: 1 });
    const magic = {
      ...createTower([100, 0], { towerDamage: 10, towerRange: 100, towerFireRate: 1 }),
      element: 'magic',
    };
    expect(magicBoost(tower, [tower, magic])).toBeCloseTo(1.5);
    expect(magicBoost(magic, [tower, magic])).toBe(1);
  });
});
