import diamondIcon from '../../assets/sprites/ui/icon_diamond.png';
import goldIcon from '../../assets/sprites/ui/icon_gold.png';
import lifeIcon from '../../assets/sprites/ui/icon_life.png';

export { diamondIcon, goldIcon, lifeIcon };

/** Addresses of the sprites the menus draw, as `world/name`, or `name` for the shared shots. */
export const SPRITES = Object.fromEntries(
  Object.entries(
    import.meta.glob(
      ['../../assets/sprites/*/{towers,enemies}/*.svg', '../../assets/sprites/shots/*.svg'],
      { eager: true, query: '?url', import: 'default' },
    ),
  ).map(([path, url]) => {
    const [, folder, name] = path.match(/sprites\/(\w+)\/(?:\w+\/)?(\w+)\.svg$/);
    return [folder === 'shots' ? name : `${folder}/${name}`, url];
  }),
);

export const DIFFICULTY_LABELS = { simple: 'Simple', medium: 'Moyen', hard: 'Difficile' };
export const ELEMENT_LABELS = {
  ice: { name: 'Glace', effect: 'gèle et fragilise' },
  fire: { name: 'Feu', effect: 'brûle' },
  electric: { name: 'Électricité', effect: 'rebondit' },
  sniper: { name: 'Sniper', effect: 'loin et fort' },
  bomb: { name: 'Bombes', effect: 'explose' },
  teleport: { name: 'Téléport', effect: 'renvoie en arrière' },
  magic: { name: 'Magie', effect: 'aide ses voisines' },
};

export const UPGRADE_LABELS = {
  range: 'Portée',
  rate: 'Cadence',
  purse: 'Bourse',
  hearts: 'Cœurs',
};

// `hint` is shown once the element that counters the enemy is available, or always without one.
export const WAVE_KINDS = {
  forest: {
    standard: { name: 'Normaux' },
    fast: { name: 'Rapides' },
    armored: { name: 'Blindés', element: 'fire', hint: 'le feu perce leur armure' },
    swarm: { name: 'Essaim', element: 'electric', hint: 'l’éclair rebondit' },
  },
  mountain: {
    standard: { name: 'Normaux' },
    fast: { name: 'Bouquetins' },
    armored: { name: 'Golems', element: 'fire', hint: 'de givre : le feu, pas la glace' },
    swarm: { name: 'Chauves-souris', element: 'electric', hint: 'l’éclair rebondit' },
    eagle: { name: 'Aigles', hint: 'ils volent tout droit !' },
  },
  plains: {
    standard: { name: 'Normaux' },
    fast: { name: 'Lièvres' },
    armored: { name: 'Tortues', element: 'fire', hint: 'le feu perce leur carapace' },
    swarm: { name: 'Criquets', element: 'bomb', hint: 'une bombe en touche plein' },
    mole: { name: 'Taupes', hint: 'sous terre, on ne peut pas les toucher' },
  },
  swamp: {
    standard: { name: 'Normaux' },
    fast: { name: 'Libellules' },
    armored: { name: 'Escargots', element: 'electric', hint: 'mouillés : l’éclair, pas le feu' },
    swarm: { name: 'Moustiques', element: 'bomb', hint: 'une bombe en touche plein' },
    regen: { name: 'Trolls', element: 'fire', hint: 'le feu les empêche de guérir' },
  },
  volcano: {
    standard: { name: 'Normaux' },
    fast: { name: 'Salamandres' },
    armored: { name: 'Golems noirs', element: 'ice', hint: 'brûlants : la glace, pas le feu' },
    swarm: { name: 'Flammèches', element: 'bomb', hint: 'une bombe en touche plein' },
    split: { name: 'Magmas', hint: 'ils se coupent en deux !' },
  },
};
// Said when a boss made of the world's element comes.
export const BOSS_HINTS = {
  mountain: { element: 'fire', hint: 'boss de givre : le feu !' },
  swamp: { element: 'electric', hint: 'boss mouillé : l’éclair !' },
  volcano: { element: 'ice', hint: 'boss brûlant : la glace !' },
};

export const button = (action, label, { value = '', extra = '' } = {}) =>
  `<button type="button" data-action="${action}" data-value="${value}" ${extra}>${label}</button>`;
export const stars = (count) =>
  `<span class="stars" role="img" aria-label="${count} étoiles sur 3">${'★'.repeat(count)}<i>${'★'.repeat(3 - count)}</i></span>`;
export const gold = (amount) => `<img src="${goldIcon}" alt="or" />${amount}`;
export const diamonds = (amount) => `<img src="${diamondIcon}" alt="diamants" />${amount}`;
