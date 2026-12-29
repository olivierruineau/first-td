# Assets graphiques

Ce document vit avec le projet : on le met à jour à chaque fois que la charte
graphique, un prompt, ou l'organisation des assets change.

## Principe

Les visuels ne sont plus dessinés à la volée par le code (`_draw()`,
`ColorRect`, `Line2D` procédural...). Chaque élément visuel est un fichier
image dans `assets/sprites/`, chargé par les scènes/scripts. Remplacer un
visuel = remplacer le fichier PNG au même chemin, rien à recompiler.

- `assets/sprites/<catégorie>/*.png` — les fichiers réellement utilisés par
  Godot (référencés dans les `.tscn` / `.gd`).
- `assets/sprites_src/<catégorie>/*.svg` — les sources vectorielles éditables
  (code Python dans `tools/generate_asset_sheets.py`, qui écrit le SVG puis
  le rasterise en PNG via `cairosvg`).

**Changement de méthode (2026-09-14)** : les assets ne sont plus générés par
un outil d'IA image externe (Nano Banana). C'est Claude qui dessine
directement le SVG (formes vectorielles : rects, ellipses, polygones,
chemins `path` avec courbes de Bézier), en code Python dans
`tools/generate_asset_sheets.py`. Conséquences :
- Plus de détourage : le SVG a un vrai canal alpha nativement, pas besoin de
  fond chroma-vert à supprimer après coup.
- Plus d'aller-retour "prompt texte → image → vérif visuelle approximative" :
  le rendu est déterministe, on ajuste les coordonnées/couleurs directement
  dans le code jusqu'à obtenir le résultat voulu.
- Pour remplacer/ajouter un asset : écrire (ou modifier) la fonction
  génératrice dans `tools/generate_asset_sheets.py` (voir les fonctions
  existantes comme `tree_round`, `rock_single`, `fern_a`... comme modèles),
  relancer le script (+ `tools/import_sheet.py` si c'est une planche), puis
  relire le PNG obtenu (`Read` peut afficher une image) pour juger du rendu
  et itérer.

## Charte graphique générique (gabarit de style)

Verrouillée le 2026-09-10, toujours valable avec la génération directe :

- **Style** : flat vector / cartoon — aplats de couleur, contours nets et
  sombres (`#1A1A22`), léger cel-shading (une ou deux zones d'ombre/lumière
  en aplat, pas de dégradés complexes).
- **Caméra** : top-down strict (vue du dessus, aucune perspective 3/4).
- **Palette** : couleurs vives et saturées ; éviter les tons trop sombres/
  désaturés qui nuisent à la lisibilité et à l'ambiance "jeu pour enfant".
- **Lisibilité** : silhouettes simples, peu de détails fins — les sprites
  sont vus petits en jeu.

## Ambiance par niveau

- **Niveau 1 — Bois / sous-bois** (défini le 2026-09-14) : sol forestier
  clair et ensoleillé (pas une forêt sombre/inquiétante), mélange d'arbres
  feuillus/pins, fougères, champignons, troncs au sol, quelques rochers.
  Palette dominante vert olive / brun clair / touches orangées (champignons),
  volontairement lumineuse. Voir la planche `undergrowth` et
  `ground_tile_forest.png` ci-dessous.
- **Niveaux 2-5** : pas encore définis — même méthode à appliquer quand on s'y
  attaque (thème dédié + éventuellement un fond `ground_tile_<thème>.png` et
  un pool de décors dédié plutôt que le pool générique).

Le terrain de niveau reste un fond tuilé (`ground_tile*.png`) + des décors
placés par le code (voir plus bas) : pour distinguer un niveau visuellement,
on joue sur le fond + le mélange de décors (plus de fougères/champignons pour
un niveau "sous-bois", plus de ruines pour un niveau "ancien", plus de
rochers pour un niveau "montagne"...) plutôt que sur un fond entièrement
peint à la main par niveau.

## Planches (sheets) — technique de génération

Certaines familles d'assets homogènes (plusieurs variantes d'un même type
d'objet, ou un set d'éléments qui doivent partager un même langage visuel)
sont générées comme **une seule image contenant toutes les variantes côte à
côte**, puis découpées. Demander "N variantes de X, même style, dans une
seule image" à un générateur donne des variantes bien plus cohérentes entre
elles que N prompts séparés.

Familles actuellement en planche : `trees`, `rocks`, `ruins`, `undergrowth`
(décors), `towers` (les 6 tours), `icons` (or/vie/diamant), `buttons`
(normal/hover/pressed), `map_nodes` (verrouillé/disponible/terminé),
`enemies` (6 clones du mob, cf. section Ennemis). Une planche n'est **pas**
utile pour un asset seul sans variantes (`path_tile`, `ground_tile*`,
`tower_spot`, `world_map`...) — pas de famille, pas de bénéfice à grouper.

