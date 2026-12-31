// Sets how tough the monsters are, level by level, from what two kinds of players
// can beat: one placing towers without thinking, who must lose medium, and a very good one, who must
// still win it. Writes `hp` in levels.json and the winning strategies used by the tests.
// Usage: npm run difficulty
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { CHILDREN, FIRST_CAMPAIGN, playLevel, spotOrders } from '../tests/support/bot.js';
import { DIFFICULTY_HP, ELEMENTS } from '../src/data/rules.js';

const LEVELS = new URL('../src/data/levels.json', import.meta.url);
const STRATEGIES = new URL('../tests/support/strategies.json', import.meta.url);
const WORKERS = 4;
// How far above the thoughtless player each world's medium may go.
const CEILING = { forest: 1.25, mountain: 1.35, plains: 1.45, swamp: 1.55, volcano: 1.65 };
// Share of what the best player can beat that medium asks for.
const DEMAND = 0.85;
// The first levels teach the game: they stay within anyone's reach.
const LESSONS = { 1: { medium: 1.5, hard: 1.8 }, 2: { medium: 1.42, hard: 1.65 } };
const POWERS = [
  null,
  [],
  ['ice', 'bomb', 'electric', 'sniper', 'teleport'],
  ['ice'],
  ['fire'],
  ['electric'],
  ['ice', 'fire'],
  ['ice', 'electric'],
  ['fire', 'electric'],
  ['sniper', 'ice'],
  ['ice', 'bomb'],
  ['ice', 'sniper', 'fire'],
  ['ice', 'magic', 'fire'],
];

/** The level without what this tool wrote before. */
const bare = (level) => Object.fromEntries(Object.entries(level).filter(([key]) => key !== 'hp'));

/** The largest multiplier of the health on medium that `beats` accepts, above `from`. */
function limit(beats, from) {
  if (!beats(from)) return null;
  let low = from;
  let high = 8;
  for (let i = 0; i < 9; i++) {
    const middle = (low + high) / 2;
    if (beats(middle)) low = middle;
    else high = middle;
  }
  return low;
}

const wins = (level, options, player) => (hpScale) =>
  playLevel(level, 'medium', player, { ...options, hpScale }).win;

function measure(level) {
  const campaign = FIRST_CAMPAIGN[level.id];
  const offered = Object.keys(ELEMENTS).filter((id) => ELEMENTS[id].introLevel <= level.id);
  const thoughtless = Math.max(...CHILDREN.map((p) => limit(wins(level, campaign, p), 0.2) ?? 0.2));

  // Whoever thinks may also play that way.
  let best = 0.2;
  let strategy = null;
  for (const player of CHILDREN) {
    const found = limit(wins(level, campaign, player), best * 1.02);
    if (found) [best, strategy] = [found, { player }];
  }
  for (const towersBeforeUpgrading of [1, 2, 3, 4, 5, 7, 99]) {
    for (const powers of POWERS) {
      if (powers?.some((id) => !offered.includes(id) && id !== 'teleport')) continue;
      for (const callEarly of [false, true]) {
        const options = { towersBeforeUpgrading, callEarly };
        if (powers?.length) options.choice = powers;
        else if (powers) options.maxElements = 0;
        const found = limit(wins(level, { ...campaign, ...options }, 'expert'), best * 1.02);
        if (found) [best, strategy] = [found, options];
      }
    }
  }
  // Then where to stand, with the best way of spending found so far and the usual good ones.
  const ways = [
    strategy,
    { towersBeforeUpgrading: 1, callEarly: true, choice: POWERS[2] },
    { towersBeforeUpgrading: 2, callEarly: true, choice: ['ice', 'bomb'] },
  ];
  for (const way of ways) {
    const { choice } = way ?? {};
    if (!way || choice?.some((id) => !offered.includes(id) && id !== 'teleport')) continue;
    for (const order of spotOrders(level)) {
      const options = { ...way, order };
      const player = way.player ?? 'expert';
      const found = limit(wins(level, { ...campaign, ...options }, player), best * 1.02);
      if (found) [best, strategy] = [found, options];
    }
  }
  // As multipliers of the base health, not of medium.
  const scale = DIFFICULTY_HP.medium;
  return { id: level.id, thoughtless: thoughtless * scale, best: best * scale, strategy };
}

function choose(level, { id, thoughtless, best }) {
  if (LESSONS[id]) return LESSONS[id];
  // Easy stays within reach of whoever places towers anyhow.
  const simple = Math.min(DIFFICULTY_HP.simple, thoughtless * 0.85);
  // Medium: out of that reach, and within that of the best play found, when there is room between.
  const floor = thoughtless * 1.05;
  const ceiling = Math.min(best * DEMAND, thoughtless * CEILING[level.world]);
  // The measure is a little low: a step of 3 % makes sure the careless do not slip through.
  const medium = Math.max(ceiling, Math.min(floor, Math.max(best * 0.98, thoughtless * 1.03)));
  // Hard asks for a quarter more, without going past what was found winnable.
  const hard = Math.max(medium * 1.12, Math.min(medium * 1.25, best * 0.98));
  return {
    simple: Number(simple.toFixed(2)),
    medium: Number(medium.toFixed(2)),
    hard: Number(hard.toFixed(2)),
  };
}

const share = process.argv[2];
const { levels } = JSON.parse(readFileSync(LEVELS, 'utf8'));

if (share !== undefined) {
  const mine = levels.filter((level) => level.id % WORKERS === Number(share));
  process.stdout.write(JSON.stringify(mine.map((level) => measure(bare(level)))));
} else {
  const run = (k) =>
    new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [process.argv[1], String(k)]);
      let text = '';
      child.stdout.on('data', (data) => (text += data));
      child.stderr.pipe(process.stderr);
      child.on('close', (code) => (code ? reject(new Error(`worker ${k}`)) : resolve(text)));
    });
  const measures = (await Promise.all([...Array(WORKERS).keys()].map(run)))
    .flatMap((text) => JSON.parse(text))
    .sort((a, b) => a.id - b.id);

  const data = JSON.parse(readFileSync(LEVELS, 'utf8'));
  for (const measured of measures) {
    const level = data.levels[measured.id - 1];
    level.hp = choose(level, measured);
    const { simple = DIFFICULTY_HP.simple, medium, hard } = level.hp;
    const short = measured.best < medium ? '  (needs one more upgrade)' : '';
    console.log(
      `niveau ${measured.id} : au hasard ${measured.thoughtless.toFixed(2)}, au mieux ` +
        `${measured.best.toFixed(2)} → simple ${simple}, moyen ${medium}, difficile ${hard}${short}`,
    );
  }
  writeFileSync(LEVELS, `${JSON.stringify(data, null, 2)}\n`);
  const strategies = Object.fromEntries(measures.map((m) => [m.id, m.strategy ?? {}]));
  writeFileSync(STRATEGIES, `${JSON.stringify(strategies)}\n`);
}
