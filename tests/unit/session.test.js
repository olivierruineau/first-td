import { describe, expect, it } from 'vitest';
import levels from '../../src/data/levels.json' with { type: 'json' };
import { createProfile } from '../../src/core/profile.js';
import { createSaves } from '../../src/game/saves.js';
import { createSession } from '../../src/game/session.js';
import { frameLevel, markerPoint } from '../../src/view/layout.js';

const frames = (session, count) => {
  for (let i = 0; i < count; i++) session.advance(1 / 60);
};

describe('session', () => {
  it('runs one step per frame, two at double speed, none when paused', () => {
    const session = createSession(levels.levels[0], createProfile());
    // The first wave starts after 5 s.
    frames(session, 295);
    expect(session.world.enemiesAlive).toBe(0);
    frames(session, 10);
    expect(session.world.enemiesAlive).toBe(1);

    const fast = createSession(levels.levels[0], createProfile());
    fast.speed = 2;
    frames(fast, 155);
    expect(fast.world.enemiesAlive).toBe(1);

    const paused = createSession(levels.levels[0], createProfile());
    paused.paused = true;
    frames(paused, 600);
    expect(paused.world.waveIndex).toBe(-1);
    expect(paused.world.enemiesAlive).toBe(0);
  });
});

describe('progress', () => {
  it('records stars and pays diamonds on victory', () => {
    const profile = createProfile();
    let saved = 0;
    const session = createSession(levels.levels[0], profile, () => saved++);
    session.world.lives = 1000;
    for (let i = 0; i < 60 * 200 && !session.world.ended; i++) {
      levels.levels[0].spots.forEach((_, spot) => {
        session.world.build(spot);
        session.world.evolve(spot);
      });
      session.advance(1 / 60);
    }
    // 20 for the two bosses of the level, 5 per star.
    expect(profile).toMatchObject({ diamonds: 35, completedLevels: [1] });
    expect(session.reward).toEqual({ stars: 3, diamonds: 35 });
    expect(saved).toBe(1);
  });

  it('keeps each slot separate and forgets a deleted one', () => {
    const entries = new Map();
    const saves = createSaves({
      getItem: (key) => entries.get(key) ?? null,
      setItem: (key, value) => entries.set(key, value),
      removeItem: (key) => entries.delete(key),
    });
    expect(saves.load(1)).toBeNull();
    saves.save(2, { ...createProfile('hard'), diamonds: 12 });
    expect(saves.load(2)).toMatchObject({ difficulty: 'hard', diamonds: 12 });
    expect(saves.load(1)).toBeNull();
    entries.set('first-td:slot:3', 'not json');
    expect(saves.load(3)).toBeNull();
    saves.remove(2);
    expect(saves.load(2)).toBeNull();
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

  it('keeps the cave and the house on screen', () => {
    for (const level of levels.levels) {
      const view = frameLevel(level);
      const size = Math.min(Math.max(view.width / 800, 1), 1.35);
      const { path } = level;
      for (const [end, next] of [
        [path[0], path[1]],
        [path.at(-1), path.at(-2)],
      ]) {
        const [x, y] = markerPoint(end, next, view, size);
        expect(x - 48 * size, `level ${level.id}`).toBeGreaterThanOrEqual(view.x);
        expect(x + 48 * size).toBeLessThanOrEqual(view.x + view.width);
        expect(y - 48 * size).toBeGreaterThanOrEqual(view.y);
      }
    }
  });
});
