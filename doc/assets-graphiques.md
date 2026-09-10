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
- `assets/sprites_src/<catégorie>/*.svg` — les sources vectorielles des
  placeholders actuels (éditables, non utilisées par Godot). Une fois qu'un
  PNG est remplacé par un rendu IA, sa source `.svg` correspondante devient
  obsolète et peut être supprimée.

Pour remplacer un asset : génère ta nouvelle image, exporte-la en PNG au même
nom de fichier (ou change le chemin référencé dans le `.tscn`/`.gd` si tu
changes de nom), et écrase le fichier dans `assets/sprites/`. Godot
réimporte automatiquement au prochain lancement de l'éditeur.

## Charte graphique générique (gabarit de style)

Verrouillée le 2026-09-10 — à faire évoluer ici si elle change.

- **Style** : flat vector / cartoon — aplats de couleur, contours nets et
  sombres, léger cel-shading, pas de dégradés complexes.
- **Caméra** : top-down strict (vue du dessus, aucune perspective 3/4).
- **Palette** : couleurs vives et saturées, contours `#1A1A22` (quasi-noir).
- **Lisibilité** : silhouettes simples, peu de détails fins — les sprites
  sont vus petits en jeu.

Gabarit de prompt à réutiliser pour toute génération (Nano Banana ou autre) :

```
2D top-down game sprite, flat vector illustration style, bold clean outlines,
light cel-shading, no gradients beyond simple shading, single object centered,
strict top-down orthographic camera (no perspective, no 3/4 angle),
plain solid chroma-green background (#00FF00), tower defense game asset,
crisp silhouette, minimal detail, readable at small size
```

Colle ce bloc avec chaque prompt spécifique ci-dessous pour garder un rendu
cohérent d'un asset à l'autre. Le fond vert (`#00FF00`) sert à détourer
proprement l'image ensuite (les IA générales ne rendent pas toujours un vrai
canal alpha transparent).

## Ambiance par niveau

Pas encore définie — à remplir quand on choisira un thème par niveau (forêt,
désert, neige, volcan, ruines...). Le terrain de niveau est maintenant un
fond neutre partagé (`ground_tile.png`) + des décors placés par le code
(voir plus bas) : pour distinguer un niveau visuellement, on joue sur le
mélange de décors (plus de ruines pour un niveau "ancien", plus de rochers
pour un niveau "montagne"...) plutôt que sur un fond peint différent par
niveau.

## Planches (sheets) — technique de génération

Certaines familles d'assets homogènes (plusieurs variantes d'un même type
d'objet, ou un set d'éléments qui doivent partager un même langage visuel)
sont générées comme **une seule image contenant toutes les variantes côte à
côte**, puis découpées. Demander "N variantes de X, même style, dans une
seule image" à un générateur donne des variantes bien plus cohérentes entre
elles que N prompts séparés.

Familles actuellement en planche : `trees`, `rocks`, `ruins` (décors),
`towers` (les 6 tours), `icons` (or/vie/diamant), `buttons` (normal/hover/
pressed), `map_nodes` (verrouillé/disponible/terminé), `enemies` (6 clones
du mob, cf. section Ennemis). Une planche n'est **pas** utile pour un asset
seul sans variantes (`path_tile`, `ground_tile`, `tower_spot`,
`world_map`...) — pas de famille, pas de bénéfice à grouper.

Deux scripts, à utiliser dans l'ordre :

- `tools/generate_asset_sheets.py` — génère les planches placeholder
  (`assets/sprites_src/sheets/<famille>_sheet.svg` + `.png`) et le fichier
  `assets/sprites_src/sheets/manifest.json` qui décrit comment chaque
  planche est découpée (taille de cellule, nombre de colonnes, dossier et
  noms des fichiers de sortie — chaque famille peut sortir dans un dossier
  différent, ex. `towers` → `assets/sprites/towers/`, `icons`/`buttons` →
  `assets/sprites/ui/`).
