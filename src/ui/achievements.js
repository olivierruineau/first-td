import { ACHIEVEMENTS, medalCount, medals } from '../core/achievements.js';
import { button } from './dom.js';

const TIERS = ['bronze', 'argent', 'or'];
const number = (value) => value.toLocaleString('fr-FR');
const plural = (count, one, many = `${one}s`) => (count > 1 ? many : one);
const levels = (n) => `${n} ${plural(n, 'niveau', 'niveaux')}`;

const TEXTS = {
  hunter: ['Chasseur de monstres', (n) => `Vaincre ${number(n)} monstres`],
  giants: ['Tueur de géants', (n) => `Vaincre ${n} boss`],
  builder: ['Bâtisseur', (n) => `Poser ${number(n)} tours`],
  wizard: ['Magicien', (n) => `Donner ${n} pouvoirs à tes tours`],
  curious: ['Touche-à-tout', (n) => `Essayer ${n} pouvoirs différents`],
  spender: ['Grand dépensier', (n) => `Dépenser ${number(n)} or`],
  jeweller: ['Bijoutier', (n) => `Dépenser ${number(n)} diamants`],
  fearless: ['Même pas peur', (n) => `Appeler ${n} vagues en avance`],
  conqueror: ['Conquérant', (n) => `Gagner ${levels(n)}`],
  stars: ['Décrocheur d’étoiles', (n) => `Gagner ${n} étoiles`],
  untouched: ['Sans une égratignure', (n) => `Gagner ${levels(n)} sans perdre de vie`],
  hero: ['Héros', (n) => `Gagner ${levels(n)} en Difficile`],
};

export const medalName = ({ id, tier }) => `${TEXTS[id][0]} (${TIERS[tier - 1]})`;

const MEDAL = `<svg class="medal" viewBox="0 0 32 40" aria-hidden="true"><path class="ribbon" d="M6 2h8l5 14h-8zM26 2h-8l-5 14h8z"/><circle cx="16" cy="26" r="12"/><path class="shine" d="M16 19l2 4.500 5 .5-3.700 3.300 1.100 4.900-4.400-2.600-4.400 2.600 1.100-4.900-3.700-3.300 5-.5z"/></svg>`;

/** The content of the achievements screen. */
export function achievementsPage(profile) {
  const earned = medals(profile);
  const cards = Object.entries(ACHIEVEMENTS).map(([id, { tiers, value }]) => {
    const count = earned[id];
    const [title, goal] = TEXTS[id];
    // The next goal, or the last one once everything is won.
    const target = tiers[Math.min(count, tiers.length - 1)];
    const current = Math.min(value(profile), target);
    const progress =
      count === tiers.length ? 'Terminé !' : `${number(current)} / ${number(target)}`;
    const pips = tiers.map((_, i) => `<i class="${i < count ? `tier-${i + 1}` : ''}"></i>`);
    return `<div class="achievement tier-${count}">
      ${MEDAL}
      <strong>${title}</strong>
      <small>${goal(target)}</small>
      <span class="pips" aria-label="${count} médailles sur 3">${pips.join('')}</span>
      <span class="bar"><i style="width:${(current / target) * 100}%"></i><b>${progress}</b></span>
    </div>`;
  });
  const total = Object.keys(ACHIEVEMENTS).length * 3;
  return `<div class="row heading">
      <h1>Succès</h1>
      <span class="stat">${medalCount(profile)}/${total} médailles</span>
    </div>
    <div class="achievements">${cards.join('')}</div>
    ${button('map', 'Retour à la carte')}`;
}
