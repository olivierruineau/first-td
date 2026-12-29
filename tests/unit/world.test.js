import { describe, expect, it } from 'vitest';
import { FIXED_DT } from '../../src/config.js';
import { createWorld } from '../../src/core/world.js';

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
    expect(world.enemies[0].hp).toBe(7.5);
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

  it('lets the next wave be called only during the pause with an empty board', () => {
    const world = createWorld(level());
    expect(world.callNextWave()).toBe(true);
    expect(world.enemiesAlive).toBe(1);
    expect(world.callNextWave()).toBe(false);
  });

  it('keeps the range of each tower separate, unless reproducing Godot', () => {
    const ranges = (godotQuirks) => {
      // At 130 px from the path, only an evolved tower (144 px) can reach it.
      const world = createWorld(
        level({
          initialGold: 500,
          spots: [
            [200, 130],
            [200, 300],
          ],
        }),
        { godotQuirks },
      );
      world.build(0);
      world.evolve(0);
      world.evolve(0);
      world.build(1);
      run(world, 8);
      return world.lives;
    };
    expect(ranges(false)).toBe(3);
    expect(ranges(true)).toBe(2);
  });

  it('counts an enemy killed by two hits in one tick only once', () => {
    const play = (godotQuirks) => {
      const world = createWorld(
        level({
          spots: [
            [100, 50],
            [100, -50],
          ],
        }),
        { godotQuirks },
      );
      world.build(0);
      world.build(1);
      run(world, 8);
      return world.gold;
    };
    expect(play(false)).toBe(67);
    expect(play(true)).toBe(74);
  });
});