- `tools/import_sheet.py` — lit `manifest.json` et découpe chaque planche en
  fichiers individuels, ceux réellement chargés par Godot (générique : il
  marche sur n'importe quelle planche listée dans le manifest, y compris une
  que tu régénères à la main).

Pour remplacer une planche par un vrai rendu IA : régénère-la avec Nano
Banana en gardant **la même disposition en grille** que le placeholder
(même nombre de cellules, même ordre), écrase le fichier `*_sheet.png` au
même endroit, puis relance `python3 tools/import_sheet.py`. Si tu changes le
nombre de variantes ou la disposition, mets à jour `manifest.json` en
conséquence (ou passe `--only <nom>` pour ne redécouper qu'une planche).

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

Généré via la planche `towers_sheet` (voir section "Planches").

Prompts (à coller après le gabarit de style) :

- **tower_lvl0** : `simple square turret base, dark blue metallic body (#1A4DE6), small round barrel on top`
- **tower_lvl1** : `upgraded square turret, medium blue body (#4090F2), white diamond-shaped accent ring around the base`
- **tower_lvl2** : `advanced square turret, pale silver-blue body (#D9DEF2), white diamond accent ring plus a thin white circular ring around it, slightly larger and more ornate`
- **tower_ice** : `elemental ice turret, icy cyan body (#66CCFF), crystalline angular details, faint pale cyan glow aura around the base`
- **tower_fire** : `elemental fire turret, orange-red body (#FF6626), flame-like jagged details, faint orange glow aura around the base`
- **tower_electric** : `elemental electric turret, bright yellow body (#FFE633), angular lightning-bolt details, faint yellow glow aura around the base`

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

Prompt (à décliner ×6, une variante par case de la planche — couleur ou
détail différent à chaque fois une fois que tu remplaces le placeholder) :
`small round creature, simple blob or beetle silhouette, slight dark outline
— [couleur/texture distinctive par variante]`

Pour l'instant les 6 sont de simples clones recolorés (le point de départ
de la planche) : la vraie différenciation graphique (silhouette, texture,
détails) reste à faire quand tu les régénéreras via Nano Banana.

### Chemin — `assets/sprites/path/`

| Fichier | Utilisé par | Notes |
|---|---|---|
| `path_tile.png` | `level.gd::_draw_enemy_path()` — appliqué en texture tuilée sur le `Line2D` | 64×64, doit rester "seamless" (motif qui se raccorde bord à bord) |

Prompt : `seamless tileable dirt path texture, brown earthy tones (#8C6B47), small pebbles and scattered texture details, seen from directly above`

### Spot de pose de tour — `assets/sprites/spots/`

| Fichier | Utilisé par | Notes |
|---|---|---|
| `tower_spot.png` | `TowerSpot.tscn` / `tower_spot.gd` | S'assombrit (`modulate`) une fois une tour construite dessus |

Prompt : `circular ground marker/placement indicator, dashed ring, green color (#4DD971), semi-transparent center`

### Terrain de niveau — fond neutre + décors

Le fond peint par niveau a été retiré : `Level1.tscn` … `Level5.tscn`
tuilent maintenant un **fond neutre unique** (`ground_tile.png`), et des
**décors séparés** (arbres/rochers/ruines) sont placés par le code
par-dessus, en évitant explicitement le chemin et les spots de tours. Deux
avantages : moins d'images à produire/entretenir, et plus aucun risque
qu'un décor peint se retrouve visuellement sous une tour ou en travers du
chemin.

#### Fond neutre — `assets/sprites/backgrounds/ground_tile.png`

| Fichier | Utilisé par | Notes |
|---|---|---|
| `ground_tile.png` | `Level1.tscn` … `Level5.tscn` (nœud `Background`, `Sprite2D` avec `region_enabled`/`region_rect` + `texture_repeat` pour le tuilage) | 256×256, doit rester "seamless" comme `path_tile.png` |

Prompt : `seamless tileable grass ground texture, green tones, subtle patch variation, seen from directly above, flat vector style`

