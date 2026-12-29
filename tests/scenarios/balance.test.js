import { describe, expect, it } from 'vitest';
import { createPath } from '../../src/core/path.js';
import levels from '../../src/data/levels.json' with { type: 'json' };
import { CHILDREN, EXPERTS, FIRST_CAMPAIGN, margin, playLevel } from '../support/bot.js';

// Affordable after three stars everywhere on easy and medium.
const UPGRADED = { upgradeLevel: 4, elementLevels: { ice: 2, fire: 2, electric: 2 } };
const campaignOf = (level) => ({ upgradeLevel: FIRST_CAMPAIGN[level.id].upgradeLevel });

describe.each(levels.levels)('level $id', (level) => {
  it('is won on easy without buying anything, however towers are placed', () => {
    for (const child of CHILDREN) expect(playLevel(level, 'simple', child).win).toBe(true);
  });

  it('is won on medium by a child who spends diamonds on tower upgrades only', () => {
    for (const child of CHILDREN) {
      expect(playLevel(level, 'medium', child, campaignOf(level)).win).toBe(true);
    }
  });

  // A real child finished medium without losing a life when it was easier.
  it('costs lives on medium when towers are placed without thinking', () => {
    const lives = CHILDREN.map(
      (child) => playLevel(level, 'medium', child, campaignOf(level)).lives,
    );
    expect(Math.min(...lives)).toBeLessThan(level.initialLives);
  });

  it('can earn three stars on medium once upgraded', () => {
    const results = EXPERTS.map((expert) => playLevel(level, 'medium', expert, UPGRADED));
    expect(Math.max(...results.map((r) => r.lives))).toBeGreaterThanOrEqual(18);
  });

  it('lets a good player bring the final boss down on medium', () => {
    const results = EXPERTS.map((expert) =>
      playLevel(level, 'medium', expert, FIRST_CAMPAIGN[level.id]),
    );
    expect(results.some((r) => r.win && !r.bossEscaped)).toBe(true);
  });

  it('can be won on hard with the upgrades easier stars pay for', () => {
    expect(EXPERTS.some((expert) => playLevel(level, 'hard', expert, UPGRADED).win)).toBe(true);
  });

  it('is lost without towers', () => {
    expect(playLevel(level, 'simple', 'expert', { idle: true }).win).toBe(false);
  });
});

describe('campaign', () => {
  it('gets harder from each level to the next, without any wall', () => {
    const margins = levels.levels.map((level) => margin(level, CHILDREN, campaignOf(level)));
    for (let i = 1; i < margins.length; i++) {
      expect(margins[i]).toBeLessThanOrEqual(margins[i - 1] + 0.05);
      expect(margins[i - 1] - margins[i]).toBeLessThan(0.15);
    }
    // Margins are relative to medium: the last level is still within a child's reach.
    expect(margins.at(-1)).toBeGreaterThan(0.97);
  }, 120_000);

  it('lets towers cover the same stretches, so that ice helps the others', () => {
    for (const level of levels.levels) {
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
