# Rapport de remise : T-048, archivé par la Coordination

> Texte rendu par `gameplay-programmer` le 2026-12-09, résumé fidèlement par la Coordination.
> **Ne pas transmettre au propriétaire avant le verdict du nouvel essai** (`production/validations/ESSAI_B1.md` §5).

## Résumé
La panne du fond du ravin est corrigée. `npm run all` a été exécuté, code de sortie 0, en 3 min 21 s (sortie complète : `NPM_ALL_T-048.txt`).
Contrôles de la Coordination : `git diff` est vide sur `docs/design`, `docs/vision`, `game/data`, `game/src/ui` et `production`, et `world.js` n'est pas modifié.

- **D1 (poussées sans réponse)** : le fond du ravin a maintenant une largeur, et ses bords se comportent comme le mur souple du §2.2.
  - Largeur : `largeur_couloir` (10 m parcourus, soit 5 m de chaque côté), donc aucune valeur nouvelle. Elle est dessinée à l'échelle de la longueur (14/48), soit ±1,46 m sur la carte.
  - Bords : `bord` est émis une seule fois après 2 s de poussée, par le même code que partout ailleurs (`pushAgainst`).
  - La progression d'une rive à l'autre est calculée comme avant (24 m, à la marche ou au pas du duo).
- **D2 (couloir non dessiné)** : seulement quand le pont est effondré.
  - Une rampe de neige descend de chaque rive jusqu'au fond (7 m plus bas), exactement sous les yeux.
  - Le reste de la bande du ravin est une crevasse de roche en V, deux fois plus profonde, dont tous les triangles sont inclinés à plus de 45°.
  - Pont intact : le relief est identique au bit près à celui de `0c668de`.
- **Automates** : identiques au pas près, empreinte de télémétrie comprise ; paires de T-046 et parité Node / Chromium identiques.

## Fichiers
- **Code** :
  - `game/src/sim/rescue.js` : coordonnée transversale `u`, blocage aux bords (`moveInRavine`), position dessinée (`acrossOffset`) ; garde numérique `ACROSS_EPS` = 1e-9 ;
  - `game/src/sim/sim.js` : `pushAgainst` sert au sol normal comme au ravin ;
  - `game/src/render/zones.js` : `gullyOf`, `surfaceAt` ; `heightGrid` reçoit `couloir_longueur`, lu seulement quand le pont est effondré ;
  - `game/src/render/scene.js` : neige au fond du couloir ; `terrainHeight` (crochet `info().ground` seulement) lit les triangles du maillage ; rochers et indices posés avec l'ancien calcul (`vertexHeight`) ;
  - `game/src/render/look.js` : deux réglages visuels (`crevasseDepth: 14`, `crevasseRough: 1.5`).
