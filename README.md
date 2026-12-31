# First TD

Tower defense 2D pour un enfant de 10 ans, en JavaScript (Phaser 4 + Vite).
Jouer : https://olivierruineau.github.io/first-td/

## Les mondes

| Monde | Niveaux | Particularités |
|---|---|---|
| La forêt | 1 à 6 | Découverte des tours et des éléments |
| La montagne | 7 à 12 | Aigles qui volent tout droit ; yéti, golems et Colosse de givre ; amélioration Portée |
| Les plaines | 13 à 18 | Taupes qui creusent ; spécialisations Sniper et Bombes ; amélioration Cadence |
| Le marais | 19 à 24 | Créatures mouillées (craignent l'électricité, résistent au feu), trolls qui se soignent ; spécialisations Téléport et Magie ; amélioration Bourse |
| Le volcan | 25 à 30 | Créatures brûlantes (craignent la glace, résistent au feu), magmas qui se coupent en deux, dragon final ; amélioration Cœurs |

Un monde s'ouvre en battant le dernier niveau du précédent ; des flèches sur la carte permettent
d'y revenir. Résistances et faiblesses aux éléments se règlent monstre par monstre
(`AFFINITIES` dans `src/data/rules.js`).

La version Godot d'origine est au tag `godot-final`.

## Vagues en avance

Route vide, on peut appeler la vague suivante : chaque 2 secondes de pause sautées rapportent 1 or
(sauf avant la première vague).

## Tutoriel

Une fiche illustrée présente chaque nouveauté, une fois par partie : tours, améliorations et diamants
à la victoire qui les débloque, monstres à l'ouverture du niveau où ils arrivent. Le bouton « Aide » de
la carte permet de les relire. Textes dans `src/ui/tutorialCards.js`, moments dans `src/core/tutorial.js`.

## Succès

Douze succès à trois médailles (bronze, argent, or), comptés par partie, ouverts par le bouton « Succès »
de la carte. Ce qui se déduit de la sauvegarde (niveaux, étoiles, diamants dépensés) compte pour le
passé ; monstres, tours, or et vagues en avance sont comptés depuis leur arrivée. Règles dans
`src/core/achievements.js`, textes dans `src/ui/achievements.js`.

## Habillage

Police Fredoka (licence OFL, paquet `@fontsource/fredoka`). Les couleurs de l'interface sont les
variables en tête de `src/ui/style.css`.

## Rejouer des parties

L'application garde les 120 dernières parties (actions du joueur) sur l'appareil. Le bouton « Envoyer
les parties jouées » de l'accueil en fait un fichier, que `node tools/replay.mjs <fichier>` rejoue à
l'identique : vies perdues par vague, pouvoirs choisis, or inemployé (`--details` pour chaque action).

## Installer sur un téléphone

- Android (Chrome) : menu ⋮ puis « Installer l'application ».
- iPhone (Safari) : bouton Partager puis « Sur l'écran d'accueil ». L'application installée garde
  ses propres sauvegardes, distinctes de celles de Safari.

Une fois installé, le jeu fonctionne sans réseau ; une nouvelle version arrive à la connexion
suivante.

## Commandes

```bash
npm install
npm run dev               # serveur de développement
npm run dev -- --host     # pour tester depuis un téléphone sur le même réseau
npm run check             # lint, format, tests, build (dans dist/web)
npm run test:fast         # tests unitaires seuls, quelques secondes
npm run balance           # difficulté de chaque niveau, mesurée par des joueurs automatiques
npm run world -- plains   # reconstruit et équilibre un monde depuis tools/worlds/plains.json
```

## Structure

- `src/core/` — règles du jeu, sans Phaser ni navigateur
- `src/audio/` — musique synthétisée ; `build/` et `public/` — installation et mode hors ligne
- `src/data/` — niveaux (`levels.json`) et équilibrage
- `src/scenes/` — affichage Phaser ; `src/ui/` — menus HTML
- `tests/` — tests unitaires et d'équilibrage
- `assets/` — images et sons ; `tools/generate_sprites.py` dessine tours, monstres, tirs, décors et la scène
  de l'écran d'accueil
  (les planches `walk/` portent les 5 directions et 3 pas de chaque monstre, choisis par `src/view/walk.js`)
- `tools/` — aussi la mesure d'équilibrage

## Éléments

Offerts au niveau indiqué, puis renforçables avec des diamants. Une tour au niveau maximum les achète
avec l'or du niveau : 40 pour la glace, 55 pour le feu, 60 pour l'électricité.

| Élément | Niveau | Effet |
|---|---|---|
| Glace | 3 | Ralentit autour de la cible ; les ennemis gelés subissent +40 % de dégâts |
| Feu | 4 | Brûle la cible pendant 3 s |
| Électricité | 5 | Rebondit sur 2 ennemis proches |

## Ennemis

Rapides, blindés (les coups sont divisés par deux, la brûlure traverse), essaims (nombreux et
serrés) et boss. Chaque niveau finit par un boss.

## Équilibrage

La vie des monstres se règle niveau par niveau (`hp` dans `levels.json`), par `npm run difficulty` :
placer ses tours au hasard suffit en Simple mais pas en Moyen, qui demande de choisir. Les tests
(`tests/scenarios/balance-*`) le vérifient sur chaque niveau. À relancer après tout changement des
règles, des niveaux ou des améliorations.
