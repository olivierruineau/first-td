import { SPRITES } from './dom.js';

const CONFETTI = ['#ffd23d', '#ff6a3d', '#4fc3f7', '#9ad04b', '#d77ad6', '#ffffff'];
const between = (from, to) => from + Math.random() * (to - from);

/** The stars of a victory, falling into place one after the other. */
export const droppingStars = (count) =>
  `<span class="stars drop" role="img" aria-label="${count} étoiles sur 3">${[0, 1, 2]
    .map((i) => (i < count ? `<b style="--i:${i}">★</b>` : '<i>★</i>'))
    .join('')}</span>`;

/** What moves behind the result: confetti, or the monsters of the world having a laugh. */
export function celebration(victory, world) {
  if (victory) {
    return Array.from({ length: 36 }, (_, i) => {
      const style = `left:${between(0, 98)}%;background:${CONFETTI[i % CONFETTI.length]};animation-delay:${between(0, 1.6)}s;animation-duration:${between(2.2, 3.6)}s`;
      return `<i style="${style}"></i>`;
    }).join('');
  }
  return ['a', 'b', 'c', 'boss']
    .map(
      (name, i) => `<img class="taunt n${i}" src="${SPRITES[`${world}/enemy_${name}`]}" alt="" />`,
    )
    .join('');
}
