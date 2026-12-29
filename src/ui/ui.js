import { canEvolve } from '../core/tower.js';
import { DIFFICULTY_HP, TOWER } from '../data/rules.js';
import { frameLevel } from '../view/layout.js';
import diamondIcon from '../../assets/sprites/ui/icon_diamond.png';
import goldIcon from '../../assets/sprites/ui/icon_gold.png';
import lifeIcon from '../../assets/sprites/ui/icon_life.png';

const DIFFICULTY_LABELS = { simple: 'Simple', medium: 'Moyen', hard: 'Difficile' };

const button = (action, label, extra = '') =>
  `<button type="button" data-action="${action}" ${extra}>${label}</button>`;
const price = (amount) => `<img src="${goldIcon}" alt="or" />${amount}`;

const TEMPLATE = `
  <div class="hurt"></div>
  <header class="hud">
    <span class="stat"><img src="${goldIcon}" alt="Or" /><b data-field="gold"></b></span>
    <span class="stat lives"><img src="${lifeIcon}" alt="Vies" /><b data-field="lives"></b></span>
    <span class="stat">Vague <b data-field="wave"></b></span>
    <span class="spacer"></span>
    ${button('speed', '×1', 'data-field="speed"')}
    ${button('sound', 'Son', 'data-field="sound"')}
    ${button('pause', 'Pause')}
  </header>
  ${button('next-wave', 'Vague suivante ▶', 'class="next-wave" hidden')}
  <div class="popover" hidden></div>
  <div class="toast" hidden></div>
  <section class="screen" data-screen="start">
    <h1>First TD</h1>
    <p>Choisis la difficulté</p>
    <div class="row">
      ${Object.keys(DIFFICULTY_HP)
        .map((id) => button('start', DIFFICULTY_LABELS[id], `data-value="${id}"`))
        .join('')}
    </div>
  </section>
  <section class="screen" data-screen="pause" hidden>
    <h1>Pause</h1>
    ${button('resume', 'Reprendre')}
    ${button('restart', 'Recommencer')}
    ${button('menu', 'Quitter')}
  </section>
  <section class="screen" data-screen="end" hidden>
    <h1 data-field="result"></h1>
    <p data-field="summary"></p>
    ${button('restart', 'Rejouer')}
    ${button('menu', 'Menu')}
  </section>
`;

/** HTML layer above the canvas. `actions` maps each data-action to a handler. */
export function createUI(root, actions) {
  root.innerHTML = TEMPLATE;
  const field = (name) => root.querySelector(`[data-field="${name}"]`);
  const screen = (name) => root.querySelector(`[data-screen="${name}"]`);
  const popover = root.querySelector('.popover');
  const toast = root.querySelector('.toast');
  const hurt = root.querySelector('.hurt');
  const nextWave = root.querySelector('.next-wave');
  let popoverKey = '';
  let toastTimer;

  root.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (target && !target.disabled) actions[target.dataset.action](target.dataset.value);
  });

  // Rewriting unchanged text every frame would cost layout work on phones.
  const write = (element, text) => {
    if (element.textContent !== text) element.textContent = text;
  };

  function popoverContent(world, spot) {
    const tower = world.towers[spot];
    const { towerCost } = world.level;
    if (!tower) {
      const missing = towerCost - world.gold;
      return `
        <strong>Nouvelle tour</strong>
        ${button('build', `Poser ${price(towerCost)}`, missing > 0 ? 'disabled' : '')}`;
    }
    const cost = world.evolveCost(tower);
    const upgrade = canEvolve(tower)
      ? button('evolve', `Améliorer ${price(cost)}`, world.gold < cost ? 'disabled' : '')
      : '<em>Niveau maximum</em>';
    return `
      <strong>Tour niveau ${tower.level + 1}/${TOWER.maxLevel + 1}</strong>
      ${upgrade}
      ${button('sell', `Vendre +${price(world.sellValue(tower))}`, 'class="secondary"')}`;
  }

  /** Places the menu beside the selected spot, on the side that has room. */
  function syncPopover({ selected, world, level }) {
    if (selected === null) {
      popover.hidden = true;
      popoverKey = '';
      return;
    }
    const tower = world.towers[selected];
    const cost = tower ? world.evolveCost(tower) : level.towerCost;
    const key = [selected, tower?.level, world.gold >= cost].join();
    if (key === popoverKey) return;
    popoverKey = key;

    const view = frameLevel(level);
    const [x, y] = level.spots[selected];
    const left = ((x - view.x) / view.width) * 100;
    const top = ((y - view.y) / view.height) * 100;
    const onRight = left < 55;
    popover.style.left = `${left}%`;
    popover.style.top = `${Math.min(Math.max(top, 30), 72)}%`;
    popover.style.transform = `translate(${onRight ? '6cqw' : 'calc(-100% - 6cqw)'}, -50%)`;
    popover.innerHTML = popoverContent(world, selected);
    popover.hidden = false;
  }

  return {
    update(session) {
      const { world, speed } = session;
      write(field('gold'), String(world.gold));
      write(field('lives'), String(Math.max(world.lives, 0)));
      write(field('wave'), `${world.waveIndex + 1}/${world.waves.length}`);
      write(field('speed'), `×${speed}`);
      nextWave.hidden = !world.canCallNextWave() || session.paused;
      syncPopover(session);
      if (world.ended && screen('end').hidden && screen('start').hidden) {
        write(field('result'), world.victory ? 'Victoire !' : 'Défaite…');
        write(
          field('summary'),
          world.victory
            ? `Vies restantes : ${world.lives}/${world.level.initialLives}. Diamants gagnés : ${session.diamonds}.`
            : 'Essaie une autre place pour tes tours !',
        );
        screen('end').hidden = false;
      }
    },

    /** Shows one full screen, or none to reveal the board. */
    show(name) {
      for (const element of root.querySelectorAll('.screen')) {
        element.hidden = element.dataset.screen !== name;
      }
    },

    setSound(muted) {
      write(field('sound'), muted ? 'Son coupé' : 'Son');
    },

    hurt() {
      hurt.getAnimations().forEach((a) => a.cancel());
      hurt.animate([{ opacity: 1 }, { opacity: 0 }], 500);
    },

    toast(text) {
      toast.innerHTML = `<img src="${diamondIcon}" alt="" />${text}`;
      toast.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => (toast.hidden = true), 2000);
    },
  };
}
