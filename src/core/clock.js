// A longer frame (hidden tab, slow phone) slows the game down instead of jumping ahead.
const MAX_FRAME = 0.1;

/** Turns irregular frame times into a whole number of fixed steps. */
export function createClock(step) {
  let pending = 0;
  return {
    advance(seconds, speed, onStep) {
      pending += Math.min(seconds, MAX_FRAME) * speed;
      // The tolerance keeps a frame of exactly one step from being postponed by rounding.
      while (pending >= step - 1e-9) {
        onStep();
        pending -= step;
      }
    },
  };
}
