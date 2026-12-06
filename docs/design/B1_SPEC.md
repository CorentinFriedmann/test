# DERNIÈRE POSITION CONNUE : spécification jouable de l'essai B1

| | |
|---|---|
| **Tâche** | T-045 |
| **Auteur** | `game-designer` |
| **Version** | 1.2 du 2026-12-06 |
| **Statut** | Validé avec réserves par la Boss (`production/validations/T-045.md`) |
| **Pour** | `gameplay-programmer` (T-046 simulation et automates, T-047 prototype) |
| **Sources** | `production/DECISIONS.md` · fiche T-045 de `production/BACKLOG.md` · `docs/vision/CONCEPT_B_WEB.md` v1.2 (critère de lecture B1 v1.2 gelé, §7) · `production/validations/T-044.md` · `production/validations/PLAN_B1.md` (R3, R4) · `docs/tech/ARCHITECTURE.md` · modèles `docs/design/GDD.md`, `docs/design/P2_CORRECTIONS.md` |
| **Données** | `docs/design/data/b1_regles.csv`, `b1_expositions.csv`, `b1_meteo.csv`, `b1_lieux.csv`, `b1_troncons.csv`, `b1_automates.csv`, `b1_textes.csv`. **Elles font foi pour les chiffres** ; ce document explique. Les longueurs de chemin sont calculées depuis les coordonnées de `b1_lieux.csv` (rappelées dans `b1_troncons.csv`). |

> **Ne pas transmettre au propriétaire avant l'essai B1** (critère B1 v1.2, §7.2 et §7.8) : ce document décrit les décisions du jeu et la façon de lire les indices.

## En bref

- Une mission, un versant, six étapes, environ 5 minutes : **4:55 en moyenne** pour le profil de référence (automate prudent), entre 4:18 et 5:39 sur 1 000 graines (modèle de contrôle du designer, §12.4).
- Deux compteurs : **votre chaleur** (100 au départ) et **son temps** (« Il tiendra encore M:SS », entre 5:50 et 6:50 au départ selon la graine). Le vent, la course, la tempête et les chutes coûtent de la chaleur ; chaque seconde coûte du temps au randonneur.
- Cinq décisions à état : crête ou vallon, pont ou rochers, le thermos, puis au retour pont ou rochers et crête ou vallon. Chacune peut être bonne ou mauvaise selon vos deux réserves (§8).
- **Aucune fin de partie avant 3:00** : la victoire la plus rapide possible prend 3:44 (distances et vitesses), et un plancher interdit toute défaite avant 3:00 ; aucun des trois automates n'y touche.
- Trois automates seulement : prudent (gagne 98 à 99 % dans le modèle), imprudent (perd 100 %), passif (perd 99 %). **Ils mesurent la difficulté et le rythme, pas l'amusement** : seul l'essai du propriétaire décide de la porte.
- Formulaire de fin repris mot pour mot du critère B1 v1.2 ; ligne de résultat au format gelé ; aucun envoi réseau.

---

## 0. Cadre

### 0.1 Décisions du propriétaire respectées

| Décision (`DECISIONS.md`) | Dans cette spécification |
|---|---|
| Budget : abonnement Claude seulement | Aucun asset, aucune dépense ; tout est procédural (§15) |
| Le propriétaire ne fait que jouer et répondre | Une partie, quatre réponses, une ligne à recopier (§11) |
| 3D web, three.js, fabriqué et testé par les agents | Socle de `docs/tech/ARCHITECTURE.md` réutilisé : simulation pure à 30 Hz, CSV, tests `node` et Playwright (§15) |
| Rendu stylisé atmosphérique | Lisibilité seulement : neige, brume, vent visible, orange, lumière chaude (§10.3) |
| PC d'abord | Navigateur, clavier et souris (§4.2) |
| Conditions de la Boss (`PORTE_P2_ESSAI2.md`, `PLAN_B1.md`, `T-044.md`) | Minute et raison de l'arrêt notées par le jeu (§11) ; plaisir d'abord : pas de son, rendu minimal, trois automates (§12) |

### 0.2 Périmètre (rien d'autre)

| Dans B1 | Reporté après le verdict B1 |
|---|---|
| Une mission, un versant, une victime, six étapes | Plusieurs missions, refuge visitable, radio, histoire |
| Deux compteurs, un thermos, un appel | Matériel au choix, soins, portage, luge |
| Trois paliers de météo, rafales au palier 3, traces qui s'effacent, pont à graine | Avalanches, saisons, chien, escalade |
| Vue à la première personne, rendu lisible | **Son et musique**, **visuels soignés**, direction artistique, personnages animés |
| HUD minimal, accueil, pause, arrêt volontaire, fin, formulaire | Menus, réglages, **sauvegarde**, **manette**, remappage des touches, plein écran soigné |
| Trois automates (prudent, imprudent, passif) | Tout autre profil, équilibrage fin, télémétrie étendue |

### 0.3 Piliers servis

B n'a pas encore de document de piliers (il sera écrit après un essai FRANCHI). Chaque mécanique cite donc les **hypothèses de plaisir** du concept (`CONCEPT_B_WEB.md` §3.2) : **H1** course contre deux horloges, **H2** lire la piste, **H3** le pari, **H4** la découverte, **H5** ramener quelqu'un ; et le **code visuel** (orange = le randonneur, lumière chaude = sécurité, vent visible = froid qui mord).

### 0.4 Règles de construction (pour le programmeur)

- **Aucun nombre de règle dans le code** : tout vient des sept CSV `b1_*.csv`, chargés par le pipeline existant (`npm run sync-data`, `scripts/gen-data.mjs`), avec un accès qui échoue si une valeur manque (comme `param()` aujourd'hui).
- **Règle de parité** (`ARCHITECTURE.md` §1) : la simulation est pure, déterministe à graine, à pas fixe de 30 Hz (`sim_pas`) ; elle ne lit aucun réglage de rendu. La visibilité des paliers (`b1_meteo.csv`) ne sert qu'au brouillard du rendu ; la simulation n'en dépend pas (un randonneur se voit à `randonneur_visible`, quel que soit le brouillard).
- Repère : x vers l'est, y vers le nord, en mètres, porte du refuge en (0, 0). Dans three.js : `x = x`, `z = -y`.

---

## 1. La mission en un tableau

Repères de temps : **moyenne de l'automate prudent** sur 1 000 graines du modèle de contrôle (entre parenthèses : 1 partie sur 10 est plus rapide que la première valeur, 1 sur 10 plus lente que la seconde). Ils remplacent les repères indicatifs du concept (§2.2), comme le concept le demande.

| # | Étape (début) | Ce qui se passe | Décision | Pilier |
|---|---|---|---|---|
| 1 | **Partir** (0:00) | Sortie du refuge ; le repère montre le fanion | **Crête** (59,7 m, dont 27,6 m de brèches ventées) ou **vallon** (94,5 m, abrité sauf 19,5 m) | H1 |
| 2 | **La piste** (0:37 ; de 0:34 à 0:44) | Au fanion, son sac ; les traces partent vers le nord ; à la fourche, deux traces | **Quelle trace ?** Le gant orange est sur la bonne (côté tiré par la graine) ; la fausse finit sous un rocher (63,3 m aller et retour) | H2 |
| 3 | **Le pont** (1:22 ; de 1:19 à 1:28) | Le pont de neige fissuré (14 m) au-dessus du ravin | **Traverser** (risque de chute) ou **contourner** par les rochers (61,7 m, sans risque) | H3 |
| 4 | **La tempête** (1:41 ; de 1:31 à 1:49) | Palier 3 : rafales, traces effacées ; au bonnet, la trace disparaît ; il faut l'appeler | **Quand et où l'appeler ?** (portée 40 m ; chaque appel coûte 2 de chaleur) | H2, H4 |
| 5 | **La découverte** (2:00 ; de 1:50 à 2:08) | Il est là, à moitié enseveli ; E pour le dégager (2 s) | **Le thermos** : pour lui (+1:30 de son temps) ou pour vous (+20 de chaleur) | H1, H4, H5 |
| 6 | **Le retour** (2:02 ; fin à 4:55, de 4:33 à 5:22) | Il vous suit à son pas ; la lumière du refuge apparaît | Au bonnet : **pont ou rochers** ; au fanion : **crête ou vallon** | H1, H3, H5 |

**Fin** : victoire au refuge avec lui ; défaite si son temps tombe à zéro (« Vous êtes arrivé trop tard. ») ou si votre chaleur tombe à zéro (« Trop froid pour continuer : l'équipe vient vous chercher. ») ; arrêt volontaire à tout moment (touche X). Aucune fin avant 3:00 (§6.7).

**Écart assumé avec les repères du concept** : la recherche est plus courte (environ 20 s chez l'automate, qui lit le bonnet et appelle au bon endroit ; un humain qui découvre le jeu y passera davantage) et le retour plus long (2:52 au lieu de 1:20). Le retour long est la conséquence directe de deux exigences : aucune victoire possible avant 3:00 (le retour se fait au pas du randonneur, la course y est impossible) et une défaite de l'imprudent qui tombe **après** 3:00 (elle a lieu sur les zones ventées de la fin du retour, §12.4). C'est le premier risque de ce document (§18, point 1).

---

## 2. Le terrain (effort M en simulation, L en rendu)

### 2.1 Plan (schéma, pas à l'échelle ; coordonnées exactes dans `b1_lieux.csv`)

```
 y (m)                                         nord
 230 ┌─────────────────────────────────────────────────┐
     │            COMBE (recherche) : disque de 60 m    │
     │            autour de L ; le randonneur est       │
     │            entre 28 et 48 m de L, à ±70° du nord │
 166 │                    L bonnet ── J2 ──── D2e       │
 161 │                    J1                            │
 156 │                    Q                   D2 (vent) │  rive nord
     │  ≈≈≈≈≈≈≈≈ RAVIN ≈≈ PONT ≈≈≈≈≈≈≈≈≈≈≈≈≈≈ rochers   │
 142 │                    P ──── D1 (vent) ── D1e       │  rive sud
 136 │                  ╱ J3                           │
 129 │            H gourde │ M1 (vent, retour)          │
 113 │         B bâton     │                            │
 108 │      W rocher       J4                           │
  92 │    W1 ─┐   G gant   │ M2 (vent, retour)          │
  84 │        └── K fourche┘                           │
  62 │  C2e      F fanion ─ J6 ─ V4 (vent) ── V3        │
  56 │        J5                                        │
  36 │  C2 (vent)                      V2e  V2 (vent)   │
  27 │ C1e                                              │
  14 │  C1 (vent)                  V1e   V1 (vent)      │
  11 │      J8           J7                             │
   8 │             S0 bifurcation                       │
   0 │             R refuge (lumière chaude)            │
 -10 └─────────────────────────────────────────────────┘
        x = -60                                 x = +60
```

Le schéma montre la bonne trace à l'est (G, B, H) ; si la graine la met à l'ouest, G, B, H, W1 et W sont pris en miroir autour de x = -4 (colonne `miroir` de `b1_lieux.csv`). **J1 à J8 sont les jalons du retour** (§6.6) : ils n'existent qu'au retour, sur les deux branches de chaque décision du retour (J1 et J2 après le bonnet, J5 et J6 après le fanion, J7 et J8 au bas du vallon et de la crête) et sur la descente commune (J3, J4).

### 2.2 Zone jouable

- Le joueur se déplace librement dans la **zone marchable** : l'union des **couloirs** de largeur `largeur_couloir` autour de chaque tronçon de `b1_troncons.csv`, des **places** de rayon `rayon_place` autour de chaque lieu de `b1_lieux.csv`, et de la **combe** (disque de rayon `combe_rayon` centré sur L, limité au sud par `ravin_y_nord`), le tout dans le rectangle `carte_x_min` à `carte_x_max`, `carte_y_min` à `carte_y_max`. Hors de cette zone : pente trop raide, **mur souple** (le joueur glisse le long, comme le mur invisible d'ESTRAN).
- La **descente** (tronçons T29 à T33, de P à F) n'est marchable qu'au retour : à l'aller, c'est une barre rocheuse ; au retour, la neige soufflée la rend praticable. Elle n'existe pas avant le choix du thermos (simplicité : aucun raccourci à l'aller). Il en va de même des **places** de ses lieux (M1, M1e, M2, M2e et les jalons J3 et J4) : elles ne sont marchables qu'au retour, pour ne créer à l'aller aucun passage imprévu près de K et de H. Les places des autres jalons (J1, J2, J5 à J8) sont sur des couloirs déjà marchables et n'ajoutent rien. La colonne `sens` de `b1_troncons.csv` n'a pas d'autre effet : au retour, la piste de l'aller reste marchable (plus longue que la descente).
- Le **ravin** (entre `ravin_y_sud` et `ravin_y_nord`) est infranchissable sauf par le **pont** (P-Q), par les **rochers** du détour (D1-D2), et, après un effondrement du pont, par le **fond du ravin** (§6.3).
- **Exposition** du joueur (règle livrée par T-046 et maintenue par `production/validations/T-046.md`, R1), recalculée à chaque pas : celle du **couloir actif le plus proche qui contient le joueur**, c'est-à-dire du tronçon de `b1_troncons.csv` (colonne `exposition` : `abri`, `normal`, `expose` ou `pont`) dont le joueur est à `largeur_couloir` / 2 (5 m) ou moins et qui est le plus proche de lui (à égalité, le premier dans l'ordre du fichier). Elle vaut **partout, combe et places comprises** : la combe ou une place ne change pas l'exposition d'un couloir qui la traverse. Les effets de chaque exposition sont dans `b1_expositions.csv` (H1, code visuel).
  - **Hors de tout couloir actif** (combe, places hors couloir), l'exposition est « normal ». Pendant tout le passage par le **fond du ravin** (§6.3), elle est aussi « normal ».
  - **Couloirs actifs** : ceux de la **descente** (itinéraire `descente` : T29 à T33, T40 et T41) ne comptent qu'au retour, comme pour la zone marchable ; celui du **pont** (T22) ne compte plus après un effondrement.
  - **Dans la combe** : l'abri des rochers (tronçons T26 à T28 et T39 du détour : T26 par son bout nord, T28 et T39 entiers, « abri ») et le passage exposé **T27** (« expose », entièrement dans la combe) s'étendent dans la combe sur la largeur de leurs couloirs. Près du chemin des rochers, la combe est donc abritée, sauf le long de T27, où elle est exposée. Les autres couloirs qui y entrent (T22 tant que le pont tient, T23, T38) ont les effets de « normal ».

