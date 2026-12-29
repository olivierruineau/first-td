import { DIAMOND_UPGRADES, ELEMENT_UPGRADE, ELEMENTS, PERMANENT_UPGRADE } from '../data/rules.js';
import { totalStars } from './profile.js';

const stat = (name) => (profile) => profile.stats[name] ?? 0;
const listed = (name) => (profile) => profile.stats[name]?.length ?? 0;
const add = (profile, name, amount) => {
  profile.stats = { ...profile.stats, [name]: (profile.stats[name] ?? 0) + amount };
};
const remember = (profile, name, value) => {
  const list = profile.stats[name] ?? [];
  if (!list.includes(value)) profile.stats = { ...profile.stats, [name]: [...list, value] };
};

// Each level of an upgrade costs its base price once more than the one before.
const paid = (baseCost, level) => (baseCost * level * (level + 1)) / 2;
const diamondsSpent = (profile) =>
  paid(PERMANENT_UPGRADE.baseCost, profile.upgradeLevel) +
  Object.keys(ELEMENTS).reduce(
    (sum, id) => sum + paid(ELEMENT_UPGRADE.baseCost, profile.elementLevels[id] ?? 0),
    0,
  ) +
  Object.values(DIAMOND_UPGRADES).reduce(
    (sum, { field, baseCost }) => sum + paid(baseCost, profile[field]),
    0,
  );

/** What each achievement counts, and the three amounts that earn bronze, silver and gold. */
export const ACHIEVEMENTS = {
  hunter: { tiers: [100, 1000, 5000], value: stat('kills') },
  giants: { tiers: [5, 25, 75], value: stat('bosses') },
  builder: { tiers: [20, 150, 600], value: stat('built') },
  wizard: { tiers: [5, 50, 200], value: stat('specialized') },
  curious: { tiers: [2, 4, 7], value: listed('elements') },
  spender: { tiers: [1000, 10000, 50000], value: stat('goldSpent') },
  jeweller: { tiers: [50, 500, 1500], value: diamondsSpent },
  fearless: { tiers: [5, 50, 200], value: stat('earlyCalls') },
  conqueror: { tiers: [6, 18, 30], value: (profile) => profile.completedLevels.length },
  stars: { tiers: [15, 90, 200], value: totalStars },
  untouched: { tiers: [1, 10, 30], value: listed('perfect') },
  hero: {
    tiers: [1, 10, 30],
    value: (profile) => Object.values(profile.stars).filter((s) => s.hard > 0).length,
  },
};

/** Counts what a world event tells. */
export function tally(profile, event) {
  const { type, cost } = event;
  if (type === 'kill') {
    add(profile, 'kills', 1);
    if (event.enemy.type === 'boss') add(profile, 'bosses', 1);
  }
  if (cost) add(profile, 'goldSpent', cost);
  if (type === 'build') add(profile, 'built', 1);
  if (type === 'specialize') {
    add(profile, 'specialized', 1);
    remember(profile, 'elements', event.element);
  }
  if (type === 'bonus') add(profile, 'earlyCalls', 1);
}

/** A level won without losing a life. */
export const recordPerfect = (profile, levelId) => remember(profile, 'perfect', levelId);

/** How many medals each achievement has earned, from 0 to 3. */
export const medals = (profile) =>
  Object.fromEntries(
    Object.entries(ACHIEVEMENTS).map(([id, { tiers, value }]) => {
      const reached = value(profile);
      return [id, tiers.filter((goal) => reached >= goal).length];
    }),
  );

export const medalCount = (profile) =>
  Object.values(medals(profile)).reduce((sum, count) => sum + count, 0);

/** The medals of `after` that `before` did not have. */
export const newMedals = (before, after) =>
  Object.keys(after).flatMap((id) =>
    Array.from({ length: after[id] - before[id] }, (_, i) => ({ id, tier: before[id] + i + 1 })),
  );
