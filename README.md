# First TD

Premier projet Godot : un tower defense 2D.

## Ouvrir le projet

Godot est installé via flatpak (`org.godotengine.Godot`). Deux façons de l'ouvrir :

- `./open_editor.sh` depuis ce dossier
- ou dans Godot : "Import", puis sélectionner `project.godot` dans ce dossier

## Bonnes pratiques

- Les commits se font sur la branche `dev` (pas directement sur `main`/`master`).

## Structure

- `scenes/` — les scènes `.tscn`
  - `Main.tscn` — scène principale (scène de jeu), contient déjà un `Path2D` d'exemple (`Level/EnemyPath`) que les ennemis suivront
  - `Enemy.tscn`, `Tower.tscn`, `Projectile.tscn` — scènes placeholder (carré de couleur en guise de sprite, à remplacer par de vrais visuels)
- `scripts/` — les scripts GDScript associés à chaque scène (actuellement vides, prêts à être complétés)
- `assets/sprites/`, `assets/audio/` — pour les futures images et sons
- `resources/` — pour les `.tres` (ressources personnalisées : stats de tourelles, vagues d'ennemis, etc.)

## Pistes pour la suite

1. **Déplacement des ennemis** : dans `enemy.gd`, avancer une variable `progress` à chaque frame et utiliser `curve.sample_baked(progress)` sur la courbe de `EnemyPath` pour positionner l'ennemi.
2. **Détection & tir des tourelles** : dans `tower.gd`, écouter `Range.body_entered` / `body_exited` pour connaître les ennemis à portée, puis instancier `Projectile.tscn` avec un `Timer` de cadence de tir.
3. **Dégâts & mort des ennemis** : dans `projectile.gd`, se déplacer vers sa cible et appliquer des dégâts à l'impact ; dans `enemy.gd`, gérer des PV et `queue_free()` à 0 PV.
4. **Vagues** : dans `main.gd`, instancier `Enemy.tscn` sur un `Timer` pour faire apparaître des vagues.
5. **Économie & UI** : or gagné en tuant des ennemis, dépensé pour poser des tourelles, vies du joueur perdues quand un ennemi atteint la fin du chemin — à afficher dans `UI` (CanvasLayer).
