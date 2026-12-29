const files = (modules) =>
  Object.entries(modules).map(([path, url]) => [path.match(/(\w+)\.\w+$/)[1], url]);

const images = files(
  import.meta.glob(
    ['../../assets/sprites/{backgrounds,decor,enemies,towers}/*.png', '!**/world_map.png'],
    { eager: true, query: '?url', import: 'default' },
  ),
);

// Vector sprites, rasterised at the size of the PNG ones.
const vectors = files(
  import.meta.glob('../../assets/sprites/enemies/*.svg', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
);

const sounds = files(
  import.meta.glob('../../assets/audio/*.wav', { eager: true, query: '?url', import: 'default' }),
);

export function preloadAssets(scene) {
  for (const [name, url] of images) scene.load.image(name, url);
  for (const [name, url] of sounds) scene.load.audio(name, url);
  for (const [name, url] of vectors) scene.load.svg(name, url, { width: 128, height: 128 });
}