Deux scripts, à utiliser dans l'ordre :

- `tools/generate_asset_sheets.py` — génère les planches (`assets/sprites_src
  /sheets/<famille>_sheet.svg` + `.png`, dessinées directement en code) et le
  fichier `assets/sprites_src/sheets/manifest.json` qui décrit comment
  chaque planche est découpée (taille de cellule, nombre de colonnes,
  dossier et noms des fichiers de sortie — chaque famille peut sortir dans
  un dossier différent, ex. `towers` → `assets/sprites/towers/`, `icons`/
  `buttons` → `assets/sprites/ui/`).
- `tools/import_sheet.py` — lit `manifest.json` et découpe chaque planche en
  fichiers individuels, ceux réellement chargés par le jeu.

Pour ajouter une variante à une famille existante ou une nouvelle famille :
ajoute une fonction génératrice dans `tools/generate_asset_sheets.py` (même
patron que les fonctions existantes), déclare-la dans `FAMILIES`, relance
`python3 tools/generate_asset_sheets.py && python3 tools/import_sheet.py`
(ou `--only <nom>_sheet` pour ne redécouper qu'une planche).

## Inventaire des assets

### Tours — `assets/sprites/towers/`

| Fichier | Utilisé par | Notes |
|---|---|---|
| `tower_lvl0.png` | `tower.gd` (niveau d'évolution 0) | Tour de base |
| `tower_lvl1.png` | `tower.gd` (niveau 1) | + anneau losange |
| `tower_lvl2.png` | `tower.gd` (niveau 2, base des tours élémentaires) | + anneau cercle |
| `tower_ice.png` | `tower.gd` (élément "ice") | Silhouette niveau 2 + halo glace |
| `tower_fire.png` | `tower.gd` (élément "fire") | Silhouette niveau 2 + halo feu |
| `tower_electric.png` | `tower.gd` (élément "electric") | Silhouette niveau 2 + halo électrique |

Généré via la planche `towers_sheet` (voir section "Planches"), fonctions
`tower_lvl0`/`tower_lvl1`/`tower_lvl2`/`tower_ice`/`tower_fire`/
`tower_electric` dans `tools/generate_asset_sheets.py`.

Design visuel :

- **tower_lvl0** : tourelle carrée simple, corps bleu métallique foncé (`#1A4DE6`), petit canon rond au centre.
- **tower_lvl1** : corps bleu moyen (`#408CF2`), anneau losange blanc autour de la base.
- **tower_lvl2** : corps bleu-argent pâle (`#D9DEF2`), anneau losange + anneau cercle blanc, plus grande.
- **tower_ice** : corps cyan glacé (`#66CCFF`), halo cyan pâle autour de la base.
- **tower_fire** : corps orange-rouge (`#FF6626`), halo orange autour de la base.
- **tower_electric** : corps jaune vif (`#FFE633`), halo jaune autour de la base.

### Ennemis — `assets/sprites/enemies/`

| Fichier | Notes |
|---|---|
| `enemy_a.png` … `enemy_f.png` | 6 clones du même gabarit (silhouette identique, juste la teinte change) |

Générés via la planche `enemies_sheet` (voir section "Planches") — 6
variantes plutôt qu'une seule pour que chaque type d'ennemi puisse
éventuellement recevoir son propre dessin plus tard, sans changer le
mécanisme de sélection. `enemy.gd::setup()` pioche une texture au hasard
dans `ENEMY_TEXTURES` à chaque spawn (`randi()`, pas de seed — un ennemi n'a
pas besoin d'être stable d'une partie à l'autre comme un décor). Les
teintes "rapide"/"boss" (`modulate` + échelle) s'appliquent par-dessus,
quelle que soit la variante piochée.

Design visuel (silhouette identique, juste la teinte change — `_enemy()`
dans `tools/generate_asset_sheets.py`) : petite créature ronde façon
blob/coléoptère, deux gros yeux blancs, léger contour sombre, teinte
rouge/orangée déclinée par variante.

Les 6 sont pour l'instant de simples clones recolorés : la vraie
différenciation graphique (silhouette, texture, détails par type d'ennemi)
reste à faire — même méthode (fonction dédiée par variante dans
`generate_asset_sheets.py`) quand on s'y attaque.

### Chemin — `assets/sprites/path/`

| Fichier | Utilisé par | Notes |
|---|---|---|
| `path_tile.png` | `level.gd::_draw_enemy_path()` — appliqué en texture tuilée sur le `Line2D` | 64×64, doit rester "seamless" (motif qui se raccorde bord à bord) |

Design visuel : texture de chemin en terre battue, tons bruns (`#8C6B47`), petits cailloux et variations de texture, vue du dessus.

### Spot de pose de tour — `assets/sprites/spots/`

| Fichier | Utilisé par | Notes |
|---|---|---|
| `tower_spot.png` | `TowerSpot.tscn` / `tower_spot.gd` | S'assombrit (`modulate`) une fois une tour construite dessus |

Design visuel : marqueur circulaire au sol, anneau en pointillés, vert (`#4DD971`), centre semi-transparent.

### Terrain de niveau — fond neutre + décors

Le fond peint par niveau a été retiré : `Level1.tscn` … `Level5.tscn`
tuilent maintenant un **fond neutre unique** (`ground_tile.png`), et des
**décors séparés** (arbres/rochers/ruines) sont placés par le code
par-dessus, en évitant explicitement le chemin et les spots de tours. Deux
avantages : moins d'images à produire/entretenir, et plus aucun risque
qu'un décor peint se retrouve visuellement sous une tour ou en travers du
chemin.

#### Fond neutre — `assets/sprites/backgrounds/ground_tile*.png`

| Fichier | Utilisé par | Notes |
|---|---|---|
| `ground_tile.png` | `Level2.tscn` … `Level5.tscn` (nœud `Background`, `Sprite2D` avec `region_enabled`/`region_rect` + `texture_repeat` pour le tuilage) | 256×256, doit rester "seamless" comme `path_tile.png`. Herbe générique. |
| `ground_tile_forest.png` | `Level1.tscn` (même mécanisme) | 256×256, seamless. Sol de sous-bois : vert olive plus clair/chaud que `ground_tile.png`, taches de lumière tamisée + petites feuilles mortes au sol. |

Généré en code dans `tools/generate_asset_sheets.py` (`build_ground_tile`,
`build_ground_tile_forest`) : base unie + ellipses semi-transparentes
dispersées (variation de teinte + litière), pas de motif qui touche les
bords — reste visuellement seamless une fois tuilé.

La taille de la zone tuilée (`region_rect`) est définie par niveau dans
chaque `.tscn` — 1280×720 pour la plupart, **1536×864 pour le niveau 5**
parce que sa caméra est dézoomée (`zoom = 0.85`) et montre donc plus de
terrain. Si tu changes le zoom d'une caméra de niveau, ajuste `region_rect`
en conséquence.

#### Décors — `assets/sprites/decor/`

| Fichier | Notes |
|---|---|
| `tree_a.png` | Arbre rond (feuillu) |
| `tree_b.png` | Arbre conique (pin) |
| `tree_c.png` | Arbre mort/sec (sans feuillage) |
| `rock_a.png` | Rocher isolé |
| `rock_b.png` | Paire de rochers |
| `rock_c.png` | Amas de 3 rochers |
| `ruin_a.png` | Colonne brisée |
| `ruin_b.png` | Pan de mur en ruine |
| `fern_a.png` | Touffe de fougère (5 frondes vertes) — thème sous-bois, niveau 1 |
| `mushroom_a.png` | Groupe de 3 champignons (chapeaux ocre/orangé) — thème sous-bois, niveau 1 |
| `log_a.png` | Tronc d'arbre couché, mousse sur le dessus — thème sous-bois, niveau 1 |

Générés en planches (voir section "Planches" ci-dessus) : `trees_sheet`,
`rocks_sheet`, `ruins_sheet`, `undergrowth_sheet` (fougère/champignons/
tronc). Placés par `level.gd::_scatter_decor()`, à partir du pool
`decor_texture_paths` du niveau si défini, sinon `DEFAULT_DECOR_TEXTURES`
(arbres/rochers/ruines génériques, arbres deux fois plus fréquents) —
`seed = level_id` donc le placement est stable d'une partie à l'autre plutôt
que différent à chaque lancement. `Level1.tscn` définit son propre
`decor_texture_paths` : arbres feuillus/pins, fougères et champignons en
priorité, un tronc et quelques rochers, **pas de ruines** (hors thème
sous-bois) et pas l'arbre mort `tree_c` (trop associé à une ambiance sombre
pour ce niveau). Constantes de tuning en haut de `level.gd`
(`DECOR_ATTEMPTS`, `DECOR_MAX_COUNT`, `DECOR_PATH_CLEARANCE`,
`DECOR_SPOT_CLEARANCE`, `DECOR_MIN_SPACING`, `DECOR_SCALE_RANGE`).

#### Fond de la carte du monde — `assets/sprites/backgrounds/world_map.png`

Non concerné par le changement ci-dessus : c'est un écran à part (pas un
niveau jouable), il garde un fond peint unique.

| Fichier | Utilisé par |
|---|---|
| `world_map.png` | `WorldMap.tscn` (nœud `Background`) |

Design visuel : carte de monde fantastique stylisée, vue du dessus, flat
vector, îles/régions reliées par un chemin, pas d'éléments d'UI, format
paysage large.

Taille recommandée : 1200×700 (la fenêtre par défaut du projet fait
1152×648, donc ça laisse une marge).

#### Où sont le chemin et les emplacements de tours ?

Le chemin (`Line2D` texturé) et les spots de pose de tours (`Sprite2D`) sont
des objets de jeu dessinés **par-dessus** le terrain — le fond n'a donc pas
besoin de "connaître" leur position pour que le jeu tourne, et pour les
niveaux, l'évitement est de toute façon garanti par le code
(`_scatter_decor()`). Un niveau n'a donc **pas** besoin de guide de mise en
page : le seul écran qui en a encore besoin est la carte du monde, toujours
composée à la main (fond peint unique, pas de terrain neutre + décors).

`tools/generate_layout_guides.py` génère une image de référence de
composition à partir de `WorldMap.tscn` (points du `PathLine`, positions
des `LevelNode`, position de la caméra) — donc toujours à jour si tu changes
le tracé de la carte. Sortie : `doc/layout_guides/world_map_guide.png` —
même dimensions et même cadrage que `world_map.png`, chemin en marron semi-
transparent, points de départ/arrivée en vert/rouge, nœuds de niveau en
cercles cyan numérotés, sur fond transparent.

Régénérer le guide (à refaire si tu changes le tracé de la carte) :

```
python3 tools/generate_layout_guides.py
```

En dessinant `world_map.png` directement en SVG, ce guide sert de calque de
référence à garder sous les yeux (superposition visuelle) pour placer le
tracé du chemin et les zones de nœuds au bon endroit, sans avoir à relire
les coordonnées de `WorldMap.tscn`. Ce n'est **pas** un asset de jeu (jamais
chargé par le jeu) — c'est une béquille de génération.

Si un niveau précis revient un jour à un fond peint bespoke plutôt qu'à
terrain neutre + décors, `tools/generate_layout_guides.py` (et son
historique git) est un bon point de départ pour lui refaire un guide dédié
— pas la peine de le maintenir pour tous les niveaux en attendant.

### Nœuds de la carte du monde — `assets/sprites/map_nodes/`

| Fichier | Utilisé par |
|---|---|
| `locked.png` | `level_node.gd` — niveau verrouillé |
| `available.png` | `level_node.gd` — niveau disponible |
| `done.png` | `level_node.gd` — niveau terminé |

Généré via la planche `map_nodes_sheet` (voir section "Planches").

Design visuel :
- **locked** : marqueur circulaire gris (`#666666`), icône cadenas.
- **available** : marqueur circulaire vert (`#33B24D`), icône étoile.
- **done** : marqueur circulaire or (`#E6B800`), icône coche.

### Icônes UI — `assets/sprites/ui/`

| Fichier | Utilisé par |
|---|---|
| `icon_gold.png` | HUD des 5 niveaux (`TopBar/IconGold`) |
| `icon_life.png` | HUD des 5 niveaux (`TopBar/IconLife`) |
| `icon_diamond.png` | Généré mais **pas encore branché** — `TowerUpgrades.tscn` affiche les diamants en texte seul pour l'instant |

Générés via la planche `icons_sheet` (voir section "Planches").

Design visuel :
- **icon_gold** : icône plate d'une pièce d'or, contour épais.
- **icon_life** : icône plate d'un cœur rouge, contour épais.
- **icon_diamond** : icône plate d'une gemme cyan, contour épais.

### Boutons — `assets/sprites/ui/`

| Fichier | Utilisé par |
|---|---|
| `button_normal.png` / `button_hover.png` / `button_pressed.png` | `resources/ui_theme.tres`, thème global appliqué à tous les `Button` du projet (`project.godot` → `[gui] theme/custom`) |

Généré via la planche `buttons_sheet` (cellule 200×72, 3 colonnes — voir
section "Planches"). Format 9-slice : coins arrondis, marges d'étirement
18px sur chaque bord (`texture_margin_*` dans `resources/ui_theme.tres`). Si
tu régénères cette planche, garde une géométrie de coin similaire (rayon
~16px) pour que l'étirement 9-slice reste propre.

## Canal alpha

Les assets étant dessinés en SVG puis rasterisés via `cairosvg`, le canal
alpha est natif (transparence réelle là où rien n'est dessiné) — pas de
détourage ni de fond chroma-vert à gérer, contrairement à l'ancien workflow
basé sur un générateur d'image externe.
