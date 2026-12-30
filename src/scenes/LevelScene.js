import Phaser from 'phaser';
import { canEvolve, pickTarget } from '../core/tower.js';
import { ELEMENTS, TOWER } from '../data/rules.js';
import { growForest } from '../view/forest.js';
import { frameLevel, markerPoint } from '../view/layout.js';
import { drawRoad } from '../view/road.js';
import { facing, walkFrame } from '../view/walk.js';
import { WORLD_LOOK } from '../view/worlds.js';
import { animateScenery } from './ambient.js';
import { preloadAssets, worldLoaded } from './assets.js';
import { DEPTH } from './depth.js';
import * as effects from './effects.js';

const ENEMY_VARIANTS = ['enemy_a', 'enemy_b', 'enemy_c'];
// Drawn size of each sprite canvas, in world units.
// `stride` is the distance walked between two poses.
const ENEMY_STYLE = {
  standard: { size: 60 },
  fast: { size: 56, texture: 'enemy_fast', stride: 11 },
  armored: { size: 60, texture: 'enemy_armored' },
  swarm: { size: 44, texture: 'enemy_swarm', stride: 5 },
  eagle: { size: 70, texture: 'enemy_eagle', stride: 12 },
  mole: { size: 58, texture: 'enemy_mole' },
  regen: { size: 66, texture: 'enemy_regen' },
  split: { size: 66, texture: 'enemy_split' },
  splitlet: { size: 44, texture: 'enemy_splitlet', stride: 7 },
  boss: { size: 90, texture: 'enemy_boss', stride: 11 },
  final: { size: 112, texture: 'enemy_final', stride: 13 },
};
const STRIDE = 9;
const TOWER_SIZE = 60;
// Specialisations that still point a weapon at their target.
const AIMED = [null, 'sniper', 'bomb'];
const SHOT_SIZE = 30;
// Radians per millisecond at which a weapon follows its target.
const TURN_SPEED = 0.012;
const SPOT_RADIUS = 24;
const TOUCH_RADIUS = 36;
const SOUND_GAP_MS = 70;
const REFERENCE_WIDTH = 800;
const MAX_SIZE = 1.35;

/** Draws the current session and forwards taps on spots; holds no game rule. */
export class LevelScene extends Phaser.Scene {
  constructor(app) {
    super('level');
    this.app = app;
  }

  preload() {
    this.spots = null;
    const world = this.app.session?.level.world;
    preloadAssets(this, world);
    if (world && !worldLoaded(this, world)) {
      this.loading = this.label(this.scale.width / 2, this.scale.height / 2, 'Chargement…', 36);
    }
  }

  create() {
    this.loading?.destroy();
    this.session = this.app.session;
    this.spots = null;
    if (!this.session) return;
    const { level } = this.session;
    // Another world was asked for while this one was loading.
    if (!worldLoaded(this, level.world)) return this.scene.restart();
    const view = frameLevel(level);
    const look = WORLD_LOOK[level.world];
    this.world = level.world;
    this.view = view;
    // Large maps are shown smaller, so what matters on them is drawn bigger.
    this.size = Phaser.Math.Clamp(view.width / REFERENCE_WIDTH, 1, MAX_SIZE);
    this.cameras.main.setZoom(this.scale.width / view.width);
    this.cameras.main.centerOn(view.x + view.width / 2, view.y + view.height / 2);
    this.enemySprites = new Map();
    this.shotSprites = new Map();
    this.lastPlayed = {};

    const ground = look.ground.texture
      ? this.add.tileSprite(view.x, view.y, view.width, view.height, look.ground.texture)
      : this.add.rectangle(view.x, view.y, view.width, view.height, look.ground.color);
    ground.setOrigin(0).setDepth(DEPTH.ground);
    drawRoad(this.add.graphics().setDepth(DEPTH.path), level.path, level.world, this.size);
    this.drawEnds(level.path);
    const pieces = this.drawScenery(growForest(level, view, look.scenery), look.floor);
    animateScenery(this, level.world, pieces, view);
    this.waveSeen = -1;
    if (level.flight) this.drawFlight(level.flight);
    this.spots = level.spots.map(([x, y], index) => this.createSpot(x, y, index));
    this.range = this.add.graphics().setDepth(DEPTH.range);
    this.overlay = this.add.graphics().setDepth(DEPTH.top);

    this.input.off('pointerup');
    this.input.on('pointerup', (_pointer, over) => {
      if (this.session.world.ended || this.session.paused) return;
      this.session.selected = over.length ? over[0].spotIndex : null;
    });
  }

