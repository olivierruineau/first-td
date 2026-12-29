// An original loop, synthesised by the browser: no audio file to ship or licence.
const STEP = 60 / 104 / 2; // one eighth note, in seconds
const AHEAD = 0.25;
const _ = null;

// MIDI notes, one bar of eight steps per line (C G Am F C G F G).
export const LEAD = [
  [72, _, 76, _, 79, 76, _, _],
  [74, _, 79, _, 83, 79, _, _],
  [76, _, 72, _, 69, 72, _, _],
  [77, _, 76, 74, 72, _, _, _],
  [72, 76, 79, _, 84, _, 79, _],
  [74, 79, 83, _, 81, 79, _, _],
  [77, _, 81, _, 77, 74, _, _],
  [74, _, 71, _, 74, _, _, _],
].flat();
// Root then fifth, on the first and third beats of each bar.
export const BASS = [48, 43, 45, 41, 48, 43, 41, 43].flatMap((root) => [
  root,
  _,
  _,
  _,
  root + 7,
  _,
  _,
  _,
]);

const frequency = (note) => 440 * 2 ** ((note - 69) / 12);

export function createMusic(AudioContext) {
  let context = null;
  let timer = null;
  let step = 0;
  let next = 0;

  function note(midi, type, volume, length) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency(midi);
    gain.gain.setValueAtTime(volume, next);
    gain.gain.exponentialRampToValueAtTime(0.001, next + length);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(next);
    oscillator.stop(next + length);
  }

  /** Queues the notes of the next fraction of a second. */
  function schedule() {
    while (next < context.currentTime + AHEAD) {
      const lead = LEAD[step % LEAD.length];
      const bass = BASS[step % BASS.length];
      if (lead) note(lead, 'triangle', 0.05, STEP * 1.8);
      if (bass) note(bass, 'sine', 0.09, STEP * 3.5);
      step += 1;
      next += STEP;
    }
  }

  return {
    play(on) {
      if (on && !timer) {
        context ??= new AudioContext();
        context.resume();
        next = context.currentTime + 0.05;
        timer = setInterval(schedule, 50);
      } else if (!on && timer) {
        clearInterval(timer);
        timer = null;
        context.suspend();
      }
    },
  };
}
