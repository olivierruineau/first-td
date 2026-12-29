import { describe, expect, it } from 'vitest';
import { createPath } from '../../src/core/path.js';
import levels from '../../src/data/levels.json' with { type: 'json' };
import { CHILDREN, EXPERTS, FIRST_CAMPAIGN, margin, playLevel } from '../support/bot.js';

// Affordable after three stars everywhere on easy and medium.
const UPGRADED = { upgradeLevel: 3, elementLevels: { ice: 2, fire: 2, electric: 2 } };
const campaignOf = (level) => ({ upgradeLevel: FIRST_CAMPAIGN[level.id].upgradeLevel });

describe.each(levels.levels)('level $id', (level) => {
  it('is won on easy without buying anything, however towers are placed', () => {
    for (const child of CHILDREN) expect(playLevel(level, 'simple', child).win).toBe(true);
  });

  it('is won on medium by a child who spends diamonds on tower upgrades only', () => {
    for (const child of CHILDREN) {
      const result = playLevel(level, 'medium', child, campaignOf(level));
      expect(result).toMatchObject({ win: true, bossEscaped: false });
    }
  });

  it('can be won on medium whatever element is picked, or none', () => {
    for (const choice of [[], ['ice'], ['fire'], ['electric']]) {
      for (const child of CHILDREN) {
        const options = { ...campaignOf(level), choice };
        expect(playLevel(level, 'medium', child, options).win, `${choice}`).toBe(true);
      }
    }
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
    expect(margins.at(-1)).toBeGreaterThan(1.2);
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
