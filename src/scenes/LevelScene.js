import Phaser from 'phaser';
import { canEvolve } from '../core/tower.js';
import { TOWER } from '../data/rules.js';
import { scatterDecor } from '../view/decor.js';
import { frameLevel } from '../view/layout.js';
import { preloadAssets } from './assets.js';

const DEPTH = {
  ground: 0,
  path: 1,
  decor: 2,
  spot: 3,
  range: 4,
  enemy: 5,
  tower: 6,
  shot: 7,
  top: 8,
};
const ENEMY_VARIANTS = ['a', 'b', 'c', 'd', 'e', 'f'].map((v) => `enemy_${v}`);
const ENEMY_STYLE = {
  standard: { scale: 0.45, tint: 0xffffff },
  fast: { scale: 0.37, tint: 0xffd933 },
  boss: { scale: 0.76, tint: 0xb04de0 },
};
const SPOT_RADIUS = 24;
const TOUCH_RADIUS = 36;
const TOWER_SCALE = 0.38;
const SOUND_GAP_MS = 70;

/** Draws the current session and forwards taps on spots; holds no game rule. */
export class LevelScene extends Phaser.Scene {
  constructor(app) {
    super('level');
    this.app = app;
  }

  preload() {
    preloadAssets(this);
  }

  create() {
    const { level, world } = this.app.session;
    const view = frameLevel(level);
    this.cameras.main.setZoom(this.scale.width / view.width);
    this.cameras.main.centerOn(view.x + view.width / 2, view.y + view.height / 2);
    this.enemySprites = new Map();
    this.shotSprites = new Map();
    this.lastPlayed = {};

    this.add
      .tileSprite(view.x, view.y, view.width, view.height, level.ground)
      .setOrigin(0)
      .setDepth(DEPTH.ground);
    this.drawPath(level.path);
    for (const d of scatterDecor(level, view)) {
      this.add.image(d.x, d.y, d.name).setScale(d.scale).setFlipX(d.flip).setDepth(DEPTH.decor);
    }
    this.spots = level.spots.map(([x, y], index) => this.createSpot(x, y, index));
    this.range = this.add.graphics().setDepth(DEPTH.range);
    this.overlay = this.add.graphics().setDepth(DEPTH.top);

    this.input.on('pointerup', (_pointer, over) => {
      if (world.ended || this.app.session.paused) return;
      this.app.session.selected = over.length ? over[0].spotIndex : null;
    });
  }

  drawPath(points) {
    const g = this.add.graphics().setDepth(DEPTH.path);
    const stroke = (width, color) => {
      g.fillStyle(color);
      g.lineStyle(width, color);
      for (let i = 0; i < points.length; i++) {
        g.fillCircle(...points[i], width / 2);
        if (i) g.lineBetween(...points[i - 1], ...points[i]);
      }
    };
    stroke(38, 0x5d432f);
    stroke(30, 0xc9a26b);
    this.marker(points[0], 0x2fa84f, 'Départ');
    this.marker(points.at(-1), 0xd6453d, 'Arrivée');
  }

  marker([x, y], color, label) {
    this.add.circle(x, y, 19, color).setStrokeStyle(4, 0xffffff).setDepth(DEPTH.path);
    this.label(x, y - 34, label, 15).setDepth(DEPTH.top);
  }

