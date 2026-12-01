# DERNIÈRE POSITION CONNUE : spécification jouable de l'essai B1

| | |
|---|---|
| **Tâche** | T-045 |
| **Auteur** | `game-designer` |
| **Version** | 1.0 du 2026-11-30 |
| **Statut** | Soumis à la revue du `game-director`, puis à la validation de la Boss |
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
 166 │                    L bonnet ───────── D2e        │
 156 │                    Q                   D2 (vent) │  rive nord
     │  ≈≈≈≈≈≈≈≈ RAVIN ≈≈ PONT ≈≈≈≈≈≈≈≈≈≈≈≈≈≈ rochers   │
 142 │                    P ──── D1 (vent) ── D1e       │  rive sud
     │                  ╱ │                            │
 129 │            H gourde │ M1 (vent, retour)          │
 113 │         B bâton     │                            │
     │      W rocher       │                            │
  92 │    W1 ─┐   G gant   │ M2 (vent, retour)          │
  84 │        └── K fourche┘                           │
  62 │  C2e      F fanion ─── V4 (vent) ── V3           │
  36 │  C2 (vent)                      V2e  V2 (vent)   │
  27 │ C1e                                              │
  14 │  C1 (vent)                  V1e   V1 (vent)      │
   8 │             S0 bifurcation                       │
   0 │             R refuge (lumière chaude)            │
 -10 └─────────────────────────────────────────────────┘
        x = -60                                 x = +60
