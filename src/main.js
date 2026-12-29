import Phaser from 'phaser';
import { createMusic } from './audio/music.js';
import { buyElementUpgrade, buyUpgrade, createProfile, isLevelUnlocked } from './core/profile.js';
import levels from './data/levels.json';
import { createSaves, SLOT_COUNT } from './game/saves.js';
import { createSession } from './game/session.js';
import { LevelScene } from './scenes/LevelScene.js';
import { createUI } from './ui/ui.js';
import './ui/style.css';

const MUTE_KEY = 'first-td:muted';
const MUSIC_KEY = 'first-td:music';
const SPEEDS = [1, 2];

const touch = matchMedia('(pointer: coarse)');
const portrait = matchMedia('(orientation: portrait) and (pointer: coarse)');
const saves = createSaves(localStorage);
const music = createMusic(window.AudioContext ?? window.webkitAudioContext);

// `session` is the level being played, null while a menu is shown.
const app = {
  muted: localStorage.getItem(MUTE_KEY) === '1',
  music: localStorage.getItem(MUSIC_KEY) !== '0',
  slot: null,
  profile: null,
  levelId: null,
  session: null,
};

const persist = () => saves.save(app.slot, app.profile);
const musicLabel = () => `Musique : ${app.music && !app.muted ? 'oui' : 'non'}`;

/** Applies the sound settings; browsers only let audio start from a tap. */
function syncSound() {
  music.play(app.music && !app.muted && !document.hidden);
  app.ui.hud.setMusic(musicLabel());
  app.ui.hud.setSound(app.muted);
}

function setMuted(muted) {
  app.muted = muted;
  localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
}

/** Redraws the board for the current session; while still loading, create() will do it. */
function redraw() {
  const scene = app.game?.scene.getScene('level');
  if (scene?.sys.isActive()) scene.scene.restart();
}

function leaveLevel() {
  if (!app.session) return;
  app.session = null;
  app.ui.hud.hide();
  redraw();
}

function showSlots() {
  leaveLevel();
  app.ui.menus.slots(Array.from({ length: SLOT_COUNT }, (_, i) => saves.load(i + 1)));
}

function showMap() {
  leaveLevel();
  const layout = { nodes: levels.mapNodes, boss: levels.mapBoss };
  app.ui.menus.map(app.profile, layout, musicLabel());
}

function openLevel(id) {
  app.levelId = id;
  app.session = createSession(levels.levels[id - 1], app.profile, persist);
  app.ui.menus.hide();
  app.ui.hud.show(null);
  redraw();
}

function pause() {
  const { session } = app;
  if (!session || session.paused || session.world.ended) return;
  session.paused = true;
  session.selected = null;
  app.ui.hud.show('pause');
}

/** Runs a tower action on the selected spot, then closes the menu. */
function onSpot(method, ...args) {
  const { session } = app;
  if (session.selected !== null) session.world[method](session.selected, ...args);
  session.selected = null;
}

/** Applies a purchase to the profile and redraws the upgrade screen. */
function buy(purchase) {
  if (purchase(app.profile)) persist();
  app.ui.menus.upgrades(app.profile);
}

app.ui = createUI(document.querySelector('#ui'), {
  pick(value) {
    if (touch.matches) document.documentElement.requestFullscreen?.().catch(() => {});
    app.slot = Number(value);
    app.profile = saves.load(app.slot);
    if (app.profile) showMap();
    else app.ui.menus.newGame();
  },
  create(difficulty) {
    app.profile = createProfile(difficulty);
    persist();
    showMap();
  },
  'ask-delete': (slot) => app.ui.menus.confirmDelete(slot),
  delete(slot) {
    saves.remove(Number(slot));
    showSlots();
  },
  slots: showSlots,
  map: showMap,
  difficulty(id) {
    app.profile.difficulty = id;
    persist();
    showMap();
  },
  level(value) {
    const id = Number(value);
    if (isLevelUnlocked(app.profile, id)) openLevel(id);
  },
  upgrades: () => app.ui.menus.upgrades(app.profile),
  upgrade: () => buy(buyUpgrade),
  'element-upgrade': (id) => buy((profile) => buyElementUpgrade(profile, id)),

  restart: () => openLevel(app.levelId),
  pause,
  resume() {
    app.session.paused = false;
    app.ui.hud.show(null);
  },
  speed() {
    app.session.speed = SPEEDS[(SPEEDS.indexOf(app.session.speed) + 1) % SPEEDS.length];
  },
  sound() {
    setMuted(!app.muted);
    syncSound();
  },
  music() {
    app.music = !(app.music && !app.muted);
    localStorage.setItem(MUSIC_KEY, app.music ? '1' : '0');
    if (app.music) setMuted(false);
    syncSound();
    if (!app.session) showMap();
  },
  'next-wave': () => app.session.world.callNextWave(),
  build: () => onSpot('build'),
  evolve: () => onSpot('evolve'),
  sell: () => onSpot('sell'),
  element: (id) => onSpot('specialize', id),
});

app.ui.hud.setMusic(musicLabel());
app.ui.hud.setSound(app.muted);
showSlots();
// The first tap anywhere lets the music start.
document.addEventListener('click', syncSound, { once: true });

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

document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
  syncSound();
});
portrait.addEventListener('change', () => portrait.matches && pause());

if (import.meta.env.DEV) window.__app = app;
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // Without it the game still runs, only not offline.
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
