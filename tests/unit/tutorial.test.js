import { describe, expect, it } from 'vitest';
import levels from '../../src/data/levels.json' with { type: 'json' };
import { createProfile } from '../../src/core/profile.js';
import { levelCards, markSeen, unlockedCards, unseen } from '../../src/core/tutorial.js';
import { createSaves } from '../../src/game/saves.js';
import { CARDS } from '../../src/ui/tutorialCards.js';

const after = (count) => ({
  ...createProfile(),
  completedLevels: Array.from({ length: count }, (_, i) => i + 1),
});
/** The cards a child meets when playing the campaign in order, per level. */
function campaign() {
  const profile = createProfile();
  const read = (ids) => {
    const due = unseen(profile, ids);
    due.forEach((id) => markSeen(profile, id));
    return due;
  };
  return levels.levels.map((level) => {
    const start = read([...unlockedCards(profile), ...levelCards(level)]);
    profile.completedLevels.push(level.id);
    return { id: level.id, start, victory: read(unlockedCards(profile)) };
  });
}
const loaded = (profile) => {
  const saves = createSaves({ getItem: () => JSON.stringify(profile) });
  return saves.load(1);
};

describe('tutorial', () => {
  it('presents each new tower when the victory that opens it is won', () => {
    const played = campaign();
    const at = (card) => played.find((level) => level.victory.includes(card))?.id;
    expect(['market', 'ice', 'fire', 'electric', 'range'].map(at)).toEqual([1, 2, 3, 4, 6]);
    expect(['sniper', 'rate', 'bomb'].map(at)).toEqual([12, 12, 14]);
    expect(['teleport', 'purse', 'magic', 'hearts'].map(at)).toEqual([18, 18, 20, 24]);
  });

  it('presents each new monster at the first level it comes in', () => {
    const played = campaign();
    const at = (card) => played.find((level) => level.start.includes(card))?.id;
    expect(['welcome', 'gold', 'armored', 'swarm'].map(at)).toEqual([1, 1, 4, 5]);
    expect(['snow', 'eagle', 'mole', 'regen'].map(at)).toEqual([7, 10, 13, 19]);
    expect([at('drop'), at('split'), at('flame')]).toEqual([19, 25, 25]);
  });

  it('has a text for every card, each shown once in a campaign', () => {
    const shown = campaign().flatMap((level) => [...level.start, ...level.victory]);
    // The difficulty card comes with a tap on the map, not with the campaign.
    expect([...shown, 'difficulty'].sort()).toEqual(Object.keys(CARDS).sort());
  });

  it('does not tell a game saved before it what it already went through', () => {
    const profile = after(8);
    delete profile.seen;
    const seen = loaded(profile).seen;
    expect(seen).toEqual(expect.arrayContaining(['welcome', 'ice', 'electric', 'range', 'snow']));
    // The early wave bonus came after those games, so they still hear about it.
    expect(unseen(loaded(profile), levelCards(levels.levels[9]))).toEqual(['early', 'eagle']);
    expect(loaded(after(8)).seen).toEqual([]);
  });
});
