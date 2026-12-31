import { canEvolve } from '../core/tower.js';
import { ELEMENTS, TOWER } from '../data/rules.js';
import { frameLevel } from '../view/layout.js';
import {
  BOSS_HINTS,
  button,
  diamonds,
  ELEMENT_LABELS,
  gold,
  goldIcon,
  lifeIcon,
  SPRITES,
  WAVE_KINDS,
} from './dom.js';
import { medalName } from './achievements.js';
import { celebration, droppingStars } from './celebration.js';

const picture = (paths) => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
const SPEAKER =
  '<path d="M3 9h4l5-4v14l-5-4H3z" fill="#f6ecd2" stroke="#1d1b26" stroke-width="2" stroke-linejoin="round"/>';
const SOUND_ON = picture(
  `${SPEAKER}<path d="M15 9q3 3 0 6M18 6q5 6 0 12" fill="none" stroke="#1d1b26" stroke-width="2.4" stroke-linecap="round"/>`,
);
const SOUND_OFF = picture(
  `${SPEAKER}<path d="M15 9l6 6M21 9l-6 6" stroke="#d6453d" stroke-width="3" stroke-linecap="round"/>`,
);
const PAUSE = picture(
  '<path d="M7 5h3v14H7zM14 5h3v14h-3z" fill="#1d1b26" stroke="#1d1b26" stroke-width="1.500" stroke-linejoin="round"/>',
);

const TEMPLATE = `
  <div class="hurt"></div>
  <header class="hud">
    <span class="stat"><img src="${goldIcon}" alt="Or" /><b data-field="gold"></b></span>
    <span class="stat"><img src="${lifeIcon}" alt="Vies" /><b data-field="lives"></b></span>
    <span class="stat">Vague <b data-field="wave"></b></span>
    <span class="spacer"></span>
    ${button('speed', '×1', { extra: 'data-field="speed"' })}
    ${button('sound', SOUND_ON, { extra: 'data-field="sound" aria-label="Son"' })}
    ${button('pause', PAUSE, { extra: 'aria-label="Pause"' })}
  </header>
  ${button('next-wave', '', { extra: 'class="next-wave" hidden' })}
  <div class="popover" hidden></div>
  <div class="toast" hidden></div>
  <section class="screen" data-screen="pause" hidden>
    <h1>Pause</h1>
    ${button('resume', 'Reprendre')}
    ${button('restart', 'Recommencer')}
    ${button('music', '', { extra: 'data-field="music"' })}
    ${button('map', 'Quitter')}
  </section>
  <section class="screen" data-screen="end" hidden>
    <div class="party" data-field="party" aria-hidden="true"></div>
    <h1 data-field="result"></h1>
    <div data-field="reward"></div>
    <p data-field="summary"></p>
    <p data-field="medals"></p>
    ${button('next-level', 'Niveau suivant ▶', { extra: 'class="go" data-field="next"' })}
    <div class="row">
      ${button('restart', 'Rejouer')}
      ${button('shop', 'Améliorations', { extra: 'data-field="shop"' })}
      ${button('map', 'Carte')}
    </div>
  </section>
`;

/** What to try after a defeat. Before any power there is nothing surer to say than to move. */
function defeatTip({ unlockedElements, level }) {
  if (!unlockedElements.length) return 'Essaie une autre place pour tes tours !';
  const power = level.world === 'forest' ? 'la glace' : 'un pouvoir';
  return `Astuce : monte une tour à fond et donne-lui ${power} avant d’en poser d’autres.`;
}

