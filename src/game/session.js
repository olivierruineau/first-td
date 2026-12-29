import { FIXED_DT } from '../config.js';
import { createClock } from '../core/clock.js';
import { completeLevel, unlockedElements } from '../core/profile.js';
import { createWorld } from '../core/world.js';

/**
 * One play of a level: the world plus what the player controls around it. Diamonds and victories
 * are written to `profile` as they happen, then `onProgress` is called to save it.
 */
export function createSession(level, profile, onProgress = () => {}) {
  const { difficulty, upgradeLevel, elementLevels } = profile;
  const elements = unlockedElements(profile);
  const world = createWorld(level, {
    difficulty,
    upgradeLevel,
    elementLevels,
    unlockedElements: elements,
  });
  const clock = createClock(FIXED_DT);
  const session = {
    level,
    world,
    unlockedElements: elements,
    /** Elements this victory has just made available. */
    newElements: [],
    paused: false,
    speed: 1,
    selected: null,
    diamonds: 0,

    /** Runs the simulation for `seconds` of real time and returns what happened. */
    advance(seconds) {
      if (!session.paused) clock.advance(seconds, session.speed, world.step);
      const events = world.takeEvents();
      let progressed = false;
      for (const event of events) {
        if (event.type === 'diamonds') {
          session.diamonds += event.amount;
          profile.diamonds += event.amount;
          progressed = true;
        }
        if (event.type === 'victory') {
          completeLevel(profile, level.id);
          session.newElements = unlockedElements(profile).filter((id) => !elements.includes(id));
          progressed = true;
        }
      }
      if (progressed) onProgress();
      if (world.ended) session.selected = null;
      return events;
    },
  };
  return session;
}