La taille de la zone tuilée (`region_rect`) est définie par niveau dans
chaque `.tscn` — 1280×720 pour la plupart, **1536×864 pour le niveau 5**
parce que sa caméra est dézoomée (`zoom = 0.85`) et montre donc plus de
terrain. Si tu changes le zoom d'une caméra de niveau, ajuste `region_rect`
en conséquence (`tools/generate_layout_guides.py` lit cette valeur
directement dans le `.tscn`, donc les guides restent cohérents
automatiquement).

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

Générés en planches (voir section "Planches" ci-dessus) : `trees_sheet`,
`rocks_sheet`, `ruins_sheet`. Placés par `level.gd::_scatter_decor()` — piochés
au hasard dans un pool où les arbres sont deux fois plus fréquents que les
rochers/ruines, `seed = level_id` donc le placement est stable d'une partie
à l'autre plutôt que différent à chaque lancement. Constantes de tuning en
haut de `level.gd` (`DECOR_ATTEMPTS`, `DECOR_MAX_COUNT`,
`DECOR_PATH_CLEARANCE`, `DECOR_SPOT_CLEARANCE`, `DECOR_MIN_SPACING`,
`DECOR_SCALE_RANGE`).

Prompts :
- **tree_a** (feuillu) : `simple round deciduous tree, green rounded canopy, brown trunk`
- **tree_b** (pin) : `simple conical pine tree, layered dark green triangular canopy, brown trunk`
- **tree_c** (mort) : `simple bare dead tree, no leaves, brown/grey trunk and branches`
- **rock_a** : `single rounded boulder, grey stone, top-down view`
- **rock_b** : `pair of overlapping grey boulders, top-down view`
- **rock_c** : `small cluster of three grey rocks, top-down view`
- **ruin_a** : `broken stone pillar fragment, weathered beige stone, jagged broken top edge`
- **ruin_b** : `ruined stone wall fragment, weathered beige stone, jagged broken top edge, small crack or hole`

#### Fond de la carte du monde — `assets/sprites/backgrounds/world_map.png`

Non concerné par le changement ci-dessus : c'est un écran à part (pas un
niveau jouable), il garde un fond peint unique.

| Fichier | Utilisé par |
|---|---|
| `world_map.png` | `WorldMap.tscn` (nœud `Background`) |

Prompt : `stylized fantasy world map illustration, top-down, flat vector style, clusters of islands or regions connected by a path, no UI elements, wide landscape format`

Taille recommandée : 1200×700 (la fenêtre par défaut du projet fait
1152×648, donc ça laisse une marge).

#### Où sont le chemin et les emplacements de tours ?

Le chemin (`Line2D` texturé) et les spots de pose de tours (`Sprite2D`) sont
des objets de jeu dessinés **par-dessus** le terrain — le fond n'a donc pas
besoin de "connaître" leur position pour que le jeu tourne, et pour les
niveaux, l'évitement est de toute façon garanti par le code
(`_scatter_decor()`). Ça reste utile pour un fond **peint** composé en
connaissant le tracé réel — typiquement la carte du monde, ou un niveau que
tu voudrais repasser en fond bespoke plutôt qu'en terrain neutre + décors.

Donner des coordonnées chiffrées en texte à une IA d'image ne marche pas
bien. Ce qui marche : lui donner une **image de référence de composition**.
`tools/generate_layout_guides.py` génère cette image automatiquement à
partir des scènes (`Curve2D` du chemin, positions des `TowerSpot`/
`LevelNode`, position de la caméra, taille de la zone de niveau) — donc
toujours à jour si tu changes un tracé. Sortie dans `doc/layout_guides/` :
`level1_guide.png` … `level5_guide.png`, `world_map_guide.png` — même
dimensions et même cadrage que le fond correspondant, chemin en marron semi-
transparent, points de départ/arrivée en vert/rouge, emplacements de tours
en cercles cyan numérotés, sur fond transparent.

Régénérer les guides (à refaire si tu changes un tracé de niveau) :

