import { FOREST, MOUNTAIN, PLAINS, SWAMP, VOLCANO } from './forest.js';

/** What each world looks like on the board. */
export const WORLD_LOOK = {
  forest: {
    scenery: FOREST,
    ground: { texture: 'ground_tile_forest' },
    floor: { color: 0x3f6b32, alpha: 0.38 },
  },
  mountain: {
    scenery: MOUNTAIN,
    ground: { texture: 'mountain/ground' },
    floor: { color: 0xffffff, alpha: 0.55 },
  },
  plains: {
    scenery: PLAINS,
    ground: { texture: 'plains/ground' },
    floor: { color: 0xc9a53a, alpha: 0.4 },
  },
  swamp: {
    scenery: SWAMP,
    ground: { texture: 'swamp/ground' },
    floor: { color: 0x3f7380, alpha: 0.55 },
  },
  volcano: {
    scenery: VOLCANO,
    ground: { texture: 'volcano/ground' },
    floor: { color: 0xd9541e, alpha: 0.3 },
  },
};
