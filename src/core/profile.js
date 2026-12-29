import { ELEMENT_UPGRADE, ELEMENTS, PERMANENT_UPGRADE } from '../data/rules.js';

/** Progression of one save slot. Functions mutate the profile and return false when refused. */
export function createProfile(difficulty = 'medium') {
  return {
    difficulty,
    diamonds: 0,
    completedLevels: [],
    upgradeLevel: 0,
    elementLevels: {},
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

/** Elements offered so far: they stay available on every level once reached. */
export const unlockedElements = (profile) =>
  Object.keys(ELEMENTS).filter((id) => isLevelUnlocked(profile, ELEMENTS[id].introLevel));

export const elementLevel = (profile, id) => profile.elementLevels[id] ?? 0;

export const elementUpgradeCost = (profile, id) =>
  ELEMENT_UPGRADE.baseCost * (elementLevel(profile, id) + 1);

export function buyElementUpgrade(profile, id) {
  const cost = elementUpgradeCost(profile, id);
  const level = elementLevel(profile, id);
  if (!unlockedElements(profile).includes(id)) return false;
  if (level >= ELEMENT_UPGRADE.maxLevel || profile.diamonds < cost) return false;
  profile.diamonds -= cost;
  profile.elementLevels = { ...profile.elementLevels, [id]: level + 1 };
  return true;
}
