import { describe, expect, it } from 'vitest';
import { FIXED_DT } from '../../src/config.js';
import { createWorld } from '../../src/core/world.js';
import { DIFFICULTY_HP } from '../../src/data/rules.js';

const level = (overrides = {}) => ({
  id: 1,
  initialLives: 3,
  initialGold: 100,
  towerCost: 20,
  towerEvolveCost: 30,
  towerEvolveCost2: 55,
  towerDamage: 5,
  towerRange: 100,
  towerFireRate: 1,
  projectileSpeed: 300,
  path: [
    [0, 0],
    [400, 0],
  ],
  spots: [
    [100, 50],
    [300, 50],
  ],
  waves: [{ count: 1, interval: 1, delay: 1, hp: 5, speed: 100, gold: 7, livesCost: 1 }],
  ...overrides,
});

const run = (world, seconds) => {
  for (let i = 0; i < seconds / FIXED_DT; i++) world.step();
};

describe('world', () => {
  it('takes lives when enemies escape, then wins if some remain', () => {
    const world = createWorld(level());
    run(world, 8);
    expect(world).toMatchObject({ lives: 2, ended: true, victory: true });
  });

  it('loses when no life is left', () => {
    const world = createWorld(level({ initialLives: 1 }));
    run(world, 8);
    expect(world).toMatchObject({ ended: true, victory: false });
  });

  it('pays gold for a kill', () => {
    const world = createWorld(level());
    expect(world.build(0)).toBe(true);
    run(world, 8);
    expect(world).toMatchObject({ gold: 87, lives: 3, victory: true });
  });

  it('scales enemy health with difficulty', () => {
    const world = createWorld(level(), { difficulty: 'hard' });
    run(world, 1.1);
    expect(world.enemies[0].hp).toBeCloseTo(5 * DIFFICULTY_HP.hard);
  });

  it('refuses what the player cannot afford or has not unlocked', () => {
    const world = createWorld(level({ initialGold: 105 }));
    expect(world.build(0)).toBe(true);
    expect(world.build(0)).toBe(false);
    expect(world.specialize(0, 'ice')).toBe(false);
    expect(world.evolve(0)).toBe(true);
    expect(world.evolve(0)).toBe(true);
    expect(world.evolve(0)).toBe(false);
    expect(world.build(1)).toBe(false);
  });

  it('gives back part of the gold when selling and frees the spot', () => {
    const world = createWorld(level());
    world.build(0);
    world.evolve(0);
    expect(world.sell(0)).toBe(true);
    expect(world.gold).toBe(85);
    expect(world.sell(0)).toBe(false);
    run(world, 8);
    expect(world.lives).toBe(2);
    expect(world.towers).toEqual([null, null]);
  });

  it('counts a wave only once it has left, so a number never comes twice', () => {
    const wave = { count: 1, interval: 1, delay: 3, hp: 5, speed: 100, gold: 7, livesCost: 1 };
    const world = createWorld(level({ waves: [wave, wave] }));
    expect(world.waveIndex).toBe(-1);
    run(world, 3.1);
    expect(world.waveIndex).toBe(0);
    // In the pause before the second wave, the counter still shows the first.
    run(world, 2);
    expect(world.upcomingWave()).toBe(world.waves[1]);
    expect(world.waveIndex).toBe(0);
    run(world, 2.1);
    expect(world.waveIndex).toBe(1);
  });

  it('charges gold for an element, and gives part of it back on selling', () => {
    const world = createWorld(level({ initialGold: 145 }), { unlockedElements: ['ice'] });
    world.build(0);
    world.evolve(0);
    world.evolve(0);
    expect(world.specialize(0, 'ice')).toBe(true);
    expect(world.gold).toBe(0);
    expect(world.sellValue(world.towers[0])).toBe(101);
    world.build(1);
    expect(world.towers[1]).toBeNull();
  });

  it('refuses an element that cannot be paid', () => {
    const world = createWorld(level({ initialGold: 144 }), { unlockedElements: ['ice'] });
    world.build(0);
    world.evolve(0);
    world.evolve(0);
    expect(world.specialize(0, 'ice')).toBe(false);
    expect(world.towers[0].element).toBeNull();
    expect(world.gold).toBe(39);
  });

  it('sends eagles straight to the exit instead of along the road', () => {
    const eagle = { count: 1, interval: 1, delay: 1, hp: 5, speed: 100, gold: 1, livesCost: 1 };
    const world = createWorld(
      level({
        path: [
          [0, 0],
          [0, 300],
          [400, 300],
          [400, 0],
        ],
        waves: [{ ...eagle, type: 'eagle' }],
      }),
    );
    run(world, 2);
    expect(world.enemies[0].y).toBe(0);
    run(world, 3.5);
    expect(world.lives).toBe(2);
  });

  it('splits a magma blob into two, which still have to be stopped', () => {
    const blob = { count: 1, interval: 1, delay: 1, hp: 5, speed: 50, gold: 1, livesCost: 1 };
    const world = createWorld(level({ waves: [{ ...blob, type: 'split' }] }));
    world.build(0);
    let children = 0;
    for (let i = 0; i < 60 * 12 && !world.ended; i++) {
      world.step();
      children = Math.max(children, world.enemies.filter((e) => e.type === 'splitlet').length);
    }
    expect(children).toBe(2);
    expect(world.ended).toBe(true);
    expect(world.victory).toBe(true);
  });

  it('adds lives with the hearts upgrade', () => {
    const world = createWorld(level(), { heartLevel: 2 });
    expect(world).toMatchObject({ lives: 9, maxLives: 9 });
  });

  it('lets the next wave be called only during the pause with an empty board', () => {
    const world = createWorld(level());
    expect(world.callNextWave()).toBe(true);
    expect(world.enemiesAlive).toBe(1);
    expect(world.callNextWave()).toBe(false);
  });

  it('pays for a wave called early, except the first one', () => {
    const wave = { count: 1, interval: 1, delay: 10, hp: 5, speed: 1000, gold: 7, livesCost: 1 };
    const world = createWorld(level({ waves: [wave, wave, wave] }));
    expect(world.earlyBonus()).toBe(0);
    world.callNextWave();
    expect(world.gold).toBe(100);
    // The enemy escapes, then 7.5 s of the pause are left.
    run(world, 3.5);
    expect(world.earlyBonus()).toBe(4);
    world.callNextWave();
    expect(world.gold).toBe(104);
    expect(world.takeEvents()).toContainEqual({ type: 'bonus', gold: 4 });
  });

  it('keeps the range of each tower separate', () => {
    // At 130 px from the path, only an evolved tower (144 px) can reach it.
    const world = createWorld(
      level({
        initialGold: 500,
        spots: [
          [200, 130],
          [200, 300],
        ],
      }),
    );
    world.build(0);
    world.evolve(0);
    world.evolve(0);
    world.build(1);
    run(world, 8);
    expect(world.lives).toBe(3);
  });

  it('counts an enemy killed by two hits in one tick only once', () => {
    const world = createWorld(
      level({
        spots: [
          [100, 50],
          [100, -50],
        ],
      }),
    );
    world.build(0);
    world.build(1);
    run(world, 8);
    expect(world.gold).toBe(67);
  });
});