  /** Texture of the current world. */
  skin(name) {
    return `${this.world}/${name}`;
  }

  drawScenery({ groves, pieces }, { color, alpha }) {
    const floor = this.add.graphics().setDepth(DEPTH.floor);
    floor.fillStyle(color, alpha * 0.8);
    for (const { x, y, radius } of groves) {
      floor.fillPoints(patch(x, y, radius + 24, radius * 0.75 + 20), true);
    }
    // Pieces come back to front, which is also the order they are added in.
    return pieces.map(({ name, x, y, scale, flip }) => ({
      name,
      image: this.add
        .image(x, y, this.skin(name))
        .setDisplaySize(160 * scale, 160 * scale)
        .setFlipX(flip)
        .setDepth(DEPTH.decor),
    }));
  }

  /** Where the eagles fly, so that towers can be placed under it. */
  drawFlight([from, to]) {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const g = this.add.graphics().setDepth(DEPTH.floor);
    g.fillStyle(0x7d2a86, 0.75);
    for (let d = 30; d < length - 20; d += 22) {
      const t = d / length;
      g.fillCircle(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, 5);
    }
  }

  /** The cave the monsters leave and the house they are after. */
  drawEnds(path) {
    const stand = (end, next, name, size) => {
      const [x, y] = markerPoint(end, next, this.view, this.size);
      return this.add
        .image(x, y, this.skin(name))
        .setDisplaySize(size * this.size, size * this.size)
        .setDepth(DEPTH.spot - 0.1);
    };
    this.lair = stand(path[0], path[1], 'lair', 96);
    this.home = stand(path.at(-1), path.at(-2), 'home', 100);
  }

  label(x, y, text, size) {
    return this.add
      .text(x, y, text, {
        fontFamily: 'Fredoka, system-ui, sans-serif',
        fontStyle: 'bold',
        fontSize: `${size}px`,
        color: '#ffffff',
        stroke: '#1a1f2e',
        strokeThickness: 4,
        resolution: 2,
      })
      .setOrigin(0.5);
  }

  createSpot(x, y, index) {
    const side = SPOT_RADIUS * 2.5 * this.size;
    const base = this.add
      .image(x, y, this.skin('spot'))
      .setDisplaySize(side, side)
      .setDepth(DEPTH.spot);
    const plus = this.add.graphics({ x, y }).setDepth(DEPTH.spot);
    plus.fillStyle(0x2f7d32).fillRect(-10, -3.5, 20, 7).fillRect(-3.5, -10, 7, 20);
    plus.setScale(this.size);
    this.tweens.add({
      targets: plus,
      scale: 1.2 * this.size,
      duration: 600,
      yoyo: true,
      repeat: -1,
    });
    const radius = TOUCH_RADIUS * this.size;
    const zone = this.add.zone(x, y, radius * 2, radius * 2);
    zone.setInteractive(
      new Phaser.Geom.Circle(radius, radius, radius),
      Phaser.Geom.Circle.Contains,
    );
    zone.spotIndex = index;
    return { x, y, base, plus, body: null, top: null, tower: null };
  }

  update(_time, delta) {
    const { session } = this;
    // A restart requested by the app only takes effect on the next frame.
    if (!this.spots || session !== this.app.session) return;
    for (const event of session.advance(delta / 1000)) this.react(event);
    if (session.world.waveIndex > this.waveSeen) {
      this.waveSeen = session.world.waveIndex;
      this.rouse();
    }
    this.syncSpots(session.world);
    if (!session.paused) this.aim(delta);
    this.syncEnemies(session.world.enemies);
    this.syncShots(session.world.ended ? [] : session.world.projectiles);
    this.drawRange(session);
    this.app.ui.hud.update(session);
  }

