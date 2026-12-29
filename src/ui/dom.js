import diamondIcon from '../../assets/sprites/ui/icon_diamond.png';
import goldIcon from '../../assets/sprites/ui/icon_gold.png';
import lifeIcon from '../../assets/sprites/ui/icon_life.png';

export { diamondIcon, goldIcon, lifeIcon };

export const DIFFICULTY_LABELS = { simple: 'Simple', medium: 'Moyen', hard: 'Difficile' };
export const ELEMENT_LABELS = {
  ice: { name: 'Glace', effect: 'gèle et fragilise' },
  fire: { name: 'Feu', effect: 'brûle' },
  electric: { name: 'Électricité', effect: 'rebondit' },
};

// `hint` is shown once the element that counters the enemy is available.
export const WAVE_KINDS = {
  standard: { name: 'Normaux' },
  fast: { name: 'Rapides' },
  armored: { name: 'Blindés', element: 'fire', hint: 'le feu perce leur armure' },
  swarm: { name: 'Essaim', element: 'electric', hint: 'l’éclair rebondit' },
};

export const button = (action, label, { value = '', extra = '' } = {}) =>
  `<button type="button" data-action="${action}" data-value="${value}" ${extra}>${label}</button>`;
export const stars = (count) =>
  `<span class="stars" role="img" aria-label="${count} étoiles sur 3">${'★'.repeat(count)}<i>${'★'.repeat(3 - count)}</i></span>`;
export const gold = (amount) => `<img src="${goldIcon}" alt="or" />${amount}`;
export const diamonds = (amount) => `<img src="${diamondIcon}" alt="diamants" />${amount}`;
