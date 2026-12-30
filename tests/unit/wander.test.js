import { describe, expect, it } from 'vitest';
import SOLID from '../../src/data/scenery.json' with { type: 'json' };
import {
  createGround,
  createMarcher,
  createStroller,
  roadY,
  stepMarcher,
  stepStroller,
} from '../../src/view/wander.js';

// A repeatable stand-in for Math.random.
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

describe('monsters between the levels', () => {
  it('wander each their own way, never through a mountain, a wood or water', () => {
    for (const [world, obstacles] of Object.entries(SOLID)) {
      const ground = createGround(obstacles);
      expect(ground.roomy.length, world).toBeGreaterThan(80);
      const random = seeded(3);
      const strollers = [0, 1, 2, 3, 4].map((lane) => createStroller(random, ground, lane, 5));
      const visited = new Set();
      let inTheWay = 0;
      for (let i = 0; i < 60 * 240; i++) {
        strollers.forEach((stroller, k) => {
          stepStroller(stroller, 1 / 60, ground, random);
          if (!ground.open(stroller.x, stroller.y)) inTheWay++;
          visited.add(`${k}:${Math.round(stroller.x / 120)},${Math.round(stroller.y / 100)}`);
        });
      }
      expect(inTheWay, world).toBe(0);
      // They really move about.
      expect(visited.size, world).toBeGreaterThan(25);
    }
  });

  it('march along the title road and come round again', () => {
    expect(roadY(-60)).toBeCloseTo(620);
    expect(roadY(560)).toBeCloseTo(640);
    expect(roadY(1340)).toBeCloseTo(630);
    const marcher = createMarcher(seeded(5), 6, 7);
    for (let i = 0; i < 60 * 60; i++) {
      stepMarcher(marcher, 1 / 60);
      expect(marcher.x >= -90 && marcher.x <= 1370).toBe(true);
    }
  });
});
