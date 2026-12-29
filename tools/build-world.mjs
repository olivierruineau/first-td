// Builds and balances the six levels of a world from tools/worlds/<id>.json, into levels.json:
// places the tower spots, writes the waves, then tunes enemy health with the bots.
// Usage: node tools/build-world.mjs <id>. Overwrites the levels of that world.
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createPath } from '../src/core/path.js';
import {
  CHILDREN,
  childUpgrades,
  EXPERTS,
  FIRST_CAMPAIGN,
  margin,
  playLevel,
} from '../tests/support/bot.js';

const [, , worldId, only] = process.argv;
const spec = JSON.parse(readFileSync(new URL(`./worlds/${worldId}.json`, import.meta.url)));
const levelsFile = new URL('../src/data/levels.json', import.meta.url);
const tmp = (id) => `/tmp/first-td-world-${id}.json`;

// How much tougher than on medium a slow player's enemies could be, level by level.
const TARGETS = [1.14, 1.12, 1.1, 1.08, 1.06, 1.04];
const RANGE = 108;

/** Spots close to the road whose ranges overlap, found by trial and improvement. */
function placeSpots({ path: points, spotCount, flight }, seed) {
  let state = seed;
  const random = () => (state = (state * 48271) % 2147483647) / 2147483647;
  const path = createPath(points);
  const samples = [];
  for (let d = 0; d < path.length; d += 8) samples.push([path.sample(d), 1]);
  if (flight) {
    const air = createPath(flight);
    for (let d = 40; d < air.length - 40; d += 10) samples.push([air.sample(d), 1.6]);
  }
  const fine = [];
  for (let d = 0; d < path.length; d += 4) fine.push(path.sample(d));
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const candidates = [];
  for (let x = Math.min(...xs) - 60; x <= Math.max(...xs) + 60; x += 10) {
    for (let y = Math.min(...ys) - 50; y <= Math.max(...ys) + 60; y += 10) {
      const gap = Math.min(...fine.map((p) => Math.hypot(p.x - x, p.y - y)));
      if (gap < 52 || gap > 74) continue;
      if ([points[0], points.at(-1)].some(([ex, ey]) => Math.hypot(ex - x, ey - y) < 75)) continue;
      // Under the lowest road, in the middle, the next-wave button would hide the spot.
      const across = (x - Math.min(...xs)) / (Math.max(...xs) - Math.min(...xs));
      if (y > Math.max(...ys) + 10 && across > 0.22 && across < 0.78) continue;
      const covers = samples.map(([p]) => Math.hypot(p.x - x, p.y - y) <= RANGE);
      candidates.push({ x, y, covers });
    }
  }
  const VALUE = [0.8, 1, 0.2];
  const score = (set) =>
    samples.reduce((sum, [, weight], i) => {
      let n = 0;
      let value = 0;
      for (const c of set) if (c.covers[i]) value += VALUE[n++] ?? 0;
      return sum + value * weight;
    }, 0);
  const free = (c, set) => set.every((o) => Math.hypot(o.x - c.x, o.y - c.y) >= 85);
  let best = null;
  let bestScore = -1;
  for (let restart = 0; restart < 14; restart++) {
    const set = [];
    for (let tries = 0; set.length < spotCount && tries < 5000; tries++) {
      const c = candidates[Math.floor(random() * candidates.length)];
      if (free(c, set)) set.push(c);
    }
    let current = score(set);
    for (let improved = true; improved;) {
      improved = false;
      for (let i = 0; i < set.length; i++) {
        const others = set.filter((_, k) => k !== i);
        for (const c of candidates) {
          if (!free(c, others)) continue;
          const value = score([...others, c]);
          if (value > current + 1e-9) {
            set[i] = c;
            current = value;
            improved = true;
          }
        }
      }
    }
    if (current > bestScore) {
      bestScore = current;
      best = [...set];
    }
  }
  const first = (c) => c.covers.indexOf(true);
  return best.sort((a, b) => first(a) - first(b)).map((c) => [c.x, c.y]);
}

/** One wave per letter of the plan; `+` adds a boss on the way, `*` the final boss. */
function writeWaves(plan) {
  return plan.split(' ').map((code, i) => {
    const hp = 40 * 1.15 ** i;
    const count = 10 + i;
    const gold = 6 + Math.floor(i / 3);
    const base = {
      count,
      interval: Math.max(0.9, 1.3 - 0.05 * i),
      delay: i === 0 ? 6 : 19,
      hp: Math.round(hp),
      speed: 76 + i,
      gold,
      livesCost: i < 4 ? 1 : 2,
    };
    const kind = {
      S: {},
      F: { type: 'fast', hp: hp * 0.7, speed: 116, interval: 0.85, livesCost: 1 },
      A: {
        type: 'armored',
        count: Math.round(count * 0.6),
        interval: 1.5,
        speed: 64,
        gold: Math.round(gold / 0.6),
        livesCost: 2,
      },
      W: {
        type: 'swarm',
        count: Math.round(count * 2.2),
        interval: 0.35,
        hp: hp * 0.3,
        speed: 92,
        gold: Math.max(2, Math.round(gold * 0.45)),
        livesCost: 1,
      },
      E: {
        type: 'eagle',
        count: Math.round(count * 0.5),
        interval: 1.4,
        hp: hp * 0.6,
        speed: 66,
        gold: gold * 2,
        livesCost: 1,
      },
      M: { type: 'mole', count: Math.round(count * 0.7), interval: 1.3, hp: hp * 0.8, speed: 70 },
      R: {
        type: 'regen',
        count: Math.round(count * 0.5),
        interval: 1.6,
        hp: hp * 1.2,
        speed: 66,
        gold: gold * 2,
      },
      D: {
        type: 'split',
        count: Math.round(count * 0.5),
        interval: 1.6,
        hp: hp * 1.1,
        speed: 68,
        gold: gold * 2,
      },
    }[code[0]];
    const wave = { ...base, ...kind };
    wave.hp = Math.round(wave.hp);
    const boss = { hp: Math.round(hp * 5), speed: 55, gold: 25, livesCost: 3, diamonds: 14 };
    if (code.endsWith('+')) wave.boss = { ...boss, delayAfter: 2 };
    if (code.endsWith('*')) {
      wave.boss = {
        hp: Math.round(hp * 8),
        speed: 45,
        gold: 40,
        livesCost: 5,
        diamonds: 12,
        delayAfter: 3,
        final: true,
      };
    }
    return wave;
  });
}

