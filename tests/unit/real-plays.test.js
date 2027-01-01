import { describe, expect, it } from 'vitest';
import levels from '../../src/data/levels.json' with { type: 'json' };
import { createWorld } from '../../src/core/world.js';
// Forest games of a real player, on medium: one tower upgraded fully and freezing, then the others.
import PLAYS from '../support/real-plays.json' with { type: 'json' };

/** The same purchases and wave calls, at the same moments or as soon as they can be done. */
function playAgain({ level, options, actions }) {
  const world = createWorld(levels.levels[level - 1], options);
  const buys = actions.filter(([, name]) => name !== 'callNextWave');
  const calls = actions.filter(([, name]) => name === 'callNextWave').map(([tick]) => tick);
  let next = 0;
  let called = 0;
  for (let tick = 0; !world.ended && tick < 60 * 900; tick++) {
    while (next < buys.length && tick >= buys[next][0]) {
      const [, name, ...args] = buys[next];
      if (!world[name](...args)) break;
      next++;
    }
    if (called < calls.length && tick >= calls[called] && world.callNextWave()) called++;
    world.step();
  }
  return world;
}

describe('the forest', () => {
  it.each(PLAYS)('is still won as a real player did at level $level', (play) => {
    expect(playAgain(play).victory).toBe(true);
  });
});