- **Tests** :
  - `game/tests/unit/b1-ravine.test.js` (nouveau) ;
  - `game/tests/unit/render-zones.test.js` (4 tests ajoutés ; l'appel du test « relief » existant reçoit `couloir_longueur`) ;
  - `game/tests/e2e/b1-game.cjs` (sections 10 et 11).
- **Livrables** : `game/captures/b1-ravin-{rive-visee,autre-rive,est,ouest,mi-remontee}.png`, `docs/tech/revues/NPM_ALL_T-048.txt`.
- **Hors de la liste de la fiche** : `game/README.md` (8 lignes, description des fichiers et des tests ; retirable sans effet sur le jeu).
- **Non touchés** : `world.js`, les données, `guidance.js`, `b1_textes.csv`, `b1-cases.test.js`.

## Critères
1. **Reproduction** (test 1 de `b1-ravine.test.js`) : graine 87138, côté ouest, de R à P nœud par nœud. Premier tirage du pont : 0,5223. En courant, le pont cède (une chute, puis `pont`, `chute`, `couloir`, au fond, s = 24) ; en marchant, il tient. Le test passe sur `0c668de` comme sur la nouvelle version.
2. **D1** (7 tests, un par situation : chute seul, chute à deux, passage à l'aller à l'entrée et au fond, passage au retour à l'entrée et au fond, contre le bord est) : 10 poussées chacune, déplacement de 0,5 m ou `bord` en 75 pas au plus.
   - Après : 0,5 m en 0,87 s (marche) ou 1,23 s (duo) ; contre le bord, `bord` à 2,00 s.
   - Avant (même fichier sur `0c668de`) : les 7 tests échouent (est, ouest, pas de côté : aucun effet).
   - Test 9 : le joueur reste dans le couloir, `bord` part une seule fois, 2 s après le contact.
3. **Sortie inchangée** :
   - le test existant de `b1-cases` (nombre de pas exact) est inchangé et vert ;
   - marche et course : 360 pas, sortie à (-4 ; 156), étape 4 ; duo : 515 pas avec ou sans Maj ;
   - avec un décalage latéral : toujours 360 pas, sortie sur sol marchable ;
   - `danger couloir` arrive 2 fois par passage.
4. **D2** (`render-zones.test.js`) :
   - rampe de neige au profil strictement monotone (graines 7 et 2, aller et retour) ;
   - crevasse de roche, pente minimale 55° ;
   - écart entre sol dessiné et yeux sous 1e-3 m sur plus de 600 positions ;
   - pont intact : `gully` vide, formule de T-047 ;
   - en e2e, œil à 1,70 m au-dessus du sol au fond, écart maximal de 0,0000 m sur 61 images pendant la remontée.
5. **Touches réelles** (e2e, section 10) :
   - Q, D, et avancer regard à l'est : déplacement à 0,87 s ;
   - poussée continue vers l'est : « Trop raide par là. » affiché ;
   - avancer vers le nord : sortie en 12,2 s, étape 4.
6. **Captures** : 5 fichiers, graine 87138, après la chute ; le jugement de lisibilité revient à la Boss.
7. **Automates** : 3 profils × 1 040 graines (1-40 et 1001-2000), soit 3 120 parties.
   - Résumés et empreinte SHA-256 de la télémétrie identiques à `0c668de` : 0 différence.
   - Passages par le code du ravin : prudent 506, imprudent 795, passif 634. Aucun événement `bord`.
   - Rapport complet identique ligne à ligne (hors durée d'exécution) ; paires inchangées (base 1000 / 2 / 23 ; difficulté T 1,25 / C 0,99 ; tension T 0,75 / C 1,00).
   - Parité A3 : 21 sur 21.
8. **Budgets** :
   - fichier de 675 388 octets (+1 684), sous la limite de 1,5 Mio ;
   - aucune requête réseau ;
   - 13 programmes de shader avant comme après ;
   - appels de dessin au fond identiques à `0c668de` (nord 12, sud 15, est 5, ouest 5).
9. **Stockage** (section 11) : avec une séance répondue de la version précédente (clé `dpc-b1-v1.2`), la page ouvre l'accueil et commence une nouvelle séance `B1 v1.2 · P1 :`.

## Avant et après (tableau du §2.3 de `ESSAI_B1.md`, graine 87138, au fond après la chute)

| Ce que fait le joueur | Avant (`0c668de`) | Après |
|---|---|---|
| Avancer vers la rive nord | Sortie en 12,00 s, étape 4 | Identique |
| Avancer vers la rive sud | Sortie en 12,03 s, retour à P | Identique |
| Avancer à 45° (nord-est) | Sortie en 17,00 s ; 0,5 m à 1,23 s | Sortie en 17,00 s ; 0,5 m à 0,87 s ; `bord` à 5,53 s, en glissant le long du bord |
| Avancer à l'est ou à l'ouest | 0,00 m en 30 s, aucun message | 1,46 m jusqu'au bord ; 0,5 m à 0,87 s ; « Trop raide par là. » à 4,47 s |
| Pas de côté D ou Q, regard au nord | 0,00 m en 30 s, aucun message | Comme la ligne précédente ; dans Chromium, déplacement à 0,87 s |
| Avancer à 80° du nord | 3,04 m en 30 s ; 0,5 m à 4,97 s | 3,37 m ; 0,5 m à 0,87 s ; `bord` à 4,53 s |

## Texte d'action affiché (table du §9.3 et `guidance.js` inchangées)
- Au fond et à mi-remontée : « Le pont s'est effondré : passez par le fond du ravin, ou par les rochers. »
- En haut, une fois sorti (étape 4) : « Son bonnet montre où il est allé. Avancez dans cette direction, puis appelez-le (Espace). »
- L'invite « Remontez par le couloir. » est inchangée. Il n'y a ni flèche ni repère.

## Inventaire des tests

| Suite | `0c668de` | T-048 |
|---|---|---|
| Unitaires | 97 | 114 |
| `test:b1` | 3 | 3 |
| e2e b1-core | 21 | 21 |
| e2e b1-game | 99 | 116 |

## Interprétations et limites
1. La largeur du couloir n'est pas donnée par le §6.3 : c'est `largeur_couloir` (§2.2). En travers, l'allure est la même (marche ou pas du duo).
2. En entrant depuis une rive, le joueur est ramené sur l'axe, comme avant. En sortie, il garde son décalage (1,46 m au plus) et sort sur du sol marchable.
3. Poussée en biais contre un bord : la part dirigée vers la rive est gardée en entier, sinon la sortie ne ferait plus 24 m.
4. `ACROSS_EPS` sert à garder les trajets des automates identiques au bit près (reste de 1,2e-16 de sin et cos).
5. La distance mesurée compte aussi les mètres faits en travers ; rien ne change pour les automates.
6. Les sommets à la hauteur du fond vont jusqu'à `halfWidth + 1 m` dans le maillage, pour que les yeux ne soient jamais au-dessus d'une pente.
7. Les appels de dessin de référence (12, 15, 5, 5) sont écrits en dur dans l'e2e.
8. Dans l'e2e, le verrouillage du pointeur est simulé ; les touches Q, D et W sont réelles.
9. La capture de mi-remontée est prise contre le bord est.
10. La parité A3 reste vérifiée sur les graines habituelles ; la graine 87138 n'y est pas ajoutée.

## Retour de la revue de pôle (cycle 1) : corrections B1 et C1, plus R2

> Texte rendu par `gameplay-programmer` le 2026-12-09 après `REVUE_T-048.md` (défavorable : B1 bloquant, C1), résumé par la Coordination.

- **B1 (marche dans le vide puis recul de 5 m sur P)** :
  - cause : pont effondré, le couloir du tronçon T24 rendait marchable 43,25 m² de la bande du pont ;
  - `game/src/sim/world.js:82` : pont effondré, la bande du pont n'est plus du sol ; la simulation rejoint le rendu (`zones.js:90`). État pont intact et emplacement des rochers inchangés (empreintes comparées) ;
  - `game/src/sim/sim.js:151` : on n'entre dans le couloir que depuis une rive (`!world.inBand(p.y)`), sinon un pas depuis le passage des rochers téléporterait sur P ;
  - résultat : en revenant vers le nord après une sortie par P, le joueur entre dans le couloir au premier pas dans la bande, seul comme à deux ; écart des yeux sous 1e-6 m ; aucun recul. `danger couloir` : 2 par passage.
- **C1 (rochers suspendus)** :
  - `game/src/render/scene.js:271` : `placeRocks()` est rappelé à la fin d'`applyState` ;
  - ligne 295 : seuls les rochers de la bande du ravin suivent le relief de l'état en cours ; les autres gardent la pose de T-047 ;
  - `game/src/render/zones.js:57` et `:64` : fonctions pures `vertexAt` et `rockPose` ;
  - mesure : avant, 10 rochers flottaient (jusqu'à 6,58 m) ; après, le plus haut est à -0,111 m (pont effondré) et -0,239 m (pont intact). Pont intact, positions identiques au bit près à T-047.
- **R2 (facultatif, fait)** : pont effondré, dans la bande du pont, le randonneur est posé sur le sol dessiné (`scene.js:451`).
- **R1 (facultatif, laissé)** : entrer dans le couloir en gardant son décalage changerait le trajet des automates (ils entrent jusqu'à 0,15 m de l'axe). Reste un pas de côté de 1,46 m au plus en rentrant décalé ; plus aucun recul.
- **Nouveaux tests** :
  - unitaires : `b1-ravine.test.js:252`, `:271`, `:289` (les trois échouent sur `12522f2`) et `render-zones.test.js:253` (rochers) ;
  - e2e : contrôle des rochers sur les vraies instances (`b1-game.cjs:584`) ;
  - e2e : section 10b, vraies touches, sortie par P puis retour vers le nord jusqu'à l'étape 4, écart des yeux de 0,0000 m sur 369 images.
- **Capture** : `game/captures/b1-ravin-regard-naturel.png` (pitch -0,08) ; les cinq autres sont reprises.
- **Automates** : 3 profils × 1 040 graines, 0 différence avec `0c668de`, empreinte de télémétrie comprise ; rapport `test:b1` identique ; parité A3 21/21.
- **Inventaire** : unitaires 118, `test:b1` 3, b1-core 21, b1-game 122. `npm run all` : code 0 ; sortie dans `NPM_ALL_T-048.txt`.
- **Poids** : 676 260 octets. Appels de dessin au fond inchangés (12, 15, 5, 5) ; 13 programmes.
- **Défaut trouvé hors périmètre, non traité (vient de T-047)** : au retour, le relief change autour des couloirs de descente, mais les rochers hors du ravin gardent leur pose de début de partie. Treize rochers flottent de 0,37 à 3,35 m au-dessus du sol, par exemple en (-1,3 ; 50,7) le long de T37 et en (12,0 ; 4,2) le long de T07.

## Ajout autorisé par la Boss (arbitrage en fin de `ESSAI_B1.md`) : rochers suspendus hors du ravin

> Texte rendu par `gameplay-programmer` le 2026-12-09, résumé par la Coordination.

- **Correction** (`game/src/render/scene.js` seul ; `vertexAt` et `rockPose` de `zones.js` repris sans changement) :
  - ligne 288 : chaque rocher est posé à `vertexHeight` sur le relief de l'état en cours ;
  - ligne 271 : la pose est recalculée à chaque changement d'état ;
  - seule la hauteur change. À l'aller, les poses sont identiques au bit près à `5115c36` (vérifié par test).
- **Mesure** : point le plus bas du rocher moins le sol dessiné le plus haut sous lui.
  - Avant : au retour, 8 rochers ne touchaient pas le sol, jusqu'à +1,75 m (+3,35 m mesuré sous leur centre).
  - Après : -0,266 m au plus dans les quatre états ; 16 rochers reposés au retour.
- **Choix de mesure, à valider par la Boss** : mesuré sous le centre seulement, un rocher en pente hors du ravin reste à +0,366 m dans les états de l'aller, que la limite interdit de modifier. « Hauteur ≤ 0 m » ne tient donc qu'avec la mesure « le rocher touche le sol dessiné quelque part ». Dans le ravin, la limite reste 0,3 m sous le centre (-0,111 m).
- **Tests** :
  - unitaire : `render-zones.test.js`, test des rochers étendu aux quatre états et aux deux côtés ;
  - e2e : `b1-game.cjs`, ligne 588 (aller) et section 10c, ligne 724 (retour, graine 87138), sur les instances réelles (`info().rocks.above`).
- **Automates** : 3 profils × 1 040 graines, 0 différence avec `0c668de`, empreinte de télémétrie comprise. `report.mjs` identique ; parité A3 21/21.
- **Inventaire** : unitaires 118, `test:b1` 3, b1-core 21, b1-game 127. `npm run all` : code 0.
- **Poids** : 676 199 octets. Aucun autre défaut trouvé hors du ravin.
