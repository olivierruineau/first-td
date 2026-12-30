import TITLE from '../../assets/sprites/ui/title.svg?url';

const MAPS = Object.fromEntries(
  Object.entries(
    import.meta.glob('../../assets/sprites/*/maps/*.svg', {
      eager: true,
      query: '?url',
      import: 'default',
    }),
  ).map(([path, url]) => [path.match(/sprites\/(\w+)\//)[1], url]),
);
const VEIL = 'rgb(20 25 42 / 58%)';

/** Fills the bands beside the board, on screens wider than it, with the world being visited. */
export function setBackdrop(world) {
  // Set from here, so that the addresses are read from the page and not from the style sheet.
  document.body.style.backgroundImage = `linear-gradient(${VEIL}, ${VEIL}), url("${MAPS[world] ?? TITLE}")`;
}
