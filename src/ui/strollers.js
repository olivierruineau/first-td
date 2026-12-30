import SOLID from '../data/scenery.json';
import { facing, walkFrame } from '../view/walk.js';
import {
  createGround,
  createMarcher,
  createStroller,
  roadY,
  stepMarcher,
  stepStroller,
} from '../view/wander.js';

const SHEETS = Object.fromEntries(
  Object.entries(
    import.meta.glob('../../assets/sprites/*/walk/*.svg', {
      eager: true,
      query: '?url',
      import: 'default',
    }),
  ).map(([path, url]) => {
    const [, world, name] = path.match(/sprites\/(\w+)\/walk\/enemy_(\w+)\.svg$/);
    return [`${world}/${name}`, url];
  }),
);
// Bosses stay where they are on the maps, and splinters only come from a blob.
const NOT_WANDERING = ['final', 'boss', 'splitlet'];
// These pass over mountains, woods and water.
const FLYING = ['swarm', 'eagle', 'swamp/fast'];
const flies = (world, name) => FLYING.includes(name) || FLYING.includes(`${world}/${name}`);
const PARADE = ['a', 'b', 'fast', 'c', 'armored', 'boss', 'swarm'];
// Widths as shares of the screen, in cqw.
const SIZES = { swarm: 5, fast: 6, boss: 11, eagle: 8 };
const STRIDE = 9;
// Picture units in one cqw.
const UNIT = 12.8;

const namesOf = (world) =>
  Object.keys(SHEETS)
    .filter((key) => key.startsWith(`${world}/`))
    .map((key) => key.split('/')[1])
    .filter((name) => !NOT_WANDERING.includes(name));

function sprite(container, world, name) {
  const element = document.createElement('i');
  const size = SIZES[name] ?? 6.6;
  element.style.cssText = `width:${size}cqw;height:${size}cqw;background-image:url("${SHEETS[`${world}/${name}`]}")`;
  container.append(element);
  /** Puts the feet at (x, y) and shows the pose heading (dx, dy). */
  return (x, y, dx, dy, walked, standing) => {
    const { row, flip } = facing(dx, dy);
    const column = walkFrame(row, walked, STRIDE) % 3;
    element.style.backgroundPosition = standing ? '50% 0%' : `${column * 50}% ${row * 25}%`;
    element.style.transform = `translate(${x / UNIT - size / 2}cqw, ${y / UNIT - size * 0.85}cqw)${flip && !standing ? ' scaleX(-1)' : ''}`;
    element.style.zIndex = Math.round(y);
  };
}

/**
 * Brings `container` to life until it leaves the page: monsters of `world` wandering about, or
 * marching along the road of the title scene.
 */
export function animateStrollers(container, world, { march = false } = {}) {
  const names = march ? PARADE : namesOf(world);
  const land = march ? null : createGround(SOLID[world]);
  const sky = march ? null : createGround();
  const actors = names.map((name, i) => {
    const ground = !march && flies(world, name) ? sky : land;
    return {
      draw: sprite(container, world, name),
      ground,
      state: march
        ? createMarcher(Math.random, i, names.length)
        : createStroller(Math.random, ground, i, names.length),
    };
  });
  let last = null;
  function frame(time) {
    if (!container.isConnected) return;
    const dt = last === null ? 0 : Math.min((time - last) / 1000, 0.1);
    last = time;
    for (const { draw, state, ground } of actors) {
      if (march) {
        stepMarcher(state, dt);
        const { x, offset, walked } = state;
        draw(x, roadY(x) + offset, 20, roadY(x + 20) - roadY(x), walked, false);
      } else {
        stepStroller(state, dt, ground, Math.random);
        const { x, y, dx, dy, walked, pause } = state;
        draw(x, y, dx, dy, walked, pause > 0);
      }
    }
    requestAnimationFrame(frame);
  }
  frame(performance.now());
}
