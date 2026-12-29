import { describe, expect, it } from 'vitest';
import levels from '../../src/data/levels.json' with { type: 'json' };
import { distanceToSegment } from '../../src/view/decor.js';
import { growForest } from '../../src/view/forest.js';
import { frameLevel } from '../../src/view/layout.js';

describe.each(levels.levels)('forest of level $id', (level) => {
  const view = frameLevel(level);
  const { pieces } = growForest(level, view);
  const trees = pieces.filter((p) => p.name.startsWith('tree'));

  it('is dense, and the same at every play', () => {
    expect(trees.length).toBeGreaterThan(80);
    expect(growForest(level, view).pieces).toEqual(pieces);
  });

  it('leaves the road and the tower spots clear', () => {
    for (const { x, y } of pieces) {
      for (let i = 1; i < level.path.length; i++) {
        expect(distanceToSegment([x, y], level.path[i - 1], level.path[i])).toBeGreaterThanOrEqual(
          44,
        );
      }
      for (const [sx, sy] of level.spots) {
        expect(Math.hypot(x - sx, y - sy)).toBeGreaterThanOrEqual(52);
      }
    }
  });
});
