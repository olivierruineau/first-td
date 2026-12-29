import { describe, expect, it } from 'vitest';
import levels from '../../src/data/levels.json' with { type: 'json' };
import { medalCount, medals, newMedals, tally } from '../../src/core/achievements.js';
import { buyUpgrade, createProfile } from '../../src/core/profile.js';
import { createSession } from '../../src/game/session.js';

describe('achievements', () => {
  it('count what happens in the levels', () => {
    const profile = createProfile();
    for (const event of [
      { type: 'build', cost: 20 },
      { type: 'evolve', cost: 30 },
      { type: 'specialize', element: 'ice', cost: 40 },
      { type: 'specialize', element: 'ice', cost: 40 },
      { type: 'kill', enemy: { type: 'standard' } },
      { type: 'kill', enemy: { type: 'boss' } },
      { type: 'bonus', gold: 5 },
    ]) {
      tally(profile, event);
    }
    expect(profile.stats).toEqual({
      built: 1,
      goldSpent: 130,
      specialized: 2,
      elements: ['ice'],
      kills: 2,
      bosses: 1,
      earlyCalls: 1,
    });
  });

  it('are earned in three steps, also by what was done before them', () => {
    const profile = { ...createProfile(), completedLevels: [1, 2, 3, 4, 5, 6], diamonds: 500 };
    for (let i = 0; i < 3; i++) buyUpgrade(profile);
    const before = medals(profile);
    // 15, 30 and 45 diamonds spent, six levels won.
    expect(before).toMatchObject({ jeweller: 1, conqueror: 1, hunter: 0 });
    profile.stats = { kills: 1000 };
    expect(newMedals(before, medals(profile))).toEqual([
      { id: 'hunter', tier: 1 },
      { id: 'hunter', tier: 2 },
    ]);
    expect(medalCount(profile)).toBe(4);
  });

  it('are told and saved as a level is played', () => {
    const profile = createProfile();
    profile.stats = { built: 19 };
    let saved = 0;
    const session = createSession(levels.levels[0], profile, () => saved++);
    session.world.build(0);
    session.advance(1 / 60);
    expect(session.newMedals).toEqual([{ id: 'builder', tier: 1 }]);
    session.world.lives = 1;
    for (let i = 0; i < 60 * 200 && !session.world.ended; i++) session.advance(1 / 60);
    expect(session.world.victory).toBe(false);
    expect(saved).toBe(1);
  });
});
