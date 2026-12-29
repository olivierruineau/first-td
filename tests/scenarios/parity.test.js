import { describe, expect, it } from 'vitest';
import levels from '../../src/data/levels.json' with { type: 'json' };
import { createPath } from '../../src/core/path.js';
import godot from '../fixtures/godot-runs.json' with { type: 'json' };
import runs from '../../tools/parity/runs.json' with { type: 'json' };
import { playLevel } from '../support/bot.js';

describe('parity with godot-final', () => {
  for (const id of runs.levels) {
    for (const difficulty of runs.difficulties) {
      for (const [name, strategy] of Object.entries(runs.strategies)) {
        const key = `${id}/${difficulty}/${name}`;
        it(key, () => {
          const { pathLength, duration, ...expected } = godot[key];
          delete expected.doubleDeaths;
          const level = levels.levels[id - 1];
          expect(createPath(level.path).length).toBeCloseTo(pathLength, 0);
          const result = playLevel(level, difficulty, strategy, { godotQuirks: true });
          const { duration: frames, ...actual } = result;
          expect(actual).toEqual(expected);
          // One frame of slack: Godot's baked path is a hair shorter than the exact polyline.
          expect(Math.abs(frames - duration)).toBeLessThanOrEqual(1);
        });
      }
    }
  }
});
