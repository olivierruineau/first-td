import { FIXED_DT } from '../config.js';
import { createClock } from '../core/clock.js';
import { recordVictory, unlockedElements } from '../core/profile.js';
import { createWorld } from '../core/world.js';

/**
 * One play of a level: the world plus what the player controls around it. A victory is written to
 * `profile`, then `onProgress` is called to save it.
 */
export function createSession(level, profile, onProgress = () => {}) {
  const { difficulty } = profile;
  const elements = unlockedElements(profile);
  // The profile carries everything bought with diamonds, under the names the world expects.
  const world = createWorld(level, { ...profile, unlockedElements: elements });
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
    /** Stars and diamonds of the victory, once won. */
    reward: null,

    /** Runs the simulation for `seconds` of real time and returns what happened. */
    advance(seconds) {
      if (!session.paused) clock.advance(seconds, session.speed, world.step);
      const events = world.takeEvents();
      if (events.some((event) => event.type === 'victory')) {
        session.reward = recordVictory(profile, level, difficulty, world.lives, world.maxLives);
        session.newElements = unlockedElements(profile).filter((id) => !elements.includes(id));
        onProgress();
      }
      if (world.ended) session.selected = null;
      return events;
    },
  };
  return session;
}
