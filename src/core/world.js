import { FIXED_DT } from '../config.js';
import { DIFFICULTY_HP, SELL_REFUND } from '../data/rules.js';
import { createEnemy, stepEnemy } from './enemy.js';
import { createPath } from './path.js';
import { createProjectile, stepProjectile } from './projectile.js';
import {
  canEvolve,
  createTower,
  evolveTower,
  pickTarget,
  specializeTower,
  updateInRange,
} from './tower.js';
import { generateWaves } from './waves.js';

/**
 * State and rules of one level attempt. Call step() once per FIXED_DT; read `events` to react
 * (sounds, effects, diamonds) and empty it with takeEvents().
 *
 * `godotQuirks` reproduces two godot-final bugs, only to compare both versions:
 * every tower detects with the range of the last one built or evolved, and an enemy hit twice
 * in the same tick is counted twice.
 */
export function createWorld(level, options = {}) {
  const {
    difficulty = 'medium',
    upgradeLevel = 0,
    unlockedElements = [],
    godotQuirks = false,
  } = options;
  const path = createPath(level.path);
  const waves = level.waves ?? generateWaves(level.waveGenerator, level.id);
  const world = {
    level,
    path,
    waves,
    gold: level.initialGold,
    lives: level.initialLives,
    waveIndex: -1,
    enemiesAlive: 0,
    enemies: [],
    projectiles: [],
    towers: level.spots.map(() => null),
    ended: false,
    victory: false,
    events: [],
  };
  const built = [];
  const counted = new WeakSet();
  let lastRange = level.towerRange;
  let wavesDone = false;
  let pending = null;

  const emit = (type, detail) => world.events.push({ type, ...detail });

  function end(victory) {
    world.ended = true;
    world.victory = victory;
    emit(victory ? 'victory' : 'defeat');
  }

  function checkVictory() {
    if (!world.ended && wavesDone && world.enemiesAlive <= 0) end(true);
  }

  /** Whether this death or escape counts: the first one only, except with `godotQuirks`. */
  function settle(enemy) {
    if (world.ended || (!godotQuirks && counted.has(enemy))) return false;
    counted.add(enemy);
    return true;
  }

  function onDeath(enemy) {
    if (!settle(enemy)) return;
    world.enemiesAlive -= 1;
    world.gold += enemy.gold;
    emit('kill', { enemy });
    if (enemy.diamonds > 0) emit('diamonds', { amount: enemy.diamonds });
    checkVictory();
  }

  function onEscape(enemy) {
    if (!settle(enemy)) return;
    world.enemiesAlive -= 1;
    world.lives -= enemy.livesCost;
    emit('leak', { enemy });
    if (world.lives <= 0) end(false);
    else checkVictory();
  }

  function spawn(stats) {
    const enemy = createEnemy(path, { ...stats, hp: stats.hp * DIFFICULTY_HP[difficulty] });
    world.enemies.push(enemy);
    world.enemiesAlive += 1;
    emit('spawn', { enemy });
  }

  // Each yield is a pause in seconds; only the pause before a wave ("gap") can be skipped.
  function* schedule() {
    for (const [index, wave] of waves.entries()) {
      world.waveIndex = index;
      yield { time: wave.delay, gap: true };
      for (let n = 0; n < wave.count; n++) {
        spawn(wave);
        yield { time: wave.interval };
      }
      if (wave.boss) {
        yield { time: wave.boss.delayAfter };
        spawn({ ...wave.boss, type: 'boss' });
      }
    }
    wavesDone = true;
    checkVictory();
  }

  const script = schedule();
  const resume = () => {
    pending = script.next().value ?? null;
  };
  resume();

  world.canCallNextWave = () => !world.ended && !!pending?.gap && world.enemiesAlive <= 0;

  world.callNextWave = () => {
    if (!world.canCallNextWave()) return false;
    resume();
    return true;
  };

  world.evolveCost = (tower) =>
    tower.level === 0 ? level.towerEvolveCost : level.towerEvolveCost2;

  world.build = (spot) => {
    if (world.ended || world.towers[spot] !== null || world.gold < level.towerCost) return false;
    world.gold -= level.towerCost;
    world.towers[spot] = createTower(level.spots[spot], level, upgradeLevel);
    world.towers[spot].invested = level.towerCost;
    built.push(world.towers[spot]);
    lastRange = world.towers[spot].range;
    return true;
  };

  world.evolve = (spot) => {
    const tower = world.towers[spot];
    if (world.ended || !tower || !canEvolve(tower)) return false;
    const cost = world.evolveCost(tower);
    if (world.gold < cost) return false;
    world.gold -= cost;
    tower.invested += cost;
    evolveTower(tower);
    lastRange = tower.range;
    return true;
  };

  world.sellValue = (tower) => Math.floor(tower.invested * SELL_REFUND);

  world.sell = (spot) => {
    const tower = world.towers[spot];
    if (world.ended || !tower) return false;
    world.gold += world.sellValue(tower);
    world.towers[spot] = null;
    built.splice(built.indexOf(tower), 1);
    return true;
  };

  world.specialize = (spot, element) => {
    const tower = world.towers[spot];
    if (world.ended || !tower || !unlockedElements.includes(element)) return false;
    return specializeTower(tower, element);
  };

  // The order below mirrors a godot-final frame: towers, enemies, projectiles, range detection,
  // then timers.
  world.step = () => {
    if (world.ended) return;
    // Shots fired during this tick start moving on the next one.
    const flying = world.projectiles.length;

    for (const tower of built) {
      tower.cooldown -= FIXED_DT;
      if (tower.cooldown > 0) continue;
      const target = pickTarget(tower);
      if (!target) continue;
      world.projectiles.push(createProjectile(tower, target));
      tower.cooldown = 1 / tower.fireRate;
      emit('shot', { tower });
    }

    for (const enemy of world.enemies) {
      stepEnemy(enemy, path, FIXED_DT, { onDeath, onEscape });
    }

    const spent = new Set();
    for (const projectile of world.projectiles.slice(0, flying)) {
      if (stepProjectile(projectile, level.projectileSpeed, FIXED_DT, world.enemies, onDeath)) {
        spent.add(projectile);
        if (!projectile.target.gone) emit('hit');
      }
    }

    for (const enemy of world.enemies) enemy.gone = enemy.removed;
    world.enemies = world.enemies.filter((enemy) => !enemy.gone);
    world.projectiles = world.projectiles.filter((projectile) => !spent.has(projectile));
    for (const tower of built) {
      updateInRange(tower, world.enemies, godotQuirks ? lastRange : tower.range);
    }

    if (pending) {
      pending.time -= FIXED_DT;
      if (pending.time <= 0) resume();
    }
  };

  world.takeEvents = () => world.events.splice(0);

  return world;
}
