// Short lived drawings: blows, deaths, coins and what happens to towers. Nothing here changes the game.
import Phaser from 'phaser';
import { DEPTH } from './depth.js';

const INK = 0x1d1b26;
export const ELEMENT_COLORS = {
  ice: 0x7fd3ff,
  fire: 0xff7a1f,
  electric: 0xffe23d,
  sniper: 0x9ccf6a,
  bomb: 0xff6b4a,
  teleport: 0xc58cff,
  magic: 0x5ff0c4,
};

/** Tweens `target` then throws it away. */
const spend = (scene, target, props) =>
  scene.tweens.add({ targets: target, ...props, onComplete: () => target.destroy() });

export function fillWhite(sprite) {
  sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
}

export function tint(sprite, color) {
  sprite.setTintMode(Phaser.TintModes.MULTIPLY);
  if (color === null) sprite.clearTint();
  else sprite.setTint(color);
}

export function smoke(scene, x, y, size, dx = 0, dy = 0) {
  const cloud = scene.add
    .image(x, y, 'puff')
    .setDisplaySize(size * 0.5, size * 0.5)
    .setDepth(DEPTH.shot);
  spend(scene, cloud, {
    x: x + dx,
    y: y + dy - size * 0.2,
    displayWidth: size * 1.1,
    displayHeight: size * 1.1,
    alpha: 0,
    duration: 500,
    ease: 'Quad.easeOut',
  });
}

/** A star that pops and goes. */
export function pop(scene, x, y, size, duration = 200) {
  const star = scene.add.image(x, y, 'fx_star').setDepth(DEPTH.top);
  star.setDisplaySize(size, size);
  const full = star.scale;
  star.setScale(full * 0.25);
  spend(scene, star, { scale: full, angle: 60, alpha: 0.2, duration, ease: 'Back.easeOut' });
}

/** A ring that spreads from a point. */
function ring(scene, x, y, radius, fill, line, depth = DEPTH.range) {
  const k = scene.size;
  const shape = scene.add.graphics({ x, y }).setDepth(depth).setScale(0.45);
  shape.fillStyle(fill, 0.2).fillCircle(0, 0, radius);
  shape.lineStyle(6 * k, INK, 0.8).strokeCircle(0, 0, radius);
  shape.lineStyle(3 * k, line).strokeCircle(0, 0, radius);
  scene.tweens.add({ targets: shape, scale: 1, duration: 170, ease: 'Back.easeOut' });
  spend(scene, shape, { alpha: 0, delay: 190, duration: 200 });
}

/** Bits thrown out around a point. */
function scatter(scene, x, y, reach, count, make) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const bit = make(angle).setDepth(DEPTH.shot);
    spend(scene, bit, {
      x: x + Math.cos(angle) * reach,
      y: y + Math.sin(angle) * reach,
      alpha: 0,
      duration: 380,
      ease: 'Quad.easeOut',
    });
  }
}

export function frost(scene, x, y, radius) {
  const k = scene.size;
  ring(scene, x, y, radius, 0xbfeaff, 0xe3f7ff);
  scatter(scene, x, y, radius * 0.8, 8, (angle) =>
    scene.add
      .image(x, y, 'fx_shard')
      .setDisplaySize(18 * k, 18 * k)
      .setRotation(angle + Math.PI / 2),
  );
}

export function blast(scene, x, y, radius) {
  ring(scene, x, y, radius, 0xffb347, 0xffd84a);
  const boom = scene.add.image(x, y, 'fx_boom').setDepth(DEPTH.shot);
  boom.setDisplaySize(radius * 0.9, radius * 0.9);
  const full = boom.scale;
  boom.setScale(full * 0.4);
  scene.tweens.add({ targets: boom, scale: full, angle: 20, duration: 140, ease: 'Back.easeOut' });
  spend(scene, boom, { alpha: 0, delay: 170, duration: 200 });
}

/** A jagged bolt from enemy to enemy, outlined like the rest of the drawings. */
export function lightning(scene, points) {
  const k = scene.size;
  const zig = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const teeth = Math.max(2, Math.round(length / (22 * k)));
    for (let j = 0; j <= teeth; j++) {
      const t = j / teeth;
      const side = j === 0 || j === teeth ? 0 : (j % 2 ? 1 : -1) * 9 * k;
      zig.push({
        x: a.x + (b.x - a.x) * t - ((b.y - a.y) / length) * side,
        y: a.y + (b.y - a.y) * t + ((b.x - a.x) / length) * side,
      });
    }
  }
  const bolt = scene.add.graphics().setDepth(DEPTH.shot);
  for (const [width, color] of [
    [11, INK],
    [6, 0xffe23d],
    [2.2, 0xffffff],
  ]) {
    bolt.lineStyle(width * k, color);
    bolt.strokePoints(zig);
  }
  for (const point of points) pop(scene, point.x, point.y, 24 * k, 220);
  spend(scene, bolt, { alpha: 0, delay: 70, duration: 190 });
}

