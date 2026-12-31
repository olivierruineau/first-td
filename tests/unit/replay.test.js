import { describe, expect, it } from 'vitest';
import { createProfile } from '../../src/core/profile.js';
import { replay } from '../../src/core/replay.js';
import levels from '../../src/data/levels.json' with { type: 'json' };
import { createReplays } from '../../src/game/replays.js';
import { createSession } from '../../src/game/session.js';

describe('replay', () => {
  it('sees a whole play again from what the player did', () => {
    const level = levels.levels[2];
    const profile = { ...createProfile('simple'), completedLevels: [1, 2], upgradeLevel: 1 };
    const session = createSession(level, profile);
    session.speed = 2;
    for (let frame = 0; !session.world.ended && frame < 60 * 600; frame++) {
      // One purchase at a time, the first tower going all the way first.
      if (frame % 90 === 0) {
        level.spots.some(
          (_, spot) =>
            session.world.specialize(spot, 'ice') ||
            session.world.evolve(spot) ||
            session.world.build(spot),
        );
        session.world.callNextWave();
      }
      if (frame === 2700) session.world.sell(0);
      session.advance(1 / 60);
    }
    const entry = session.takeReplay();
    expect(session.takeReplay()).toBeNull();
    expect(entry.actions.map(([, name]) => name)).toEqual(
      expect.arrayContaining(['build', 'evolve', 'specialize', 'sell', 'callNextWave']),
    );
    const again = replay(level, JSON.parse(JSON.stringify(entry)));
    expect(again.ended).toBe(true);
    expect(again.victory).toBe(entry.result === 'victory');
    expect([Math.max(again.lives, 0), again.gold]).toEqual([entry.lives, entry.gold]);
  });

  it('keeps only the plays where something happened, the last ones', () => {
    const session = createSession(levels.levels[0], createProfile());
    expect(session.takeReplay()).toBeNull();
    const entries = new Map();
    const replays = createReplays({
      getItem: (key) => entries.get(key) ?? null,
      setItem: (key, value) => entries.set(key, value),
    });
    for (let i = 0; i < 130; i++) replays.add({ level: i });
    expect(replays.all()).toHaveLength(120);
    expect(replays.all().at(-1).level).toBe(129);
  });
});
