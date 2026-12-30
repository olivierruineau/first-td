import { describe, expect, it } from 'vitest';
import {
  AREA,
  createMarcher,
  createStroller,
  roadY,
  stepMarcher,
  stepStroller,
} from '../../src/view/wander.js';

// A repeatable stand-in for Math.random.
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

describe('monsters between the levels', () => {
  it('wander about without leaving the picture, each their own way', () => {
    const random = seeded(3);
    const strollers = [0, 1, 2].map((lane) => createStroller(random, lane, 3));
    const visited = strollers.map(() => new Set());
    for (let i = 0; i < 60 * 300; i++) {
      strollers.forEach((stroller, k) => {
        stepStroller(stroller, 1 / 60, random);
        expect(stroller.x >= AREA.left && stroller.x <= AREA.right).toBe(true);
        expect(stroller.y >= AREA.top && stroller.y <= AREA.bottom).toBe(true);
        visited[k].add(`${Math.round(stroller.x / 200)},${Math.round(stroller.y / 150)}`);
      });
    }
    for (const places of visited) expect(places.size).toBeGreaterThan(6);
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
