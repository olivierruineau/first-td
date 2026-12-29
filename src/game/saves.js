import { createProfile } from '../core/profile.js';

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
        return { ...createProfile(), ...JSON.parse(text) };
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
