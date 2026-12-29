import Phaser from 'phaser';
import levels from './data/levels.json';
import { createSession } from './game/session.js';
import { LevelScene } from './scenes/LevelScene.js';
import { createUI } from './ui/ui.js';
import './ui/style.css';

const MUTE_KEY = 'first-td:muted';
const SPEEDS = [1, 2];

// Step 4 of the port: only the first level is playable.
const level = levels.levels[0];
const touch = matchMedia('(pointer: coarse)');
const portrait = matchMedia('(orientation: portrait) and (pointer: coarse)');

const app = { muted: localStorage.getItem(MUTE_KEY) === '1' };

/** A fresh, paused session behind the start screen, or a running one. */
function open(difficulty, running) {
  app.session = createSession(level, difficulty);
  app.session.paused = !running;
  app.ui.show(running ? null : 'start');
  app.game?.scene.getScene('level').scene.restart();
}

function pause() {
  const { session } = app;
  if (session.paused || session.world.ended) return;
  session.paused = true;
  session.selected = null;
  app.ui.show('pause');
}

/** Runs a tower action on the selected spot, then closes the menu. */
function onSpot(method) {
  const { session } = app;
  if (session.selected !== null) session.world[method](session.selected);
  session.selected = null;
}

app.ui = createUI(document.querySelector('#ui'), {
  start(difficulty) {
    if (touch.matches) document.documentElement.requestFullscreen?.().catch(() => {});
    open(difficulty, true);
  },
  restart: () => open(app.session.difficulty, true),
  menu: () => open(app.session.difficulty, false),
  pause,
  resume() {
    app.session.paused = false;
    app.ui.show(null);
  },
  speed() {
    app.session.speed = SPEEDS[(SPEEDS.indexOf(app.session.speed) + 1) % SPEEDS.length];
  },
  sound() {
    app.muted = !app.muted;
    localStorage.setItem(MUTE_KEY, app.muted ? '1' : '0');
    app.ui.setSound(app.muted);
  },
  'next-wave': () => app.session.world.callNextWave(),
  build: () => onSpot('build'),
  evolve: () => onSpot('evolve'),
  sell: () => onSpot('sell'),
});

app.ui.setSound(app.muted);
open('medium', false);

app.game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'canvas',
  width: 1280,
  height: 720,
  scale: { mode: Phaser.Scale.FIT },
  input: { windowEvents: false },
  banner: false,
  scene: new LevelScene(app),
});

document.addEventListener('visibilitychange', () => document.hidden && pause());
portrait.addEventListener('change', () => portrait.matches && pause());

if (import.meta.env.DEV) window.__app = app;