/** Everything shown over a level being played. */
export function createHud(root) {
  root.innerHTML = TEMPLATE;
  const field = (name) => root.querySelector(`[data-field="${name}"]`);
  const screen = (name) => root.querySelector(`[data-screen="${name}"]`);
  const popover = root.querySelector('.popover');
  const toast = root.querySelector('.toast');
  const hurt = root.querySelector('.hurt');
  const nextWave = root.querySelector('.next-wave');
  let popoverKey = '';
  let previewKey = '';
  let toastTimer;
  let medalsTold = 0;
  let waveTold = -1;
  // The spot whose tower is about to be sold, if the player confirms.
  let sellSpot = null;
  let sellTimer;

  // Rewriting unchanged text every frame would cost layout work on phones.
  const write = (element, text) => {
    if (element.textContent !== text) element.textContent = text;
  };

  function sellButton(value, confirming) {
    return confirming
      ? button('sell', `Sûr ? Vendre +${gold(value)}`, { extra: 'class="secondary"' })
      : button('ask-sell', `Vendre +${gold(value)}`, { extra: 'class="secondary"' });
  }

  function towerMenu({ world, unlockedElements, selected }, tower) {
    const { element } = tower;
    const title = element
      ? `Tour ${ELEMENT_LABELS[element].name}`
      : `Tour niveau ${tower.level + 1}/${TOWER.maxLevel + 1}`;
    let choice = '<em>Niveau maximum</em>';
    if (canEvolve(tower)) {
      const cost = world.evolveCost(tower);
      choice = button('evolve', `Améliorer ${gold(cost)}`, {
        extra: world.gold < cost ? 'disabled' : '',
      });
    } else if (!element && unlockedElements.length) {
      choice = `<div class="elements">${unlockedElements
        .map((id) =>
          button(
            'element',
            `${ELEMENT_LABELS[id].name} ${gold(ELEMENTS[id].cost)}<small>${ELEMENT_LABELS[id].effect}</small>`,
            {
              value: id,
              extra: `class="${id}" ${world.gold < ELEMENTS[id].cost ? 'disabled' : ''}`,
            },
          ),
        )
        .join('')}</div>`;
    } else if (!element) {
      choice = '<em>Les éléments arrivent<br />au niveau 3</em>';
    }
    return `
      <strong>${title}</strong>
      ${choice}
      ${sellButton(world.sellValue(tower), sellSpot === selected)}`;
  }

  function spotMenu({ world }) {
    const { towerCost } = world.level;
    return `
      <strong>Nouvelle tour</strong>
      ${button('build', `Poser ${gold(towerCost)}`, {
        extra: world.gold < towerCost ? 'disabled' : '',
      })}`;
  }

  /** Places the menu beside the selected spot, on the side that has room. */
  function syncPopover(session) {
    const { selected, world, level } = session;
    if (selected === null) {
      popover.hidden = true;
      popoverKey = '';
      sellSpot = null;
      return;
    }
    if (sellSpot !== selected) sellSpot = null;
    const tower = world.towers[selected];
    const cost = tower ? world.evolveCost(tower) : level.towerCost;
    // The menu is redrawn when what can be paid for changes.
    const affordable = [cost, ...Object.values(ELEMENTS).map((e) => e.cost)].map(
      (price) => world.gold >= price,
    );
    const key = [level.id, selected, tower?.level, tower?.element, sellSpot, ...affordable].join();
    if (key === popoverKey) return;
    popoverKey = key;

    const view = frameLevel(level);
    const [x, y] = level.spots[selected];
    const left = ((x - view.x) / view.width) * 100;
    const top = ((y - view.y) / view.height) * 100;
    popover.innerHTML = tower ? towerMenu(session, tower) : spotMenu(session);
    popover.classList.remove('wide');
    popover.hidden = false;
    // Measured once filled, to keep the whole menu on screen and under the counters.
    const header = root.querySelector('.hud');
    const under = header.offsetTop + header.offsetHeight + 4;
    if (popover.offsetHeight > root.offsetHeight - under - 4) popover.classList.add('wide');
    const half = popover.offsetHeight / 2 + 4;
    const width = popover.offsetWidth;
    const beside = left < 55 ? `${left}% + 6cqw` : `${left}% - 6cqw - ${width}px`;
    popover.style.left = `clamp(4px, ${beside}, 100% - ${width + 4}px)`;
    popover.style.top = `clamp(${under + half - 4}px, ${top}%, 100% - ${half}px)`;
  }

  /** Shows what comes next; it becomes a button once the board is empty. */
  function syncPreview({ world, level, paused, unlockedElements }) {
    const wave = paused ? null : world.upcomingWave();
    nextWave.hidden = !wave;
    if (!wave) return;
    const ready = world.canCallNextWave();
    nextWave.disabled = !ready;
    const bonus = world.earlyBonus();
    const key = [level.id, world.waveIndex, ready, bonus].join();
    if (key === previewKey) return;
    previewKey = key;
    const type = wave.type ?? 'standard';
    const kind = WAVE_KINDS[level.world][type];
    const boss = wave.boss ? ` + ${wave.boss.final ? 'BOSS FINAL' : 'boss'}` : '';
    const usable = ({ element } = {}) => !element || unlockedElements.includes(element);
    const advice = [kind, wave.boss && BOSS_HINTS[level.world]].find((a) => a?.hint && usable(a));
    const tip = advice ? `<small>${advice.hint}</small>` : '';
    const call = ready ? ` ▶${bonus ? ` +${gold(bonus)}` : ''}` : '';
    const sprite = SPRITES[`${level.world}/enemy_${type === 'standard' ? 'a' : type}`];
    nextWave.innerHTML = `<img class="kind" src="${sprite}" alt="" />${kind.name} ×${wave.count}${boss}${call}${tip}`;
  }

  return {
    update(session) {
      const { world, speed } = session;
      write(field('gold'), String(world.gold));
      write(field('lives'), String(Math.max(world.lives, 0)));
      // Before the first wave leaves, it is already the one being waited for.
      write(field('wave'), `${Math.max(world.waveIndex, 0) + 1}/${world.waves.length}`);
      if (world.waveIndex > waveTold) {
        waveTold = world.waveIndex;
        const { type = 'standard' } = world.waves[waveTold];
        this.toast(`Vague ${waveTold + 1} : ${WAVE_KINDS[session.level.world][type].name} !`);
      }
      write(field('speed'), `×${speed}`);
      syncPreview(session);
      syncPopover(session);
      const { newMedals } = session;
      // Once the level is over, the medals are listed with the result.
      if (!world.ended && newMedals.length > medalsTold) {
        this.toast(`Succès : ${medalName(newMedals.at(-1))} !`);
        medalsTold = newMedals.length;
      }
      if (world.ended && screen('end').hidden) {
        write(field('result'), world.victory ? 'Victoire !' : 'Défaite…');
        const news = session.newElements
          .map((id) => ` Nouveau pouvoir : ${ELEMENT_LABELS[id].name} !`)
          .join('');
        const { reward } = session;
        field('reward').innerHTML = reward
          ? `${droppingStars(reward.stars)}${reward.diamonds ? `<span class="stat">+${diamonds(reward.diamonds)}</span>` : ''}`
          : '';
        field('next').hidden = !world.victory || !!session.opens || session.last;
        const opened = session.opens
          ? ` Nouveau monde : ${session.opens.name} !`
          : session.last
            ? ' Tu as sauvé tous les mondes !'
            : '';
        write(
          field('summary'),
          world.victory
            ? `Vies restantes : ${world.lives}/${world.maxLives}.${opened}${news}`
            : defeatTip(session),
        );
        screen('end').classList.toggle('won', world.victory);
        // What there is to spend, on the way to the market.
        field('shop').innerHTML = `Améliorations ${diamonds(session.diamonds())}`;
        field('party').innerHTML = celebration(world.victory, session.level.world);
        const won = newMedals.map(medalName).join(', ');
        write(field('medals'), won ? `🏅 ${won}` : '');
        toast.hidden = true;
        screen('end').hidden = false;
      }
    },

    /** Shows the HUD of a level, with the pause screen if asked. */
    show(name) {
      root.hidden = false;
      for (const element of root.querySelectorAll('.screen')) {
        element.hidden = element.dataset.screen !== name;
      }
      popover.hidden = true;
      popoverKey = '';
      previewKey = '';
      toast.hidden = true;
    },

    /** Forgets what was told during the level before. */
    reset() {
      medalsTold = 0;
      waveTold = -1;
      sellSpot = null;
    },

    askSell(spot) {
      sellSpot = spot;
      clearTimeout(sellTimer);
      sellTimer = setTimeout(() => (sellSpot = null), 3000);
    },

    hide() {
      root.hidden = true;
    },

    setMusic(label) {
      write(field('music'), label);
    },

    setSound(muted) {
      const speaker = field('sound');
      speaker.innerHTML = muted ? SOUND_OFF : SOUND_ON;
      speaker.setAttribute('aria-label', muted ? 'Son coupé' : 'Son');
    },

    /** The gold counter swells as coins reach it. */
    bumpGold() {
      const pill = field('gold').parentElement;
      pill.animate([{ scale: '1.18' }, { scale: '1' }], 160);
    },

    hurt() {
      hurt.getAnimations().forEach((a) => a.cancel());
      hurt.animate([{ opacity: 1 }, { opacity: 0 }], 500);
    },

    toast(text) {
      toast.textContent = text;
      toast.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => (toast.hidden = true), 2000);
    },
  };
}
