# Cahier des charges — First TD

## 1. Pitch

Tower defense 2D destiné à un enfant de 10 ans. Développement en local (PC, navigateur), mais conçu dès le départ pour une cible finale **mobile** (ratio d'écran, contrôles tactiles).

## 2. Public cible

- Enfant, 10 ans.
- Implique : règles simples, lisibilité forte (couleurs, icônes), pas de frustration excessive, sessions courtes possibles, pas de texte complexe ou de lecture lourde.

## 3. Plateforme & contraintes techniques

- Moteur : Phaser 4 (JavaScript), build Vite. Version Godot d'origine au tag `godot-final`.
- Dev/test : PC (Linux) et navigateur ; mise en ligne sur GitHub Pages.
- Cible finale : mobile (export Android/iOS à prévoir plus tard) → UI et gameplay pensés pour le tactile dès la conception.
- Orientation/ratio : **paysage fixe (16:9)**, standard du genre, et le plus simple à tester tel quel sur PC pendant le développement.
- Pas de dépendance réseau nécessaire a priori (jeu solo, local).

## 4. Structure générale du jeu

### 4.1 Écran menu
- Écran d'accueil au lancement du jeu.
- Accès aux 3 emplacements de sauvegarde.

### 4.2 Emplacements de sauvegarde
- 3 slots de sauvegarde indépendants.
- Chaque slot conserve : progression sur la carte du monde, diamants, tours débloquées/améliorées, niveaux terminés.

### 4.3 Niveau de difficulté
- Trois paliers : **Simple / Moyen / Difficile**.
- Choisi une première fois à la sélection de la sauvegarde (slot), avant d'entrer dans la carte du monde.
- Modifiable ensuite à tout moment depuis la carte du monde (pas figé pour toute la partie).
- Impact **uniquement** sur les **PV des ennemis** (multiplicateur, ex. Simple ×0.75, Moyen ×1, Difficile ×1.5 — valeurs exactes à équilibrer en jeu) ; l'or et le nombre d'ennemis par vague ne changent pas selon la difficulté.
- Pas de bonus de récompense (or/diamants) lié à la difficulté : c'est un défi personnel, pas une incitation économique — choix assumé pour rester simple à équilibrer.
- S'applique au niveau en cours d'attaque ; un niveau peut donc être retenté à une difficulté différente.

### 4.4 Carte du monde
- Une carte avec un **chemin** reliant les niveaux les uns aux autres (façon carte de campagne).
- Progression linéaire (on débloque le niveau suivant en terminant le précédent).
- Affiche/permet de changer le niveau de difficulté courant (cf. §4.3).
- Un niveau déjà terminé reste **librement rejouable** (refarmer or/diamants), sans limite de tentatives.

## 5. Gameplay en niveau

Boucle standard de tower defense :
1. Le joueur place des tours le long d'un chemin emprunté par des vagues d'ennemis.
2. Les ennemis tués rapportent de l'or.
3. Le joueur dépense l'or pour poser / améliorer des tours pendant le niveau.
4. Le niveau est gagné quand toutes les vagues sont repoussées.

### 5.1 Vies / condition de défaite
- Vies partagées au niveau (ex : 20 PV en début de niveau).
- Chaque ennemi qui atteint la fin du chemin retire 1 (ou plusieurs, selon le type d'ennemi) PV.
- Le niveau est perdu si les PV tombent à 0.
- **Défaite** : retour à la carte du monde, retry libre et immédiat — le niveau repart de zéro (or remis au montant initial, tours à reposer). Les diamants déjà possédés avant la tentative restent acquis.

### 5.2 Durée d'un niveau
- Progressive : ~2-3 min pour le niveau 1, jusqu'à ~5 min pour le niveau 5 (nombre de vagues croissant).

### 5.3 Contrôles tactiles
- Emplacements de tours **prédéfinis** par niveau (pas de pose libre) : chaque niveau a un nombre fixe de spots marqués à l'avance.
- Tap sur un emplacement disponible → popup de choix de tour → tap pour confirmer la pose.
- Tap sur une tour déjà posée → menu d'amélioration (évolution simple / choix d'élément).

### 5.4 Monnaies

| Monnaie | Portée | Source | Usage |
|---|---|---|---|
| **Or (gold)** | Un seul niveau (remise à zéro à chaque niveau) | Montant initial en début de niveau + gold par ennemi tué | Poser des tours, évolution simple (voir répartition détaillée en §6.2) |
| **Diamants** | Méta (persiste entre niveaux, par slot de sauvegarde) | Mini-boss uniquement (cf. §7) | Améliorations **permanentes**, **par type de tour** (ex. l'upgrade "Glace" profite à toutes les tours Glace posées, dans tous les niveaux) |

## 6. Tours

### 6.1 Progression des tours

Arbre **linéaire avec embranchement final** : simple à comprendre pour un enfant de 10 ans.

```
Tour simple (débloquée niveau 1)
   │
   ▼
Évolution simple (paliers de stats : dégâts / portée / cadence)
   │
   ▼  (à partir d'un certain niveau du jeu)
   ├── 🧊 Glace         — ralentit les ennemis touchés               (V1)
   ├── 🔥 Feu           — dégâts continus dans le temps (DoT)        (V1)
   ├── ⚡ Électricité    — dégâts de zone                             (V1)
   └── 🌪️ Vent           — ralentissement léger + dégâts de zone      (V2)
```

- Une tour posée choisit **un seul** élément final, de façon **définitive** (pas de changement possible ensuite ; il faut vendre et re-poser une nouvelle tour pour changer d'élément).
- Chaque élément est débloqué progressivement, niveau de campagne après niveau de campagne (cf. §6.3). Le financement de chaque étape (or vs diamants) est détaillé en §6.2.
- **V1 inclut Glace, Feu et Électricité** ; le Vent arrive en V2.

### 6.2 Qui paie quoi
- **Évolution simple** (paliers de stats) : achetée en **or**, *dans* le niveau en cours, comme la pose d'une tour. À rependre à chaque niveau (y compris en le rejouant), puisque l'or est remis à zéro à chaque niveau.
- **Spécialisation élémentaire** (Glace / Feu / Électricité) : **déblocage permanent** acheté en **diamants**, une fois par élément (pas par tour). Une fois débloqué, le choix de cet élément est ensuite **gratuit** (en or) pour n'importe quelle tour ayant atteint l'évolution simple, dans n'importe quel niveau.
- Les diamants achètent aussi les améliorations de stats **permanentes par type de tour** (cf. §5.4), indépendamment du déblocage d'élément.

### 6.3 Introduction progressive des mécaniques
- Chaque **nouveau niveau** de la carte du monde introduit une nouvelle fonctionnalité de jeu (tour simple → évolution simple → chaque élément un par un), servant à la fois de tutoriel implicite et de fil rouge de progression.
- Un déblocage est **global sur la sauvegarde** : une fois la Glace débloquée (ex. au niveau 3), elle reste disponible en rejouant n'importe quel niveau antérieur (ex. niveau 1).

## 7. Ennemis (bestiaire)
- **2-3 types d'ennemis** pour le MVP : un ennemi standard, un second type (rapide *ou* résistant — à trancher), et un mini-boss.
- **Diamants** : donnés uniquement par le **mini-boss**, un ennemi spécial visuellement distinct, apparaissant une ou deux fois par niveau → source régulière et prévisible (les ennemis standards ne donnent que de l'or, cf. §5.4).

## 8. Style visuel & son
- **Visuel** : formes simples colorées pour démarrer (dans la continuité des placeholders actuels : rectangles de couleur). Permet de se concentrer sur le gameplay d'abord ; du vrai art viendra plus tard.
- **Son** : effets sonores basiques dès le MVP (tir, impact, victoire/défaite) ; pas de musique de fond en V1.
- **Langue** : français uniquement, textes en dur (pas de système de traduction en V1).

## 9. Sauvegarde & progression
- Par slot : niveaux complétés, diamants possédés, améliorations permanentes des tours achetées, niveau de difficulté courant (cf. §4.3).
- Pas de sauvegarde cloud prévue (tout en local).

## 10. Roadmap / MVP

Scope v1 retenu : **1 seul monde, ~5 niveaux**, pour livrer un jeu complet et fini rapidement plutôt qu'un gros contenu inachevé.

- **V0 (déjà fait)** : projet Godot initialisé, structure de dossiers, scènes placeholder.
- **V1 (MVP)** :
  - Menu + 3 slots de sauvegarde.
  - Carte du monde à 1 chemin, 5 niveaux.
  - Tour simple + évolution simple.
  - Progression niveau par niveau sur les 5 niveaux : niveau 1 = tour simple, niveau 2 = évolution simple, niveaux 3-4-5 = Glace → Feu → Électricité.
  - 2-3 types d'ennemis, un mini-boss par niveau donnant des diamants.
  - Or intra-niveau, diamants méta (upgrades permanentes **par type de tour**), difficulté Simple/Moyen/Difficile (impacte les PV ennemis), niveaux librement rejouables.
  - Formes simples colorées en guise d'assets visuels, effets sonores basiques (pas de musique), textes en français en dur.
  - Le jeu est jouable du début à la fin sur ce monde.
- **V2+** : le 4ᵉ élément (Vent), mondes/niveaux supplémentaires, musique de fond, polish visuel, export mobile.

## 11. Décisions différées (hors scope V1, à revisiter)

- **Accessibilité daltonisme** : uniquement la couleur pour distinguer les éléments en V1 ; icônes distinctes par élément à envisager plus tard si besoin.
- **Musique de fond** : reportée après la V1 (SFX seuls en V1).
- **Multi-langue** : structure mono-langue (français) en V1 ; internationalisation à revoir si besoin plus tard.