  react({ type, enemy, tower, target, x, y, radius, points, from, to, gold }) {
    if (type === 'bonus') this.app.ui.hud.toast(`Vague en avance : +${gold} or`);
    if (type === 'spawn' && enemy.final) {
      this.app.ui.hud.toast('BOSS FINAL !');
      this.cameras.main.shake(350, 0.005);
    }
    if (type === 'frost') effects.frost(this, x, y, radius);
    if (type === 'blast') effects.blast(this, x, y, radius);
    if (type === 'warp') effects.warp(this, from, to);
    if (type === 'chain') effects.lightning(this, points);
    if (type === 'shot') {
      this.fire(tower, target);
      this.play('shoot', 0.25);
    }
    if (type === 'hit') {
      this.play('impact', 0.3);
      const struck = this.enemySprites.get(enemy);
      if (struck) struck.flashUntil = this.time.now + 60;
    }
    if (type === 'victory' || type === 'defeat') this.play(type, 0.8);
    if (type === 'kill') {
      const size = ENEMY_STYLE[enemy.final ? 'final' : enemy.type].size * this.size;
      effects.vanish(this, this.enemySprites.get(enemy), enemy, size, () =>
        this.app.ui.hud.bumpGold(),
      );
      this.float(enemy.x, enemy.y - 12 * this.size, `+${enemy.gold}`, '#ffd84a', 17);
    }
    if (type === 'kill' && enemy.type === 'boss') this.app.ui.hud.toast('Boss vaincu !');
    if (type === 'leak') {
      this.shudder(this.home, 9);
      this.cameras.main.shake(220, 0.006);
      this.app.ui.hud.hurt();
      this.float(enemy.x, enemy.y, `-${enemy.livesCost}`, '#ff6b5e', 26);
    }
  }

  shudder(image, angle) {
    this.tweens.add({
      targets: image,
      angle: { from: -angle, to: angle },
      duration: 70,
      yoyo: true,
      repeat: 2,
      onComplete: () => image.setAngle(0),
    });
  }

  rouse() {
    this.shudder(this.lair, 4);
    for (const side of [-1, 1]) {
      effects.smoke(this, this.lair.x + side * 24 * this.size, this.lair.y, 34 * this.size);
    }
  }

  float(x, y, text, color, size) {
    const label = this.label(x, y - 10, text, size)
      .setColor(color)
      .setDepth(DEPTH.top);
    this.tweens.add({
      targets: label,
      y: y - 45,
      alpha: 0,
      duration: 800,
      onComplete: () => label.destroy(),
    });
  }

  play(key, volume) {
    if (this.app.muted) return;
    if (this.time.now - (this.lastPlayed[key] ?? -SOUND_GAP_MS) < SOUND_GAP_MS) return;
    this.lastPlayed[key] = this.time.now;
    this.sound.play(key, { volume });
  }

  syncSpots(world) {
    const affordable = world.gold >= world.level.towerCost;
    this.spots.forEach((spot, i) => {
      const tower = world.towers[i];
      spot.plus.setVisible(!tower && affordable);
      if (affordable) spot.base.clearTint();
      else spot.base.setTint(0x9a9aa4);
      if (spot.tower !== tower) {
        if (spot.tower && !tower) {
          effects.sellOff(this, [spot.body, spot.top], spot.x, spot.y, () =>
            this.app.ui.hud.bumpGold(),
          );
        } else {
          spot.body?.destroy();
          spot.top?.destroy();
        }
        spot.pips?.destroy();
        spot.aura?.destroy();
        spot.aura = null;
        spot.body = tower ? this.addTowerPart(spot, this.skin('tower_lvl0_base')) : null;
        spot.top = tower ? this.addTowerPart(spot, this.skin('tower_lvl0_top')) : null;
        spot.pips = tower ? this.add.graphics().setDepth(DEPTH.tower) : null;
        spot.tower = tower;
        spot.look = null;
      }
      if (!tower) return;
      const look = tower.element ? `tower_${tower.element}` : `tower_lvl${tower.level}`;
      if (spot.look !== look) {
        const before = spot.look;
        spot.look = look;
        spot.body.setTexture(this.skin(`${look}_base`));
        spot.top.setTexture(this.skin(`${look}_top`));
        // Elements are round: only weapons point somewhere.
        if (!AIMED.includes(tower.element)) spot.top.setRotation(0);
        this.drawPips(spot, tower);
        const parts = [spot.body, spot.top];
        if (!before) effects.dropIn(this, parts, spot.x, spot.y);
        else if (tower.element) effects.empower(this, tower.element, spot.x, spot.y);
        else effects.improve(this, parts, spot.x, spot.y);
        // The towers inside this circle hit harder.
        if (tower.element === 'magic') {
          spot.aura = this.add
            .circle(spot.x, spot.y, ELEMENTS.magic.radius, 0x8fffd8, 0.1)
            .setStrokeStyle(2, 0x8fffd8, 0.7)
            .setDepth(DEPTH.floor);
        }
      }
    });
  }

