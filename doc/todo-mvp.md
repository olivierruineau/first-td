# TODO — MVP (V1)

Checklist ordonnée pour implémenter la V1 telle que définie dans `cahier-des-charges.md`. Chaque phase livre un incrément jouable/testable avant de passer à la suivante — ne pas paralléliser les phases entre elles.

## Phase 0 — Fait ✅
- [x] Projet Godot 4.7 initialisé, structure de dossiers, scènes placeholder (`Enemy`, `Tower`, `Projectile`), `Main.tscn` avec chemin d'exemple.

## Phase 1 — Architecture & sauvegarde ✅
*Objectif : pouvoir créer/charger une partie dans l'un des 3 slots.*
- [x] Autoload `SaveManager` : lecture/écriture d'un fichier de sauvegarde par slot (`user://save_1.json`, etc.)
- [x] Structure de données de sauvegarde : niveaux complétés, diamants, upgrades de tours (par type), déblocages d'éléments, difficulté courante (cf. §9)
- [x] Autoload `GameState` : slot actif, accès en mémoire aux données du slot chargé
- [x] Écran menu (§4.1) : liste des 3 slots (vide / en cours), création / suppression / chargement d'un slot
- [x] Sélection de la difficulté à la création d'un slot (§4.3)

## Phase 2 — Carte du monde ✅
*Objectif : naviguer entre les 5 niveaux et changer la difficulté.*
- [x] Scène `WorldMap.tscn` : chemin reliant 5 nœuds de niveau (§4.4)
- [x] Déverrouillage progressif des nœuds selon `niveaux complétés`
- [x] Sélecteur de difficulté accessible depuis la carte (modifiable à tout moment, §4.3)
- [x] Entrée dans un niveau → charge la scène de niveau correspondante avec la difficulté courante

## Phase 3 — Boucle de niveau minimale (tour simple uniquement) ✅
*Objectif : un niveau jouable du début à la fin avec une seule tour, sans évolution ni élément.*
- [x] Ennemi : déplacement le long de la courbe (`Curve2D.sample_baked`), PV, vitesse (§5.1)
- [x] Vagues : spawner à vagues chronométrées, définies par niveau
- [x] Emplacements de tours prédéfinis (`Marker2D`) par niveau (§5.3) — implémenté via `TowerSpot.tscn` (`Area2D` cliquable/tactile) plutôt qu'un simple `Marker2D`, pour porter aussi la détection du tap
- [x] Pose de tour : tap emplacement → popup choix → tap confirmer → décrément de l'or (§5.3, §5.4)
- [x] Tour simple : détection de portée, ciblage (ennemi le plus avancé), tir de projectile à cadence fixe
- [x] Projectile : déplacement vers la cible, dégâts à l'impact
- [x] Vies partagées : PV du joueur, décrément quand un ennemi atteint la fin du chemin (§5.1)
- [x] Or : montant initial + gain par ennemi tué, affiché en UI
- [x] Condition de victoire : toutes les vagues repoussées → retour carte, niveau marqué complété
- [x] Condition de défaite : PV à 0 → retour carte, retry libre immédiat (§5.1)

**Jalon : niveau 1 entièrement jouable (pose de tours simples, vagues, victoire/défaite). ✅ Vérifié en headless (`godot --headless --fixed-fps 60`) : défaite si aucune tour posée, victoire avec tours posées, or/vies mis à jour, `GameState.complete_level` appelé.**

## Phase 4 — Diamants & méta-progression
*Objectif : le mini-boss rapporte des diamants, dépensables entre les niveaux.*
- [x] Ennemi mini-boss : PV élevés, apparition 1-2 fois par niveau, donne des diamants à la mort (§7)
- [x] Écran/panneau d'amélioration des tours (accessible depuis la carte du monde) : dépenser des diamants en améliorations permanentes par type de tour (§5.4, §6.2)
- [x] Diamants et achats persistés dans la sauvegarde du slot

## Phase 5 — Évolution simple & spécialisation élémentaire ✅
*Objectif : une tour posée peut évoluer, puis se spécialiser.*
- [x] Menu d'amélioration sur une tour posée (tap tour → popup, §5.3)
- [x] Évolution simple : paliers de stats (dégâts/portée/cadence), achetée en or dans le niveau (§6.2)
- [x] Déblocage de spécialisation élémentaire via diamants (un déblocage global par élément, §6.2)
- [x] Choix d'élément sur une tour évoluée (gratuit une fois débloqué), définitif (§6.1)
- [x] Implémentation Glace : ralentissement à l'impact
- [x] Implémentation Feu : dégâts continus dans le temps (DoT)
- [x] Implémentation Électricité : dégâts de zone

**Jalon : arbre de tour complet (simple → évolution → 1 élément) fonctionnel sur un niveau. ✅ Vérifié en headless (tests isolés par élément) : Glace ralentit, Feu inflige un DoT sans double-comptage de mort, Électricité inflige des dégâts de zone dégressifs.**

## Phase 6 — Contenu des 5 niveaux ✅
*Objectif : construire le contenu complet de la campagne V1.*
- [x] Niveau 1 : introduction tour simple (déjà couvert en Phase 3, à finaliser en contenu)
- [x] Niveau 2 : introduction évolution simple
- [x] Niveau 3 : introduction Glace
- [x] Niveau 4 : introduction Feu
- [x] Niveau 5 : introduction Électricité
- [x] Définition des vagues par niveau (durée progressive ~2-3 min → ~5 min, §5.2)
- [x] 2-3 types d'ennemis : standard, un second type (rapide ou résistant — à trancher), mini-boss (§7) — tranché pour "rapide" (plus véloce, moins de PV, teinte jaune distincte)
- [x] Application du multiplicateur de PV selon la difficulté choisie (§4.3)

## Phase 7 — Audio & finitions V1 ✅
- [x] SFX : tir, impact, victoire, défaite (§8)
- [x] Textes UI en français (§8)
- [x] Passe d'équilibrage : or initial/par ennemi, coûts de tours/upgrades, PV ennemis/mini-boss, multiplicateurs de difficulté
- [x] Playtest complet des 5 niveaux, 3 difficultés, 3 slots de sauvegarde — voir note ci-dessous

**Note sur le "playtest" réalisé** : fait en headless (`godot --headless`) avec un bot
qui construit/évolue automatiquement dès que l'or le permet, sur les 15 combinaisons
niveau×difficulté, plus un test complet du cycle de vie des 3 slots (créer/lister/
charger/supprimer, valeurs persistées vérifiées). Ça a permis de trouver et corriger un
vrai bug (Level1 perdait en Difficile alors que Level2, censé être plus dur, gagnait —
Level1 n'avait que 4 emplacements de tours contre 5 ailleurs, un 5e a été ajouté).
Ce que ça NE remplace PAS : un vrai playtest tactile/visuel (lisibilité des textes et
popups à l'écran, confort des tailles de bouton au doigt, ressenti de plaisir/frustration
avec un vrai enfant de 10 ans, qualité perçue des sons). Recommandé avant de considérer
la V1 comme livrée : une session de jeu manuelle dans l'éditeur Godot (`./open_editor.sh`
puis F5) sur au moins un niveau par difficulté.

## Hors scope V1 (cf. §11 du cahier des charges)
- Élément Vent
- Musique de fond
- Multi-langue
- Icônes d'accessibilité daltonisme
- Export mobile (Android/iOS)
