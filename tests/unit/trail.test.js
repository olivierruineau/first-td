import { describe, expect, it } from 'vitest';
import levels from '../../src/data/levels.json' with { type: 'json' };
import { trailLegs } from '../../src/view/trail.js';

describe('world map', () => {
  it('draws one leg of trail between each pair of stops, joined end to end', () => {
    expect(
      trailLegs([
        [0, 0],
        [60, 0],
        [120, 0],
      ]),
    ).toEqual(['M0 0 C10 0 40 0 60 0', 'M60 0 C80 0 110 0 120 0']);
  });

  it('places every level and the boss on screen, clear of the bottom buttons', () => {
    expect(levels.mapNodes).toHaveLength(levels.levels.length);
    for (const [x, y] of [...levels.mapNodes, levels.mapBoss]) {
      expect(x).toBeGreaterThan(60);
      expect(x).toBeLessThan(1220);
      expect(y).toBeGreaterThan(130);
      expect(y).toBeLessThan(520);
    }
  });
});
