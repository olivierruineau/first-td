const files = (modules) =>
  Object.entries(modules).map(([path, url]) => [path.match(/(\w+)\.\w+$/)[1], url]);

// Vector sprites, rasterised at twice their canvas so they stay sharp when zoomed.
const sprites = (modules, canvas) => files(modules).map(([name, url]) => [name, url, canvas * 2]);
// Vite needs the options of each glob written out.
const vectors = [
  ...sprites(
    import.meta.glob('../../assets/sprites/{towers,enemies,shots}/*.svg', {
      eager: true,
      query: '?url',
      import: 'default',
    }),
    128,
  ),
  ...sprites(
    import.meta.glob('../../assets/sprites/decor/*.svg', {
      eager: true,
      query: '?url',
      import: 'default',
    }),
    160,
  ),
];

const images = files(
  import.meta.glob('../../assets/sprites/backgrounds/ground_tile_forest.png', {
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
  for (const [name, url, size] of vectors) {
    scene.load.svg(name, url, { width: size, height: size });
  }
  for (const [name, url] of sounds) scene.load.audio(name, url);
}
