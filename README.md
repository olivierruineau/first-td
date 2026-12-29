# First TD

Tower defense 2D pour un enfant de 10 ans, en JavaScript (Phaser 4 + Vite).
Jouer : https://olivierruineau.github.io/first-td/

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
- `scenes/`, `scripts/`, `project.godot` — ancien projet Godot, conservé pour les tests de parité et les assets

## État du portage

Le contenu de la version Godot est porté : 3 parties sauvegardées, carte du monde, 6 niveaux,
améliorations permanentes et 3 éléments. Les sauvegardes Godot ne sont pas reprises.
