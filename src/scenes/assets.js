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
  ...Object.entries(
    import.meta.glob('../../assets/sprites/*/ground/*.svg', {
      eager: true,
      query: '?url',
      import: 'default',
    }),
    // Tiles keep their own size.
  ).map(([path, url]) => [`${path.match(/sprites\/(\w+)\/ground/)[1]}/ground`, url, 256]),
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

// Keys of a world's own art start with its name.
const worldOf = (key) => (key.includes('/') ? key.split('/')[0] : null);
const art = [
  ...images.map(([key, url]) => ({ key, load: (loader) => loader.image(key, url) })),
  ...vectors.map(([key, url, size]) => ({
    key,
    load: (loader) => loader.svg(key, url, { width: size, height: size }),
  })),
  ...walks.map(([key, url, size]) => ({
    key,
    load: (loader) => loader.spritesheet(key, url, { frameWidth: size, frameHeight: size }),
  })),
];

/** Whether everything a level of `world` draws is loaded. */
export const worldLoaded = (scene, world) =>
  art.every(({ key }) => worldOf(key) !== world || scene.textures.exists(key));

/**
 * Queues what is shared and, during a level, the art of its world only: all five together would
 * weigh too much on a phone. The art of the other worlds is dropped.
 */
export function preloadAssets(scene, world) {
  for (const { key, load } of art) {
    const own = worldOf(key);
    const loaded = scene.textures.exists(key);
    if (own && own !== world) {
      if (world && loaded) scene.textures.remove(key);
    } else if (!loaded) {
      load(scene.load);
    }
  }
  for (const [key, url] of sounds) {
    if (!scene.cache.audio.exists(key)) scene.load.audio(key, url);
  }
}
