import {
  DIAMOND_UPGRADES,
  ELEMENT_UPGRADE,
  ELEMENTS,
  PERMANENT_UPGRADE,
  STAR_DIAMONDS,
  STAR_THRESHOLDS,
} from '../data/rules.js';
import { levelReward } from './waves.js';

/** Progression of one save slot. Functions mutate the profile and return false when refused. */
export function createProfile(difficulty = 'medium') {
  return {
    difficulty,
    diamonds: 0,
    completedLevels: [],
    stars: {},
    upgradeLevel: 0,
    ...Object.fromEntries(Object.values(DIAMOND_UPGRADES).map((u) => [u.field, 0])),
    elementLevels: {},
    // Tutorial cards already read.
    seen: [],
    // What the achievements count and the profile does not already tell.
    stats: {},
    // Medals already looked at on the achievements screen.
    medalsSeen: 0,
  };
}

export const isLevelUnlocked = (profile, id) => id <= 1 || profile.completedLevels.includes(id - 1);

export function completeLevel(profile, id) {
  if (!profile.completedLevels.includes(id)) profile.completedLevels.push(id);
}

export const rating = (lives, initialLives) =>
  1 + STAR_THRESHOLDS.filter((share) => lives >= share * initialLives).length;

export const starsOf = (profile, id, difficulty = profile.difficulty) =>
  profile.stars[id]?.[difficulty] ?? 0;

export const totalStars = (profile) =>
  Object.values(profile.stars)
    .flatMap((byDifficulty) => Object.values(byDifficulty))
    .reduce((sum, stars) => sum + stars, 0);

/**
 * Records a victory and pays for it: the level's reward the first time, then only for stars not
 * yet earned at this difficulty. Replaying for the same result gives nothing.
 */
export function recordVictory(profile, level, difficulty, lives, maxLives = level.initialLives) {
  const stars = rating(lives, maxLives);
  const before = starsOf(profile, level.id, difficulty);
  const firstWin = !profile.completedLevels.includes(level.id);
  const diamonds =
    (firstWin ? levelReward(level) : 0) + Math.max(stars - before, 0) * STAR_DIAMONDS;
  completeLevel(profile, level.id);
  profile.stars = {
    ...profile.stars,
    [level.id]: { ...profile.stars[level.id], [difficulty]: Math.max(stars, before) },
  };
  profile.diamonds += diamonds;
  return { stars, diamonds };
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

export const upgradeUnlocked = (profile, id) =>
  isLevelUnlocked(profile, DIAMOND_UPGRADES[id].fromLevel);

export const diamondUpgradeCost = (profile, id) => {
  const { field, baseCost } = DIAMOND_UPGRADES[id];
  return baseCost * (profile[field] + 1);
};

export function buyDiamondUpgrade(profile, id) {
  const { field, maxLevel } = DIAMOND_UPGRADES[id];
  const cost = diamondUpgradeCost(profile, id);
  if (!upgradeUnlocked(profile, id) || profile[field] >= maxLevel) return false;
  if (profile.diamonds < cost) return false;
  profile.diamonds -= cost;
  profile[field] += 1;
  return true;
}