  addTowerPart({ x, y }, texture) {
    const size = TOWER_SIZE * this.size;
    return this.add.image(x, y, texture).setDisplaySize(size, size).setDepth(DEPTH.tower);
  }

  /** Rotation that points a weapon, drawn upwards, at `target`. */
  bearing(from, target) {
    return Math.atan2(target.y - from.y, target.x - from.x) + Math.PI / 2;
  }

  /** Weapons follow the enemy they are about to shoot. */
  aim(delta) {
    for (const { tower, top } of this.spots) {
      if (!tower || !AIMED.includes(tower.element)) continue;
      const target = pickTarget(tower);
      if (!target) continue;
      top.rotation = Phaser.Math.Angle.RotateTo(
        top.rotation,
        this.bearing(tower, target),
        delta * TURN_SPEED,
      );
    }
  }

  /** The kick of a shot: the weapon faces its target and swells for an instant. */
  fire(tower, target) {
    const spot = this.spots.find((s) => s.tower === tower);
    if (!spot) return;
    if (AIMED.includes(tower.element)) {
      spot.top.setRotation(this.bearing(tower, target));
      const angle = this.bearing(tower, target) - Math.PI / 2;
      const reach = 28 * this.size;
      effects.pop(
        this,
        spot.x + Math.cos(angle) * reach,
        spot.y + Math.sin(angle) * reach,
        18 * this.size,
        90,
      );
    }
    const size = TOWER_SIZE * this.size;
    spot.top.setDisplaySize(size * 1.12, size * 1.12);
    this.time.delayedCall(70, () => spot.top.active && spot.top.setDisplaySize(size, size));
  }

  /** One dot per evolution level, so towers can be told apart at a glance. */
  drawPips({ x, y, pips }, tower) {
    const k = this.size;
    pips.clear();
    for (let i = 0; i < TOWER.maxLevel; i++) {
      const px = x + (i - (TOWER.maxLevel - 1) / 2) * 14 * k;
      pips.fillStyle(0x1a1f2e).fillCircle(px, y + 27 * k, 6.5 * k);
      pips.fillStyle(i < tower.level ? 0xffd84a : 0x6b7285).fillCircle(px, y + 27 * k, 4.5 * k);
    }
  }

  syncSprites(sprites, items, create) {
    const alive = new Set(items);
    for (const [item, sprite] of sprites) {
      if (alive.has(item)) continue;
      sprite.destroy();
      sprites.delete(item);
    }
    for (const item of items) {
      if (!sprites.has(item)) sprites.set(item, create(item));
      sprites.get(item).setPosition(item.x, item.y);
    }
  }

  syncEnemies(enemies) {
    this.syncSprites(this.enemySprites, enemies, (enemy) => {
      const { size, texture } = ENEMY_STYLE[enemy.final ? 'final' : enemy.type];
      const name = texture ?? Phaser.Utils.Array.GetRandom(ENEMY_VARIANTS);
      // The origin sits above the shadow, so the feet stand on the road.
      const sprite = this.add
        .sprite(enemy.x, enemy.y, this.skin(`walk/${name}`))
        .setDisplaySize(size * this.size, size * this.size)
        .setOrigin(0.5, 0.56)
        // Bosses are too big to walk under the towers.
        .setDepth(['eagle', 'boss'].includes(enemy.type) ? DEPTH.flying : DEPTH.enemy);
      sprite.walk = sprite.texture.key;
      sprite.once('destroy', () => sprite.flame?.destroy());
      return sprite;
    });
    for (const [enemy, sprite] of this.enemySprites) this.animate(enemy, sprite);
    this.overlay.clear();
    for (const enemy of enemies) this.drawStatus(enemy, this.enemySprites.get(enemy));
  }

