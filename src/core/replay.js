// The game is deterministic: what the player did, and at which tick, is enough to see it all again.
import { createWorld } from './world.js';

const ACTIONS = ['build', 'evolve', 'sell', 'specialize', 'callNextWave'];
// What the world of a level is created with: difficulty and everything bought.
const OPTIONS = [
  'difficulty',
  'upgradeLevel',
  'unlockedElements',
  'elementLevels',
  'rangeLevel',
  'rateLevel',
  'purseLevel',
  'heartLevel',
];

/** A short mark of a level's data, to tell whether it has changed since a play. */
export function fingerprint(level) {
  let hash = 0;
  for (const char of JSON.stringify(level)) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) | 0;
  return (hash >>> 0).toString(36);
}

/**
 * Watches `world` from its creation. The function returned gives the record of the play, once: null
 * if nothing was done or if it was already taken.
 */
export function record(world, level, settings) {
  const actions = [];
  let tick = 0;
  let taken = false;
  const step = world.step;
  world.step = () => {
    if (!world.ended) tick += 1;
    step();
  };
  for (const name of ACTIONS) {
    const act = world[name];
    world[name] = (...args) => {
      const done = act(...args);
      if (done) actions.push([tick, name, ...args]);
      return done;
    };
  }
  const options = Object.fromEntries(OPTIONS.map((key) => [key, structuredClone(settings[key])]));
  return () => {
    if (taken || (!actions.length && !world.ended)) return null;
    taken = true;
    return {
      level: level.id,
      mark: fingerprint(level),
      options,
      actions,
      ticks: tick,
      result: !world.ended ? 'abandon' : world.victory ? 'victory' : 'defeat',
      lives: Math.max(world.lives, 0),
      maxLives: world.maxLives,
      gold: world.gold,
      wave: world.waveIndex + 1,
    };
  };
}

/** Plays a record again on `level`. `watch(world, tick)` is called after every tick. */
export function replay(level, entry, watch = () => {}) {
  const world = createWorld(level, entry.options);
  let next = 0;
  const act = (tick) => {
    while (next < entry.actions.length && entry.actions[next][0] === tick) {
      const [, name, ...args] = entry.actions[next];
      world[name](...args);
      next += 1;
    }
  };
  for (let tick = 0; tick < entry.ticks; tick++) {
    act(tick);
    world.step();
    watch(world, tick);
  }
  act(entry.ticks);
  return world;
}