  label(x, y, text, size) {
    return this.add
      .text(x, y, text, {
        fontFamily: 'system-ui, sans-serif',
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
    const base = this.add
      .circle(x, y, SPOT_RADIUS, 0xf3ead2)
      .setStrokeStyle(4, 0x4a3b2a)
      .setDepth(DEPTH.spot);
    const plus = this.add.graphics({ x, y }).setDepth(DEPTH.spot);
    plus.fillStyle(0x2f7d32).fillRect(-12, -4, 24, 8).fillRect(-4, -12, 8, 24);
    this.tweens.add({ targets: plus, scale: 1.2, duration: 600, yoyo: true, repeat: -1 });
    const zone = this.add.zone(x, y, TOUCH_RADIUS * 2, TOUCH_RADIUS * 2);
    zone.setInteractive(
      new Phaser.Geom.Circle(TOUCH_RADIUS, TOUCH_RADIUS, TOUCH_RADIUS),
      Phaser.Geom.Circle.Contains,
    );
    zone.spotIndex = index;
    return { x, y, base, plus, body: null, tower: null };
  }

  update(_time, delta) {
    if (!this.spots) return;
    const { session } = this.app;
    for (const event of session.advance(delta / 1000)) this.react(event);
    this.syncSpots(session.world);
    this.syncEnemies(session.world.enemies);
    this.syncShots(session.world.ended ? [] : session.world.projectiles);
    this.drawRange(session);
    this.app.ui.update(session);
  }

  react({ type, enemy, amount }) {
    if (type === 'shot') this.play('shoot', 0.25);
    if (type === 'hit') this.play('impact', 0.3);
    if (type === 'victory' || type === 'defeat') this.play(type, 0.8);
    if (type === 'kill') this.float(enemy.x, enemy.y, `+${enemy.gold}`, '#ffd84a', 17);
    if (type === 'diamonds') this.app.ui.toast(`+${amount} diamants`);
    if (type === 'leak') {
      this.cameras.main.shake(220, 0.006);
      this.app.ui.hurt();
      this.float(enemy.x, enemy.y, `-${enemy.livesCost}`, '#ff6b5e', 26);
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
      spot.base.setFillStyle(affordable ? 0xf3ead2 : 0xb9b09a);
      if (spot.tower !== tower) {
        spot.body?.destroy();
        spot.pips?.destroy();
        spot.body = tower ? this.add.image(spot.x, spot.y, 'tower_lvl0') : null;
        spot.body?.setScale(TOWER_SCALE).setDepth(DEPTH.tower);
        spot.pips = tower ? this.add.graphics().setDepth(DEPTH.tower) : null;
        spot.tower = tower;
        spot.level = -1;
      }
      if (tower && spot.level !== tower.level) {
        spot.level = tower.level;
        spot.body.setTexture(`tower_lvl${tower.level}`);
        this.drawPips(spot, tower);
      }
    });
  }

  /** One dot per evolution level, so towers can be told apart at a glance. */
  drawPips({ x, y, pips }, tower) {
    pips.clear();
    for (let i = 0; i < TOWER.maxLevel; i++) {
      const px = x + (i - (TOWER.maxLevel - 1) / 2) * 14;
      pips.fillStyle(0x1a1f2e).fillCircle(px, y + 27, 6.5);
      pips.fillStyle(i < tower.level ? 0xffd84a : 0x6b7285).fillCircle(px, y + 27, 4.5);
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
      const { scale, tint } = ENEMY_STYLE[enemy.type];
      const variant = Phaser.Utils.Array.GetRandom(ENEMY_VARIANTS);
      return this.add
        .image(enemy.x, enemy.y, variant)
        .setScale(scale)
        .setTint(tint)
        .setDepth(DEPTH.enemy);
    });
    this.overlay.clear();
    for (const enemy of enemies) {
      if (enemy.hp >= enemy.maxHp) continue;
      const width = enemy.type === 'boss' ? 52 : 32;
      const x = enemy.x - width / 2;
      const y = enemy.y - (enemy.type === 'boss' ? 36 : 25);
      this.overlay.fillStyle(0x1a1f2e).fillRect(x - 1, y - 1, width + 2, 7);
      this.overlay
        .fillStyle(0x5ee06a)
        .fillRect(x, y, width * Math.max(enemy.hp / enemy.maxHp, 0), 5);
    }
  }

  syncShots(projectiles) {
    this.syncSprites(this.shotSprites, projectiles, (p) =>
      this.add.circle(p.x, p.y, 5, 0xfff1a8).setStrokeStyle(2, 0x1a1f2e).setDepth(DEPTH.shot),
    );
  }

  /** Range of the selected spot: what a tower covers now and, dashed, after upgrading. */
  drawRange({ selected, world, level }) {
    this.range.clear();
    if (selected === null) return;
    const [x, y] = level.spots[selected];
    const tower = world.towers[selected];
    const radius = tower?.range ?? level.towerRange;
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