  /** Turns a monster where its road leads and moves its legs as it goes. */
  animate(enemy, sprite) {
    const { size, stride = STRIDE } = ENEMY_STYLE[enemy.final ? 'final' : enemy.type];
    // A digging mole shows as a heap of earth.
    if (sprite.hidden !== enemy.hidden && enemy.type === 'mole') {
      sprite.hidden = enemy.hidden;
      sprite.setTexture(enemy.hidden ? this.skin('enemy_mound') : sprite.walk);
      sprite.setDisplaySize(size * this.size, size * this.size);
    }
    if (enemy.hidden) return;
    // White for an instant when struck, blue while frozen.
    const look = sprite.flashUntil > this.time.now ? 'struck' : enemy.slowTime > 0 ? 'cold' : '';
    if (sprite.look !== look) {
      sprite.look = look;
      if (look === 'struck') effects.fillWhite(sprite);
      else effects.tint(sprite, look === 'cold' ? 0x9fd8ff : null);
    }
    const ahead = enemy.route.sample(enemy.progress + 4);
    const behind = enemy.route.sample(enemy.progress - 4);
    const { row, flip } = facing(ahead.x - behind.x, ahead.y - behind.y);
    sprite.setFrame(walkFrame(row, enemy.progress, stride)).setFlipX(flip);
  }

  /** Flames and frost on those that suffer them, and the health bar once hurt. */
  drawStatus(enemy, sprite) {
    const k = this.size;
    const size = ENEMY_STYLE[enemy.final ? 'final' : enemy.type].size;
    this.flame(enemy, sprite, size);
    if (enemy.hidden) return;
    if (enemy.slowTime > 0) {
      // Flakes turning around the frozen.
      const turn = this.time.now / 400;
      for (let i = 0; i < 3; i++) {
        const a = turn + (i * Math.PI * 2) / 3;
        const x = enemy.x + Math.cos(a) * size * 0.34 * k;
        const y = enemy.y - 4 * k + Math.sin(a) * size * 0.13 * k;
        this.overlay.fillStyle(0x1d1b26).fillCircle(x, y, 3.8 * k);
        this.overlay.fillStyle(0xffffff).fillCircle(x, y, 2.4 * k);
      }
    }
    if (enemy.affinity) {
      this.mark(enemy.affinity.mark, enemy.x + size * 0.34 * k, enemy.y - size * 0.3 * k, k);
    }
    if (enemy.hp >= enemy.maxHp) return;
    // A green cross while a troll is healing.
    if (enemy.type === 'regen' && enemy.dotTime <= 0) {
      const px = enemy.x - size * 0.34 * k;
      const py = enemy.y - size * 0.3 * k;
      this.overlay
        .fillStyle(0x1a1f2e)
        .fillRect(px - 7, py - 3.5, 14, 7)
        .fillRect(px - 3.5, py - 7, 7, 14);
      this.overlay
        .fillStyle(0x6ee06a)
        .fillRect(px - 5.5, py - 2, 11, 4)
        .fillRect(px - 2, py - 5.5, 4, 11);
    }
    this.healthBar(enemy, size);
  }

  /** A flickering flame on the head of a burning monster. */
  flame(enemy, sprite, size) {
    if (!sprite) return;
    const burning = enemy.dotTime > 0 && !enemy.hidden;
    if (!burning) {
      sprite.flame?.setVisible(false);
      return;
    }
    const k = this.size;
    sprite.flame ??= this.add.image(0, 0, 'status_flame').setDepth(DEPTH.shot);
    const flicker = 1 + 0.14 * Math.sin(this.time.now / 60);
    sprite.flame
      .setVisible(true)
      .setPosition(enemy.x + size * 0.2 * k, enemy.y - size * 0.28 * k)
      .setDisplaySize(22 * k * flicker, (22 * k) / flicker);
  }

