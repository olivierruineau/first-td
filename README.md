# First TD

Tower defense 2D pour un enfant de 10 ans, en JavaScript (Phaser 4 + Vite).
La version Godot d'origine est au tag `godot-final`.

## Commandes

```bash
npm install
npm run dev               # serveur de développement
npm run dev -- --host     # pour tester depuis un téléphone sur le même réseau
npm run check             # lint, format, tests, build (dans dist/web)
npm run parity:godot      # rejoue les parties de référence dans Godot (flatpak)
```

## Structure

- `src/core/` — règles du jeu, sans Phaser ni navigateur
- `src/data/` — niveaux (`levels.json`) et équilibrage
- `src/scenes/` — affichage Phaser ; `src/ui/` — menus HTML
- `tests/` — tests unitaires et parité avec Godot
- `scenes/`, `scripts/`, `project.godot` — ancien projet Godot, conservé pendant le portage

## État du portage

Seul le niveau 1 est jouable. Restent la carte du monde, les sauvegardes, les améliorations,
les éléments et les niveaux 2 à 6.