```

Le schéma montre la bonne trace à l'est (G, B, H) ; si la graine la met à l'ouest, G, B, H, W1 et W sont pris en miroir autour de x = -4 (colonne `miroir` de `b1_lieux.csv`).

### 2.2 Zone jouable

- Le joueur se déplace librement dans la **zone marchable** : l'union des **couloirs** de largeur `largeur_couloir` autour de chaque tronçon de `b1_troncons.csv`, des **places** de rayon `rayon_place` autour de chaque lieu de `b1_lieux.csv`, et de la **combe** (disque de rayon `combe_rayon` centré sur L, limité au sud par `ravin_y_nord`), le tout dans le rectangle `carte_x_min` à `carte_x_max`, `carte_y_min` à `carte_y_max`. Hors de cette zone : pente trop raide, **mur souple** (le joueur glisse le long, comme le mur invisible d'ESTRAN).
- La **descente** (tronçons T29 à T33, de P à F) n'est marchable qu'au retour : à l'aller, c'est une barre rocheuse ; au retour, la neige soufflée la rend praticable. Elle n'existe pas avant le choix du thermos (simplicité : aucun raccourci à l'aller). La colonne `sens` de `b1_troncons.csv` n'a pas d'autre effet : au retour, la piste de l'aller reste marchable (plus longue que la descente).
- Le **ravin** (entre `ravin_y_sud` et `ravin_y_nord`) est infranchissable sauf par le **pont** (P-Q), par les **rochers** du détour (D1-D2), et, après un effondrement du pont, par le **fond du ravin** (§6.3).
- **Exposition** du joueur : celle du tronçon le plus proche (`b1_troncons.csv`, colonne `exposition`) ; la combe et les places sont « normal ». Les effets de chaque exposition sont dans `b1_expositions.csv` (H1, code visuel).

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
- **L'appel** (Espace) : vous êtes immobile `appel_duree` (1,5 s), texte « Ohé ! », coût `cout_appel` (2). S'il est à `appel_portee` (40 m) ou moins, **il répond** : sa frontale clignote dans la brume pendant `reponse_duree` (4 s), visible jusqu'à la portée de l'appel, et une flèche du HUD montre son côté ; texte « Il a répondu ! Allez vers sa lumière. ». Sinon, **retour visible** pendant `pas_de_reponse_duree` (3 s) : « Pas de réponse : il est plus loin. » (exigence de la validation T-044). Pas de recharge : on peut rappeler tout de suite, mais chaque appel coûte de la chaleur.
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
| `indice` | indice atteint (`evenement_rayon_indice`), à l'aller seulement, première fois | F, V3, G, B, H, W, L ; et la lumière du refuge au retour |
| `danger` | entrée dans une zone exposée (à chaque entrée) ; entrée sur le pont ; chute ; début de la descente et de la remontée du couloir | `vent`, `pont`, `chute`, `couloir` |
| `appel` | réponse à l'appel | `reponse` seulement |
| `decouverte` | randonneur vu (5 m) ; dégagé | `vu`, `degage` |
| `meteo` | changement de palier ; début d'une rafale | `palier`, `rafale` |

**Ne comptent pas** : un appel sans réponse, une alerte de jauge, un rappel de texte, une invite, une entrée du joueur.

### 7.2 Comment la règle est tenue

- **Par le terrain**, à l'aller : un événement au plus tous les 31,7 m de marche (15,8 s à 2,0 m/s) sur tous les itinéraires. Calculé depuis `b1_lieux.csv` et `b1_troncons.csv` :

| Itinéraire | Longueur | Plus long trajet sans événement de terrain |
|---|---|---|
| Crête, aller (S0-F) | 59,7 m | 28,4 m, soit 14,2 s à la marche |
| Vallon, aller | 94,5 m | 26,9 m, soit 13,5 s |
| Piste (F-P) | 89,3 m | 22,0 m, soit 11,0 s |
| Fausse trace (K-W-K) | 63,3 m | 31,7 m, soit 15,8 s |
| Pont (P-L) | 24,0 m | 24,0 m, soit 12,0 s |
| Détour (P-L) | 61,7 m | 26,6 m, soit 13,3 s |
| Retour pont (L-P) | 24,0 m | 14,0 m, soit 10,0 s au pas du duo |
| Retour détour (L-P) | 61,7 m | 21,6 m, soit 15,5 s |
| Descente (P-F) | 80,0 m | 32,0 m, soit 22,9 s |
| Retour crête (F-R) | 67,7 m | 30,1 m, soit 21,5 s |
| Retour vallon (F-R) | 102,5 m | 34,9 m, soit 24,9 s |

- **Par la tempête**, au palier 3 (la recherche et tout le retour) : une rafale au plus tous les 16 s (`rafale_ecart_max`, inférieur à `temps_mort_max`). Au retour, le terrain seul laisse jusqu'à 25 s entre deux événements ; ce sont les rafales qui ramènent le temps mort sous 20 s. Je le dis franchement (§18, point 2) : le critère compte un changement de météo comme un événement, et une rafale a un vrai effet (chaleur, visibilité), mais ce n'est pas une décision.
- **Mesure du modèle de contrôle** (2 000 parties de chaque profil) : temps mort de **16,1 s au plus** chez le prudent et de **16,0 s** chez l'imprudent ; **hors rafales**, 28,5 s au plus (médiane de 22,9 s chez le prudent).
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

Taux d'échange : 0,15 point par seconde gagnée à l'abri, 0,48 en terrain normal, 2,4 en zone exposée (palier 1 ; × 1,2 et × 1,35 ensuite). Avec un départ à 100 de chaleur et 5:50 à 6:50 de son temps, une seconde de son temps « vaut » environ 0,26 point de chaleur (100 / 380) : courir est rarement rentable, sauf quand son temps devient la réserve critique et qu'il vous reste de la chaleur (en fin d'aller). Courir sur une brèche ou sur le pont est un mauvais pari lisible (fissures). C'est le comportement de l'imprudent, qui perd 100 % de ses parties.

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
| 6 | appel sans réponse (3 s) | Pas de réponse : il est plus loin. |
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

Orange saturé pour tout ce qui est à lui (sac, gant, bâton, gourde, bonnet, sa veste) ; traces plus sombres que la neige ; neige qui file à l'horizontale dans les zones exposées et voile blanc pendant les rafales ; fissures du pont en trois niveaux (marche, course, à deux) ; frontale qui clignote quand il répond ; lumière chaude du refuge visible de loin au retour ; brouillard réglé sur la visibilité du palier. Le randonneur est rendu à moitié enseveli : peu visible au-delà de 5 m sauf sa frontale quand il répond.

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
- **Minute** : temps de jeu de la partie compté par la simulation (nombre de pas × `sim_pas`), écran d'accueil, pause, formulaire et page masquée exclus, au format `M:SS` (secondes arrondies au-dessous), y compris pour un arrêt volontaire.
- **Étape** la plus loin atteinte, `n/6` : 1 au départ ; 2 au fanion F ; 3 au pont P ; 4 au bonnet L ou dans la combe ; 5 quand le randonneur est à 5 m ou moins ; 6 au choix du thermos.
- **Graine** de la partie.
- Pour la séance : le nombre de parties et le temps cumulé (somme des minutes).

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
- La phrase libre de chaque partie suit, entre guillemets : ` « <phrase de P1> »` puis ` « <phrase de la dernière> »` (seulement si elles ne sont pas vides).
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

### 12.1 Seuils (`b1_automates.csv`), sur les graines 1 à 20 puis 21 à 40

| Mesure | Prudent | Imprudent | Passif |
|---|---|---|---|
| Victoires sur 20 (chaque lot) | **au moins 18** | **au plus 2** | **au plus 2** |
| Durée de chaque partie | 4:00 à 6:00 | au moins 3:00 | au moins 3:00 |
| Temps mort (plus long intervalle sans événement, §7.1) | **au plus 20 s** | **au plus 20 s** | mesuré, sans seuil |
| Parties où un plancher a servi | 0 | 0 | 0 |

Le rapport de T-046 donne, pour chaque profil et chaque lot : victoires sur 20, durée minimale, moyenne et maximale, plus long temps mort (et hors rafales), causes des défaites, usages du plancher, et pour le prudent la répartition de ses cinq choix. Un écart est signalé, jamais masqué ; si le passif gagne plus de 10 %, la tâche revient au designer (fiche T-046), pas au réglage des seuils.

### 12.2 Prudent (profil de référence)

- **Allure** : marche ; court sur un tronçon seulement si chaleur / son temps (en points par seconde) dépasse le taux d'échange de la course sur ce terrain (§8.6) ; jamais sur le pont ; jamais à deux.
- **Indices** : suit la bonne trace (gant).
- **Recherche** : avance de `appel_premier` (12 m) dans la direction du bonnet, appelle ; sans réponse, avance de `appel_pas` (10 m) et rappelle ; sur réponse, va droit sur lui.
- **Cinq décisions (étape 1, étape 3, thermos, ravin au retour, fanion au retour)** : à chaque décision, il énumère toutes les combinaisons des décisions restantes (32 au plus) et prévoit, avec les coûts des CSV, sa chaleur et son temps à l'arrivée (chutes comptées selon leur probabilité ; recherche prévue de `plan_recherche`, 30 m et un appel ; distance du randonneur au bonnet prévue à `plan_vers_bonnet`, 38 m, tant qu'il n'est pas trouvé). Il **écarte** tout plan dont la prévision, si le prochain pont cède, laisse une réserve à 0 ou moins (`marge_chute_min`). Il choisit le plan qui maximise **la plus petite des deux marges** : chaleur à l'arrivée sur 100, son temps à l'arrivée sur son temps de départ ; à égalité, le plus court. Il joue donc selon son état, pas en choisissant toujours la sécurité (concept §3.4).

### 12.3 Imprudent et passif

- **Imprudent** (fonce, prend tous les risques, ignore sa propre chaleur) : court partout où il est seul ; crête ; bonne trace ; traverse le pont en courant ; appelle dès le bonnet puis tous les `appel_pas` (8 m) en courant dans la direction du bonnet jusqu'à la réponse ; va droit sur lui ; donne le thermos au randonneur ; au retour, pont (fond du ravin s'il est effondré) puis crête.
- **Passif ou aveugle** (ignore les indices, n'appelle jamais) : marche ; suit le repère jusqu'au fanion par le plus court (crête) ; à la fourche, prend toujours la trace de gauche (ouest) sans regarder le gant, revient s'il tombe sur le rocher ; traverse le pont en marchant ; dans la combe, balaie sans appeler ni regarder le bonnet : lignes est-ouest à 12, 24, 36 et 48 m au nord de L (`balayage_ligne_1` à `_4`), de x(L) − 50 à x(L) + 50 (`balayage_demi_largeur`), puis en sens inverse ; s'il le voit (5 m), le dégage, donne le thermos au randonneur et rentre par le plus court (pont, crête).

### 12.4 Prévision du modèle de contrôle du designer

Modèle simplifié (chemins droits entre les lieux, pas de 0,1 s, mêmes règles et mêmes valeurs que les CSV, générateur aléatoire différent de celui du jeu) écrit pour choisir les valeurs ; **il ne remplace pas la mesure de T-046**.

| Profil | Lot de 20 graines | Second lot de 20 | Deux lots de 1 000 graines | Durées (deux lots) | Temps mort | Plancher |
|---|---|---|---|---|---|---|
| Prudent | 19/20 | 20/20 | 99,1 % et 98,4 % | 4:18 au plus court, 4:55 en moyenne, 5:39 au plus long | 16,1 s (hors rafales 28,5 s) | 0 |
| Imprudent | 0/20 | 0/20 | 0 % et 0 % | 3:28, 3:38, 3:50 ; meurt toujours de froid, sur la descente ou la crête du retour | 16,0 s | 0 |
| Passif | 0/20 | 0/20 | 0,7 % et 0,9 % | 4:09, 5:42, 6:47 ; le trouve dans 82 % des parties, mais trop tard pour rentrer | — | 0 |

Défaites du prudent (moins de 2 %) : 6 à 10 sur 1 000 par le froid, 3 à 6 par le temps, **toutes après une chute au pont** (25 défaites sur 2 000 parties).

### 12.5 Sensibilité (à savoir avant T-046)

Toutes valeurs égales par ailleurs, dans le modèle :

| Variation | Prudent | Imprudent | Passif |
|---|---|---|---|
| Pertes de chaleur − 5 % et son temps + 5 % | 100 % | 1,8 % | 2,4 % |
| Pertes de chaleur + 5 % et son temps − 5 % | 93,4 % | 0 % | 0,3 % |
| Pertes − 10 % et temps + 10 % | 100 % | **14,8 %** | 7,3 % |
| Pertes + 10 % et temps − 10 % | **70,7 %** | 0 % | 0 % |
| Correction « difficulté » du §7.5 telle quelle (pertes − 25 %, temps + 25 %) | 100 % | **70 %** | **38 %** |
| Correction « tension » du §7.5 telle quelle (pertes + 25 %, temps − 25 %) | **10,5 %** | 0 % | 0 % |

Les seuils tiennent donc à **± 5 %**, pas à ± 10 %. Conséquences : (1) si la simulation de T-046 s'écarte du modèle de plus de 5 % environ, un seuil peut tomber ; la tâche revient alors au designer, qui ajuste d'abord `randonneur_temps_min`/`_max` (prudent), puis `mult_course` (imprudent), puis `randonneur_visible` (passif) ; (2) les corrections « difficulté » et « tension » du §7.5 du critère seront limitées à environ ± 5 % par la règle « la valeur la plus proche qui respecte les seuils » (§18, point 1).

---

## 13. Cas limites (au moins 8 ; ici 18)

| # | Situation | Comportement attendu |
|---|---|---|
| 1 | Page masquée (onglet changé, fenêtre réduite) | Simulation en pause (`visibilitychange`), comme ESTRAN ; la minute n'avance pas ; écran de pause au retour |
| 2 | Souris libérée (Échap, autre fenêtre) | Pause ; « Cliquer pour reprendre » ; X disponible |
| 3 | Page fermée pendant une partie | Partie en cours gardée dans le stockage local ; formulaire affiché à la réouverture, issue `arrêtée` (§11.5) |
| 4 | Stockage local bloqué ou vide | Aucun plantage (`try/catch`) ; pas de reprise ; la Coordination applique le cas « formulaire absent » du §7.3 du critère |
| 5 | Page fermée après la fin de partie mais avant les réponses | Le formulaire est rouvert avec l'issue réelle (`gagnée` ou `perdue`), pas `arrêtée` (§18, point 5) |
| 6 | Appel hors de portée | 2 de chaleur perdus ; « Pas de réponse : il est plus loin. » pendant 3 s ; aucune impasse |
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

- **Événements** (`sim.subscribe`, journal déterministe) : `etape` (n), `decision` (id, choix), `indice` (id), `danger` (sous-type, tronçon), `appel` (répondu ou non ; seul `reponse` compte pour le temps mort), `decouverte` (`vu`, `degage`), `thermos` (`lui`/`vous`), `chute` (seul/duo), `meteo` (`palier`, `rafale`), `lumiere`, `plancher`, `fin` (issue, cause).
- **Échantillons** chaque seconde : t, x, y, exposition, chaleur, son temps, palier, étape.
- **Résumé de partie** : graine, issue, cause, minute, étape, les cinq choix, chutes, appels (dont sans réponse), chaleur et son temps à la fin, plus long temps mort (et hors rafales), usage du plancher.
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
| `game/tests/b1/automates.test.js` | T-046 | Créer : seuils du §12.1 sur les graines 1-20 et 21-40, rapport chiffré |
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
| Aucune impasse ; retour visible quand l'appel reste sans réponse ; randonneur trouvable tant que la partie n'est pas perdue | §6.4 ; texte « Pas de réponse : il est plus loin. » |
| Pont conforme au point 6 (risque visible, probabilités en CSV, coût attendu calculé, chute jamais mortelle, prudent ≥ 90 % chutes comprises, graine au hasard affichée) | §6.3, §8.2, §8.5, §2.3, §12 |
| Simulation en pause quand la page est masquée | §11.1, cas limite 1 |
| Formulaire sans présélection, graine, stockage local rouvert, pas une sauvegarde | §11.3 à §11.5 |
| Raisons, questions, réponses et format de ligne mot pour mot (B1 v1.2) | §11 ; `b1_textes.csv` (« GELÉ ») |
| R4 : trois profils, pas de calibrage, temps mort garde-fou, phrase « difficulté et rythme, pas amusement » | §12 (encadré) |
| R3 : aucune interprétation au propriétaire ; rien ne lui est envoyé avant l'essai | bandeau en tête ; aucun envoi |

---

## 18. Points à trancher

1. **Retour long et corrections du §7.5 limitées.** Le retour dure près de 3 minutes au pas du randonneur (§1) : c'est le prix de « aucune fin avant 3:00 » et d'une défaite de l'imprudent après 3:00. Risque : l'ennui sur le retour, qui compte comme ÉCHOUÉ. Parades déjà en place : trois décisions, pont, lumière, cinq zones de vent, rafales, compteur qui accélère dans le vent. Autre conséquence : les seuils des automates ne tiennent qu'à ± 5 % (§12.5), donc les corrections « difficulté » et « tension » du critère seront d'environ ± 5 % au lieu de ± 25 %. Le critère le prévoit déjà (« la valeur la plus proche qui respecte les seuils ») ; la Boss doit le savoir avant l'essai. Un retour plus court demanderait de refaire l'équilibrage, en acceptant une défaite de l'imprudent plus proche de 3:00.
2. **Rafales et temps mort.** Au palier 3, ce sont les rafales qui tiennent la règle des 20 s ; le terrain seul laisse jusqu'à 25 s au retour (28,5 s mesurés). Le critère compte un changement de météo ; je le signale pour que la revue juge.
3. **Thermos sur les touches 1 et 2.** Une sixième entrée, affichée seulement à ce moment, au lieu de cinq commandes strictes. Alternative : E pour lui et Espace pour vous (moins lisible).
4. **Plancher avant 3:00.** C'est une règle et non une distance ; aucun automate ne la touche, elle n'existe que pour les jeux aberrants. Alternative : baisser toutes les pertes, ce qui rend l'imprudent gagnant.
5. **Page fermée après la fin mais avant les réponses** : je propose de garder l'issue réelle (`gagnée` ou `perdue`) plutôt que `arrêtée`. À confirmer, car le §7.1 du critère parle de « la partie en cours ».
6. **Définition de `fini` affichée sous les raisons** : c'est le texte du §7.1 ; il aide à bien classer, mais il ajoute une ligne au formulaire. À confirmer (sinon, la ligne `form_raison_fini` n'est pas affichée).
7. **Zone jouable plus petite que l'ordre de grandeur du concept** (environ 120 m sur 240 m au lieu de 400 m sur 400 m) : imposé par la règle des 20 s ; le rendu peut montrer un horizon plus large.
8. **Courir est presque toujours un mauvais échange** (le prudent ne court pratiquement jamais) : voulu, c'est l'erreur de l'imprudent ; mais la commande sert peu à un joueur attentif.
9. **Le modèle de contrôle** (script Python hors dépôt, dans l'espace de travail de l'agent) peut être versé dans `docs/design/outils/` si la revue veut refaire les calculs ; sinon les tableaux du §8 suffisent à les vérifier à la main.

---

## Journal

- **v1.0 du 2026-11-30** (T-045, `game-designer`) : première version : mission, terrain, compteurs, météo, étapes, textes, HUD, formulaire, automates, cas limites, fichiers ; valeurs choisies avec un modèle de contrôle (2 000 parties par profil plus deux lots de 20 graines, sensibilité à ± 5 %, ± 10 % et ± 25 %).
