import { medalCount } from '../core/achievements.js';
import {
  elementLevel,
  elementUpgradeCost,
  diamondUpgradeCost,
  isLevelUnlocked,
  upgradeUnlocked,
  starsOf,
  totalStars,
  unlockedElements,
  upgradeCost,
} from '../core/profile.js';
import { DIAMOND_UPGRADES, ELEMENT_UPGRADE, ELEMENTS, PERMANENT_UPGRADE } from '../data/rules.js';
import { trailLegs } from '../view/trail.js';
import {
  button,
  diamonds,
  DIFFICULTY_LABELS,
  ELEMENT_LABELS,
  stars,
  UPGRADE_LABELS,
} from './dom.js';
import { achievementsPage } from './achievements.js';
import { animateStrollers } from './strollers.js';
import { CARDS } from './tutorialCards.js';

import TITLE from '../../assets/sprites/ui/title.svg?url';
import WORKSHOP from '../../assets/sprites/ui/workshop.svg?url';

const STROLLERS = '<div class="strollers" aria-hidden="true"></div>';
const BACKDROP = `<img class="backdrop" src="${TITLE}" alt="" />${STROLLERS}`;
const dimmed = (picture, shade) => `<img class="backdrop ${shade}" src="${picture}" alt="" />`;
const LOGO = '<h1 class="logo"><span>First</span> <span>TD</span></h1>';

