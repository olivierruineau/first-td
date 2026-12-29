import { createProfile } from '../core/profile.js';
import { passedCards } from '../core/tutorial.js';
import levels from '../data/levels.json' with { type: 'json' };

export const SLOT_COUNT = 3;
const key = (slot) => `first-td:slot:${slot}`;

/** The three save slots, kept in a localStorage-like object. */
export function createSaves(storage) {
  return {
    /** The slot's profile, or null if the slot is empty or unreadable. */
    load(slot) {
      const text = storage.getItem(key(slot));
      if (text === null) return null;
      try {
        const saved = JSON.parse(text);
        const profile = { ...createProfile(), ...saved };
        // A game started before the tutorial is not told again what it already went through.
        if (!saved.seen) profile.seen = passedCards(profile, levels.levels);
        return profile;
      } catch {
        return null;
      }
    },
    save(slot, profile) {
      storage.setItem(key(slot), JSON.stringify(profile));
    },
    remove(slot) {
      storage.removeItem(key(slot));
    },
  };
}