  /** Rounded and outlined: green, then yellow, then red. */
  healthBar(enemy, size) {
    const k = this.size;
    const share = Math.max(enemy.hp / enemy.maxHp, 0);
    const width = (enemy.final ? 80 : enemy.type === 'boss' ? 52 : 34) * k;
    const height = 7 * k;
    const x = enemy.x - width / 2;
    const y = enemy.y - size * 0.55 * k;
    const color = share > 0.6 ? 0x5ee06a : share > 0.3 ? 0xffd84a : 0xff6b5e;
    this.overlay
      .fillStyle(0x1d1b26)
      .fillRoundedRect(x - 2 * k, y - 2 * k, width + 4 * k, height + 4 * k, 4 * k);
    this.overlay.fillStyle(0x3a3546).fillRoundedRect(x, y, width, height, 2.5 * k);
    if (share > 0) {
      this.overlay
        .fillStyle(color)
        .fillRoundedRect(x, y, Math.max(width * share, 5 * k), height, 2.5 * k);
    }
  }

  /** Marks the creatures of an element: snowflake, drop of water or flame. */
  mark(kind, x, y, k) {
    const r = 8 * k;
    const g = this.overlay;
    g.fillStyle(0x1a1f2e).fillCircle(x, y, r + 3);
    if (kind === 'snow') {
      g.lineStyle(2.5, 0xbfeaff);
      for (let i = 0; i < 3; i++) {
        const a = (Math.PI * i) / 3;
        g.lineBetween(
          x - Math.cos(a) * r,
          y - Math.sin(a) * r,
          x + Math.cos(a) * r,
          y + Math.sin(a) * r,
        );
      }
      return;
    }
    // A drop, or a flame: a round bottom under a point.
    g.fillStyle(kind === 'drop' ? 0x5ec8ff : 0xff8a1f);
    g.fillCircle(x, y + r * 0.2, r * 0.6);
    g.fillTriangle(x - r * 0.55, y, x + r * 0.55, y, x, y - r);
  }

  syncShots(projectiles) {
    const size = SHOT_SIZE * this.size;
    this.syncSprites(this.shotSprites, projectiles, (p) =>
      this.add.image(p.x, p.y, `shot_${p.kind}`).setDisplaySize(size, size).setDepth(DEPTH.shot),
    );
    // Shots are drawn pointing right.
    for (const [p, sprite] of this.shotSprites) {
      sprite.setRotation(Math.atan2(p.target.y - p.y, p.target.x - p.x));
    }
  }

  /** Range of the selected spot: what a tower covers now and, dashed, after upgrading. */
  drawRange({ selected, world, level }) {
    this.range.clear();
    if (selected === null) return;
    const [x, y] = level.spots[selected];
    const tower = world.towers[selected];
    const radius = tower?.range ?? world.baseRange;
    this.range.fillStyle(0xffffff, 0.18).fillCircle(x, y, radius);
    this.range.lineStyle(3, 0xffffff, 0.9).strokeCircle(x, y, radius);
    if (!tower || !canEvolve(tower)) return;
    const next = radius * TOWER.evolveRange;
    this.range.lineStyle(3, 0xffd84a, 0.9);
    for (let a = 0; a < 360; a += 12) {
      this.range.beginPath();
      this.range.arc(x, y, next, Phaser.Math.DegToRad(a), Phaser.Math.DegToRad(a + 6));
      this.range.strokePath();
    }
  }
}

/** A patch of ground with a ragged edge, always the same for the same place. */
function patch(x, y, rx, ry) {
  return Array.from({ length: 24 }, (_, i) => {
    const angle = (i / 24) * Math.PI * 2;
    const ragged = 1 + 0.14 * Math.sin(i * 2.4 + x) + 0.08 * Math.sin(i * 5.3 + y);
    return { x: x + Math.cos(angle) * rx * ragged, y: y + Math.sin(angle) * ry * ragged };
  });
}
