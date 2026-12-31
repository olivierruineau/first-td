// Plays again the games sent from the app, and tells how they went.
// Usage: node tools/replay.mjs first-td-parties.txt [--details]
import { readFileSync } from 'node:fs';
import { fingerprint, replay } from '../src/core/replay.js';
import levels from '../src/data/levels.json' with { type: 'json' };

const [file, flag] = process.argv.slice(2);
const entries = JSON.parse(readFileSync(file, 'utf8'));

for (const entry of entries) {
  const level = levels.levels[entry.level - 1];
  const lost = [];
  const idle = [];
  let lives = null;
  let wave = -1;
  const world = replay(level, entry, (w) => {
    lives ??= w.maxLives;
    if (w.waveIndex !== wave) {
      wave = w.waveIndex;
      idle.push(w.gold);
    }
    if (w.lives < lives) {
      lost[w.waveIndex] = (lost[w.waveIndex] ?? 0) + lives - Math.max(w.lives, 0);
      lives = w.lives;
    }
  });
  const same = Math.max(world.lives, 0) === entry.lives && world.gold === entry.gold;
  const powers = entry.actions.filter(([, name]) => name === 'specialize').map(([, , , e]) => e);
  const count = (action) => entry.actions.filter(([, name]) => name === action).length;
  console.log(
    `${entry.at.slice(0, 16)} niveau ${entry.level} ${entry.options.difficulty} : ${entry.result}, ` +
      `${entry.lives}/${entry.maxLives} vies, vague ${entry.wave}/${level.waves.length}, ` +
      `${count('build')} tours, ${count('evolve')} évolutions, ${count('sell')} ventes, ` +
      `${count('callNextWave')} vagues appelées, or restant ${entry.gold}` +
      `\n  pouvoirs : ${powers.join(', ') || 'aucun'}` +
      `\n  vies perdues par vague : ${
        lost
          .map((n, i) => (n ? `v${i + 1}:${n}` : null))
          .filter(Boolean)
          .join(' ') || 'aucune'
      }` +
      `\n  or en réserve au départ de chaque vague : ${idle.slice(1).join(' ')}`,
  );
  if (entry.mark !== fingerprint(level)) console.log('  (le niveau a changé depuis cette partie)');
  else if (!same) console.log('  (le rejeu diffère : les règles ont changé depuis)');
  if (flag === '--details') {
    for (const [tick, name, ...args] of entry.actions) {
      console.log(`    ${(tick / 60).toFixed(1)} s ${name} ${args.join(' ')}`);
    }
  }
}