/** Where an enemy left from and where it lands: a violet whirl at each end. */
export function warp(scene, from, to) {
  const k = scene.size;
  for (const { x, y } of [from, to]) {
    const whirl = scene.add.graphics({ x, y }).setDepth(DEPTH.shot);
    for (const [width, color] of [
      [9, INK],
      [5, 0xd9a0ff],
    ]) {
      whirl.lineStyle(width * k, color);
      for (let i = 0; i < 3; i++) {
        whirl.beginPath();
        whirl.arc(0, 0, (10 + i * 6) * k, i * 2.1, i * 2.1 + 3.6);
        whirl.strokePath();
      }
    }
    spend(scene, whirl, { angle: 220, scale: 0.3, alpha: 0, duration: 340 });
  }
  const trail = scene.add.graphics().setDepth(DEPTH.shot);
  trail.lineStyle(4 * k, 0xd9a0ff, 0.8).lineBetween(from.x, from.y, to.x, to.y);
  spend(scene, trail, { alpha: 0, duration: 260 });
}

/** Where the gold counter of the HUD is, in the coordinates of the board. */
function purse(scene) {
  const icon = document.querySelector('.hud .stat img')?.getBoundingClientRect();
  const board = scene.game.canvas.getBoundingClientRect();
  const view = scene.cameras.main.worldView;
  if (!icon || !board.width) return { x: view.x, y: view.y };
  return {
    x: view.x + ((icon.left + icon.width / 2 - board.left) / board.width) * view.width,
    y: view.y + ((icon.top + icon.height / 2 - board.top) / board.height) * view.height,
  };
}

/** A coin that hops out, then flies to the gold counter. */
export function coin(scene, x, y, onArrive) {
  const side = 18 * scene.size;
  const piece = scene.add.image(x, y, 'coin').setDisplaySize(side, side).setDepth(DEPTH.top);
  const end = purse(scene);
  const via = {
    x: x + (Math.random() - 0.5) * 80,
    y: y - (50 + Math.random() * 40) * scene.size,
  };
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: 620,
    delay: Math.random() * 140,
    ease: 'Sine.easeIn',
    onUpdate: (tween) => {
      const t = tween.getValue();
      const u = 1 - t;
      piece.setPosition(
        u * u * x + 2 * u * t * via.x + t * t * end.x,
        u * u * y + 2 * u * t * via.y + t * t * end.y,
      );
    },
    onComplete: () => {
      piece.destroy();
      onArrive?.();
    },
  });
}

/** A fallen monster flashes, flattens, and goes up in smoke, leaving its gold. */
export function vanish(scene, sprite, { x, y, gold, final }, size, onArrive) {
  if (sprite) {
    const body = scene.add
      .image(sprite.x, sprite.y, sprite.texture.key, sprite.frame.name)
      .setDisplaySize(sprite.displayWidth, sprite.displayHeight)
      .setOrigin(sprite.originX, sprite.originY)
      .setFlipX(sprite.flipX)
      .setDepth(sprite.depth);
    fillWhite(body);
    spend(scene, body, {
      scaleX: body.scaleX * 1.3,
      scaleY: body.scaleY * 0.3,
      y: body.y + size * 0.2,
      delay: 50,
      duration: 110,
    });
  }
  scene.time.delayedCall(140, () => {
    pop(scene, x, y, size * 0.8);
    smoke(scene, x, y, size);
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2 + Math.random();
      smoke(scene, x, y, size * 0.45, Math.cos(angle) * size * 0.6, Math.sin(angle) * size * 0.4);
    }
    const count = final ? 9 : Phaser.Math.Clamp(Math.ceil(gold / 3), 1, 5);
    for (let i = 0; i < count; i++) coin(scene, x, y, onArrive);
  });
}

/** A new tower drops onto its spot in a puff of dust. */
export function dropIn(scene, parts, x, y) {
  const k = scene.size;
  for (const part of parts) {
    const full = part.scale;
    part.setPosition(x, y - 26 * k).setScale(full * 1.3);
    scene.tweens.add({ targets: part, y, scale: full, duration: 300, ease: 'Bounce.easeOut' });
  }
  ring(scene, x, y, 40 * k, 0xf3ead2, 0xf3ead2, DEPTH.spot);
}

/** An upgrade flashes and throws sparks. */
export function improve(scene, parts, x, y) {
  const k = scene.size;
  for (const part of parts) fillWhite(part);
  scene.time.delayedCall(90, () => parts.forEach((part) => part.active && tint(part, null)));
  scatter(scene, x, y, 42 * k, 7, () =>
    scene.add.image(x, y, 'fx_star').setDisplaySize(14 * k, 14 * k),
  );
}

/** A new power spreads in its own colour. */
export function empower(scene, element, x, y) {
  const k = scene.size;
  const color = ELEMENT_COLORS[element];
  ring(scene, x, y, 52 * k, color, color, DEPTH.shot);
  scatter(scene, x, y, 48 * k, 9, () =>
    scene.add.circle(x, y, 5 * k, color).setStrokeStyle(2 * k, INK),
  );
}

/** A sold tower shrinks away and gives some gold back. */
export function sellOff(scene, parts, x, y, onArrive) {
  for (const part of parts) spend(scene, part, { scale: 0, angle: 90, duration: 190 });
  smoke(scene, x, y, 54 * scene.size);
  for (let i = 0; i < 3; i++) coin(scene, x, y, onArrive);
}
