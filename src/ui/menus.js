import forestBoss from '../../assets/sprites/forest/enemies/enemy_final.svg';
import forestMap from '../../assets/sprites/forest/maps/map_forest.svg';
import mountainBoss from '../../assets/sprites/mountain/enemies/enemy_final.svg';
import mountainMap from '../../assets/sprites/mountain/maps/map_mountain.svg';
import {
  elementLevel,
  elementUpgradeCost,
  isLevelUnlocked,
  rangeUnlocked,
  rangeUpgradeCost,
  starsOf,
  totalStars,
  unlockedElements,
  upgradeCost,
} from '../core/profile.js';
import { ELEMENT_UPGRADE, ELEMENTS, PERMANENT_UPGRADE, RANGE_UPGRADE } from '../data/rules.js';
import { trailLegs } from '../view/trail.js';
import { button, diamonds, DIFFICULTY_LABELS, ELEMENT_LABELS, stars } from './dom.js';

// The frame of the map drawings, in which levels.json places the levels and the final boss.
const MAP = { width: 1280, height: 720 };
const ART = {
  forest: { land: forestMap, boss: forestBoss },
  mountain: { land: mountainMap, boss: mountainBoss },
};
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

/** The full screens between two levels. */
export function createMenus(root) {
  const show = (name, html, extra = '') => {
    root.innerHTML = `<section class="menu ${extra}" data-menu="${name}">${html}</section>`;
    root.hidden = false;
  };

  return {
    hide() {
      root.hidden = true;
      root.innerHTML = '';
    },

    /** `profiles` holds one profile or null per save slot. */
    slots(profiles) {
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
      show('slots', `<h1>First TD</h1>${rows.join('')}`);
    },

    newGame() {
      show(
        'new',
        `<h1>Nouvelle partie</h1>
         <p>Choisis la difficulté</p>
         <div class="row">${difficultyButtons('create')}</div>
         ${button('slots', 'Retour')}`,
      );
    },

    confirmDelete(slot) {
      show(
        'delete',
        `<h1>Supprimer la partie ${slot} ?</h1>
         <p>La progression sera perdue.</p>
         <div class="row">
           ${button('slots', 'Annuler')}
           ${button('delete', 'Supprimer', { value: slot, extra: 'class="secondary"' })}
         </div>`,
      );
    },

    /**
     * `page` is the world shown: its data, the ids of its levels, the worlds before and after it,
     * the side it slides in from and whether to announce it.
     */
    map(profile, page, musicLabel) {
      const { world, ids, previous, next, entering, announce } = page;
      const { mapNodes: nodes, mapBoss: boss } = world;
      const art = ART[world.id];
      const completed = (id) => profile.completedLevels.includes(id);
      const levels = nodes.map((position, i) => {
        const id = ids[i];
        const unlocked = isLevelUnlocked(profile, id);
        const state = !unlocked ? 'locked' : completed(id) ? 'done' : 'open';
        const rating = completed(id) ? stars(starsOf(profile, id)) : '';
        const mark = unlocked ? id : PADLOCK;
        return button('level', `<span class="disc">${mark}</span>${rating}`, {
          value: id,
          extra: `class="node ${state}" style="${percent(position)}" aria-label="Niveau ${id}" ${unlocked ? '' : 'disabled'}`,
        });
      });
      // The trail starts off screen; the leg leading to each open level is highlighted.
      const start = [nodes[0][0] - 190, nodes[0][1] + 70];
      const legs = trailLegs([start, ...nodes, boss]);
      const reached = legs.filter((_, i) => i < nodes.length && isLevelUnlocked(profile, ids[i]));
      const beaten = completed(ids.at(-1));
      const arrow = (side, other, mark) =>
        other
          ? button('world', `<b>${mark}</b><small>${other.short}</small>`, {
              value: other.id,
              extra: `class="arrow ${side}" aria-label="${other.name}"`,
            })
          : '';
      show(
        'map',
        `<img class="land" src="${art.land}" alt="" />
         <svg class="trail" viewBox="0 0 ${MAP.width} ${MAP.height}">
           ${legs.map((d) => `<path class="edge" d="${d}" />`).join('')}
           ${legs.map((d) => `<path class="dirt" d="${d}" />`).join('')}
           ${reached.map((d) => `<path class="steps" d="${d}" />`).join('')}
         </svg>
         <div class="boss${beaten ? ' beaten' : ''}" style="${percent(boss)}">
           <img src="${art.boss}" alt="Boss de fin" />
           <span>${beaten ? 'Vaincu !' : 'Boss'}</span>
         </div>
         ${levels.join('')}
         <div class="corner title"><span class="stat">${world.name}</span></div>
         ${arrow('previous', previous, '‹')}
         ${arrow('next', next, '›')}
         ${announce ? `<div class="arrival">${world.name}</div>` : ''}
         <div class="corner top">${difficultyButtons('difficulty', profile.difficulty)}</div>
         <div class="corner left">${button('slots', 'Menu')}${button('music', musicLabel)}</div>
         <div class="corner right">
           <span class="stat">${diamonds(profile.diamonds)}</span>
           ${button('upgrades', 'Améliorations')}
         </div>`,
        entering ? `from-${entering}` : '',
      );
    },

    upgrades(profile) {
      const available = unlockedElements(profile);
      const elementCard = ([id, { name, effect }]) => {
        const level = elementLevel(profile, id);
        const cost = elementUpgradeCost(profile, id);
        let action = `<em>Gagne le niveau ${ELEMENTS[id].introLevel - 1}</em>`;
        if (available.includes(id)) {
          action = `<em>Force ${level}/${ELEMENT_UPGRADE.maxLevel}</em>`;
          if (level < ELEMENT_UPGRADE.maxLevel) {
            action += button('element-upgrade', `Améliorer ${diamonds(cost)}`, {
              value: id,
              extra: profile.diamonds < cost ? 'disabled' : '',
            });
          }
        }
        return `<div class="card ${id}"><strong>${name}</strong><small>${effect}</small>${action}</div>`;
      };
      const maxed = profile.upgradeLevel >= PERMANENT_UPGRADE.maxLevel;
      const cost = upgradeCost(profile);
      const upgrade = maxed
        ? '<em>Niveau maximum</em>'
        : button('upgrade', `Améliorer ${diamonds(cost)}`, {
            extra: profile.diamonds < cost ? 'disabled' : '',
          });
      const elements = Object.entries(ELEMENT_LABELS).map(elementCard);
      let range = '';
      if (rangeUnlocked(profile)) {
        const price = rangeUpgradeCost(profile);
        const action =
          profile.rangeLevel >= RANGE_UPGRADE.maxLevel
            ? '<em>Maximum</em>'
            : button('range-upgrade', `Améliorer ${diamonds(price)}`, {
                extra: profile.diamonds < price ? 'disabled' : '',
              });
        range = `<span>Portée ${profile.rangeLevel}/${RANGE_UPGRADE.maxLevel}</span>${action}`;
      }
      show(
        'upgrades',
        `<h1>Améliorations</h1>
         <span class="stat">${diamonds(profile.diamonds)}</span>
         <div class="row">
           <span>Force ${profile.upgradeLevel}/${PERMANENT_UPGRADE.maxLevel}</span>
           ${upgrade}
           ${range}
         </div>
         <div class="row">${elements.join('')}</div>
         ${button('map', 'Retour à la carte')}`,
      );
    },
  };
}
