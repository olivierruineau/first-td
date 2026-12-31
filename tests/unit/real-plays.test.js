import { describe, expect, it } from 'vitest';
import levels from '../../src/data/levels.json' with { type: 'json' };
import { createWorld } from '../../src/core/world.js';
// Early games of a real player, on medium.
import PLAYS from '../support/real-plays.json' with { type: 'json' };

/** The same purchases and wave calls, at the same moments or as soon as they can be done. */
function playAgain({ level, options, actions, ticks }) {
  const world = createWorld(levels.levels[level - 1], options);
  let next = 0;
  // Play on past the end of the record: it stops where the first game was lost.
  for (let tick = 0; !world.ended && tick < ticks * 4; tick++) {
    while (next < actions.length && tick >= actions[next][0]) {
      const [, name, ...args] = actions[next];
      if (!world[name](...args)) break;
      next++;
    }
    world.step();
  }
  return world;
}

describe('the first levels', () => {
  it.each(PLAYS)('are won on medium by an ordinary try at level $level', (play) => {
    expect(playAgain(play).victory).toBe(true);
  });
});