```
python3 tools/generate_layout_guides.py
```

Workflow suggéré avec Nano Banana :
1. Donne-lui le guide du niveau correspondant **en entrée** (image de
   référence), avec un prompt du type : *"Use this reference image as a
   strict composition/layout guide — do not include its lines, dots or text
   in the final image. Follow the brown band as the dirt path route through
   the terrain, and keep the marked circular areas open/clear as buildable
   ground. [gabarit de style] + [prompt du fond ci-dessus]"*
2. Récupère le rendu, vérifie que le chemin correspond visuellement à la
   bande marron du guide (pas besoin d'être pixel-perfect — Nano Banana ne
   respecte jamais une image de référence au pixel près, l'objectif est que
   la composition générale corresponde).
3. Exporte en PNG à la taille indiquée et remplace le fichier dans
   `assets/sprites/backgrounds/`.

Ces guides ne sont **pas** des assets de jeu (ils ne sont jamais chargés par
Godot) — ce sont des béquilles de génération, à garder dans
`doc/layout_guides/` pour t'y retrouver, ou à jeter une fois les vrais fonds
en place si tu préfères.

### Nœuds de la carte du monde — `assets/sprites/map_nodes/`

| Fichier | Utilisé par |
|---|---|
| `locked.png` | `level_node.gd` — niveau verrouillé |
| `available.png` | `level_node.gd` — niveau disponible |
| `done.png` | `level_node.gd` — niveau terminé |

Généré via la planche `map_nodes_sheet` (voir section "Planches").

Prompts :
- **locked** : `small round map marker/pin, grey color (#666666), padlock icon inside`
- **available** : `small round map marker/pin, green color (#33B24D), simple play/star icon inside`
- **done** : `small round map marker/pin, gold/yellow color (#E6B800), checkmark icon inside`

### Icônes UI — `assets/sprites/ui/`

| Fichier | Utilisé par |
|---|---|
| `icon_gold.png` | HUD des 5 niveaux (`TopBar/IconGold`) |
| `icon_life.png` | HUD des 5 niveaux (`TopBar/IconLife`) |
| `icon_diamond.png` | Généré mais **pas encore branché** — `TowerUpgrades.tscn` affiche les diamants en texte seul pour l'instant |

Générés via la planche `icons_sheet` (voir section "Planches").

Prompts :
- **icon_gold** : `simple flat icon of a gold coin, yellow-gold color, thick outline`
- **icon_life** : `simple flat icon of a heart, red color, thick outline`
- **icon_diamond** : `simple flat icon of a gemstone/diamond, cyan-blue color, thick outline`

### Boutons — `assets/sprites/ui/`

| Fichier | Utilisé par |
|---|---|
| `button_normal.png` / `button_hover.png` / `button_pressed.png` | `resources/ui_theme.tres`, thème global appliqué à tous les `Button` du projet (`project.godot` → `[gui] theme/custom`) |

Généré via la planche `buttons_sheet` (cellule 200×72, 3 colonnes — voir
section "Planches"). Format 9-slice : coins arrondis, marges d'étirement
18px sur chaque bord (`texture_margin_*` dans `resources/ui_theme.tres`). Si
tu régénères cette planche via Nano Banana, garde une géométrie de coin
similaire (rayon ~16px) pour que l'étirement 9-slice reste propre — une IA
généraliste ne produit pas nativement une image "9-slice-ready" même en
planche, donc un post-traitement manuel (ou un export depuis un éditeur
vectoriel) est probablement nécessaire ici plutôt qu'un prompt direct.

## Détourage et redimensionnement

Les images générées par IA n'ont souvent pas de vrai canal alpha. Workflow
recommandé une fois une image reçue (fond vert) :
1. Détourer le fond vert (outil de retouche, ou script de suppression de
   couleur avec tolérance).
2. Recadrer/redimensionner à la taille indiquée dans le tableau ci-dessus.
3. Remplacer le fichier dans `assets/sprites/<catégorie>/` en gardant le même
   nom.
