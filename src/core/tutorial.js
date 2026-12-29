import { AFFINITIES, DIAMOND_UPGRADES } from '../data/rules.js';
import { unlockedElements, upgradeUnlocked } from './profile.js';

// Enemy kinds that behave in their own way and deserve a word.
const ENEMY_CARDS = ['armored', 'swarm', 'eagle', 'mole', 'regen', 'split'];

/** Cards on what victories have opened: the market, towers and upgrades. */
export const unlockedCards = (profile) => [
  ...(profile.completedLevels.length ? ['market', 'medals'] : []),
  ...unlockedElements(profile),
  ...Object.keys(DIAMOND_UPGRADES).filter((id) => upgradeUnlocked(profile, id)),
];

/** Cards on what a level puts on the board. */
export function levelCards(level) {
  const types = new Set(
    level.waves.flatMap((wave) => [wave.type ?? 'standard', ...(wave.boss ? ['boss'] : [])]),
  );
  const affinities = AFFINITIES[level.world] ?? {};
  const marks = [...types].map((type) => affinities[type]?.mark).filter(Boolean);
  return [
    ...(level.id === 1 ? ['welcome', 'gold'] : []),
    ...(level.id >= 2 ? ['early'] : []),
    ...ENEMY_CARDS.filter((type) => types.has(type)),
    ...new Set(marks),
  ];
}

export const unseen = (profile, ids) => ids.filter((id) => !profile.seen.includes(id));

export function markSeen(profile, id) {
  if (!profile.seen.includes(id)) profile.seen = [...profile.seen, id];
}

/** What a game started before the tutorial has already been through. */
export function passedCards(profile, levels) {
  const done = levels.filter((level) => profile.completedLevels.includes(level.id));
  const passed = new Set([...done.flatMap(levelCards), ...unlockedCards(profile)]);
  // Newer than those games, which are told about them too.
  for (const id of ['early', 'medals']) passed.delete(id);
  return [...passed];
}