// Novelties are weighed one by one, within these shares of their starting health.
const RANGES = {
  armored: [0.4, 1.6],
  swarm: [0.4, 1.8],
  eagle: [0.4, 1.3],
  mole: [0.4, 1.5],
  regen: [0.5, 2],
  split: [0.4, 1.5],
};

function tune(level, index) {
  const measure = () => margin(level, CHILDREN, childUpgrades(level));
  const scale = (factor) => {
    for (const wave of level.waves) {
      wave.hp = Math.max(1, Math.round(wave.hp * factor));
      if (wave.boss) wave.boss.hp = Math.max(1, Math.round(wave.boss.hp * factor));
    }
  };
  scale(measure() / TARGETS[index]);
  const last = level.waves.at(-1);
  const novelties = level.waves
    .filter((w) => RANGES[w.type])
    .map((w) => ({ part: w, low: w.hp * RANGES[w.type][0], high: w.hp * RANGES[w.type][1] }));
  novelties.push({ part: last.boss, low: last.hp * 4, high: last.hp * 14 });
  for (const { part, low, high } of novelties) {
    part.hp = 1;
    const without = measure();
    let [a, b] = [low, high];
    for (let i = 0; i < 5; i++) {
      part.hp = Math.round((a + b) / 2);
      if (measure() >= without * 0.93) a = part.hp;
      else b = part.hp;
    }
    part.hp = Math.max(1, Math.round(a));
  }
  scale(measure() / TARGETS[index]);
  const players = [...EXPERTS, ...CHILDREN];
  const killed = () =>
    players.some((p) => {
      const r = playLevel(level, 'medium', p, { ...FIRST_CAMPAIGN[level.id], hpScale: 1.02 });
      return r.win && !r.bossEscaped;
    });
  const boss = last.boss;
  while (!killed() && boss.hp > 200) boss.hp = Math.round(boss.hp * 0.93);

  const best = (difficulty) =>
    Math.max(...players.map((p) => playLevel(level, difficulty, p, spec.upgraded).lives));
  const easy = CHILDREN.map((p) => playLevel(level, 'simple', p, childUpgrades(level)).lives);
  const medium = CHILDREN.map((p) => playLevel(level, 'medium', p, childUpgrades(level)).lives);
  console.log(
    `L${level.id} marge ${measure().toFixed(2)} | moyen enfant ${medium.join('/')} | ` +
      `moyen amélioré ${best('medium')} | difficile amélioré ${best('hard')} | simple ${easy.join('/')}`,
  );
}

const data = JSON.parse(readFileSync(levelsFile));

if (only) {
  const index = spec.levels.findIndex((l) => l.id === Number(only));
  const level = data.levels[Number(only) - 1];
  tune(level, index);
  writeFileSync(tmp(only), JSON.stringify(level));
} else {
  spec.levels.forEach((entry, i) => {
    const { id, path, plan, flight } = entry;
    const [initialGold, towerCost, towerEvolveCost, towerEvolveCost2] = entry.economy;
    const flies = plan.includes('E') ? { flight: flight ?? [path[0], path.at(-1)] } : {};
    data.levels[id - 1] = {
      id,
      world: worldId,
      initialLives: 20,
      initialGold,
      towerCost,
      towerEvolveCost,
      towerEvolveCost2,
      towerDamage: 5,
      towerRange: 100,
      towerFireRate: 1,
      projectileSpeed: 300,
      path,
      spots: placeSpots({ ...entry, ...flies }, 11 + i * 7),
      ...flies,
      waves: writeWaves(plan),
    };
  });
  writeFileSync(levelsFile, `${JSON.stringify(data, null, 2)}\n`);
  await Promise.all(
    spec.levels.map(
      ({ id }) =>
        new Promise((done, fail) => {
          const child = spawn(
            process.execPath,
            [fileURLToPath(import.meta.url), worldId, String(id)],
            { stdio: 'inherit' },
          );
          child.on('exit', (code) => (code ? fail(new Error(`level ${id}`)) : done()));
        }),
    ),
  );
  for (const { id } of spec.levels) data.levels[id - 1] = JSON.parse(readFileSync(tmp(id)));
  writeFileSync(levelsFile, `${JSON.stringify(data, null, 2)}\n`);
}
