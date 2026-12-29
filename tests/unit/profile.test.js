import { describe, expect, it } from 'vitest';
import {
  buyUpgrade,
  completeLevel,
  createProfile,
  isLevelUnlocked,
  unlockElement,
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

  it('unlocks each element once', () => {
    const profile = { ...createProfile(), diamonds: 90 };
    expect(unlockElement(profile, 'ice')).toBe(true);
    expect(unlockElement(profile, 'ice')).toBe(false);
    expect(profile.diamonds).toBe(50);
  });
});
