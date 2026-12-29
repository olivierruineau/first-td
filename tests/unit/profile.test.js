import { describe, expect, it } from 'vitest';
import {
  buyElementUpgrade,
  buyDiamondUpgrade,
  buyUpgrade,
  completeLevel,
  createProfile,
  isLevelUnlocked,
  rating,
  recordVictory,
  totalStars,
  unlockedElements,
} from '../../src/core/profile.js';

describe('profile', () => {
  it('unlocks levels one after the other', () => {
    const profile = createProfile();
    expect([1, 2, 3].map((id) => isLevelUnlocked(profile, id))).toEqual([true, false, false]);
    completeLevel(profile, 1);
    completeLevel(profile, 1);
    expect(isLevelUnlocked(profile, 2)).toBe(true);
    expect(profile.completedLevels).toEqual([1]);
  });

  it('spends diamonds on upgrades that cost more each time', () => {
    const profile = { ...createProfile(), diamonds: 50 };
    expect(buyUpgrade(profile)).toBe(true);
    expect(buyUpgrade(profile)).toBe(true);
    expect(buyUpgrade(profile)).toBe(false);
    expect(profile).toMatchObject({ diamonds: 5, upgradeLevel: 2 });
  });

  it('offers each element once its level is reached', () => {
    const profile = createProfile();
    expect(unlockedElements(profile)).toEqual([]);
    completeLevel(profile, 1);
    completeLevel(profile, 2);
    expect(unlockedElements(profile)).toEqual(['ice']);
    completeLevel(profile, 3);
    completeLevel(profile, 4);
    expect(unlockedElements(profile)).toEqual(['ice', 'fire', 'electric']);
  });

  it('spends diamonds to strengthen an element, up to its maximum', () => {
    const profile = { ...createProfile(), diamonds: 500, completedLevels: [1, 2] };
    expect(buyElementUpgrade(profile, 'fire')).toBe(false);
    expect([1, 2, 3, 4].map(() => buyElementUpgrade(profile, 'ice'))).toEqual([
      true,
      true,
      true,
      false,
    ]);
    expect(profile).toMatchObject({ diamonds: 380, elementLevels: { ice: 3 } });
  });

  it('rates a victory by the lives left', () => {
    expect([20, 18, 17, 10, 9, 1].map((lives) => rating(lives, 20))).toEqual([3, 3, 2, 2, 1, 1]);
  });

  it('pays the first win, then only new stars at each difficulty', () => {
    const level = { id: 1, initialLives: 20, waves: [{ boss: { diamonds: 10 } }] };
    const profile = createProfile();
    expect(recordVictory(profile, level, 'medium', 12)).toEqual({ stars: 2, diamonds: 20 });
    expect(recordVictory(profile, level, 'medium', 5)).toEqual({ stars: 1, diamonds: 0 });
    expect(recordVictory(profile, level, 'medium', 20)).toEqual({ stars: 3, diamonds: 5 });
    expect(recordVictory(profile, level, 'hard', 20)).toEqual({ stars: 3, diamonds: 15 });
    expect(profile.diamonds).toBe(40);
    expect(totalStars(profile)).toBe(6);
  });

  it('sells the range upgrade once the mountain is reached', () => {
    const profile = { ...createProfile(), diamonds: 500, completedLevels: [1, 2, 3, 4, 5] };
    expect(buyDiamondUpgrade(profile, 'range')).toBe(false);
    completeLevel(profile, 6);
    const buys = [1, 2, 3, 4].map(() => buyDiamondUpgrade(profile, 'range'));
    expect(buys).toEqual([true, true, true, false]);
    expect(profile).toMatchObject({ diamonds: 320, rangeLevel: 3 });
  });
});
