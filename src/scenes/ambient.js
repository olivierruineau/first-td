// A little life in the scenery: trees and wheat sway, snow falls, bubbles and smoke rise.
import { DEPTH } from './depth.js';

const between = (from, to) => from + Math.random() * (to - from);
// Never more than this many moving pieces.
const MOST = 14;

/** Rocks an image around its foot. */
function sway(scene, image, angle) {
  const height = image.displayHeight;
  image.setOrigin(0.5, 0.86).setY(image.y + height * 0.36);
  image.setAngle(-angle);
  scene.tweens.add({
    targets: image,
    angle,
    duration: between(1600, 2600),
    ease: 'Sine.easeInOut',
    yoyo: true,
    repeat: -1,
  });
}

/** Something that rises or falls, fades, and starts over. */
function drift(scene, shape, { dx, dy, duration }) {
  const { x, y, alpha } = shape;
  scene.tweens.add({
    targets: shape,
    x: x + dx,
    y: y + dy,
    alpha: 0,
    duration,
    delay: between(0, duration),
    repeat: -1,
    onRepeat: () => shape.setPosition(x, y).setAlpha(alpha),
  });
}

/** `pieces` are the images of the scenery, each with the `name` of what it shows. */
export function animateScenery(scene, world, pieces, view) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const named = (...names) =>
    pieces
      .filter((piece) => names.includes(piece.name))
      .filter((_, i, all) => i % Math.ceil(all.length / MOST) === 0);
  const k = scene.size;

  if (world === 'forest') {
    named('tree_oak', 'tree_oak_b', 'tree_pine', 'tree_pine_b').forEach((p) =>
      sway(scene, p.image, 2.2),
    );
  }
  if (world === 'plains') named('wheat', 'wheat_b').forEach((p) => sway(scene, p.image, 4));
  if (world === 'mountain') {
    for (let i = 0; i < 22; i++) {
      const flake = scene.add
        .circle(
          view.x + between(0, view.width),
          view.y + between(0, view.height * 0.8),
          between(1.8, 3.2) * k,
          0xffffff,
        )
        .setStrokeStyle(1, 0x97a5b8)
        .setDepth(DEPTH.top);
      drift(scene, flake, { dx: between(-30, 30), dy: between(80, 160), duration: 4200 });
    }
  }
  if (world === 'swamp') {
    for (const { image } of named('bubbles', 'lilypads')) {
      const bubble = scene.add
        .circle(image.x, image.y, 3.5 * k, 0xbfe6d8, 0.8)
        .setStrokeStyle(1.5, 0x1d1b26)
        .setDepth(DEPTH.decor);
      drift(scene, bubble, { dx: between(-6, 6), dy: -28, duration: 2000 });
    }
  }
  if (world === 'volcano') {
    for (const { name, image } of named('vent', 'cone', 'lava_pool')) {
      const ember = name === 'lava_pool';
      const shape = scene.add
        .circle(
          image.x,
          image.y - (ember ? 0 : image.displayHeight * 0.25),
          (ember ? 2.5 : 6) * k,
          ember ? 0xffb02e : 0xd8cccc,
          ember ? 1 : 0.7,
        )
        .setDepth(DEPTH.decor);
      drift(scene, shape, { dx: between(-14, 14), dy: -55, duration: ember ? 1800 : 3000 });
    }
  }
}
