import Phaser from 'phaser';
import { createMusic } from './audio/music.js';
import {
  buyElementUpgrade,
  buyDiamondUpgrade,
  buyUpgrade,
  createProfile,
  isLevelUnlocked,
} from './core/profile.js';
import { canEvolve } from './core/tower.js';
import { medalCount } from './core/achievements.js';
import { levelCards, markSeen, unlockedCards, unseen } from './core/tutorial.js';
import levels from './data/levels.json';
import { createReplays, sendReplays } from './game/replays.js';
import { createSaves, SLOT_COUNT } from './game/saves.js';
import { createSession } from './game/session.js';
import { LevelScene } from './scenes/LevelScene.js';
import { setBackdrop } from './ui/backdrop.js';
import { createUI } from './ui/ui.js';
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-700.css';
import './ui/style.css';

const MUTE_KEY = 'first-td:muted';
const MUSIC_KEY = 'first-td:music';
const SPEEDS = [1, 2];

const touch = matchMedia('(pointer: coarse)');
const portrait = matchMedia('(orientation: portrait) and (pointer: coarse)');
const saves = createSaves(localStorage);
const replays = createReplays(localStorage);
const music = createMusic(window.AudioContext ?? window.webkitAudioContext);

const WORLDS = levels.worlds;
const levelsOf = (world) => levels.levels.filter((l) => l.world === world.id).map((l) => l.id);
const isOpen = (world) => isLevelUnlocked(app.profile, levelsOf(world)[0]);
/** The world holding the next level to beat. */
const currentWorld = () => {
  const todo = levels.levels.find((l) => !app.profile.completedLevels.includes(l.id));
  return WORLDS.find((w) => w.id === (todo ?? levels.levels.at(-1)).world);
};
/** The world that a first victory on this level would open. */
const openedBy = (id) => {
  const index = WORLDS.findIndex((w) => levelsOf(w).at(-1) === id);
  return index < 0 || app.profile.completedLevels.includes(id) ? null : (WORLDS[index + 1] ?? null);
};

