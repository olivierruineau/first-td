import { button, SPRITES } from './dom.js';
import { CARDS } from './tutorialCards.js';

const image = (name, extra = '') => `<img src="${SPRITES[name]}" alt="" ${extra} />`;
/** A tower is its base and, over it, the part that turns; weapons point to the right. */
const tower = (name, extra = '') =>
  `<span class="turret ${extra}">${image(`${name}_base`)}${image(`${name}_top`, 'class="top"')}</span>`;

/** A tower at work: its shot flies to the monsters, where the effect shows. */
function scene({ tower: name, shot, targets, effect = 'plain', aimed, friend }) {
  const ally = friend ? tower(friend, 'aimed friend') : '';
  const monsters = targets.map((target) => `<span class="target">${image(target)}</span>`);
  return `<div class="scene ${effect}">
    ${tower(name, aimed ? 'aimed' : '')}
    ${friend ? '' : image(shot, 'class="flying-shot"')}
    <div class="targets">${ally}${monsters.join('')}</div>
  </div>`;
}

const SIGNS = {
  snow: '<path d="M12 4v16M5 8l14 8M19 8L5 16" stroke="#bfeaff" stroke-width="2.500" stroke-linecap="round"/>',
  drop: '<path d="M12 3l5 9.500a5.800 5.800 0 1 1-10 0z" fill="#5ec8ff"/>',
  flame:
    '<path d="M12 3l5 9.500a5.800 5.800 0 1 1-10 0z" fill="#ff8a1f"/><circle cx="12" cy="16" r="2.500" fill="#ffd23d"/>',
};
const sign = (mark) =>
  mark
    ? `<svg class="sign" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#1a1f2e"/>${SIGNS[mark]}</svg>`
    : '';

const monsters = (names, mark) =>
  `<div class="monsters">${names
    .map((name) => `<span class="monster">${image(name)}${sign(mark)}</span>`)
    .join('')}</div>`;

const versus = ({ good, bad }) => `<div class="versus">
  <figure class="good">${tower(good)}<figcaption>✔ Fait très mal</figcaption></figure>
  <figure class="bad">${tower(bad)}<figcaption>✘ Peu d’effet</figcaption></figure>
</div>`;

/** Icons, or towers for the upgrades that concern them. */
const emblem = (items) =>
  `<div class="emblem">${items
    .map((item) => (SPRITES[`${item}_base`] ? tower(item) : `<img src="${item}" alt="" />`))
    .join('')}</div>`;

function picture(card) {
  if (card.scene) return scene(card.scene);
  if (card.emblem) return emblem(card.emblem);
  return monsters(card.monsters, card.mark) + (card.versus ? versus(card.versus) : '');
}

/** The pop-up cards, shown over everything else. */
export function createTutorial(root) {
  let queue = [];
  let index = 0;
  let options = {};

  function hide() {
    root.hidden = true;
    root.innerHTML = '';
    queue = [];
  }

  function draw() {
    const card = CARDS[queue[index]];
    const last = index === queue.length - 1;
    const count = queue.length > 1 ? `<span class="count">${index + 1}/${queue.length}</span>` : '';
    root.innerHTML = `<div class="tutorial${options.delayed && index === 0 ? ' delayed' : ''}">
      <section class="card-popup" role="dialog" aria-label="${card.title}">
        <h2>${card.title}${count}</h2>
        ${picture(card)}
        ${card.lines.map((line) => `<p>${line}</p>`).join('')}
        ${button('next-card', last ? 'Compris !' : 'Suivant ▶')}
      </section>
    </div>`;
    root.hidden = false;
  }

  return {
    hide,

    /**
     * Shows the cards of `ids` one after the other. `onRead` is told each card left, `onClose` runs
     * after the last; `delayed` lets the screen below be seen first.
     */
    show(ids, config = {}) {
      queue = ids;
      index = 0;
      options = config;
      draw();
    },

    next() {
      if (!queue.length) return;
      options.onRead?.(queue[index]);
      index += 1;
      if (index < queue.length) return draw();
      const { onClose } = options;
      hide();
      onClose?.();
    },
  };
}
