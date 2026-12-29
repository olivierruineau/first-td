import { describe, expect, it } from 'vitest';
import { createPath } from '../../src/core/path.js';
import levels from '../../src/data/levels.json' with { type: 'json' };
import { CHILDREN, childUpgrades, EXPERTS, FIRST_CAMPAIGN, margin, playLevel } from './bot.js';

// Affordable after three stars on easy and medium in the worlds played so far.
const UPGRADED = {
  forest: { upgradeLevel: 4, elementLevels: { ice: 2, fire: 2, electric: 2 } },
  mountain: { upgradeLevel: 5, rangeLevel: 3, elementLevels: { ice: 2, fire: 2, electric: 2 } },
  plains: {
    upgradeLevel: 5,
    rangeLevel: 3,
    rateLevel: 3,
    elementLevels: { ice: 2, fire: 2, electric: 2, sniper: 1, bomb: 1 },
  },
  swamp: {
    upgradeLevel: 5,
    rangeLevel: 3,
    rateLevel: 3,
    purseLevel: 3,
    elementLevels: { ice: 2, fire: 2, electric: 2, sniper: 1, bomb: 1, teleport: 1, magic: 1 },
  },
  volcano: {
    upgradeLevel: 5,
    rangeLevel: 3,
    rateLevel: 3,
    purseLevel: 3,
    heartLevel: 3,
    elementLevels: { ice: 2, fire: 2, electric: 2, sniper: 1, bomb: 1, teleport: 1, magic: 1 },
  },
};
const campaignOf = childUpgrades;

const PLAYERS_ALL = [...EXPERTS, ...CHILDREN];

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
      // Nothing needs buying in the forest; one reaches the mountain with diamonds to spend.
      const options = level.world === 'forest' ? {} : campaignOf(level);
      for (const child of CHILDREN) {
        expect(play(level, 'simple', child, options).win).toBe(true);
      }
    });

    it('is won on medium by a child who spends diamonds on tower upgrades only', () => {
      for (const child of CHILDREN) {
        expect(play(level, 'medium', child, campaignOf(level)).win).toBe(true);
      }
    });

    // A real child finished medium without losing a life when it was easier.
    it('costs lives on medium when towers are placed without thinking', () => {
      const loses = (child) => {
        const result = play(level, 'medium', child, campaignOf(level));
        return result.lives < result.maxLives;
      };
      expect(CHILDREN.some(loses)).toBe(true);
    });

    it('can earn three stars on medium once upgraded', () => {
      const threeStars = (player) => {
        const result = play(level, 'medium', player, UPGRADED[level.world]);
        return result.lives >= 0.9 * result.maxLives;
      };
      expect(PLAYERS_ALL.some(threeStars)).toBe(true);
    });

    it('lets well placed towers bring the final boss down on medium', () => {
      const stopsBoss = (player) => {
        const result = play(level, 'medium', player, FIRST_CAMPAIGN[level.id]);
        return result.win && !result.bossEscaped;
      };
      expect(PLAYERS_ALL.some(stopsBoss)).toBe(true);
    });

    it('can be won on hard with the upgrades easier stars pay for', () => {
      expect(
        PLAYERS_ALL.some((player) => play(level, 'hard', player, UPGRADED[level.world]).win),
      ).toBe(true);
    });

    it('is lost without towers', () => {
      expect(play(level, 'simple', 'expert', { idle: true }).win).toBe(false);
    });
  });
}

/** How the levels of a world follow each other. */
export function progressionSuite(worldId) {
  const own = levelsOf(worldId);

  describe(`world ${worldId}`, () => {
    it('gets harder from each level to the next, without any wall', () => {
      const margins = own.map((level) => margin(level, CHILDREN, campaignOf(level)));
      for (let i = 1; i < margins.length; i++) {
        expect(margins[i], `${i + 1}`).toBeLessThanOrEqual(margins[i - 1] + 0.05);
        expect(margins[i - 1] - margins[i], `${i + 1}`).toBeLessThan(0.15);
      }
      // Margins are relative to medium: the last level is still within a child's reach.
      expect(margins.at(-1)).toBeGreaterThan(0.97);
    });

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