// `session` is the level being played, null while a menu is shown.
const app = {
  muted: localStorage.getItem(MUTE_KEY) === '1',
  music: localStorage.getItem(MUSIC_KEY) !== '0',
  slot: null,
  profile: null,
  levelId: null,
  worldId: null,
  session: null,
  // Kept from one level to the next.
  speed: 1,
  // A new world has just opened and its map has not been shown yet.
  arriving: false,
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

/** A first victory on the last level of a world leads to the next one, whatever comes after. */
function reachNewWorld() {
  const { session } = app;
  if (!session?.world.victory || !session.opens) return;
  app.worldId = session.opens.id;
  app.arriving = true;
}

/** Keeps the actions of the level being left, once. */
function keepReplay() {
  const entry = app.session?.takeReplay();
  if (entry) replays.add(entry);
}

/** Shows the cards not read yet among `ids`, and remembers each one once read. */
function teach(ids, options = {}) {
  const due = unseen(app.profile, ids);
  if (!due.length) return false;
  app.ui.tutorial.show(due, {
    ...options,
    onRead(id) {
      markSeen(app.profile, id);
      persist();
    },
  });
  return true;
}

function leaveLevel() {
  app.ui.tutorial.hide();
  if (!app.session) return;
  persist();
  keepReplay();
  app.session = null;
  app.ui.hud.hide();
  redraw();
}

function showSlots() {
  // A new version has taken over: its files are not the ones of this page.
  if (app.stale) return location.reload();
  leaveLevel();
  setBackdrop();
  app.ui.menus.slots(
    Array.from({ length: SLOT_COUNT }, (_, i) => saves.load(i + 1)),
    replays.all().length,
  );
}

function showMap({ entering = null, announce = false } = {}) {
  leaveLevel();
  const index = WORLDS.findIndex((w) => w.id === app.worldId);
  const world = WORLDS[index];
  const neighbour = (other) => (other && isOpen(other) ? other : null);
  const page = {
    world,
    ids: levelsOf(world),
    previous: neighbour(WORLDS[index - 1]),
    next: neighbour(WORLDS[index + 1]),
    entering,
    announce,
  };
  setBackdrop(world.id);
  app.ui.menus.map(app.profile, page, musicLabel());
}

function openLevel(id) {
  // What was counted in a level left to start again is kept.
  if (app.session) {
    persist();
    keepReplay();
  }
  app.levelId = id;
  const level = levels.levels[id - 1];
  app.worldId = level.world;
  setBackdrop(level.world);
  const opens = openedBy(id);
  const session = createSession(level, app.profile, () => {
    persist();
    keepReplay();
    // What the victory opens is shown over the result, once it has been read.
    teach(unlockedCards(app.profile), { delayed: true });
  });
  session.speed = app.speed;
  session.opens = opens;
  session.last = id === levels.levels.length;
  app.session = session;
  app.ui.menus.hide();
  app.ui.hud.reset();
  app.ui.hud.show(null);
  app.ui.tutorial.hide();
  redraw();
  // The game waits while the cards are read.
  session.paused = teach([...unlockedCards(app.profile), ...levelCards(level)], {
    onClose: () => (session.paused = false),
  });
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

// The next choice appears under the finger: a double tap must not buy it too.
let chosenAt = 0;
function tooSoon() {
  const now = performance.now();
  if (now - chosenAt < 350) return true;
  chosenAt = now;
  return false;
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
    if (!app.profile) return app.ui.menus.newGame();
    app.worldId = currentWorld().id;
    showMap();
  },
  create(difficulty) {
    app.profile = createProfile(difficulty);
    persist();
    app.worldId = WORLDS[0].id;
    showMap();
  },
  'ask-delete': (slot) => app.ui.menus.confirmDelete(slot),
  delete(slot) {
    saves.remove(Number(slot));
    showSlots();
  },
  slots: showSlots,
  // Leaving the last level of a world for the first time leads to the next one.
  map() {
    reachNewWorld();
    const { arriving } = app;
    app.arriving = false;
    showMap(arriving ? { entering: 'right', announce: true } : {});
  },
  // From the result of a level straight to the market.
  shop() {
    reachNewWorld();
    leaveLevel();
    setBackdrop(app.worldId);
    app.ui.menus.upgrades(app.profile);
  },
  world(id) {
    const from = WORLDS.findIndex((w) => w.id === app.worldId);
    const to = WORLDS.findIndex((w) => w.id === id);
    app.worldId = id;
    showMap({ entering: to > from ? 'right' : 'left' });
  },
  difficulty(id) {
    if (id === app.profile.difficulty) return;
    app.profile.difficulty = id;
    persist();
    showMap();
    teach(['difficulty']);
  },
  level(value) {
    const id = Number(value);
    if (isLevelUnlocked(app.profile, id)) openLevel(id);
  },
  upgrades: () => app.ui.menus.upgrades(app.profile),
  guide: () => app.ui.menus.guide(app.profile.seen, app.worldId),
  export: () => sendReplays(replays.all()),
  achievements() {
    app.profile.medalsSeen = medalCount(app.profile);
    persist();
    app.ui.menus.achievements(app.profile, app.worldId);
  },
  card: (id) => app.ui.tutorial.show([id]),
  'next-card': () => app.ui.tutorial.next(),
  upgrade: () => buy(buyUpgrade),
  'element-upgrade': (id) => buy((profile) => buyElementUpgrade(profile, id)),
  'diamond-upgrade': (id) => buy((profile) => buyDiamondUpgrade(profile, id)),

  restart: () => openLevel(app.levelId),
  'next-level': () => openLevel(app.levelId + 1),
  pause,
  resume() {
    app.session.paused = false;
    app.ui.hud.show(null);
  },
  speed() {
    app.speed = SPEEDS[(SPEEDS.indexOf(app.speed) + 1) % SPEEDS.length];
    app.session.speed = app.speed;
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
  // The menu stays for what comes next, unless there is nothing left to choose.
  evolve() {
    const { session } = app;
    if (session.selected === null || tooSoon()) return;
    session.world.evolve(session.selected);
    const tower = session.world.towers[session.selected];
    if (!canEvolve(tower) && !session.unlockedElements.length) session.selected = null;
  },
  // Selling takes a second tap, so that a slip does not lose a tower.
  'ask-sell': () => app.ui.hud.askSell(app.session.selected),
  sell: () => onSpot('sell'),
  element(id) {
    if (!tooSoon()) onSpot('specialize', id);
  },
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
  if (document.hidden) {
    pause();
    if (app.session) persist();
    // The page may never come back.
    if (app.session?.world.ended) keepReplay();
    // Out of sight is a good moment to get the new version, unless a level is being played.
    else if (app.stale) location.reload();
  }
  syncSound();
});
portrait.addEventListener('change', () => portrait.matches && pause());

if (import.meta.env.DEV) window.__app = app;
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // The first install also takes control: there is nothing to reload then.
  const updating = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!updating) return;
    app.stale = true;
    // On the first screen nothing is lost by reloading at once.
    if (app.slot === null) location.reload();
  });
  // Without it the game still runs, only not offline.
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
