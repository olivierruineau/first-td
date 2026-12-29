import { FOREST, MOUNTAIN, PLAINS, SWAMP, VOLCANO } from './forest.js';

/** What each world looks like on the board. */
export const WORLD_LOOK = {
  forest: {
    scenery: FOREST,
    ground: { texture: 'ground_tile_forest' },
    floor: { color: 0x3f6b32, alpha: 0.38 },
    path: [0x5d432f, 0xc9a26b],
  },
  mountain: {
    scenery: MOUNTAIN,
    ground: { color: 0xc2cbd4 },
    floor: { color: 0xffffff, alpha: 0.55 },
    path: [0x5f6375, 0xb7ab97],
  },
  plains: {
    scenery: PLAINS,
    ground: { color: 0xaebd62 },
    floor: { color: 0xc9a53a, alpha: 0.4 },
    path: [0x8a6a3a, 0xdcc08c],
  },
  swamp: {
    scenery: SWAMP,
    ground: { color: 0x728560 },
    floor: { color: 0x3f7380, alpha: 0.55 },
    path: [0x4a3526, 0xa98c63],
  },
  volcano: {
    scenery: VOLCANO,
    ground: { color: 0x64505a },
    floor: { color: 0xd9541e, alpha: 0.3 },
    path: [0x35262c, 0xa89088],
  },
};
