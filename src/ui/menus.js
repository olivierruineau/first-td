import availableNode from '../../assets/sprites/map_nodes/available.png';
import doneNode from '../../assets/sprites/map_nodes/done.png';
import lockedNode from '../../assets/sprites/map_nodes/locked.png';
import worldMap from '../../assets/sprites/backgrounds/world_map.png';
import {
  elementLevel,
  elementUpgradeCost,
  isLevelUnlocked,
  starsOf,
  totalStars,
  unlockedElements,
  upgradeCost,
} from '../core/profile.js';
import { ELEMENT_UPGRADE, ELEMENTS, PERMANENT_UPGRADE } from '../data/rules.js';
import { button, diamonds, DIFFICULTY_LABELS, ELEMENT_LABELS, stars } from './dom.js';

// Coordinates of the world map image, in which levels.json places the level nodes.
const MAP = { x: -50, y: -50, width: 1200, height: 700 };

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
  const show = (name, html) => {
    root.innerHTML = `<section class="menu" data-menu="${name}">${html}</section>`;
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

    map(profile, nodes, musicLabel) {
      const percent = ([x, y]) =>
        `left:${((x - MAP.x) / MAP.width) * 100}%;top:${((y - MAP.y) / MAP.height) * 100}%`;
      const levels = nodes.map((position, i) => {
        const id = i + 1;
        const unlocked = isLevelUnlocked(profile, id);
        const done = profile.completedLevels.includes(id);
        const image = !unlocked ? lockedNode : done ? doneNode : availableNode;
        const rating = done ? stars(starsOf(profile, id)) : '';
        return button('level', `<img src="${image}" alt="" /><span>${id}</span>${rating}`, {
          value: id,
          extra: `class="node" style="${percent(position)}" aria-label="Niveau ${id}" ${unlocked ? '' : 'disabled'}`,
        });
      });
      show(
        'map',
        `<div class="map">
           <img src="${worldMap}" alt="" />
           <svg viewBox="${MAP.x} ${MAP.y} ${MAP.width} ${MAP.height}">
             <polyline points="${nodes.join(' ')}" />
           </svg>
           ${levels.join('')}
         </div>
         <div class="corner top">${difficultyButtons('difficulty', profile.difficulty)}</div>
         <div class="corner left">${button('slots', 'Menu')}${button('music', musicLabel)}</div>
         <div class="corner right">
           <span class="stat">${diamonds(profile.diamonds)}</span>
           ${button('upgrades', 'Améliorations')}
         </div>`,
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
      show(
        'upgrades',
        `<h1>Améliorations</h1>
         <span class="stat">${diamonds(profile.diamonds)}</span>
         <div class="row">
           <span>Toutes les tours — force ${profile.upgradeLevel}/${PERMANENT_UPGRADE.maxLevel}</span>
           ${upgrade}
         </div>
         <div class="row">${elements.join('')}</div>
         ${button('map', 'Retour à la carte')}`,
      );
    },
  };
}
