import { describe, expect, it } from 'vitest';
import {
  buyElementUpgrade,
  buyUpgrade,
  completeLevel,
  createProfile,
  isLevelUnlocked,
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
});
