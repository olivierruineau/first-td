import { FIXED_DT } from '../config.js';
import { medals, newMedals, recordPerfect, tally } from '../core/achievements.js';
import { createClock } from '../core/clock.js';
import { recordVictory, unlockedElements } from '../core/profile.js';
import { record } from '../core/replay.js';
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
  const takeReplay = record(world, level, { ...profile, unlockedElements: elements });
  const clock = createClock(FIXED_DT);
  const session = {
    level,
    world,
    unlockedElements: elements,
    /** What the player did, to play it again later; only the first time it is asked for. */
    takeReplay,
    /** Diamonds in the purse of whoever is playing. */
    diamonds: () => profile.diamonds,
    /** Elements this victory has just made available. */
    newElements: [],
    /** Medals earned during this play. */
    newMedals: [],
    paused: false,
    speed: 1,
    selected: null,
    /** Stars and diamonds of the victory, once won. */
    reward: null,

    /** Runs the simulation for `seconds` of real time and returns what happened. */
    advance(seconds) {
      if (!session.paused) clock.advance(seconds, session.speed, world.step);
      const events = world.takeEvents();
      if (!events.length) return events;
      const before = medals(profile);
      for (const event of events) tally(profile, event);
      const won = events.some((event) => event.type === 'victory');
      if (won) {
        session.reward = recordVictory(profile, level, difficulty, world.lives, world.maxLives);
        session.newElements = unlockedElements(profile).filter((id) => !elements.includes(id));
        if (world.lives >= world.maxLives) recordPerfect(profile, level.id);
      }
      const earned = newMedals(before, medals(profile));
      if (earned.length) session.newMedals = [...session.newMedals, ...earned];
      // A defeat still counts for the achievements.
      if (won || events.some((event) => event.type === 'defeat')) onProgress();
      if (world.ended) session.selected = null;
      return events;
    },
  };
  return session;
}