// The frame of the map drawings, in which levels.json places the levels and the final boss.
const MAP = { width: 1280, height: 720 };
// The map and the final boss drawn for each world, by world id.
const byWorld = (modules) =>
  Object.fromEntries(
    Object.entries(modules).map(([path, url]) => [path.match(/sprites\/(\w+)\//)[1], url]),
  );
const MAPS = byWorld(
  import.meta.glob('../../assets/sprites/*/maps/*.svg', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
);
const BOSSES = byWorld(
  import.meta.glob('../../assets/sprites/*/enemies/enemy_final.svg', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
);
const PADLOCK = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" stroke-width="3"/><rect x="4" y="10" width="16" height="12" rx="3" fill="currentColor"/></svg>`;

const percent = ([x, y]) => `left:${(x / MAP.width) * 100}%;top:${(y / MAP.height) * 100}%`;

const difficultyButtons = (action, current) =>
  Object.entries(DIFFICULTY_LABELS)
    .map(([id, label]) =>
      button(action, label, {
        value: id,
        extra: id === current ? 'class="active" aria-pressed="true"' : '',
      }),
    )
    .join('');

/** What one level of a diamond upgrade brings. */
function upgradeEffect(id) {
  const { bonus } = DIAMOND_UPGRADES[id];
  return {
    range: `+${Math.round(bonus * 100)} % de portée`,
    rate: `+${Math.round(bonus * 100)} % de cadence`,
    purse: `+${bonus} or au départ`,
    hearts: `+${bonus} vies au départ`,
  }[id];
}

/** The full screens between two levels. */
export function createMenus(root) {
  const show = (name, html, extra = '') => {
    root.innerHTML = `<section class="menu ${extra}" data-menu="${name}">${html}</section>`;
    root.hidden = false;
  };
  const enliven = (world, options) =>
    animateStrollers(root.querySelector('.strollers'), world, options);

  return {
    hide() {
      root.hidden = true;
      root.innerHTML = '';
    },

    /** `profiles` holds one profile or null per save slot. */
    slots(profiles, plays = 0) {
      const rows = profiles.map((profile, i) => {
        const slot = i + 1;
        const count = profile?.completedLevels.length;
        const label = profile
          ? `Partie ${slot} — ${count} niveau${count > 1 ? 'x' : ''} — ${totalStars(profile)} ★ — ${DIFFICULTY_LABELS[profile.difficulty]}`
          : `Partie ${slot} — Nouvelle`;
        const remove = profile
          ? button('ask-delete', 'Supprimer', { value: slot, extra: 'class="secondary"' })
          : '';
        return `<div class="row">${button('pick', label, { value: slot, extra: 'class="slot"' })}${remove}</div>`;
      });
      const save = plays
        ? button('export', `Envoyer les parties jouées (${plays})`, { extra: 'class="export"' })
        : '';
      show('slots', `${BACKDROP}${LOGO}${rows.join('')}${save}`, 'title');
      enliven('forest', { march: true });
    },

    newGame() {
      show(
        'new',
        `${BACKDROP}
         <div class="board">
           <h1>Nouvelle partie</h1>
           <p>Choisis la difficulté</p>
           <div class="row">${difficultyButtons('create')}</div>
           ${button('slots', 'Retour')}
         </div>`,
        'title',
      );
      enliven('forest', { march: true });
    },

    confirmDelete(slot) {
      show(
        'delete',
        `${BACKDROP}
         <div class="board">
           <h1>Supprimer la partie ${slot} ?</h1>
           <p>La progression sera perdue.</p>
           <div class="row">
             ${button('slots', 'Annuler')}
             ${button('delete', 'Supprimer', { value: slot, extra: 'class="secondary"' })}
           </div>
         </div>`,
        'title',
      );
      enliven('forest', { march: true });
    },

    /**
     * `page` is the world shown: its data, the ids of its levels, the worlds before and after it,
     * the side it slides in from and whether to announce it.
     */
    map(profile, page, musicLabel) {
      const { world, ids, previous, next, entering, announce } = page;
      const { mapNodes: nodes, mapBoss: boss } = world;
      const completed = (id) => profile.completedLevels.includes(id);
      const levels = nodes.map((position, i) => {
        const id = ids[i];
        const unlocked = isLevelUnlocked(profile, id);
        const state = !unlocked ? 'locked' : completed(id) ? 'done' : 'open';
        const rating = completed(id) ? stars(starsOf(profile, id)) : '';
        const perfect = starsOf(profile, id) === 3 ? ' perfect' : '';
        const mark = unlocked ? id : PADLOCK;
        return button('level', `<span class="disc">${mark}</span>${rating}`, {
          value: id,
          extra: `class="node ${state}${perfect}" style="${percent(position)}" aria-label="Niveau ${id}" ${unlocked ? '' : 'disabled'}`,
        });
      });
      // The trail starts off screen; the leg leading to each open level is highlighted.
      const start = [nodes[0][0] - 190, nodes[0][1] + 70];
      const legs = trailLegs([start, ...nodes, boss]);
      const reached = legs.filter((_, i) => i < nodes.length && isLevelUnlocked(profile, ids[i]));
      const beaten = completed(ids.at(-1));
      const fresh = medalCount(profile) - profile.medalsSeen;
      const medalsBadge = fresh > 0 ? `<span class="news">${fresh}</span>` : '';
      const arrow = (side, other, mark) =>
        other
          ? button('world', `<b>${mark}</b><small>${other.short}</small>`, {
              value: other.id,
              extra: `class="arrow ${side}" aria-label="${other.name}"`,
            })
          : '';
      show(
        'map',
        `<img class="land" src="${MAPS[world.id]}" alt="" />
         <svg class="trail" viewBox="0 0 ${MAP.width} ${MAP.height}">
           ${legs.map((d) => `<path class="edge" d="${d}" />`).join('')}
           ${legs.map((d) => `<path class="dirt" d="${d}" />`).join('')}
           ${reached.map((d) => `<path class="steps" d="${d}" />`).join('')}
         </svg>
         ${STROLLERS}
         <div class="boss${beaten ? ' beaten' : ''}" style="${percent(boss)}">
           <img src="${BOSSES[world.id]}" alt="Boss de fin" />
           <span>${beaten ? 'Vaincu !' : 'Boss'}</span>
         </div>
         ${levels.join('')}
         <div class="corner title"><span class="stat">${world.name}</span></div>
         ${arrow('previous', previous, '‹')}
         ${arrow('next', next, '›')}
         ${announce ? `<div class="arrival">${world.name}</div>` : ''}
         <div class="corner top">${difficultyButtons('difficulty', profile.difficulty)}</div>
         <div class="corner left">
           ${button('slots', 'Menu')}${button('music', musicLabel)}${button('guide', 'Aide')}
         </div>
         <div class="corner right">
           ${button('achievements', `Succès${medalsBadge}`)}
           ${button('upgrades', `Améliorations ${diamonds(profile.diamonds)}`)}
         </div>`,
        entering ? `from-${entering}` : '',
      );
      enliven(world.id);
    },

    /** Every card read so far, to read again. */
    guide(seen, world) {
      const cards = Object.entries(CARDS)
        .filter(([id]) => seen.includes(id))
        .map(([id, { title }]) => button('card', title, { value: id }));
      show(
        'guide',
        `${dimmed(MAPS[world], 'far')}<h1>Aide</h1>
         <div class="topics">${cards.join('') || '<p>Joue un niveau pour découvrir le jeu !</p>'}</div>
         ${button('map', 'Retour à la carte')}`,
      );
    },

    achievements(profile, world) {
      show('achievements', dimmed(MAPS[world], 'far') + achievementsPage(profile));
    },

    upgrades(profile) {
      const available = unlockedElements(profile);
      const elementCard = ([id, { name, effect }]) => {
        const level = elementLevel(profile, id);
        const cost = elementUpgradeCost(profile, id);
        const many = available.length > 3;
        const force = `${level}/${ELEMENT_UPGRADE.maxLevel}`;
        // With many cards, the force goes next to the name to save height.
        const title = many ? `${name} ${force}` : name;
        let action = `<em>Gagne le niveau ${ELEMENTS[id].introLevel - 1}</em>`;
        if (available.includes(id)) {
          action = many ? '' : `<em>Force ${force}</em>`;
          if (level < ELEMENT_UPGRADE.maxLevel) {
            const label = many ? diamonds(cost) : `Améliorer ${diamonds(cost)}`;
            action += button('element-upgrade', label, {
              value: id,
              extra: profile.diamonds < cost ? 'disabled' : '',
            });
          }
        }
        // The name of a power already there opens its card again.
        const heading = available.includes(id)
          ? button('card', `${title} ⓘ`, { value: id, extra: 'class="about"' })
          : `<strong>${title}</strong>`;
        return `<div class="card ${id}">${heading}<small>${effect}</small>${action}</div>`;
      };
      const maxed = profile.upgradeLevel >= PERMANENT_UPGRADE.maxLevel;
      const cost = upgradeCost(profile);
      const upgrade = maxed
        ? '<em>Maximum</em>'
        : button('upgrade', diamonds(cost), {
            extra: profile.diamonds < cost ? 'disabled' : '',
          });
      const elements = Object.entries(ELEMENT_LABELS)
        .filter(([id], i) => i < 3 || available.includes(id))
        .map(elementCard);
      const extras = Object.entries(DIAMOND_UPGRADES)
        .filter(([id]) => upgradeUnlocked(profile, id))
        .map(([id, { field, maxLevel }]) => {
          const price = diamondUpgradeCost(profile, id);
          const action =
            profile[field] >= maxLevel
              ? '<em>Maximum</em>'
              : button('diamond-upgrade', diamonds(price), {
                  value: id,
                  extra: profile.diamonds < price ? 'disabled' : '',
                });
          return `<div class="upgrade"><span>${UPGRADE_LABELS[id]} ${profile[field]}/${maxLevel}</span><small>${upgradeEffect(id)}</small>${action}</div>`;
        })
        .join('');
      show(
        'upgrades',
        `${dimmed(WORKSHOP, 'near')}<div class="row heading">
           ${button('map', '‹ Carte')}
           <h1>Améliorations</h1>
           <span class="stat">${diamonds(profile.diamonds)}</span>
         </div>
         <div class="row">
           <div class="upgrade">
             <span>Dégâts ${profile.upgradeLevel}/${PERMANENT_UPGRADE.maxLevel}</span>
             <small>+${Math.round(PERMANENT_UPGRADE.damageBonus * 100)} % de dégâts</small>
             ${upgrade}
           </div>
           ${extras}
         </div>
         <div class="cards${elements.length > 3 ? ' many' : ''}">${elements.join('')}</div>`,
      );
    },
  };
}
