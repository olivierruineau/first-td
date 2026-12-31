const KEY = 'first-td:replays';
// A play weighs a kilobyte or two: this many stay far below what a browser allows.
const KEPT = 120;

/** The last plays, kept on the device until the player chooses to send them. */
export function createReplays(storage) {
  const all = () => {
    try {
      return JSON.parse(storage.getItem(KEY)) ?? [];
    } catch {
      return [];
    }
  };
  return {
    all,
    add(entry, date = new Date()) {
      const list = [...all(), { at: date.toISOString(), ...entry }].slice(-KEPT);
      try {
        storage.setItem(KEY, JSON.stringify(list));
      } catch {
        // A full storage must not stop the game.
      }
    },
  };
}

/** Offers the plays as a file, through the share sheet of the phone when there is one. */
export async function sendReplays(list) {
  // Plain text: share sheets refuse many other types.
  const file = new File([JSON.stringify(list)], 'first-td-parties.txt', { type: 'text/plain' });
  if (navigator.canShare?.({ files: [file] })) {
    // Closing the share sheet rejects: nothing to do about it.
    await navigator.share({ files: [file] }).catch(() => {});
    return;
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  URL.revokeObjectURL(link.href);
}
