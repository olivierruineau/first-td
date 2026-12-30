// What each tutorial card says and shows. The order is the one of the help screen.
// Sprites are named `world/name`; see tutorial.js for the pictures a card can have.
import { ARMOR, DIAMOND_UPGRADES, ELEMENTS } from '../data/rules.js';
import { diamondIcon, goldIcon, lifeIcon } from './dom.js';

const percent = (share) => `${Math.round(share * 100)} %`;

const tower = (id, name, world, lines, scene) => ({
  title: `Tour ${name}`,
  lines: [
    ...lines,
    `Améliore une tour au maximum, puis choisis ${name} (${ELEMENTS[id].cost} or).`,
  ],
  scene: { tower: `${world}/tower_${id}`, shot: `shot_${id}`, effect: id, ...scene },
});

const upgrade = (title, line, icon) => ({
  title,
  lines: [line, 'Achète-la avec tes diamants dans « Améliorations ».'],
  emblem: [icon, diamondIcon],
});

export const CARDS = {
  welcome: {
    title: 'Bienvenue !',
    lines: [
      'Des monstres sortent de leur grotte : empêche-les d’atteindre ta maison !',
      'Touche un rond avec un + pour poser une tour. Elle tire toute seule.',
    ],
    scene: {
      tower: 'forest/tower_lvl0',
      shot: 'shot_bolt',
      targets: ['forest/enemy_a', 'forest/enemy_b'],
      aimed: true,
    },
  },
  gold: {
    title: 'Or et vies',
    lines: [
      'Chaque monstre vaincu donne de l’or. Touche une tour pour l’améliorer ou la vendre.',
      'Un monstre qui atteint ta maison te prend des vies. Et à la fin vient un boss !',
      'En bas, tu vois la prochaine vague. Route vide ? Touche-la pour l’appeler.',
    ],
    emblem: [goldIcon, lifeIcon],
  },
  early: {
    title: 'Vague en avance',
    lines: [
      'Plus de monstres sur la route ? Touche la vague en bas pour la faire venir tout de suite.',
      'Tu gagnes de l’or en plus : plus tu l’appelles tôt, plus tu en gagnes !',
    ],
    emblem: [goldIcon],
  },
  market: {
    title: 'Les diamants',
    lines: [
      'Gagner un niveau donne des diamants. Plus tu gardes de vies, plus tu as d’étoiles et de diamants.',
      'Sur la carte, touche « Améliorations » : tes tours deviennent plus fortes pour toujours.',
    ],
    emblem: [diamondIcon],
  },

  difficulty: {
    title: 'Les difficultés',
    lines: [
      'Chaque difficulté a ses propres étoiles : la carte montre celles du mode choisi.',
      'Tes étoiles des autres modes sont gardées, et chaque nouvelle étoile donne des diamants.',
    ],
    emblem: [diamondIcon],
  },
  medals: {
    title: 'Les succès',
    lines: [
      'Vaincre des monstres, poser des tours, gagner sans perdre de vie… tout compte !',
      'Sur la carte, touche « Succès » pour voir tes médailles : bronze, argent et or.',
    ],
    emblem: [lifeIcon, goldIcon, diamondIcon],
  },

  ice: tower(
    'ice',
    'Glace',
    'forest',
    [
      'Elle ralentit les monstres autour de sa cible. Un monstre gelé a plus mal à chaque coup.',
      'Bonne contre les rapides et les groupes.',
    ],
    { targets: ['forest/enemy_fast', 'forest/enemy_fast', 'forest/enemy_a'] },
  ),
  fire: tower(
    'fire',
    'Feu',
    'forest',
    [
      'Elle met le feu : le monstre continue à perdre de la vie, même à travers une armure.',
      'Bonne contre les blindés et les boss.',
    ],
    { targets: ['forest/enemy_armored'] },
  ),
  electric: tower(
    'electric',
    'Électricité',
    'forest',
    [
      `L’éclair saute de monstre en monstre : jusqu’à ${ELEMENTS.electric.jumps + 1} d’un coup.`,
      'Bonne contre les essaims et les monstres serrés.',
    ],
    { targets: ['forest/enemy_swarm', 'forest/enemy_swarm', 'forest/enemy_swarm'] },
  ),
  sniper: tower(
    'sniper',
    'Sniper',
    'plains',
    [
      'Elle tire très loin et très fort, à travers les armures. Elle vise le monstre le plus costaud.',
      'Bonne contre les boss et les gros monstres.',
    ],
    { targets: ['plains/enemy_boss'], aimed: true },
  ),
  bomb: tower(
    'bomb',
    'Bombes',
    'plains',
    [
      'Sa bombe explose et touche tous les monstres proches.',
      'Bonne contre les essaims et les foules.',
    ],
    { targets: ['plains/enemy_swarm', 'plains/enemy_swarm', 'plains/enemy_a'], aimed: true },
  ),
  teleport: tower(
    'teleport',
    'Téléport',
    'swamp',
    [
      'De temps en temps, elle renvoie un monstre en arrière sur la route.',
      'Bonne contre ceux qui vont s’échapper. Le boss final, lui, ne bouge pas.',
    ],
    { targets: ['swamp/enemy_a'] },
  ),
  magic: tower(
    'magic',
    'Magie',
    'swamp',
    [
      `Les tours proches d’elle tapent ${percent(ELEMENTS.magic.boost)} plus fort.`,
      'Place-la au milieu de tes meilleures tours.',
    ],
    { targets: [], friend: 'swamp/tower_lvl2' },
  ),

  range: upgrade(
    'Portée',
    `Toutes tes tours voient ${percent(DIAMOND_UPGRADES.range.bonus)} plus loin.`,
    'forest/tower_lvl2',
  ),
  rate: upgrade(
    'Cadence',
    `Toutes tes tours tirent ${percent(DIAMOND_UPGRADES.rate.bonus)} plus vite.`,
    'plains/tower_lvl2',
  ),
  purse: upgrade(
    'Bourse',
    `Tu commences chaque niveau avec ${DIAMOND_UPGRADES.purse.bonus} or de plus.`,
    goldIcon,
  ),
  hearts: upgrade(
    'Cœurs',
    `Tu commences chaque niveau avec ${DIAMOND_UPGRADES.hearts.bonus} vies de plus.`,
    lifeIcon,
  ),

  armored: {
    title: 'Les blindés',
    lines: [
      `Leur armure arrête ${percent(1 - ARMOR.armored)} de chaque coup.`,
      'Le feu est ton ami : ses brûlures traversent l’armure.',
    ],
    monsters: ['forest/enemy_armored'],
  },
  swarm: {
    title: 'L’essaim',
    lines: [
      'Ils sont petits et fragiles, mais très nombreux.',
      'L’électricité en touche plusieurs d’un coup.',
    ],
    monsters: ['forest/enemy_swarm', 'forest/enemy_swarm', 'forest/enemy_swarm'],
  },
  eagle: {
    title: 'Les aigles',
    lines: [
      'Ils ne suivent pas la route : ils volent tout droit !',
      'Regarde les points violets et pose des tours près de leur passage.',
    ],
    monsters: ['mountain/enemy_eagle'],
  },
  mole: {
    title: 'Les taupes',
    lines: [
      'Elles creusent : sous terre, rien ne peut les toucher.',
      'Pose des tours à plusieurs endroits de la route.',
    ],
    monsters: ['plains/enemy_mole', 'plains/enemy_mound'],
  },
  regen: {
    title: 'Les trolls',
    lines: ['Ils se soignent tout seuls.', 'Tant qu’ils brûlent, ils ne guérissent plus : feu !'],
    monsters: ['swamp/enemy_regen'],
  },
  split: {
    title: 'Les magmas',
    lines: [
      'Quand un magma est vaincu, il se coupe en deux petits.',
      'Les bombes et l’électricité s’occupent bien des petits.',
    ],
    monsters: ['volcano/enemy_split', 'volcano/enemy_splitlet', 'volcano/enemy_splitlet'],
  },

  snow: {
    mark: 'snow',
    title: 'Monstres de givre',
    lines: ['Le flocon montre un monstre fait de glace. Tous les monstres n’en sont pas !'],
    monsters: ['mountain/enemy_armored'],
    versus: { good: 'mountain/tower_fire', bad: 'mountain/tower_ice' },
  },
  drop: {
    mark: 'drop',
    title: 'Monstres mouillés',
    lines: ['La goutte d’eau montre un monstre tout mouillé.'],
    monsters: ['swamp/enemy_armored'],
    versus: { good: 'swamp/tower_electric', bad: 'swamp/tower_fire' },
  },
  flame: {
    mark: 'flame',
    title: 'Monstres brûlants',
    lines: ['La flamme montre un monstre brûlant.'],
    monsters: ['volcano/enemy_armored'],
    versus: { good: 'volcano/tower_ice', bad: 'volcano/tower_fire' },
  },
};