### 2.3 Ce que la graine change (tirée au hasard à chaque partie, jamais choisie)

| Élément | Tirage | Source |
|---|---|---|
| Côté de la bonne trace à la fourche | est avec la probabilité `fourche_proba_est` (0,5), sinon ouest | `b1_regles.csv`, `b1_lieux.csv` (miroir) |
| Temps de départ du randonneur | uniforme entre `randonneur_temps_min` et `randonneur_temps_max` | `b1_regles.csv` |
| Position du randonneur | distance au bonnet L uniforme entre `randonneur_distance_min` et `randonneur_distance_max`, angle uniforme entre −`randonneur_angle_max` et +`randonneur_angle_max` autour du nord | `b1_regles.csv` |
| Direction montrée par le bonnet | vraie direction ± `bonnet_erreur_max` (uniforme) | `b1_regles.csv` |
| Calendrier des rafales (palier 3) | écarts uniformes entre `rafale_ecart_min` et `rafale_ecart_max` | `b1_regles.csv` |
| Chute au pont | un tirage par traversée, au milieu du pont | `b1_regles.csv` |

Deux générateurs séparés (même règle que la Laisse d'ESTRAN) : `monde` (`graine ^ hash('monde')`) pour les cinq premières lignes, `pont` (`graine ^ hash('pont')`) pour les chutes, afin qu'un comportement différent du joueur ne change pas la position du randonneur.

---

## 3. Les deux compteurs (effort S)

### 3.1 Votre chaleur (H1)

- Départ : `chaleur_depart` (100) ; c'est aussi le plafond.
- **Perte par seconde** = perte de l'exposition (`b1_expositions.csv` : abri 0,05 ; normal 0,16 ; exposé 0,80) × multiplicateur du palier (`b1_meteo.csv` : 1,00 ; 1,20 ; 1,35) × `mult_course` (2,0) si vous courez × `rafale_mult` (1,5) pendant une rafale hors abri × `chaleur_perte_mult` (1,00).
- **Pertes ponctuelles** : `cout_appel` (2) par appel ; une chute fait perdre `chute_perte_seul` (25 %) de la chaleur **courante** seul, `chute_perte_duo` (20 %) à deux. Une perte proportionnelle ne peut jamais tuer : une chute n'est jamais mortelle (validation T-044, point 6). `chaleur_perte_mult` multiplie aussi ces pertes.
- **Gain** : le thermos gardé pour vous donne `thermos_chaleur` (20), plafonné.
- Affichage : jauge « Votre chaleur » en bas à gauche, valeur entière.

### 3.2 Son temps (H1, H5)

- Départ : tiré entre `randonneur_temps_min` et `randonneur_temps_max` (350 à 410 s), multiplié par `randonneur_temps_mult` (1,00).
- Il baisse de `randonneur_perte_base` (1 s par seconde de jeu), où que vous soyez, avant comme après la découverte. **À deux, en zone exposée**, il baisse `mult_randonneur_duo` fois plus vite (2,0 : « il se refroidit vite » sur la crête).
- Ponctuel : `chute_duo_randonneur` (50 s) si le pont cède sous vous deux ; `thermos_randonneur` (90 s) si vous lui donnez le thermos.
- Affichage : « Il tiendra encore M:SS » sous l'objectif (arrondi au-dessus). En zone exposée au retour, le compteur descend deux fois plus vite : c'est visible sans texte.

### 3.3 Plancher (garde-fou de la règle « aucune fin avant 3:00 »)

Avant `plancher_jusqua` (180 s de partie), la chaleur ne descend pas sous `plancher_chaleur` (5) et son temps pas sous `plancher_randonneur` (20 s). Ce plancher ne sert qu'aux jeux aberrants (par exemple courir en rond sur une brèche ventée : sans plancher, la chaleur tomberait à zéro en 62,5 s, calculé avec `perte_expose` et `mult_course`). **Aucun des trois automates ne doit l'atteindre** (seuil `plancher_atteint_max` = 0 dans `b1_automates.csv`) ; le modèle de contrôle ne l'atteint dans aucune des 6 000 parties simulées. La simulation journalise chaque usage du plancher (`plancher`), pour que T-046 le rapporte.

---

## 4. Déplacement et contrôles (effort S)

### 4.1 Vitesses (H1)

| Allure | Vitesse | Effet |
|---|---|---|
| Marche (seul) | `vitesse_marche` 2,0 m/s | — |
| Course (seul, Maj maintenue) | `vitesse_course` 2,5 m/s | pertes de chaleur × `mult_course` (2,0) ; pont plus fragile (§6.3) |
| Retour (à deux) | `vitesse_duo` 1,4 m/s | vous le soutenez : vous avancez à son pas, la course est impossible (invite « Il ne peut pas courir : vous avancez à son pas. ») |

Courir fait gagner 0,1 s par mètre et coûte, par mètre, 0,048 de chaleur de plus en terrain normal au palier 1 (calculé : perte × (`mult_course` / `vitesse_course` − 1 / `vitesse_marche`)). Le taux d'échange est donc de 0,48 point de chaleur par seconde gagnée en terrain normal, 0,15 à l'abri et 2,4 en zone exposée : courir ne vaut le coup que si une seconde de son temps compte plus que cela (§8.6).

### 4.2 Contrôles : clavier et souris seulement

Les touches sont lues par `KeyboardEvent.code` (position physique) : elles sont les mêmes en AZERTY et en QWERTY, comme dans `src/ui/input.js` d'ESTRAN.

| Commande | Touches (`code`) | Type |
|---|---|---|
| Se déplacer | `KeyW`/`KeyZ`/`ArrowUp` avant ; `KeyS`/`ArrowDown` arrière ; `KeyA`/`KeyQ`/`ArrowLeft` gauche ; `KeyD`/`ArrowRight` droite (affiché « ZQSD ou flèches ») | continu |
| Regarder | souris (Pointer Lock, verrouillée par le clic de l'accueil) | continu |
| Courir | `ShiftLeft`/`ShiftRight` maintenue | modificateur continu |
| Agir (dégager) | `KeyE`, un appui ; l'action dure `degager_duree` (2 s), sans maintien | action |
| Appeler | `Space`, un appui ; l'appel dure `appel_duree` (1,5 s) | action |
| Thermos | `Digit1`/`Numpad1` pour lui, `Digit2`/`Numpad2` pour vous, seulement quand l'invite est affichée | choix contextuel |
| Arrêter la partie | `KeyX`, puis `KeyO` (oui) ou `KeyN`/Échap (non) ; boutons cliquables aussi | méta |
| Pause | Échap (le navigateur libère la souris) ; clic pour reprendre | méta |

Cinq commandes de jeu (se déplacer, regarder, courir, agir, appeler), comme le concept le prévoit, plus le choix contextuel du thermos (touches 1 et 2, affichées à l'écran à ce moment seulement, §18 point 3) et la touche d'arrêt. **Aucune action ne se maintient** (règle « aucune action maintenue plus de 2 s ») : marcher et courir sont des commandes continues, pas des actions à compléter. Pas de manette ni de remappage dans B1.

---

## 5. Météo (effort S)

| Palier | Début (`debut`) | Pertes de chaleur × | Visibilité (rendu seulement) | Rafales |
|---|---|---|---|---|
| 1 | 0:00 | 1,00 | 60 m | non |
| 2 | 0:45 | 1,20 | 35 m | non |
| 3 | 1:30 | 1,35 | 18 m | oui |

- Les paliers suivent le temps de partie, pas la progression : la tempête n'attend personne, un joueur lent affronte le palier 3 plus tôt sur le chemin (H1). Rien ne s'améliore ensuite : aucune accalmie à attendre.
- **Rafales** (palier 3) : la première commence `rafale_ecart_min` à `rafale_ecart_max` secondes après le début du palier 3, puis une toutes les 12 à 16 s (tirage) ; chacune dure `rafale_duree` (3 s). Pendant une rafale, hors abri, les pertes de chaleur sont multipliées par `rafale_mult` (1,5) ; le rendu montre un voile blanc et la neige à l'horizontale. Bouger ou s'arrêter ne change rien : aucune raison d'attendre qu'elle passe. Elles portent le code visuel « vent visible = froid qui mord » et rendent les chemins abrités utiles au retour.
- **Traces qui s'effacent** (H2) : à partir du début du palier 3, les traces de pas du randonneur (tronçons de la piste et Q-L) s'effacent en `trace_fondu_duree` (20 s). Les objets orange restent : la paresse est punie, jamais l'erreur de lecture. La simulation expose l'opacité des traces (fonction pure du temps) ; le rendu la lit.

---

## 6. Les étapes, règle par règle

### 6.1 Partir (étape 1 ; H1)

- Départ à la porte du refuge R, regard vers le nord. Le repère (losange et distance) montre le **fanion F**.
- À S0, deux chemins : la **crête** (T02 à T06 : 59,7 m, deux brèches ventées de 13,6 et 14,0 m) ou le **vallon** (T07 à T14 : 94,5 m, abrité sauf trois passages exposés de 7,2, 7,3 et 5,0 m). Au sortir du vallon, en V3, le fanion apparaît (événement indice).
- Coûts à la marche, palier 1 (calculés, §8.1) : crête 29,9 s et 13,6 de chaleur ; vallon 47,3 s et 9,7.

### 6.2 La piste (étape 2 ; H2)

- L'étape 2 commence quand le joueur atteint F (`evenement_rayon_indice`) : invite « Son sac. Ses traces partent vers le nord. ». Le repère disparaît jusqu'à la découverte (le repère ne montre que des lieux connus, jamais le randonneur).
- Une seule trace de F à la **fourche K** (22 m), puis deux traces. Le **gant orange** G est sur la bonne, à 12,8 m de K, visible depuis K. La bonne trace passe par le gant, le bâton B et la gourde H jusqu'au pont P (89,3 m de F à P).
- La **fausse trace** (W1, W) finit sous un rocher après 31,7 m : invite « La trace finit sous un rocher : ce n'est pas lui. ». Le retour à K coûte encore 31,7 m : environ 32 s perdues en marchant (le concept visait « environ 30 s »).

### 6.3 Le pont (étape 3 ; H3)

- L'étape 3 commence au pont P (`evenement_rayon_decision`). Le pont de neige mesure 14 m (P-Q). **Le risque est visible avant le choix** : fissures dessinées sur le pont, plus nombreuses et qui s'ouvrent quand le joueur court ou quand ils sont deux (trois niveaux de rendu : marche seul, course seul, à deux).
- **Tirage** : au passage du milieu du pont (`pont_point_test`), avec l'allure de ce moment : il cède avec la probabilité `pont_proba_marche` (0,35) seul en marchant, `pont_proba_course` (0,55) seul en courant, `pont_proba_duo` (0,50) à deux. Un seul tirage par traversée.
- **Chute** : invite « Le pont cède ! Vous tombez au fond du ravin. » (à deux : « Le pont cède sous vous deux ! ») ; perte de 25 % de la chaleur courante (20 % à deux) ; à deux, son temps perd `chute_duo_randonneur` (50 s). Le joueur se retrouve au fond du ravin et **remonte par le couloir** (`couloir_longueur`, 24 m, à la marche ou au pas du duo, sans course) jusqu'à la rive où il allait. Jamais mortel.
- **Après un effondrement**, le pont n'existe plus : on passe par le **fond du ravin** (descente puis remontée de 24 m chacune, sans risque) ou par les rochers. Invite de prochaine action : « Le pont s'est effondré : passez par le fond du ravin, ou par les rochers. ».
- **Contourner** : les rochers du détour (T24 à T28 : 61,7 m, abrités sauf deux passages exposés de 5,7 et 6,4 m), aucun risque de chute ; ils rejoignent directement le bonnet L.

### 6.4 La tempête (étape 4 ; H2, H4)

- L'étape 4 commence au bonnet L (ou à l'entrée dans la combe). Invite : « Son bonnet. Ici, ses traces disparaissent sous la neige. ». Le bonnet est posé avec un court reste de trace qui **montre la direction** du randonneur, à `bonnet_erreur_max` (10°) près.
- **Le randonneur** est immobile, à moitié enseveli, à 28 à 48 m de L. Sans réponse à l'appel, on ne le voit qu'à `randonneur_visible` (5 m) : le trouver par hasard est rare (H4 : une découverte méritée, pas une chance).
- **L'appel** (Espace) : vous êtes immobile `appel_duree` (1,5 s), texte « Ohé ! », coût `cout_appel` (2). S'il est à `appel_portee` (40 m) ou moins, **il répond** : sa frontale clignote dans la brume pendant `reponse_duree` (4 s), visible jusqu'à la portée de l'appel, et une flèche du HUD montre son côté ; texte « Il a répondu ! Allez vers sa lumière. ». Sinon, **retour visible** pendant `pas_de_reponse_duree` (3 s) : « Pas de réponse : il est trop loin. » (exigence de la validation T-044). Ce texte est vrai partout et ne pousse dans aucune direction : la direction est donnée par la prochaine action (priorité 7 du §9.3). Pas de recharge : on peut rappeler tout de suite, mais chaque appel coûte de la chaleur.
- **Aucune impasse** : il ne bouge jamais, l'appel fonctionne partout, le bonnet et les objets orange ne s'effacent pas, et la prochaine action rappelle quoi faire. Il reste trouvable tant que la partie n'est pas perdue.
- Trop tôt (dès le bonnet, quand il est à plus de 40 m) : un appel sans réponse, 2 de chaleur perdus. Trop tard (on avance sans appeler) : on passe à côté sans le voir.

### 6.5 La découverte (étape 5 ; H4, H5)

- L'étape 5 commence quand il est à 5 m ou moins (« Il est là ! »). À `degager_portee` (2,5 m) : « E : dégagez-le. ». Un appui sur E : 2 s de dégagement, immobile (« Vous le dégagez… »).
- Puis **le thermos**, un seul, qui ne sert qu'à ce moment : « Le thermos : 1 pour lui (+1:30), 2 pour vous (+20 de chaleur). ». Le choix n'est possible qu'à `thermos_portee` (4 m) de lui ; s'il s'éloigne, le joueur lit « Revenez près de lui : le thermos, puis le retour. ». Tant que le thermos n'est pas choisi, il ne vous suit pas ; les deux compteurs continuent de baisser.

### 6.6 Le retour (étape 6 ; H1, H3, H5)

- L'étape 6 commence au choix du thermos. Objectif : « Ramenez-le au refuge. » ; le repère montre le **refuge**. Il vous suit sur vos pas, à `vitesse_duo`.
- À moins de `lumiere_rayon_bonnet` (25 m) du bonnet : **la lumière du refuge apparaît**, en contrebas (« La lumière du refuge, en contrebas. »).
- **Au bonnet L** : repasser le ravin par le **pont** (17,1 s, risque de chute à deux 0,50) ou par les **rochers** (44 s, sans risque, deux passages exposés où son temps baisse deux fois plus vite).
- **Descente** de P au fanion F (80 m, deux épaules ventées de 5 m) : commune aux deux choix.
- **Au fanion F** : la **crête** (67,7 m jusqu'au refuge, deux brèches) ou le **vallon** (102,5 m, abrité sauf trois passages).
- **Jalons du retour** (J1 à J8, `b1_lieux.csv`, événement `retour:repere`) : des jalons à neige du refuge, à bande **jaune chaud** comme sa lumière (sécurité), **jamais orange** (l'orange est au randonneur). Ils n'existent qu'au retour : ils apparaissent au choix du thermos. Chacun compte comme un repère atteint à `evenement_rayon_indice` (§7.1). Ils sont placés **sur les deux branches de chaque décision du retour**, avec le même aspect : J1 (vers le pont) et J2 (vers les rochers) juste après le bonnet ; J5 (crête) et J6 (vallon) juste après le fanion ; J7 et J8 au bas du vallon et de la crête ; J3 et J4 sur la descente, commune à tous. Aucun jalon ne désigne donc un chemin (règle « aucun choix dominant », concept §3.4). Ils ne changent aucune exposition : ni nouvelle mécanique, ni nouvelle commande.
- **Victoire** : le duo entre dans le rayon `refuge_rayon_arrivee` (6 m) autour de la porte R. Revenir au refuge sans lui ne fait rien (« Il est toujours là-haut. Repartez vers le fanion. », à `refuge_message_rayon` du refuge, à partir de l'étape 2).

### 6.7 Fin de partie et ordre des contrôles

À chaque pas : (1) entrées et déplacement (ou action en cours) ; (2) pertes continues ; (3) pertes ou gains ponctuels (appel, chute, thermos) ; (4) plancher si le temps de partie est inférieur à `plancher_jusqua` ; (5) contrôles, dans cet ordre : chaleur ≤ 0 → **défaite « froid »** ; son temps ≤ 0 → **défaite « trop tard »** ; duo dans le rayon d'arrivée → **victoire**. Arrêt volontaire confirmé → issue **arrêtée**.

**Aucune fin de partie avant 3:00** (critère B1 v1.2, §2.2 et règle 1 du §7.3) :
- **Victoire** : la plus rapide possible, en connaissant tout, en courant à l'aller par la crête et le pont sans chute, avec le randonneur le plus proche (28 m) qui répond dès le bonnet, puis le retour le plus court au pas du duo, prend **3:44** (calculé : 181 m d'aller et 25,5 m de recherche à 2,5 m/s, 1,5 s d'appel, 2 s de dégagement, 193,7 m de retour à 1,4 m/s). C'est garanti par les distances et les vitesses, jamais par une attente.
- **Défaite** : impossible avant 3:00 grâce au plancher (§3.3). Dans le modèle, la défaite la plus précoce des trois automates a lieu à 3:28 (imprudent).

---

## 7. Aucune attente morte (règle chiffrée de T-044 §3.3)

### 7.1 Événements de jeu (ceux qui comptent pour le temps mort)

La simulation journalise ces événements ; le **temps mort** est le plus long intervalle entre deux d'entre eux (ou entre le dernier et la fin de partie).

| Type (journal) | Quand | Sous-type |
|---|---|---|
| `decision` | point de décision atteint (`evenement_rayon_decision`) | S0, K (à chaque arrivée), P à l'aller ; L et F au retour ; choix du thermos |
| `indice` | à l'aller : indice atteint (`evenement_rayon_indice`), première fois ; au retour : lumière du refuge apparue (`lumiere_rayon_bonnet`) | F, V3, G, B, H, W, L à l'aller ; `lumiere` au retour |
| `repere` | au retour seulement : jalon atteint (`evenement_rayon_indice`), première fois | J1 à J8 (`b1_lieux.csv`, `retour:repere`) |
| `danger` | entrée dans une zone exposée (à chaque entrée) ; entrée sur le pont ; chute ; début de la descente et de la remontée du couloir | `vent`, `pont`, `chute`, `couloir` |
| `appel` | réponse à l'appel | `reponse` seulement |
| `decouverte` | randonneur vu (5 m) ; dégagé | `vu`, `degage` |
| `meteo` | changement de palier ; début d'une rafale | `palier`, `rafale` |

**Ne comptent pas** : un appel sans réponse, une alerte de jauge, un rappel de texte, une invite, une entrée du joueur.

### 7.2 Comment la règle est tenue

- **Par le terrain**, mesuré d'un bout à l'autre de **chaque itinéraire complet**, jonctions comprises, avec la logique du §7.1 (rayons des lieux, entrées de zone exposée ; rafales et paliers exclus). À l'aller, de la porte du refuge à l'indice L ; au retour, du randonneur (au pire à 48 m du bonnet) jusqu'à l'arrivée (6 m du refuge), pour toutes les combinaisons : pont, pont avec chute à deux puis couloir, fond du ravin si le pont s'est effondré à l'aller, rochers, puis crête ou vallon. **Règle du retour (validation T-045, K1) : au plus 28,0 m, soit 20,0 s à `vitesse_duo`, entre deux événements de terrain.** Sortie de `python3 docs/design/outils/b1/b1.py parcours` (calculée depuis `b1_lieux.csv` et `b1_troncons.csv`), reproduite telle quelle :

```text
ALLER (durée à 2,0 m/s)
itinéraire                                                          longueur  sans événement   durée  entre
crête, pont                                                          175,0 m          22,8 m  11,4 s  vent C1-C1e -> vent C2-C2e
crête, pont avec chute                                               192,0 m          28,0 m  14,0 s  couloir -> indice L
crête, rochers                                                       212,7 m          22,8 m  11,4 s  vent C1-C1e -> vent C2-C2e
crête, fausse trace d abord, pont                                    238,4 m          33,7 m  16,8 s  décision K -> indice W
crête, fausse trace d abord, pont avec chute                         255,4 m          33,7 m  16,8 s  décision K -> indice W
crête, fausse trace d abord, rochers                                 276,0 m          33,7 m  16,8 s  décision K -> indice W
vallon, pont                                                         209,8 m          27,7 m  13,8 s  décision S0 -> vent V1-V1e
vallon, pont avec chute                                              226,8 m          28,0 m  14,0 s  couloir -> indice L
vallon, rochers                                                      247,5 m          27,7 m  13,8 s  décision S0 -> vent V1-V1e
vallon, fausse trace d abord, pont                                   273,2 m          33,7 m  16,8 s  décision K -> indice W
vallon, fausse trace d abord, pont avec chute                        290,2 m          33,7 m  16,8 s  décision K -> indice W
vallon, fausse trace d abord, rochers                                310,9 m          33,7 m  16,8 s  décision K -> indice W

RETOUR (durée à 1,4 m/s)
itinéraire                                                          longueur  sans événement   durée  entre
combe, pont, descente, crête                                         213,7 m          24,0 m  17,1 s  vent M2-M2e -> décision F
combe, pont, descente, vallon                                        248,5 m          27,0 m  19,3 s  vent V2e-V2 -> vent V1e-V1
combe, pont avec chute à deux, descente, crête                       230,7 m          24,0 m  17,1 s  couloir -> repère J3
combe, pont avec chute à deux, descente, vallon                      265,5 m          27,0 m  19,3 s  vent V2e-V2 -> vent V1e-V1
combe, fond du ravin (pont effondré à l aller), descente, crête      247,7 m          24,0 m  17,1 s  couloir -> couloir
combe, fond du ravin (pont effondré à l aller), descente, vallon     282,5 m          27,0 m  19,3 s  vent V2e-V2 -> vent V1e-V1
combe, rochers, descente, crête                                      251,4 m          24,0 m  17,1 s  vent M2-M2e -> décision F
combe, rochers, descente, vallon                                     286,2 m          27,0 m  19,3 s  vent V2e-V2 -> vent V1e-V1

Retour : seuil 28,0 m et 20,0 s à 1,4 m/s : tenu sur tous les itinéraires
```

  À l'aller (règle des 20 s du concept), le plus long trajet est de 33,7 m, soit 16,8 s à la marche (fausse trace). Au retour, il est de **27,0 m, soit 19,3 s** au pas du duo, sur tous les itinéraires : le terrain seul tient la règle, grâce aux jalons du retour (§6.6).
- **Par la tempête**, au palier 3 (la recherche et tout le retour) : une rafale au plus tous les 16 s (`rafale_ecart_max`, inférieur à `temps_mort_max`). Dans la combe, où la tempête fait l'identité de l'étape 4, elles suffisent avec les réponses à l'appel ; au retour, elles ne sont qu'une marge en plus du terrain (validation T-045, point 2).
- **Mesure du modèle de contrôle** (§12.4 ; graines 1-20, 21-40 et 1001-2000) : temps mort de **16,0 s au plus** chez le prudent et chez l'imprudent ; **hors rafales et paliers**, 18,9 s au plus chez le prudent et 18,6 s chez l'imprudent, sur toute la partie comme au retour (seuil `temps_mort_retour_max` : 20 s).
- **Aucune mécanique d'attente** : pas de fenêtre à guetter, pas d'accalmie, aucun texte du jeu ne dit « attendez » (à vérifier dans `b1_textes.csv` par un test). Actions de 2 s au plus (dégager 2 s, appeler 1,5 s).
- Le temps mort est un **garde-fou contre l'attente**, pas une preuve de plaisir.

---

## 8. Aucun choix dominant : la preuve par le calcul

Règle (`CONCEPT_B_WEB.md` §3.4 et validation T-044 point 6) : chaque décision des étapes 1, 3, 4, 5 et 6 doit pouvoir être la bonne **ou** la mauvaise selon votre chaleur et son temps. Les coûts ci-dessous sont **calculés à partir des CSV** (longueur / vitesse ; perte = taux de l'exposition × multiplicateur de palier × rafales moyennes au palier 3, soit × 1,107 hors abri). Le **taux d'échange** est le nombre de points de chaleur que l'option rapide coûte en plus par seconde de son temps gagnée.

**Le principe** : l'option rapide dépense de la chaleur pour gagner du temps au randonneur ; l'option sûre fait l'inverse, ou retire un risque. Laquelle est la bonne dépend de la réserve qui manquera la première à l'arrivée. Le prudent (§12.2) choisit le plan qui laisse la plus grande des deux plus petites marges : chaleur restante sur 100, son temps restant sur son temps de départ.

### 8.1 Étape 1 : crête ou vallon (seul, à la marche, palier 1)

| Option | Longueur | Temps | Chaleur | Son temps |
|---|---|---|---|---|
| Crête | 59,7 m | 29,9 s | 13,6 | 29,9 s |
| Vallon | 94,5 m | 47,3 s | 9,7 | 47,3 s |

La crête fait gagner **17,4 s** à son temps pour **3,9** de chaleur en plus : 0,22 point par seconde. Elle est la bonne si son temps risque de manquer avant votre chaleur (temps de départ bas, randonneur loin du bonnet), le vallon dans le cas inverse. Courir sur la crête coûterait 21,8 de chaleur pour gagner encore 6 s : un mauvais échange (§8.6). Modèle : le prudent prend la crête dans 64 à 67 % des parties, le vallon dans 33 à 36 %, selon son temps de départ.

### 8.2 Étape 3 : traverser ou contourner (seul, à la marche, palier 2)

| Option | Temps | Chaleur | Si le pont cède (probabilité 0,35) |
|---|---|---|---|
| Pont puis Q-L (24 m) | 12,0 s | 2,3 | + 25 % de votre chaleur courante, + 8,5 s (couloir de 24 m moins le demi-pont), + 1,6 de chaleur |
| Détour par les rochers (61,7 m) | 30,8 s | 7,3 (8,9 s'il déborde sur le palier 3) | aucun risque |

En moyenne, le pont coûte 15,0 s et 2,3 + 0,35 × (0,25 × H + 1,6) de chaleur, où H est votre chaleur au pont. Le détour coûte 16 s de plus ; il économise de la chaleur **en moyenne** dès que H dépasse **51** (calculé : 2,3 + 0,35 × (0,25 H + 1,6) = 7,3). Au-dessus, contourner achète de la chaleur et la certitude avec du temps ; en dessous, le pont reste moins cher en moyenne mais une chute vous laisse aux trois quarts d'une réserve déjà basse. Le prudent refuse le pont quand une chute ne lui laisserait pas de quoi finir. Modèle : pont 61 à 65 %, détour 35 à 39 %.

### 8.3 Étape 4 : quand appeler

Le randonneur est entre 28 et 48 m du bonnet ; la portée de l'appel est de 40 m.

| Moment | Chance de réponse | Coût |
|---|---|---|
| Dès le bonnet | 60 % (calculé : (40 − 28) / (48 − 28), randonneur uniforme en distance) | 2 de chaleur ; si pas de réponse, un second appel (2 de plus) après quelques mètres |
| Après 12 m dans la direction du bonnet | presque toujours (il est alors entre 16 et 36 m) | 2 de chaleur et environ 6 s de marche avant la réponse |
| Sans appeler | il n'est visible qu'à 5 m : on le trouve rarement à temps (l'automate passif le trouve dans 82 % des parties, mais perd 99 % de ses parties) | aucune chaleur, beaucoup de temps |

Appeler tôt dépense de la chaleur pour gagner des secondes ; avancer avant d'appeler fait l'inverse. Avec une chaleur basse, on avance d'abord ; avec son temps bas, on appelle tout de suite. Ne jamais appeler est le seul choix toujours perdant : c'est voulu, l'appel est l'outil de l'étape (H4).

### 8.4 Étape 5 : le thermos

Pour lui : **+90 s** de son temps ; pour vous : **+20** de chaleur (0,22 point par seconde, le même ordre de grandeur que la crête). Exemples tirés du modèle de contrôle (marges prévues à l'arrivée par le prudent) :

| État au moment du choix | Pour lui : à l'arrivée | Pour vous : à l'arrivée | Bon choix |
|---|---|---|---|
| Chaleur 69, son temps 3:47 (départ 5:53) | chaleur 8, son temps 1:25 | chaleur 18, son temps 0:10 | **pour lui** |
| Chaleur 61, son temps 4:11 (départ 6:18) | chaleur 0, son temps 1:51 | chaleur 11, son temps 0:44 | **pour vous** |

Modèle : pour vous 84 à 85 %, pour lui 15 à 16 % (le froid est plus souvent la réserve qui manque au retour).

### 8.5 Étape 6 : le retour (à deux, palier 3)

**Au bonnet : pont ou rochers.**

| Option | Temps | Chaleur | Son temps | Si le pont cède (probabilité 0,50) |
|---|---|---|---|---|
| Pont (L-Q-P, 24 m) | 17,1 s | 4,1 | 17,1 s | + 20 % de votre chaleur, + 50 s et + 12 s de couloir pour lui, + 2,9 de chaleur |
| Rochers (61,7 m) | 44,0 s | 12,7 | 52,7 s (deux passages exposés) | aucun risque |

En moyenne, le pont coûte 48 s de son temps et 4,1 + 0,5 × (0,20 × H + 2,9) de chaleur : il est meilleur sur les deux réserves tant que H est sous **72** (calculé), mais une chance sur deux de lui faire perdre 62 s d'un coup. Les rochers sont le bon choix quand une chute serait fatale (son temps ou votre chaleur trop bas pour l'encaisser) ou quand votre chaleur est haute (au-dessus de 72, la chute proportionnelle coûte plus que les rochers). Modèle : pont 70 à 73 %, rochers 27 à 30 %.

**Au fanion : crête ou vallon.**

| Option | Temps | Chaleur | Son temps |
|---|---|---|---|
| Crête (F-R, 67,7 m) | 48,4 s | 30,4 | 68,1 s |
| Vallon (F-R, 102,5 m) | 73,2 s | 21,6 | 87,2 s |

La crête lui fait gagner **19 s** pour **8,8** de chaleur en plus (0,46 point par seconde : plus cher qu'à l'aller, parce qu'il se refroidit deux fois plus vite dans le vent). Exemples du modèle : avec chaleur 50 et son temps 2:23, la crête finit à chaleur 20 et 1:15, le vallon à chaleur 29 et 0:56 : **crête** ; avec chaleur 37 et son temps 3:23, la crête finit à chaleur 6, le vallon à chaleur 15 : **vallon**. Modèle : crête 63 à 66 %, vallon 34 à 37 %.

### 8.6 Courir

Taux d'échange : 0,15 point par seconde gagnée à l'abri, 0,48 en terrain normal, 2,4 en zone exposée (palier 1 ; × 1,2 et × 1,35 ensuite). Avec un départ à 100 de chaleur et 5:50 à 6:50 de son temps, une seconde de son temps « vaut » environ 0,26 point de chaleur (100 / 380). D'où la règle, lisible par le code visuel « vent visible = froid qui mord » : **courir à l'abri ou quand son temps presse ; marcher dans le vent et sur le pont**. À l'abri, courir coûte 0,15 point par seconde gagnée, moins que ce que vaut une seconde de son temps ; en terrain normal (0,48), courir ne vaut le coup que si son temps devient la réserve critique ; dans le vent (2,4) et sur le pont (fissures), c'est un mauvais pari. Courir partout, vent et pont compris, est le comportement de l'imprudent, qui perd toutes ses parties dans le modèle. **Ce que fait le prudent du modèle** (§12.2) : il court sur un tronçon dès que sa chaleur divisée par son temps dépasse le taux d'échange de la course sur ce terrain, soit 0,15 à l'abri au palier 1. Il court donc dans le vallon en début de partie et dans les parties abritées des rochers ; il ne court jamais en terrain normal, dans le vent ni sur le pont (environ 10 % de sa distance, à l'abri seulement, dans environ 7 parties sur 10 : §12.4).

### 8.7 Ce que prouvent ces calculs

Aucune option n'est toujours meilleure : chaque taux d'échange (0,22 à 0,46 point par seconde) est du même ordre que la valeur relative d'une seconde (environ 0,26), et l'état du joueur au moment du choix (chaleur, son temps, chutes, distance du randonneur) fait basculer la décision. Chez le prudent du modèle, l'option minoritaire de chaque décision est choisie dans **15 % des parties au moins** (thermos pour lui). Ce partage dépend des valeurs : une variation de 5 % des pertes de chaleur ou de son temps de départ peut rendre une option rare (§12.5). C'est une propriété à surveiller en T-046, pas une garantie.

---

## 9. Textes exacts à l'écran (effort S)

Tous les textes sont dans `b1_textes.csv` (colonne `texte`), avec leur écran, leur condition et, pour la prochaine action, leur priorité. Les nombres viennent des CSV par des emplacements : `{temps}` (M:SS, arrondi au-dessus), `{chaleur}` (entier), `{thermos_randonneur}` (M:SS), `{thermos_chaleur}`, `{minute}` (M:SS, arrondi au-dessous), `{etape}`, `{graine}`, `{issue}`. Leçon de P2 : **le jeu montre lui-même l'objectif et la prochaine action** ; rien n'est expliqué hors du jeu.

### 9.1 Écran d'accueil (la règle en 3 phrases)

> **DERNIÈRE POSITION CONNUE**
> Un randonneur est perdu dans la tempête. Retrouvez-le et ramenez-le au refuge avant que son temps ou votre chaleur ne tombe à zéro. Suivez ses traces et ses affaires orange, et appelez-le quand vous approchez.
> Ce prototype n'a pas de son : c'est voulu.
> ZQSD ou flèches : marcher · Souris : regarder · Maj : courir · E : agir · Espace : appeler · X : arrêter la partie
> **[ Cliquer pour commencer ]**

Pause (souris libérée ou page masquée) : « Partie en pause. » · « Cliquer pour reprendre » · « X : arrêter la partie et répondre au formulaire ».

### 9.2 Objectif permanent et compteurs

- Objectif : « Retrouvez le randonneur. », puis, après le thermos, « Ramenez-le au refuge. ».
- « Il tiendra encore {temps} » ; jauge « Votre chaleur » ; rappel « X : arrêter ».

### 9.3 Prochaine action (une phrase ; la première condition vraie, priorité 1 en premier)

| Priorité | Condition | Texte |
|---|---|---|
| 1 | dégagement en cours | Vous le dégagez… |
| 2 | dégagé, thermos non choisi, à 4 m de lui ou moins | Le thermos : 1 pour lui (+{thermos_randonneur}), 2 pour vous (+{thermos_chaleur} de chaleur). |
| 3 | dégagé, thermos non choisi, plus loin | Revenez près de lui : le thermos, puis le retour. |
| 4 | à 2,5 m de lui, pas dégagé | E : dégagez-le. |
| 5 | réponse active (4 s) | Il a répondu ! Allez vers sa lumière. |
| 6 | appel sans réponse (3 s) | Pas de réponse : il est trop loin. |
| 7 | étape 4, pas trouvé | Son bonnet montre où il est allé. Avancez dans cette direction, puis appelez-le (Espace). |
| 8 | pont effondré, près de P ou de Q | Le pont s'est effondré : passez par le fond du ravin, ou par les rochers. |
| 9 | aller, près de P, pont intact | Le pont de neige est fissuré : traversez en marchant, ou contournez par les rochers. |
| 10 | près de W | Ce n'est pas sa trace : revenez à la fourche. |
| 11 | aller, près de K | Les traces se séparent : cherchez un indice orange. |
| 12 | étape 2 ou plus, sans lui, près du refuge | Il est toujours là-haut. Repartez vers le fanion. |
| 13 | étapes 2 et 3 | Suivez ses traces et ses affaires orange. |
| 14 | étape 1 | Rejoignez le fanion : par la crête (courte, ventée) ou par le vallon (abrité, plus long). |
| 15 | retour, près de L | Repassez le ravin : par le pont fissuré (court) ou par les rochers (plus long, sans risque). |
| 16 | retour, dans la combe | Revenez vers son bonnet : le ravin est juste après. |
| 17 | retour, près de F | Vers le refuge : par la crête (courte, ventée) ou par le vallon (abrité, plus long). |
| 18 | retour, autres cas | Suivez la lumière du refuge. |

« Près de » = `evenement_rayon_decision` (8 m) pour un point de décision, `evenement_rayon_indice` (6 m) pour W.

### 9.4 Invites contextuelles (`invite_duree`, 3 s, sur événement)

Son sac. Ses traces partent vers le nord. · Son gant : c'est sa trace. · Son bâton. · Sa gourde. Ses traces vont vers le pont. · La trace finit sous un rocher : ce n'est pas lui. · Son bonnet. Ici, ses traces disparaissent sous la neige. · Le vent vous glace. (première zone exposée seulement) · Le pont cède ! Vous tombez au fond du ravin. · Le pont cède sous vous deux ! · Remontez par le couloir. · Ohé ! · Il est là ! · La lumière du refuge, en contrebas. · Il ne peut pas courir : vous avancez à son pas. · Trop raide par là.

### 9.5 Arrêt volontaire

« Arrêter la partie et répondre au formulaire ? » · « O : oui » · « N : non, reprendre » (simulation en pause pendant la question).

### 9.6 Fin de partie (titre, raison, résumé, puis le formulaire)

| Issue | Titre | Raison |
|---|---|---|
| victoire | Vous l'avez ramené vivant. | Il lui restait {temps}, et à vous {chaleur} de chaleur. |
| son temps à zéro avant la découverte | Vous êtes arrivé trop tard. | Son temps est tombé à zéro avant que vous le trouviez. |
| son temps à zéro au retour | Vous êtes arrivé trop tard. | Son temps est tombé à zéro pendant le retour. |
| votre chaleur à zéro | Trop froid pour continuer : l'équipe vient vous chercher. | Votre chaleur est tombée à zéro. |
| arrêt volontaire | Partie arrêtée. | (aucune) |

Résumé, toujours : « Minute : {minute} · Étape {etape}/6 ».

---

## 10. HUD minimal et lisibilité (effort S pour le HUD, L pour le rendu)

### 10.1 Disposition (lisible en 1280×720, résolution de référence des captures de T-047)

| Zone | Contenu |
|---|---|
| Haut centre | Objectif (une ligne), puis « Il tiendra encore M:SS » (plus grand, blanc ; orange pâle sous `alerte_randonneur`) |
| Bas gauche | Jauge « Votre chaleur » : barre et nombre ; orange qui pulse sous `alerte_chaleur` |
| Bas centre, au-dessus du bord | Prochaine action (une phrase) ; au-dessus, les invites |
| Centre | Losange du repère et distance (fanion à l'aller jusqu'à F, refuge au retour ; flèche sur le bord quand la cible est hors écran) ; flèche de réponse à l'appel (4 s) |
| Haut droite | « X : arrêter » (petit) |

Aucun autre élément : pas de carte, pas de minuterie de partie, pas d'étape affichée pendant le jeu. Texte blanc cassé avec ombre sur fond noir translucide, comme le guidage d'ESTRAN (`P2_CORRECTIONS.md` C1). Ces alertes de jauge ne comptent pas comme événements (§7.1).

### 10.2 Guidage : une fonction pure

Comme `guidance()` d'ESTRAN : une fonction pure `guidance(state, data)` renvoie `{objective, counter, action, marker, arrow, invite}` à partir de l'état et des CSV ; le HUD ne fait que l'afficher. Elle ne reçoit jamais la position du randonneur pour le repère (seulement pour la flèche de réponse, pendant 4 s après une réponse).

### 10.3 Ce que le rendu doit rendre lisible sans texte (T-047, lisibilité seulement)

Orange saturé pour tout ce qui est à lui (sac, gant, bâton, gourde, bonnet, sa veste) ; traces plus sombres que la neige ; neige qui file à l'horizontale dans les zones exposées ; fissures du pont en trois niveaux (marche, course, à deux) ; frontale qui clignote quand il répond ; lumière chaude du refuge visible de loin au retour ; brouillard réglé sur la visibilité du palier. Le randonneur est rendu à moitié enseveli : peu visible au-delà de 5 m sauf sa frontale quand il répond.

- **Chaque rafale est lisible sans son** : voile blanc sur l'écran, neige qui file à l'horizontale, et jauge de chaleur qui baisse visiblement plus vite pendant les 3 s de la rafale (hors abri). Le temps mort de la combe repose sur elles.
- **Jalons du retour** (J1 à J8) : piquets fins à bande **jaune chaud** (la couleur de la lumière du refuge), **jamais orange**, tous du même aspect ; absents à l'aller, ils apparaissent au choix du thermos. Ils ne s'allument pas, ne clignotent pas et ne montrent aucune direction.

---

## 11. Formulaire de fin et ligne de résultat (effort M)

Repris **mot pour mot** du critère de lecture B1 v1.2 (`CONCEPT_B_WEB.md` §7.1, gelé par `production/validations/T-044.md`). Textes dans `b1_textes.csv`, lignes `form_*` marquées « GELÉ ».

### 11.1 Quand il s'affiche

- Le **même formulaire** après une victoire, une défaite et un arrêt volontaire (touche X confirmée).
- À la **réouverture** de la page si elle a été fermée pendant une partie (§11.5).
- La simulation est en pause ; aucune touche tapée dans le formulaire n'atteint le jeu (comme `p2.js`).

### 11.2 Ce que le jeu remplit

« Issue : {issue} · Minute : {minute} · Étape {etape}/6 · Graine {graine} » :
- **Issue** : `gagnée` / `perdue` / `arrêtée`.
- **Minute** : temps de jeu de la partie compté par la simulation : nombre de pas divisé par la fréquence de la simulation, qui est l'arrondi de 1/`sim_pas` (30 Hz) ; écran d'accueil, pause, formulaire et page masquée exclus, au format `M:SS` (secondes arrondies au-dessous), y compris pour un arrêt volontaire.
- **Étape** la plus loin atteinte, `n/6` : 1 au départ ; 2 au fanion F ; 3 au pont P ; 4 au bonnet L ou dans la combe ; 5 quand le randonneur est à 5 m ou moins ; 6 au choix du thermos.
- **Graine** de la partie.
- Pour la séance : le nombre de parties et le temps cumulé : **somme des minutes affichées (M:SS)**, pour que la ligne se vérifie à la main.

### 11.3 Ce que le joueur répond (aucune réponse présélectionnée)

- **Pourquoi la partie s'est-elle arrêtée ?** `fini` · `ennuyé` · `trop dur` · `pas compris` · `bug ou technique` · `autre`, plus « En une phrase, si vous voulez : » (facultatif). Sous les raisons, en petit : « fini signifie que la partie s'est terminée d'elle-même (gagnée ou perdue). » (définition du §7.1 ; voir §18 point 6).
- **Q1. Avez-vous compris quoi faire, sans aide ?** `oui` · `en partie` · `non`
- **Q2. Vous êtes-vous senti pressé par le temps ou le froid ?** `oui` · `un peu` · `non`
- **Q3. Envie de jouer une autre mission ?** `oui` · `peut-être` · `non`

Boutons radio sans valeur par défaut. La raison `fini` reste choisissable même après un arrêt volontaire (la table de lecture traite ce cas). Les commentaires du §7.1 sur ce que mesurent Q1, Q2 et Q3 ne s'affichent pas. Tant que les quatre réponses ne sont pas données : « La ligne à recopier apparaîtra quand les quatre réponses seront données. ».

### 11.4 La ligne (format gelé)

Elle n'apparaît qu'une fois les quatre réponses données, sous « Ligne à recopier : », se met à jour à chaque fin de partie, et le joueur recopie la dernière version affichée :

`B1 v1.2 · P1 : <issue> · <minute> · étape <n>/6 · <raison> · <Q1> / <Q2> / <Q3> · graine <g> · séance : <k> partie(s), <temps cumulé>`

- `<k> partie(s)` s'écrit « 1 partie » ou « k parties » ; le temps cumulé au format `M:SS`.
- Si la séance compte au moins deux parties, il s'y ajoute : ` · dernière : <issue> · <minute> · étape <n>/6 · <raison> · <Q1> / <Q2> / <Q3> · graine <g>`.
- La phrase libre de chaque partie suit, entre guillemets : ` « <phrase de P1> »` puis ` « <phrase de la dernière> »`. Avec une seule partie, la phrase n'apparaît que si elle n'est pas vide. **Dès que la séance compte deux parties, les deux emplacements sont toujours écrits**, P1 d'abord, avec `« »` si la phrase est vide (on sait ainsi de quelle partie vient chaque phrase). Les retours à la ligne d'une phrase deviennent des espaces.
- Dans `b1_textes.csv`, les morceaux `form_ligne_derniere` et `form_ligne_phrase` sont rangés sans l'espace de tête (le lecteur CSV retire les espaces de bord) : le jeu les ajoute **après une espace**. Un test compare la ligne produite au format ci-dessus, caractère par caractère.
- Exemple (celui du critère) : `B1 v1.2 · P1 : perdue · 4:31 · étape 6/6 · fini · oui / un peu / oui · graine 48213 · séance : 1 partie, 4:31`.
- Boutons : « Copier la ligne » (presse-papiers, avec repli sur une zone de texte sélectionnée, comme `copyText` de `p2.js` : « Copié. Collez-la dans la conversation. » ou « Copie bloquée : la ligne est sélectionnée, faites Ctrl+C. ») et « Rejouer » (nouvelle graine, même séance).
- **Aucun envoi réseau.** Aucune boîte de dialogue du navigateur.

### 11.5 Séance et page fermée sans formulaire (stockage local)

- La **séance** va de l'ouverture de la page à sa fermeture, plus le formulaire affiché à la réouverture.
- Pendant une partie, le jeu écrit toutes les `memo_periode` (1 s de partie) et à chaque mise en pause, dans `localStorage` (clé `dpc-b1-v1.2`, sous `try/catch`) : la séance en cours (parties terminées avec leurs réponses) et la partie en cours (issue, minute, étape, graine). **Ce n'est pas une sauvegarde de partie** : ni position, ni compteurs, ni choix ; on ne peut pas reprendre.
- À la réouverture, s'il reste une partie en cours non close : le jeu affiche d'abord « La partie précédente s'est arrêtée quand la page a été fermée. Répondez au formulaire, puis vous pourrez rejouer. » et le formulaire de cette partie, issue `arrêtée`, avec la minute et l'étape enregistrées ; elle est ajoutée à la séance enregistrée, dont la ligne est affichée. Ensuite, « Rejouer » ouvre une **nouvelle séance**.
- Le formulaire répondu, la partie en cours est effacée du stockage. Si le stockage est bloqué, le jeu fonctionne sans cette reprise (cas limite 4).

---

## 12. Automates de test (effort M)

> **Les automates mesurent la difficulté et le rythme, pas l'amusement.** Ils vérifient qu'on ne gagne pas sans lire les indices ni en fonçant, qu'un joueur attentif gagne, qu'une partie dure le temps voulu et qu'il ne se passe jamais plus de 20 s sans rien. Seul l'essai du propriétaire dit si 5 minutes sont amusantes.

Limites fixées par la Boss (`PLAN_B1.md` R4) : **trois profils, aucun autre** ; **pas de calibrage au-delà des seuils** ; le temps mort est un garde-fou de l'attente morte, pas une preuve de plaisir. Les automates lisent l'état de la simulation et rendent une entrée par pas, comme `src/sim/bot.js` ; ils connaissent la carte (comme le joueur qui voit le repère et le terrain), jamais la position du randonneur avant une réponse ou avant de le voir.

**Les automates suivent les mêmes lignes que le modèle de contrôle** (validation T-045, K4) : ils vont **de lieu en lieu le long des tronçons** de `b1_troncons.csv` et visent le lieu suivant dès qu'ils sont à `capture_rayon` (2 m, `b1_automates.csv`) du lieu courant, sans couper les virages au-delà ; dans la combe, ils vont en ligne droite vers les points du §12.2 et du §12.3. Ainsi la distance parcourue par T-046 se compare à celle du modèle (§12.4).

### 12.1 Seuils (`b1_automates.csv`), sur les graines 1 à 20 puis 21 à 40, et robustesse sur 1001 à 2000

| Mesure | Prudent | Imprudent | Passif |
|---|---|---|---|
| Victoires sur 20 (chaque lot) | **au moins 18** | **au plus 2** | **au plus 2** |
| Durée de chaque partie | 4:00 à 6:00 | au moins 3:00 | au moins 3:00 |
| Temps mort (plus long intervalle sans événement, §7.1) | **au plus 20 s** | **au plus 20 s** | mesuré, sans seuil |
| Temps mort du retour, hors rafales et paliers, du choix du thermos à la fin de partie (`temps_mort_retour_max`) | **au plus 20 s** | **au plus 20 s** | mesuré, sans seuil |
| Parties où un plancher a servi | 0 | 0 | 0 |
| Robustesse : victoires sur les graines 1001 à 2000 (`graine_robustesse_debut`, `_fin`) | au moins 930 (`robustesse_victoires_min`) | au plus 50 (`robustesse_victoires_max`) | au plus 50 |

La robustesse sur 1 000 graines vaut pour la version de base et pour chaque paire de correction du §12.5 : sans elle, une valeur pourrait passer sur 40 graines par chance.

**Portée des seuils** (`production/validations/T-046.md`, R2) : les seuils de durée (4:00 à 6:00 pour le prudent ; au moins 3:00 pour les trois) s'appliquent à **chaque partie des lots de 20** (graines 1 à 20 et 21 à 40), comme le temps mort et le plancher. La **robustesse ne compte que les victoires** : sur les graines 1001 à 2000, la durée des parties est une information, sans seuil (T-046 : 4:01 pour la partie la plus courte du prudent).

Le rapport de T-046 donne, pour chaque profil et chaque lot : victoires sur 20, durée minimale, moyenne et maximale, plus long temps mort, plus long temps mort hors rafales et paliers (sur toute la partie et au retour), causes des défaites, usages du plancher, **distance moyenne parcourue, à comparer à celle du modèle (§12.4)**, et pour le prudent la répartition de ses cinq choix. Il donne aussi la robustesse de la base sur 1001 à 2000 et les deux paires de correction du §12.5. Un écart est signalé, jamais masqué ; si le passif gagne plus de 10 %, la tâche revient au designer (fiche T-046), pas au réglage des seuils.

### 12.2 Prudent (profil de référence)

- **Allure** : règle « courir à l'abri ou quand son temps presse ; marcher dans le vent et sur le pont » (§8.6). Il court sur un tronçon dès que chaleur / son temps (en points par seconde) dépasse le taux d'échange de la course sur ce terrain (0,15 à l'abri au palier 1) ; jamais sur le pont ; jamais à deux. **Il court selon le terrain sous ses pieds** : la décision est prise en abordant chaque tronçon, avec l'exposition de ce tronçon, puis revérifiée à chaque pas avec l'exposition du point où il se trouve (§2.2) ; il ne court que si les deux le permettent. Il ne court donc pas dans le bout du couloir d'un tronçon exposé, ou du pont, qu'il vient de quitter. Dans la combe (recherche, puis approche du randonneur), il marche. Dans le modèle, il court donc dans le vallon en début de partie et dans les parties abritées des rochers, jamais en terrain normal ni dans le vent.
- **Indices** : suit la bonne trace (gant).
- **Recherche** : avance de `appel_premier` (12 m) dans la direction du bonnet, appelle ; sans réponse, avance de `appel_pas` (10 m) et rappelle ; sur réponse, va droit sur lui.
- **Cinq décisions (étape 1, étape 3, thermos, ravin au retour, fanion au retour)** : à chaque décision, il énumère toutes les combinaisons des décisions restantes (32 au plus) et prévoit, avec les coûts des CSV, sa chaleur et son temps à l'arrivée (chutes comptées selon leur probabilité ; recherche prévue de `plan_recherche`, 30 m et un appel ; distance du randonneur au bonnet prévue à `plan_vers_bonnet`, 38 m, tant qu'il n'est pas trouvé). Il **écarte** tout plan dont la prévision, si le prochain pont cède, laisse une réserve à 0 ou moins (`marge_chute_min`). Il choisit le plan qui maximise **la plus petite des deux marges** : chaleur à l'arrivée sur 100, son temps à l'arrivée sur son temps de départ ; à égalité, le plus court. Il joue donc selon son état, pas en choisissant toujours la sécurité (concept §3.4).

### 12.3 Imprudent et passif

- **Imprudent** (fonce, prend tous les risques, ignore sa propre chaleur) : court partout où il est seul ; crête ; bonne trace ; traverse le pont en courant ; appelle dès le bonnet puis tous les `appel_pas` (8 m) en courant dans la direction du bonnet jusqu'à la réponse ; va droit sur lui ; donne le thermos au randonneur ; au retour, pont (fond du ravin s'il est effondré) puis crête.
- **Passif ou aveugle** (ignore les indices, n'appelle jamais) : marche ; suit le repère jusqu'au fanion par le plus court (crête) ; à la fourche, prend toujours la trace de gauche (ouest) sans regarder le gant, revient s'il tombe sur le rocher ; traverse le pont en marchant ; dans la combe, balaie sans appeler ni regarder le bonnet : lignes est-ouest à 12, 24, 36 et 48 m au nord de L (`balayage_ligne_1` à `_4`), de x(L) − 50 à x(L) + 50 (`balayage_demi_largeur`), **limitées à la partie marchable de la combe** (disque de rayon `combe_rayon` autour de L, dans la carte) : avec les valeurs actuelles, ± 50 m autour de x(L) pour les lignes à 12 et 24 m, ± 48 m pour celle à 36 m et ± 36 m pour celle à 48 m ; puis en sens inverse, et ainsi de suite ; s'il le voit (5 m), le dégage, donne le thermos au randonneur et rentre par le plus court (pont, crête).

### 12.4 Prévision du modèle de contrôle du designer

Modèle simplifié (chemins droits entre les lieux, pas de 0,1 s, mêmes règles et mêmes valeurs que les CSV, générateur aléatoire différent de celui du jeu) écrit pour choisir les valeurs ; **il ne remplace pas la mesure de T-046**. Il est versé dans `docs/design/outils/b1/` : il lit ses valeurs et sa géométrie dans les CSV, n'écrit rien, et son `README.md` donne les commandes qui reproduisent ce tableau, le §7.2 et le §12.5 (validation T-045, K3).

Commandes : `python3 docs/design/outils/b1/b1.py automates --graines 1-20` (puis `21-40` et `1001-2000`). Durées : la plus courte, la moyenne et la plus longue. Temps mort : tous événements ; puis hors rafales et paliers, sur toute la partie et au retour.

| Profil | Graines 1-20 | Graines 21-40 | Graines 1001-2000 | Durées (1001-2000) | Temps mort (les trois lots) | Distance moyenne (1001-2000) | Plancher |
|---|---|---|---|---|---|---|---|
| Prudent | 20/20 | 20/20 | 1000/1000 | 4:09, 4:43, 5:27 (lots de 20 : 4:16 à 5:26) | 16,0 s ; hors rafales 18,9 s ; **au retour 18,9 s** | 471 m (dont 9 % en courant, à l'abri seulement) | 0 |
| Imprudent | 0/20 | 0/20 | 0/1000 | 3:26, 3:36, 3:47 ; meurt toujours de froid, sur la crête du retour, la descente ou au fanion | 16,0 s ; hors rafales 18,6 s ; **au retour 18,6 s** | 393 m (dont 53 % en courant) | 0 |
| Passif | 0/20 | 1/20 | 22/1000 | 4:08, 5:39, 6:47 ; le trouve dans 81 % des parties, mais trop tard pour rentrer | 16,1 s ; au retour 18,6 s (balayage de la combe sans seuil) | 626 m | 0 |

Choix du prudent sur 1001-2000 : étape 1, crête 667 et vallon 333 ; étape 3, pont 616 et rochers 384 ; thermos, pour lui 159 et pour vous 841 ; au bonnet, pont 772 et rochers 228 ; au fanion, crête 635 et vallon 365. Il court dans 717 parties sur 1 000 (à l'abri seulement, §8.6). Il ne perd aucune partie sur ces graines.

**Écart avec la v1.0** : le modèle v1.0 visait chaque lieu exactement et ne gagnait qu'en atteignant la porte du refuge. Le modèle versé applique la règle des automates (K4 : `capture_rayon` de 2 m) et le rayon d'arrivée de la spécification (`refuge_rayon_arrivee`, 6 m). Les trajets raccourcissent d'environ 20 m chez le prudent : il gagne 1000/1000 au lieu de 99 %, le passif gagne 2 % au lieu de 1 %, et la partie la plus courte du prudent passe de 4:18 à 4:09. Avec les deux rayons ramenés à zéro, le modèle versé redonne exactement les chiffres v1.0 (991, 0 et 7 victoires sur 1 000 ; durées identiques). Les repères de temps du §1, de l'« En bref » et du §6.7, et les fréquences de choix du §8, restent ceux de la v1.0 : l'écart est de quelques secondes et de quelques points.

**Marge du prudent sur sa durée minimale** : 9 s (4:09 pour un seuil de 4:00). Si la simulation de T-046 coupe davantage les trajets (couloirs de 10 m), c'est le premier seuil à surveiller.

### 12.5 Procédure de correction du §7.5 et recalage (à savoir avant T-046)

Texte qui fait foi : `production/validations/T-045.md`, section « Procédure de correction du §7.5 », reporté ici. Application de la clause C10 c du critère, fixée avant l'essai. **Ce n'est pas une v1.3** : les cibles, les seuils, la table de lecture et la formule « la valeur la plus proche qui les respecte » ne changent pas ; avec deux valeurs, cette formule demande un ordre, fixé ici. `CONCEPT_B_WEB.md` n'est pas modifié.

- **Leviers** : `randonneur_temps_mult` (T) et `chaleur_perte_mult` (C), dans `b1_regles.csv`. **Cibles** : difficulté T = 1,25 et C = 0,75 ; tension T = 0,75 et C = 1,25. Aucune autre valeur ne bouge.
- **« La paire tient »** si, dans la simulation de T-046, deux conditions sont remplies :
  - les trois automates respectent tous les seuils de `b1_automates.csv` (victoires, durées, temps mort, temps mort du retour hors rafales, plancher 0) sur les graines 1 à 20 et 21 à 40 ;
  - le contrôle de robustesse passe sur les graines 1001 à 2000 (`graine_robustesse_debut`, `graine_robustesse_fin`) : au moins 930 victoires sur 1 000 pour le prudent (`robustesse_victoires_min`), au plus 50 pour l'imprudent comme pour le passif (`robustesse_victoires_max`).
1. Essayer la paire cible. Si elle tient, elle est retenue.
2. Sinon, **ramener C vers 1,00 par pas de 0,01** (`correction_pas`), en gardant T à sa cible. La première paire qui tient est retenue.
3. Si C atteint 1,00 sans que la paire tienne, **ramener ensuite T vers 1,00** par pas de 0,01, avec C = 1,00. La première paire qui tient est retenue.
4. La version de base (T = C = 1,00) doit elle-même tenir, robustesse comprise : c'est ce qui garantit que la procédure aboutit. Sinon, c'est un écart de T-046, renvoyé au designer (fiche T-046).

**Pourquoi la chaleur cède d'abord** : les deux profils perdants meurent de froid. Le levier chaleur décide donc seul s'ils survivent ; le levier temps ne sauve aucun des deux, et il tient + 25 % sans faire tomber de seuil. Céder d'abord sur la chaleur garde la plus grande part de la correction, et la moitié « temps » est celle dont un débutant a besoin.

**Paires obtenues par le modèle versé** (`python3 docs/design/outils/b1/b1.py correction`, procédure complète) :

| | Paire retenue | Trace de la procédure |
|---|---|---|
| Base | T 1,00 / C 1,00 : **tient** | robustesse 1000 / 0 / 22 sur 1 000 (prudent / imprudent / passif) |
| Difficulté | **T 1,25 / C 0,97** | cible T 1,25 / C 0,75 : l'imprudent gagne 14 parties sur 20 ; de C 0,76 à C 0,91, l'imprudent gagne encore 4 à 14 parties sur 20 ; de C 0,92 à C 0,96, la robustesse tombe (l'imprudent gagne 128 à 51 parties sur 1 000) ; C 0,97 tient (robustesse 1000 / 24 / 28) |
| Tension | **T 0,76 / C 1,00** | cible T 0,75 / C 1,25 : le prudent ne gagne que 2 parties sur 20 ; de C 1,24 à C 1,00 avec T 0,75, il en gagne 0 à 17 sur 20 ; T 0,76 / C 1,00 tient (robustesse 953 / 0 / 22) |

Valeurs attendues de la validation (calculées avec le modèle v1.0, sans les rayons de capture et d'arrivée) : difficulté environ T 1,25 / C 0,94, tension environ T 0,94 / C 1,00. Le modèle versé applique ces deux rayons (§12.4) : le prudent y a plus de marge, d'où une correction « tension » beaucoup plus forte (T 0,76 au lieu de 0,94) et une correction « difficulté » un peu plus faible sur la chaleur (C 0,97 au lieu de 0,94). La correction « tension » garde donc presque tout son − 25 % de temps ; aucune ne réduit les pertes de chaleur de plus de 3 %.

**Ensuite** : T-046 calcule les deux paires dans sa simulation, avec la même procédure, et les écrit dans sa remise avec la robustesse de la base ; la Boss les consigne dans la validation de T-046, **avant l'essai**. La version jouée à l'essai garde T = C = 1,00. Un écart de plus de 0,05 entre une paire de T-046 et la paire du modèle versé ci-dessus est signalé ; c'est une information, pas un refus en soi.

**Recalage si T-046 fait tomber un seuil de la version de base** : la tâche revient au designer (fiche T-046), qui ajuste d'abord `randonneur_temps_min` et `randonneur_temps_max` (prudent), puis `mult_course` (imprudent), puis `randonneur_visible` (passif). Toute valeur changée apparaît, avant et après, dans la remise.

---

## 13. Cas limites (au moins 8 ; ici 18)

| # | Situation | Comportement attendu |
|---|---|---|
| 1 | Page masquée (onglet changé, fenêtre réduite) | Simulation en pause (`visibilitychange`), comme ESTRAN ; la minute n'avance pas ; écran de pause au retour |
| 2 | Souris libérée (Échap, autre fenêtre) | Pause ; « Cliquer pour reprendre » ; X disponible |
| 3 | Page fermée pendant une partie | Partie en cours gardée dans le stockage local ; formulaire affiché à la réouverture, issue `arrêtée` (§11.5) |
| 4 | Stockage local bloqué ou vide | Aucun plantage (`try/catch`) ; pas de reprise ; la Coordination applique le cas « formulaire absent » du §7.3 du critère |
| 5 | Page fermée après la fin de partie mais avant les réponses | Le formulaire est rouvert avec l'issue réelle (`gagnée` ou `perdue`), pas `arrêtée` (§18, point 5) |
| 6 | Appel hors de portée | 2 de chaleur perdus ; « Pas de réponse : il est trop loin. » pendant 3 s ; aucune impasse |
| 7 | Appels en rafale | Chacun coûte 2 et immobilise 1,5 s ; avant 3:00 la chaleur ne descend pas sous le plancher |
| 8 | Courir en rond sur une brèche (jeu aberrant) | Plancher jusqu'à 3:00, journalisé ; défaite possible ensuite |
| 9 | Fausse trace | Cul-de-sac au rocher, invite, retour à la fourche ; la décision K compte à chaque arrivée |
| 10 | Pont effondré à l'aller | Au retour : fond du ravin (2 × 24 m) ou rochers ; le pont n'est plus dessiné |
| 11 | Chute avec une chaleur très basse | Perte proportionnelle : jamais mortelle par elle-même |
| 12 | Le joueur ne choisit pas le thermos et s'éloigne | Invite masquée au-delà de 4 m ; « Revenez près de lui : le thermos, puis le retour. » ; il ne suit pas ; les compteurs baissent |
| 13 | Retour au refuge sans lui | Aucune victoire ; « Il est toujours là-haut. Repartez vers le fanion. » |
| 14 | Le joueur pousse contre la limite | Mur souple ; « Trop raide par là. » après 2 s |
| 15 | Son temps et votre chaleur tombent à zéro au même pas | Défaite « froid » (ordre du §6.7) ; arrivée au refuge au même pas qu'une réserve à zéro : défaite |
| 16 | Maj enfoncée pendant le retour | Vitesse du duo inchangée ; invite une fois par appui |
| 17 | Frame lent ou très rapide, qualité de rendu changée | Aucun effet sur la simulation (pas fixe, `createStepper`) ; parité testée |
| 18 | `?seed=` dans l'adresse sans `?test=1` | Ignoré : la graine est toujours tirée au hasard |

---

## 14. Télémétrie à collecter (journal de la simulation)

- **Événements** (`sim.subscribe`, journal déterministe) : `etape` (n), `decision` (id, choix), `indice` (id), `danger` (sous-type, tronçon), `appel` (répondu ou non ; seul `reponse` compte pour le temps mort), `decouverte` (`vu`, `degage`), `thermos` (`lui`/`vous`), `chute` (seul/duo), `meteo` (`palier`, `rafale`), `lumiere`, `repere` (J1 à J8, retour seulement), `plancher`, `fin` (issue, cause).
- **Échantillons** chaque seconde : t, x, y, exposition, chaleur, son temps, palier, étape.
- **Résumé de partie** : graine, issue, cause, minute, étape, les cinq choix, chutes, appels (dont sans réponse), chaleur et son temps à la fin, plus long temps mort, plus long temps mort hors rafales et paliers (sur toute la partie et du choix du thermos à la fin), usage du plancher, distance parcourue (et en courant).
- Rien n'est envoyé : la télémétrie sert aux tests et aux automates (`window.__b1` avec `?test=1`, comme `window.__estran`).

---

## 15. Fichiers de `game/src` à créer ou à toucher (pour le programmeur)

Retrait du code actif d'ESTRAN après relevé du hash `a235d493b92ff8a82790ab11e359a49bae49d137` (fiche T-046, `PLAN_B1.md` R5). Noms proposés ; le programmeur peut les ajuster en le justifiant.

| Fichier | Tâche | Action |
|---|---|---|
| `game/scripts/sync-data.mjs` | T-046 | Toucher : copier les sept `b1_*.csv` (retirer les CSV d'ESTRAN de la liste) |
| `game/scripts/gen-data.mjs` | T-046 | Toucher : embarquer les sept `b1_*.csv` |
| `game/data/b1_*.csv` | T-046 | Créer par `npm run sync-data` (jamais à la main) |
| `game/src/data/load.js` | T-046 | Réécrire : lecture typée des sept tables ; accès qui échoue si une valeur manque |
| `game/src/sim/world.js` | T-046 | Créer : lieux, miroir de la fourche, couloirs, combe, ravin, zone marchable, exposition au point |
| `game/src/sim/weather.js` | T-046 | Créer : paliers, rafales, opacité des traces (fonctions pures du temps et de la graine) |
| `game/src/sim/rescue.js` | T-046 | Créer : randonneur (position, visibilité, appel, dégagement, thermos, suivi), pont et chutes, étapes |
| `game/src/sim/sim.js` | T-046 | Réécrire : pas de simulation, compteurs, plancher, fin de partie, journal, échantillons |
| `game/src/sim/env.js`, `stepper.js`, `rng.js`, `util.js` | T-046 | Garder (`stepper`, `rng`, `util`) ; réécrire `env.js` (vitesses, `hz`, `dt` depuis `b1_regles.csv`) |
| `game/src/sim/planner.js` | T-046 | Créer : prévision des plans pour le prudent (§12.2) |
| `game/src/sim/bot.js` | T-046 | Réécrire : trois profils, aucun autre |
| `game/src/sim/tide.js`, `threat.js`, `island.js`, `reach.js`, `walk.js` | T-046 | Retirer (ESTRAN) |
| `game/tests/unit/b1-*.test.js` | T-046 | Créer : déterminisme, victoire et défaites, plancher, aucune fin avant 3:00, cas limites 6 à 18, textes sans « attendez », pureté de `src/sim/` |
| `game/tests/b1/automates.test.js` | T-046 | Créer : seuils du §12.1 sur les graines 1-20 et 21-40 (temps mort du retour compris), robustesse de la base sur 1001-2000, distance moyenne par profil comparée au modèle, les deux paires de correction du §12.5 (procédure complète), rapport chiffré |
| `game/src/ui/guidance.js` | T-047 | Réécrire : guidage pur du §10.2 |
| `game/src/ui/hud-model.js`, `hud.js` | T-047 | Réécrire : HUD du §10.1 |
| `game/src/ui/input.js` | T-047 | Toucher : E, Espace, 1 et 2, X, O et N ; retirer F, C, R |
| `game/src/ui/form.js` | T-047 | Créer : formulaire, séance, stockage local, ligne, copie (§11) |
| `game/src/ui/p2.js`, `audio-opts.js`, `captions.js`, `perf.js` | T-047 | Retirer ou isoler (pas de son dans B1 ; le rapport de performance peut rester derrière F2) |
| `game/src/render/scene.js`, `quality.js`, `shaders.js` | T-047 | Réécrire : versant, neige, brume, vent visible, objets orange, traces, pont fissuré, lumière du refuge, frontale |
| `game/src/render/laisse.js`, `threat-cues.js` | T-047 | Retirer (ESTRAN) |
| `game/src/audio/` | T-047 | Ne plus importer (B1 sans son) ; le moteur reste dans l'historique Git pour l'après-verdict |
| `game/src/main.js`, `game/src/index.template.html` | T-047 | Réécrire : accueil, pause sur page masquée, arrêt, fin, formulaire, graine tirée hors simulation |
| `game/scripts/build.mjs` | T-047 | Toucher : sortie `dist/derniere-position-b1.html` |
| `game/tests/e2e/b1-*.cjs` | T-047 | Créer : parcours du prudent jusqu'au formulaire, arrêt volontaire et minute, page fermée puis rouverte |

---

## 16. Effort estimé

| Système | Effort | Tâche |
|---|---|---|
| Terrain, couloirs, expositions (simulation) | M | T-046 |
| Compteurs, plancher, fin de partie | S | T-046 |
| Météo (paliers, rafales, traces) | S | T-046 |
| Pont, chutes, fond du ravin | S | T-046 |
| Randonneur, appel, thermos, retour à deux | M | T-046 |
| Automates (trois profils, planificateur) et rapport | M | T-046 |
| Guidage et textes | M | T-047 |
| HUD | S | T-047 |
| Formulaire, séance, stockage local, ligne | M | T-047 |
| Rendu lisible (versant, neige, vent, orange, lumières) | L | T-047 |
| **Total** | T-046 : **L** ; T-047 : **L** | |

---

## 17. Correspondance avec les critères et les exigences

### 17.1 Critères d'acceptation de T-045

| Critère | Où |
|---|---|
| Mission de 5 minutes (4 à 6 minutes sur le profil de référence), chiffrée : terrain, météo qui évolue, indices, victime, ressources, victoire et défaite, fin claire ; boucle du concept ; aucune attente morte | §1, §2, §3, §5, §6 ; durée du prudent 4:18 à 5:39 (§12.4) ; §7 |
| Tout nombre de règle dans un CSV `b1_` avec unité et commentaire ; parité | sept CSV, colonnes `unite` et `commentaire` ; §0.4 ; les longueurs et coûts du texte sont calculés depuis les CSV |
| Textes exacts, courts : accueil en 3 phrases au plus, objectif permanent, prochaine action, invites, échec et réussite avec la raison, écran de fin | §9 et `b1_textes.csv` |
| Clavier et souris seulement ; HUD minimal ; au moins 8 cas limites ; fichiers de `game/src` | §4.2 ; §10 ; §13 (18 cas) ; §15 |
| Automates : prudent ≥ 90 %, imprudent et passif perdent ≥ 90 %, 20 graines au moins, durée 4 à 6 min, temps mort borné ; trois profils seulement ; pas de calibrage ; garde-fou, pas preuve de plaisir ; difficulté et rythme, pas amusement | §12 et `b1_automates.csv` |
| Formulaire : minute remplie par le jeu (y compris arrêt), raison avec les six choix et la phrase libre, trois réponses reliées au critère, ligne en un mot, aucun envoi réseau | §11 |
| Périmètre : une mission, un terrain ; son, visuels soignés, sauvegarde, manette reportés | §0.2 |

### 17.2 Exigences de la Boss

| Exigence (`T-044.md` retour 4, `PLAN_B1.md`) | Où |
|---|---|
| Au moins 3:00 de partie pour les trois automates sur toutes les graines, par les distances | §6.7 (victoire au plus tôt 3:44) ; plancher §3.3 ; seuils §12.1 ; modèle : 3:28 au plus court |
| Temps mort ≤ 20 s chez prudent et imprudent | §7 ; seuil §12.1 ; modèle 16,1 s |
| Aucune impasse ; retour visible quand l'appel reste sans réponse ; randonneur trouvable tant que la partie n'est pas perdue | §6.4 ; texte « Pas de réponse : il est trop loin. » |
| Pont conforme au point 6 (risque visible, probabilités en CSV, coût attendu calculé, chute jamais mortelle, prudent ≥ 90 % chutes comprises, graine au hasard affichée) | §6.3, §8.2, §8.5, §2.3, §12 |
| Simulation en pause quand la page est masquée | §11.1, cas limite 1 |
| Formulaire sans présélection, graine, stockage local rouvert, pas une sauvegarde | §11.3 à §11.5 |
| Raisons, questions, réponses et format de ligne mot pour mot (B1 v1.2) | §11 ; `b1_textes.csv` (« GELÉ ») |
| R4 : trois profils, pas de calibrage, temps mort garde-fou, phrase « difficulté et rythme, pas amusement » | §12 (encadré) |
| R3 : aucune interprétation au propriétaire ; rien ne lui est envoyé avant l'essai | bandeau en tête ; aucun envoi |

---

## 18. Points à trancher

Les neuf points sont **tranchés par la Boss** dans `production/validations/T-045.md` (« Décisions sur les 9 points du §18 »).

1. **Retour long ; corrections du §7.5.** Tranché : `production/validations/T-045.md`. Durée du retour acceptée (ne pas le raccourcir) ; densité exigée et faite : au plus 28 m entre deux événements de terrain au retour, grâce aux jalons (§6.6, §7.2) ; procédure de correction levier par levier, la chaleur cédant d'abord (§12.5). Les risques acceptés avant l'essai (première partie probablement perdue, ennui au retour, écart entre modèle et simulation) sont écrits dans la section « Risques connus » de cette validation.
2. **Rafales et temps mort.** Tranché : `production/validations/T-045.md`. Une rafale compte comme changement de météo et suffit dans la combe ; au retour, le terrain seul tient la règle (§7.2) et chaque rafale est lisible sans son (§10.3).
3. **Thermos sur les touches 1 et 2.** Tranché : `production/validations/T-045.md`. Accepté : choix contextuel affiché à ce moment seulement, lu par `KeyboardEvent.code`.
4. **Plancher avant 3:00.** Tranché : `production/validations/T-045.md`. Accepté comme filet contre les jeux aberrants ; aucun automate ne doit le toucher (seuil 0, journalisé).
5. **Page fermée après la fin mais avant les réponses.** Tranché : `production/validations/T-045.md`. On garde l'issue réelle (`gagnée` ou `perdue`) et la minute de fin (§13, cas 5) ; application du critère, pas une v1.3.
6. **Définition de `fini` affichée sous les raisons.** Tranché : `production/validations/T-045.md`. Acceptée et obligatoire : c'est le texte gelé du §7.1 (§11.3).
7. **Zone jouable de 120 m sur 240 m.** Tranché : `production/validations/T-045.md`. Acceptée : la densité prime sur la surface ; l'horizon peut être plus large au rendu, sans espace marchable en plus.
8. **Course.** Tranché : `production/validations/T-045.md`. Accepté sur le fond, avec la vraie règle : courir à l'abri ou quand son temps presse ; marcher dans le vent et sur le pont. Le prudent du modèle court à l'abri, dans le vallon en début de partie (§8.6, §12.2).
9. **Modèle de contrôle.** Tranché : `production/validations/T-045.md`. Exigé avant T-046 et fait : versé dans `docs/design/outils/b1/` avec son `README.md`, il lit les CSV, n'écrit rien et reproduit §7.2, §12.4 et §12.5.

---

## Journal

- **v1.0 du 2026-11-30** (T-045, `game-designer`) : première version : mission, terrain, compteurs, météo, étapes, textes, HUD, formulaire, automates, cas limites, fichiers ; valeurs choisies avec un modèle de contrôle (2 000 parties par profil plus deux lots de 20 graines, sensibilité à ± 5 %, ± 10 % et ± 25 %).
- **v1.1 du 2026-12-01** (validation de la Boss T-045, corrections K1 à K7) : K1, huit jalons du retour (J1 à J8, `b1_lieux.csv`, tronçons coupés dans `b1_troncons.csv`), au plus 28 m entre deux événements de terrain sur chaque itinéraire complet du retour, nouveau seuil `temps_mort_retour_max` (§2.1, §2.2, §6.6, §7.1, §7.2, §10.3, §12.1, §14) ; K2, procédure de correction du §7.5 et paires du modèle versé, robustesse sur les graines 1001 à 2000 (§12.1, §12.5, §15, §18) ; K3, modèle de contrôle versé dans `docs/design/outils/b1/`, lecteur des CSV, qui font seuls foi (§12.4) ; K4, automates de lieu en lieu avec `capture_rayon` et distance parcourue au rapport (§12) ; K5, issues et « partie(s) » gelées dans `b1_textes.csv`, phrase libre, « Pas de réponse : il est trop loin. », temps cumulé, places de la descente, règle de la course, rafales lisibles (§2.2, §6.4, §8.6, §9.3, §10.3, §11.2, §11.4, §12.2, §13, §17.2) ; K6, décisions de la Boss reportées au §18. Aucune valeur de `b1_regles.csv`, `b1_expositions.csv` ou `b1_meteo.csv` ni aucun texte gelé n'a changé.
- **v1.2 du 2026-12-06** (validation de la Boss T-046, `production/validations/T-046.md` : condition de lancement L1 de T-047, arbitrages R1 et R2) : précisions écrites d'après le code livré, aucune règle nouvelle. §2.2, règle d'exposition livrée : couloir actif le plus proche qui contient le joueur, partout, combe et places comprises ; « normal » hors de tout couloir et au fond du ravin ; descente au retour seulement ; pont sans effet après un effondrement ; abri des rochers (T26 à T28, T39) et passage exposé T27 étendus dans la combe. §11.2, minute = nombre de pas divisé par la fréquence (arrondi de 1/`sim_pas`, 30 Hz), au lieu de « pas × `sim_pas` ». §12.1, seuils de durée sur chaque partie des lots de 20 ; robustesse sur les seules victoires. §12.2, le prudent court selon le terrain sous ses pieds et marche dans la combe. §12.3, balayage du passif limité à la partie marchable de la combe. Aucun CSV ni aucun texte gelé n'a changé.
