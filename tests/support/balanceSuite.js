import { describe, expect, it } from 'vitest';
import { createPath } from '../../src/core/path.js';
import levels from '../../src/data/levels.json' with { type: 'json' };
import {
  DIAMOND_UPGRADES,
  ELEMENT_UPGRADE,
  ELEMENTS,
  PERMANENT_UPGRADE,
} from '../../src/data/rules.js';
import { CHILDREN, EXPERTS, FIRST_CAMPAIGN, playLevel } from './bot.js';
// The best way found to play each level, by tools/difficulty.mjs.
import STRATEGIES from './strategies.json' with { type: 'json' };

// Everything bought: what a player coming back with all the diamonds of the game has.
const EVERYTHING = {
  upgradeLevel: PERMANENT_UPGRADE.maxLevel,
  ...Object.fromEntries(Object.values(DIAMOND_UPGRADES).map((u) => [u.field, u.maxLevel])),
  elementLevels: Object.fromEntries(
    Object.keys(ELEMENTS).map((id) => [id, ELEMENT_UPGRADE.maxLevel]),
  ),
};

const PLAYERS_ALL = [...EXPERTS, ...CHILDREN];

/** The best way found to play a level, with these upgrades. */
const strategist = (level, upgrades) => {
  const { player = 'expert', ...options } = STRATEGIES[level.id];
  return [player, { ...upgrades, ...options }];
};

const levelsOf = (worldId) => levels.levels.filter((level) => level.world === worldId);

/**
 * What every level of a world must offer. Plays stop at the first player who meets a requirement,
 * and a play needed by two tests is run once.
 */
export function levelSuite(worldId) {
  const played = new Map();
  const play = (level, difficulty, player, options) => {
    const key = JSON.stringify([level.id, difficulty, player, options]);
    if (!played.has(key)) played.set(key, playLevel(level, difficulty, player, options));
    return played.get(key);
  };

  describe.each(levelsOf(worldId))('level $id', (level) => {
    it('is won on easy however towers are placed', () => {
      for (const child of CHILDREN) {
        expect(play(level, 'simple', child, FIRST_CAMPAIGN[level.id]).win, child).toBe(true);
      }
    });

    // The first two worlds let one learn: after them, thinking is needed.
    it.skipIf(level.id < 13)('is lost on medium by placing towers without thinking', () => {
      for (const child of CHILDREN) {
        expect(play(level, 'medium', child, FIRST_CAMPAIGN[level.id]).win, child).toBe(false);
      }
    });

    it('is won on medium by a player who thinks', () => {
      const campaign = FIRST_CAMPAIGN[level.id];
      // The hardest ones may ask for one more upgrade, earned by replaying for stars.
      const oneMore = { ...campaign, upgradeLevel: PERMANENT_UPGRADE.maxLevel };
      const wins = (upgrades) => play(level, 'medium', ...strategist(level, upgrades)).win;
      expect(wins(campaign) || wins(oneMore)).toBe(true);
    });

    it('lets the final boss be brought down on medium once everything is bought', () => {
      const stopped = [strategist(level, EVERYTHING), ...PLAYERS_ALL.map((p) => [p, EVERYTHING])];
      expect(
        stopped.some(([player, options]) => {
          const result = play(level, 'medium', player, options);
          return result.win && !result.bossEscaped;
        }),
      ).toBe(true);
    });

    it('can be won on hard once everything is bought', () => {
      const [player, options] = strategist(level, EVERYTHING);
      expect(play(level, 'hard', player, options).win).toBe(true);
    });

    it('is lost without towers', () => {
      expect(play(level, 'simple', 'expert', { idle: true }).win).toBe(false);
    });
  });
}

/** What the levels of a world share. */
export function layoutSuite(worldId) {
  const own = levelsOf(worldId);

  describe(`world ${worldId}`, () => {
    it('lets towers cover the same stretches, so that ice helps the others', () => {
      for (const level of own) {
        const path = createPath(level.path);
        let shared = 0;
        let total = 0;
        for (let d = 0; d < path.length; d += 5, total++) {
          const { x, y } = path.sample(d);
          const covering = level.spots.filter(([sx, sy]) => Math.hypot(x - sx, y - sy) <= 108);
          if (covering.length >= 2) shared++;
        }
        expect(shared / total, `level ${level.id}`).toBeGreaterThan(0.12);
      }
    });
  });
}
