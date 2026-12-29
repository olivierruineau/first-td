import { FIXED_DT } from '../config.js';
import { createClock } from '../core/clock.js';
import { createWorld } from '../core/world.js';

/** One play of a level: the world plus what the player controls around it. */
export function createSession(level, difficulty) {
  const world = createWorld(level, { difficulty });
  const clock = createClock(FIXED_DT);
  const session = {
    level,
    world,
    difficulty,
    paused: false,
    speed: 1,
    selected: null,
    diamonds: 0,

    /** Runs the simulation for `seconds` of real time and returns what happened. */
    advance(seconds) {
      if (!session.paused) clock.advance(seconds, session.speed, world.step);
      const events = world.takeEvents();
      for (const event of events) {
        if (event.type === 'diamonds') session.diamonds += event.amount;
      }
      if (world.ended) session.selected = null;
      return events;
    },
  };
  return session;
}
