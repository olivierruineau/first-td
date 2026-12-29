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

  it('gives every level a stop on its world map, on screen and clear of the buttons', () => {
    for (const world of levels.worlds) {
      expect(world.mapNodes).toHaveLength(levels.levels.filter((l) => l.world === world.id).length);
      for (const [x, y] of [...world.mapNodes, world.mapBoss]) {
        expect(x).toBeGreaterThan(60);
        expect(x).toBeLessThan(1220);
        expect(y).toBeGreaterThan(130);
        expect(y).toBeLessThan(520);
      }
    }
  });
});
