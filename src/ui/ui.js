import { createHud } from './hud.js';
import { createMenus } from './menus.js';

/** HTML layer above the canvas. `actions` maps each data-action to a handler. */
export function createUI(root, actions) {
  root.innerHTML = '<div class="layer" hidden></div><div class="layer" hidden></div>';
  const [hudRoot, menuRoot] = root.children;

  root.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (target && !target.disabled) actions[target.dataset.action](target.dataset.value);
  });

  return { hud: createHud(hudRoot), menus: createMenus(menuRoot) };
}
