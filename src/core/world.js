import { FIXED_DT } from '../config.js';
import {
  AFFINITIES,
  DIAMOND_UPGRADES,
  DIFFICULTY_HP,
  EARLY_CALL_GOLD,
  ELEMENT_UPGRADE,
  ELEMENTS,
  SELL_REFUND,
  SPLIT,
} from '../data/rules.js';
import { createEnemy, stepEnemy } from './enemy.js';
import { createPath } from './path.js';
import { createProjectile, stepProjectile } from './projectile.js';
import {
  baseRange,
  canEvolve,
  createTower,
  evolveTower,
  magicBoost,
  pickTarget,
  specializeTower,
  updateInRange,
} from './tower.js';

/**
 * State and rules of one level attempt. Call step() once per FIXED_DT; read `events` to react
 * (sounds, effects, diamonds) and empty it with takeEvents().
 */
export function createWorld(level, options = {}) {
  const {
    difficulty = 'medium',
    upgradeLevel = 0,
    unlockedElements = [],
    elementLevels = {},
    rangeLevel = 0,
    rateLevel = 0,
    purseLevel = 0,
    heartLevel = 0,
    // Extra enemy health multiplier, for balance checks.
    hpScale = 1,
  } = options;
  const path = createPath(level.path);
  // Fliers cut straight across.
  const flight = createPath(level.flight ?? [level.path[0], level.path.at(-1)]);
  const affinities = AFFINITIES[level.world] ?? {};
  const { waves } = level;
  const world = {
    level,
    path,
    flight,
    baseRange: baseRange(level, rangeLevel),
    waves,
    gold: level.initialGold + DIAMOND_UPGRADES.purse.bonus * purseLevel,
    lives: level.initialLives + DIAMOND_UPGRADES.hearts.bonus * heartLevel,
    maxLives: level.initialLives + DIAMOND_UPGRADES.hearts.bonus * heartLevel,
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
  // Enemies born during a tick join at its end, so that the blow that made them does not hit them.
  const born = [];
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

  function split(enemy) {
    for (const offset of [SPLIT.spread, -SPLIT.spread]) {
      const child = createEnemy(enemy.route, {
        type: 'splitlet',
        hp: enemy.maxHp * SPLIT.health,
        speed: enemy.speed * SPLIT.speed,
        gold: 1,
        livesCost: 1,
      });
      child.progress = Math.max(0, enemy.progress + offset);
      Object.assign(child, child.route.sample(child.progress));
      born.push(child);
      world.enemiesAlive += 1;
    }
  }

  function onDeath(enemy) {
    if (world.ended) return;
    world.enemiesAlive -= 1;
    world.gold += enemy.gold;
    emit('kill', { enemy });
    if (enemy.type === 'split') split(enemy);
    checkVictory();
  }

  function onEscape(enemy) {
    if (world.ended) return;
    world.enemiesAlive -= 1;
    world.lives -= enemy.livesCost;
    emit('leak', { enemy });
    if (world.lives <= 0) end(false);
    else checkVictory();
  }

  function spawn(stats) {
    const type = stats.type ?? 'standard';
    const enemy = createEnemy(type === 'eagle' ? flight : path, {
      ...stats,
      // Most levels set their own toughness: see tools/difficulty.mjs.
      hp: stats.hp * (level.hp?.[difficulty] ?? DIFFICULTY_HP[difficulty]) * hpScale,
      affinity: affinities[type],
    });
    world.enemies.push(enemy);
    world.enemiesAlive += 1;
    emit('spawn', { enemy });
  }

  // Each yield is a pause in seconds; only the pause before a wave ("gap") can be skipped.
  function* schedule() {
    for (const [index, wave] of waves.entries()) {
      yield { time: wave.delay, gap: true };
      // The counter moves when the wave leaves, not during the pause before it.
      world.waveIndex = index;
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

  /** The wave about to start, during the pause before it. */
  world.upcomingWave = () => (!world.ended && pending?.gap ? waves[world.waveIndex + 1] : null);

  world.canCallNextWave = () => !world.ended && !!pending?.gap && world.enemiesAlive <= 0;

  /** What calling the next wave now would pay. */
  world.earlyBonus = () =>
    world.canCallNextWave() && world.waveIndex >= 0 ? Math.ceil(pending.time * EARLY_CALL_GOLD) : 0;

  world.callNextWave = () => {
    if (!world.canCallNextWave()) return false;
    const gold = world.earlyBonus();
    if (gold) {
      world.gold += gold;
      emit('bonus', { gold });
    }
    resume();
    return true;
  };

  world.evolveCost = (tower) =>
    tower.level === 0 ? level.towerEvolveCost : level.towerEvolveCost2;

  world.build = (spot) => {
    if (world.ended || world.towers[spot] !== null || world.gold < level.towerCost) return false;
    world.gold -= level.towerCost;
    world.towers[spot] = createTower(level.spots[spot], level, {
      upgradeLevel,
      rangeLevel,
      rateLevel,
    });
    world.towers[spot].invested = level.towerCost;
    built.push(world.towers[spot]);
    emit('build', { cost: level.towerCost });
    return true;
  };

  world.evolve = (spot) => {
    const tower = world.towers[spot];
    if (world.ended || !tower || !canEvolve(tower)) return false;
    const cost = world.evolveCost(tower);
    if (world.gold < cost) return false;
    world.gold -= cost;
    tower.invested += cost;
    emit('evolve', { cost });
    return evolveTower(tower);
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
    const { cost } = ELEMENTS[element];
    if (world.gold < cost) return false;
    const power = 1 + ELEMENT_UPGRADE.bonus * (elementLevels[element] ?? 0);
    if (!specializeTower(tower, element, power)) return false;
    world.gold -= cost;
    tower.invested += cost;
    emit('specialize', { element, cost });
    return true;
  };

  // Towers, enemies, projectiles, range detection, then timers: range lags one tick behind.
  world.step = () => {
    if (world.ended) return;
    // Shots fired during this tick start moving on the next one.
    const flying = world.projectiles.length;

    for (const tower of built) {
      tower.cooldown -= FIXED_DT;
      tower.recharge -= FIXED_DT;
      if (tower.cooldown > 0) continue;
      const target = pickTarget(tower);
      if (!target) continue;
      world.projectiles.push(createProjectile(tower, target, magicBoost(tower, built)));
      tower.cooldown = 1 / tower.fireRate;
      emit('shot', { tower, target });
    }

    for (const enemy of world.enemies) {
      stepEnemy(enemy, FIXED_DT, { onDeath, onEscape });
    }

    const spent = new Set();
    const handlers = { onDeath, onEffect: emit };
    for (const projectile of world.projectiles.slice(0, flying)) {
      const outcome = stepProjectile(
        projectile,
        level.projectileSpeed,
        FIXED_DT,
        world.enemies,
        handlers,
      );
      if (!outcome) continue;
      spent.add(projectile);
      if (outcome === 'hit') emit('hit', { enemy: projectile.target });
    }

    for (const enemy of world.enemies) enemy.gone = enemy.removed;
    world.enemies = world.enemies.filter((enemy) => !enemy.gone);
    world.projectiles = world.projectiles.filter((projectile) => !spent.has(projectile));
    world.enemies.push(...born.splice(0));
    for (const tower of built) updateInRange(tower, world.enemies);

    if (pending) {
      pending.time -= FIXED_DT;
      if (pending.time <= 0) resume();
    }
  };

  world.takeEvents = () => world.events.splice(0);

  return world;
}
