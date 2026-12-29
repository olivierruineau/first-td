import { describe, expect, it } from 'vitest';
import levels from '../../src/data/levels.json' with { type: 'json' };
import { createSession } from '../../src/game/session.js';
import { frameLevel } from '../../src/view/layout.js';
import { scatterDecor } from '../../src/view/decor.js';

const frames = (session, count) => {
  for (let i = 0; i < count; i++) session.advance(1 / 60);
};

describe('session', () => {
  it('runs one step per frame, two at double speed, none when paused', () => {
    const session = createSession(levels.levels[0], 'medium');
    // The first wave starts after 5 s.
    frames(session, 295);
    expect(session.world.enemiesAlive).toBe(0);
    frames(session, 10);
    expect(session.world.enemiesAlive).toBe(1);

    const fast = createSession(levels.levels[0], 'medium');
    fast.speed = 2;
    frames(fast, 155);
    expect(fast.world.enemiesAlive).toBe(1);

    const paused = createSession(levels.levels[0], 'medium');
    paused.paused = true;
    frames(paused, 600);
    expect(paused.world.waveIndex).toBe(0);
    expect(paused.world.enemiesAlive).toBe(0);
  });
});

describe('level framing', () => {
  it('shows every path point and spot of every level in 16:9', () => {
    for (const level of levels.levels) {
      const view = frameLevel(level);
      expect(view.width / view.height).toBeCloseTo(16 / 9);
      for (const [x, y] of [...level.path, ...level.spots]) {
        expect(x).toBeGreaterThan(view.x);
        expect(x).toBeLessThan(view.x + view.width);
        expect(y).toBeGreaterThan(view.y);
        expect(y).toBeLessThan(view.y + view.height);
      }
    }
  });

  it('places the same scenery at every play, away from the spots', () => {
    const level = levels.levels[0];
    const view = frameLevel(level);
    const decor = scatterDecor(level, view);
    expect(decor).toEqual(scatterDecor(level, view));
    expect(decor.length).toBeGreaterThan(5);
    for (const d of decor) {
      for (const [x, y] of level.spots) expect(Math.hypot(d.x - x, d.y - y)).toBeGreaterThan(50);
    }
  });
});
