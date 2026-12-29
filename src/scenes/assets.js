import goldIcon from '../../assets/sprites/ui/icon_gold.png';

// Keys are `name` for what every world shares, `world/name` for the rest.
const keyed = (modules) =>
  Object.entries(modules).map(([path, url]) => {
    const [, world, name] = path.match(
      /sprites\/(?:(\w+)\/)?(?:towers|enemies|decor|shots|backgrounds)\/(\w+)\.\w+$/,
    );
    return [world ? `${world}/${name}` : name, url];
  });

// Vector sprites, rasterised at twice their canvas so they stay sharp when zoomed.
const sprites = (modules, canvas) => keyed(modules).map(([key, url]) => [key, url, canvas * 2]);
// Vite needs the options of each glob written out.
const vectors = [
  ...sprites(
    import.meta.glob(
      [
        '../../assets/sprites/*/towers/*.svg',
        // The other monsters walk: they come as sheets. A heap of earth does not.
        '../../assets/sprites/*/enemies/enemy_mound.svg',
        '../../assets/sprites/shots/*.svg',
      ],
      { eager: true, query: '?url', import: 'default' },
    ),
    128,
  ),
  ...sprites(
    import.meta.glob('../../assets/sprites/*/decor/*.svg', {
      eager: true,
      query: '?url',
      import: 'default',
    }),
    160,
  ),
];

const images = [
  ...keyed(
    import.meta.glob('../../assets/sprites/backgrounds/ground_tile_forest.png', {
      eager: true,
      query: '?url',
      import: 'default',
    }),
  ),
  ['coin', goldIcon],
];

// One sheet per monster: every heading and pose, see view/walk.js.
const walks = Object.entries(
  import.meta.glob('../../assets/sprites/*/walk/*.svg', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
).map(([path, url]) => {
  const [, world, name] = path.match(/sprites\/(\w+)\/walk\/(\w+)\.svg$/);
  // Final bosses are drawn bigger on screen.
  return [`${world}/walk/${name}`, url, name === 'enemy_final' ? 224 : 160];
});

const sounds = Object.entries(
  import.meta.glob('../../assets/audio/*.wav', { eager: true, query: '?url', import: 'default' }),
).map(([path, url]) => [path.match(/(\w+)\.wav$/)[1], url]);

export function preloadAssets(scene) {
  for (const [key, url] of images) scene.load.image(key, url);
  for (const [key, url, size] of vectors) {
    scene.load.svg(key, url, { width: size, height: size });
  }
  for (const [key, url, size] of walks) {
    scene.load.spritesheet(key, url, { frameWidth: size, frameHeight: size });
  }
  for (const [key, url] of sounds) scene.load.audio(key, url);
}
