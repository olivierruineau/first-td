import { ELEMENT_UNLOCK_COST, PERMANENT_UPGRADE } from '../data/rules.js';

/** Progression of one save slot. Functions mutate the profile and return false when refused. */
export function createProfile(difficulty = 'medium') {
  return {
    difficulty,
    diamonds: 0,
    completedLevels: [],
    upgradeLevel: 0,
    unlockedElements: [],
  };
}

export const isLevelUnlocked = (profile, id) => id <= 1 || profile.completedLevels.includes(id - 1);

export function completeLevel(profile, id) {
  if (!profile.completedLevels.includes(id)) profile.completedLevels.push(id);
}

export const upgradeCost = (profile) => PERMANENT_UPGRADE.baseCost * (profile.upgradeLevel + 1);

export function buyUpgrade(profile) {
  const cost = upgradeCost(profile);
  if (profile.upgradeLevel >= PERMANENT_UPGRADE.maxLevel || profile.diamonds < cost) return false;
  profile.diamonds -= cost;
  profile.upgradeLevel += 1;
  return true;
}

export function unlockElement(profile, element) {
  if (profile.unlockedElements.includes(element) || profile.diamonds < ELEMENT_UNLOCK_COST) {
    return false;
  }
  profile.diamonds -= ELEMENT_UNLOCK_COST;
  profile.unlockedElements.push(element);
  return true;
}
