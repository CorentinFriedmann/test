# Revue de pôle : T-048, correction de la panne du fond du ravin (essai B1, « DERNIÈRE POSITION CONNUE »)

> **Ne pas transmettre au propriétaire** : ce document décrit le fond du ravin et ses sorties. Il ne doit rien en savoir avant le nouvel essai (`ESSAI_B1.md`, §7.2 et §7.8 du critère).
>
> **Avis en vigueur** : **FAVORABLE AVEC RÉSERVES**, après la contre-vérification du cycle 1 (commit `634c5ad`), en fin de document. L'avis défavorable ci-dessous porte sur le commit `12522f2` et reste ici pour l'historique.

- **Relecteur** : `technical-director`. Revue de pôle avant la Boss, en mode économe : revue ciblée sur les cinq points demandés par la Coordination. Priorité : tout ce qui peut encore bloquer ou dérouter un joueur au fond du ravin ou autour.
- **Date** : 2026-12-09.
- **Objet** :
  - commit `12522f2`, diff depuis `04c0c90` ;
  - remise `docs/tech/revues/REMISE_T-048.md` ;
  - sortie `docs/tech/revues/NPM_ALL_T-048.txt` ;
  - captures `game/captures/b1-ravin-*.png`.
- **Références lues** :
  - fiche T-048 de `production/BACKLOG.md` (critères et interdits) ;
  - `production/validations/ESSAI_B1.md`, §2 et §6 ;
  - `docs/vision/CONCEPT_B_WEB.md`, §7.5.
- **Code relu** :
  - en entier : `game/src/sim/rescue.js`, `game/src/sim/world.js`, et `game/src/sim/sim.js` (`move`, `step`) ;
  - en entier : `game/src/render/zones.js` ;
  - les parties touchées de `game/src/render/scene.js` (relief, `groundY`, `draw`, rochers) et `game/src/ui/guidance.js` (`action`) ;
  - les tests ajoutés : `game/tests/unit/b1-ravine.test.js`, `render-zones.test.js` et les sections 10 et 11 de `game/tests/e2e/b1-game.cjs`.
- **Pièces jointes** : quatre captures 1280×720 que j'ai prises (graine 87138), dans `docs/tech/revues/captures-T-048/`. Mes scripts sont restés dans le dossier temporaire de la session : ils ne sont pas dans le dépôt.

## Avis : **DÉFAVORABLE en l'état**, avec un défaut bloquant pour l'essai (B1) et une correction exigée (C1), toutes deux courtes

**Ce que la tâche corrige est juste, et je l'ai vérifié moi-même.**
- La panne D1 est corrigée. Au fond, dans toutes les directions, à pied, avec Maj, seul ou à deux, chaque touche fait bouger le joueur en moins de 1,6 s, ou affiche « Trop raide par là. » contre un bord.
- La sortie vers chaque rive est inchangée.
- Le couloir est dessiné. Les yeux suivent le sol dessiné à 0,016 m près.
- Les automates sont identiques au bit près à `0c668de`.
- Le pont intact et le terrain hors du ravin sont inchangés à l'image.
- `npm run all` passe (code 0).

**Ce qui bloque (B1, défaut préexistant).** Le cas se présente quand le joueur est tombé, ressort par la rive sud, puis repart vers le nord par le fond. C'est la ligne « avancer vers la rive sud → retour à P » du tableau de l'essai. Sur les 5 premiers mètres, il marche **dans le vide, jusqu'à 6,7 m au-dessus du couloir dessiné**. Puis il est **ramené d'un coup 5 m en arrière, sur P**, avant de descendre.
- Ce défaut ne bloque pas le déplacement : en continuant d'avancer, on finit par sortir.
- Mais c'est une incohérence visible, suivie d'une téléportation, à l'endroit exact de la première panne, et sur un chemin plausible. Un propriétaire qui la voit répond très probablement `bug ou technique`, c'est-à-dire une seconde panne.
- Le défaut existait déjà dans la version jouée (`0c668de`) : T-048 ne l'a pas créé. Il entre pourtant dans son périmètre, puisque la fiche cite le « passage par le fond après un effondrement, à l'aller », et que les tests n'entrent dans le couloir que par la rive nord.

**C1 (introduit par T-048).** Une fois le pont effondré, **10 rochers restent suspendus au-dessus de la crevasse**, jusqu'à 7,5 m au-dessus de son fond. L'un d'eux n'est qu'à 6 m de l'axe du couloir. On les voit depuis le fond, regard à l'est, c'est-à-dire vers « les rochers » que nomme le texte, et depuis les rives.

**Après correction**, une contre-vérification ciblée suffit : B1, C1, `npm run all` et l'empreinte des automates (§8). Il n'est pas besoin d'une nouvelle revue complète.

**Revue TD : corrections exigées** (B1 bloquant ; C1 dans le même retour).

---

## 1. Exécution réelle, faite par moi (point 1)

| Contrôle | Résultat |
|---|---|
| `npm run build` | code 0 ; `dist/derniere-position-b1.html` = **675 388 octets**, comme dans la remise (+1 684 ; limite 1,5 Mio) |
| `npm run all` (`npm ci`, lint, build, test) | **code 0**, 3 min 32 s ; unitaires 114/114 ; `test:b1` 3/3 ; e2e b1-core 21/21 ; e2e b1-game 116/116 ; lint vert. L'inventaire de la remise est exact |
| Rapport de `test:b1` comparé à `0c668de` | section `test:b1` extraite de ma sortie et de `NPM_ALL_T-047.txt` au commit `0c668de` : **diff vide** (seules les lignes `duration_ms` sont retirées). Lots, robustesse et paires (base 1000 / 2 / 23 ; T 1,25 / C 0,99 ; T 0,75 / C 1,00) sont inchangés. Il est aussi identique à `NPM_ALL_T-048.txt` |
| Automates : ma propre comparaison | sources de `0c668de` extraites hors du dépôt ; 3 profils × 1 040 graines (1-40 et 1001-2000) dans chaque version. **SHA-256 des résumés et des télémétries complètes identiques** dans les deux versions ; parties passées par le fond : prudent 506, imprudent 795, passif 634 (comme la remise) |
| `git diff 0c668de -- docs/design/data game/data game/src/ui` | **vide** (de même pour `docs/vision` et `docs/design`) |
| Les nouveaux tests détectent bien la panne | `b1-ravine.test.js` lancé sur les sources de `0c668de` : 9 tests sur 13 échouent (les 7 tests D1, le mur souple, la sortie décalée). La reproduction, les deux sorties et `danger couloir` passent, comme attendu |
| Arbre de travail après exécution | `git status` propre |

## 2. Rejeu dans Chromium, touches réelles, temps réel (point 2)

**Méthode.**
- J'ai utilisé la page construite, avec `?test=1&seed=87138` et la boucle de jeu réelle (pas `advance()`).
- L'automate imprudent est accéléré jusqu'à la chute, puis la main passe au clavier : `keyboard.down` et `keyboard.up` de Playwright, tenus pendant une durée de jeu donnée.
- Le verrouillage du pointeur est simulé comme dans l'e2e, et le regard est tourné par `mousemove`.
- Mesures toutes les 100 ms : position, invite affichée, et `info().eye - info().ground`.

| Ce que j'ai fait au fond (graine 87138, chute en courant à 1:05) | Résultat |
|---|---|
| Q (A), regard nord | 0,5 m en 1,07 s ; arrêt au bord ouest (x = -5,458) |
| D, regard nord, puis D maintenu contre le bord | 2,92 m de bord à bord ; contre le bord : « Trop raide par là. » à 2,00 s |
| Q + Maj ; avancer à l'ouest + Maj | même allure qu'à pied (Maj sans effet au fond, comme le veut la règle) ; mouvement à 1,13 s |
| Avancer à l'est (regard à l'est), jusqu'au bord | mouvement à 1,00 s, puis « Trop raide par là. » (capture `fond-bord-est-regard-est.png`) |
| Reculer (S) regard au sud ; avancer au sud, au sud-est, au sud-ouest | mouvement en 0,97 à 1,33 s dans chaque cas |
| Regard en l'air (pitch 1,02) puis vers le sol (pitch -1,20), et avancer ou reculer | le déplacement ne dépend que du cap ; mouvement à 0,97 et 1,03 s ; la caméra ne passe jamais dans le sol |
| Avancer à 80° contre le bord ouest | glissement lent (0,43 m en 4 s) et « Trop raide par là. » : c'est la réponse du mur souple, comme partout ailleurs |
| Avancer au nord-est ; avancer + D | mouvement à 1,17 et 1,20 s |
| Sortie vers le nord, avec Maj, depuis le bord est | sortie sur sol marchable à x = -2,542, puis étape 4 ; texte d'action « Son bonnet montre… » |
| Retour volontaire dans le couloir depuis la rive nord, aller et retour par le fond | correct ; écart des yeux de 0,016 m au plus |
| Chute à deux (automate prudent jusqu'au retour, puis pont au clavier : tirage 0,2104) | « Remontez par le couloir. » ; ouest + Maj, D, est : mouvement en 1,23 à 1,60 s, bord atteint ; sortie vers P avec Maj au pas du duo, puis la descente |
| Sortie par la rive sud, puis avancer vers le nord | **B1** (§3.1) |

**Bilan.**
- Aucune touche sans effet ni sans message.
- Aucun trou : le relief est une grille de hauteurs continue.
- Aucune remontée impossible : la part de poussée vers la rive fait toujours progresser.
- Aucune caméra dans le sol.
- Dans le couloir, l'écart entre les yeux et 1,70 m au-dessus du sol dessiné reste sous 0,016 m.
- La seule anomalie trouvée est B1, à l'entrée par le sud.

## 3. Défauts

### 3.1 B1 (bloquant pour l'essai, préexistant) : marche dans le vide au-dessus du couloir, puis retour de 5 m, en entrant par la rive sud

**Reproduction** (vraies touches, page T-048) :
1. graine 87138, chute en courant ;
2. S (reculer) jusqu'à la rive sud : sortie à (-4,52 ; 141,47), étape 3 ;
3. avancer (W ou Z) vers le nord ;
4. pendant 83 pas (2,8 s), le joueur avance à hauteur de la rive au-dessus de la rampe dessinée. Les yeux sont **jusqu'à 6,69 m au-dessus du sol dessiné** (5,23 m sur la capture `entree-P-en-l-air.png`) ;
5. au pas 84, y passe d'un coup de 146,99 à **142,00** : le joueur est ramené sur P, puis il descend normalement.

Sur `0c668de` (673 704 octets, la version jouée), le même script donne 8,70 m au-dessus de la tranchée et le même retour au pas 83 : **le défaut est préexistant**.

**Cause** : la simulation et le rendu ne sont pas d'accord sur une zone d'environ 43 m² au nord de P.
- La simulation (`game/src/sim/world.js:78-80`) rend le ravin marchable sur les traversées. Le couloir du tronçon T24 (P → D1, itinéraire `detour`) mesure 5 m de demi-largeur et déborde dans le ravin : il y couvre un demi-disque de 5 m de rayon autour de P (x de -8,95 à 0,95, y jusqu'à 146,96). Cette zone est indépendante du côté tiré par la graine.
- Le pont effondré, l'entrée dans le couloir (`game/src/sim/sim.js:149`) n'a lieu que si le pas suivant est **non marchable**. Dans cette zone, le joueur marche donc à plat, au niveau de la rive. Au bord de la zone, `enterRavine` le replace sur la rive d'origine (`bankOf`, `rescue.js:186`), avec s = 0, c'est-à-dire sur P, à 5 m en arrière.
- Le rendu (`game/src/render/zones.js:90`) retire toute la bande du pont du sol marchable. Il y dessine la rampe du couloir et la crevasse, jusqu'à 9,8 m sous la rive.

**Pourquoi c'est bloquant pour l'essai, alors que rien n'empêche d'avancer** :
- **Plausibilité** : c'est le chemin de la deuxième ligne du tableau §2.3 d'`ESSAI_B1.md` (« avancer vers la rive sud : retour à P »). Un joueur qui vient de tomber recule ou se retourne vers d'où il vient, puis retente le passage par le fond, puisque le texte d'action le propose.
- **Risque** : un sol sous les pieds qui ne correspond pas au sol dessiné, puis une téléportation, c'est ce qui fait répondre `bug ou technique`. Au second essai, ce serait une seconde panne (`CONCEPT_B_WEB.md` §7.5).
- **Fiche T-048** : les situations exigées comprennent le « passage par le fond après un effondrement, à l'aller » et un « rendu conforme à la simulation » (D2) ; la fiche interdit aussi toute téléportation. Or les tests « passage aller » entrent par la rive nord (`b1-ravine.test.js:58-65`, `place(sim, -4, 158)`), et aucun test n'entre par P. Le contrôle e2e des yeux ne couvre que la remontée vers le nord.

**Correction attendue** : aucune valeur, aucun texte, aucun nouveau mécanisme.
- **But** : une fois le pont effondré, la simulation et le rendu sont d'accord en tout point de la bande du pont. Entrer dans le couloir depuis P se fait comme depuis Q : on passe dans le couloir dès le premier pas dans la bande, sans marche dans le vide ni retour en arrière.
- **Piste la plus simple** : dans `sim.js:149`, quand le pont est effondré, toute entrée dans la bande du pont fait entrer dans le couloir, que le couloir de T24 rende ce point marchable ou non.
- **Automates** : ils ne passent jamais dans cette zone (0 pas sur les 3 120 parties, mesuré). Une correction limitée à cette zone devrait donc les laisser identiques ; à revérifier par l'empreinte.
- **Effet secondaire à vérifier** : un joueur qui part de P vers les rochers et dévie vers le nord dans la bande entre dans le couloir et en ressort aussitôt sur P. Ce n'est pas bloquant, mais il faut le tester.
- **Question pour la Boss (§7.5)** : est-ce bien la correction de la panne, et non un changement de règle ? Mon avis est oui. Le §6.3 dit qu'après l'effondrement, le passage par le fond est la descente puis la remontée de 24 m. Marcher 5 m dans le vide n'est prévu par aucune règle : c'est un recouvrement accidentel de deux couloirs. Aucune valeur ne change.
- **Tests à ajouter** :
  - en unitaire, sortie par P puis avancée vers le nord : pas de déplacement de plus de 0,5 m d'un pas à l'autre, et entrée dans le couloir au premier pas dans la bande ;
  - en e2e, contrôle `info().ground` sur la même séquence (écart des yeux de 0,5 m au plus) ;
  - l'empreinte des automates.

### 3.2 C1 (correction exigée, introduite par T-048) : rochers suspendus au-dessus de la crevasse

**Constat.** `placeRocks()` n'est appelé qu'une fois, au chargement de la partie (`game/src/render/scene.js:321`), avec le relief du pont intact. `applyState` (`scene.js:242`) refait le relief quand le pont cède, mais ne replace pas les rochers.
- Avant T-048, le relief de la bande était le même, pont intact ou non : le défaut ne se voyait pas.
- Avec la crevasse en V de 14 m, les rochers de la bande restent à -7 m.
- Mesure avec la grille exacte de la vue :
  - 25 rochers se trouvent dans la bande ;
  - 10 flottent à plus de 1 m au-dessus du sol : 7,48 m à (9,8 ; 149,2), 6,83 m à (22,0 ; 148,6), 4,83 m à (2,1 ; 147,4), ce dernier à 6 m de l'axe du couloir ;
  - 2 sont enfoncés de plus de 1 m.
- On les voit depuis le fond, regard à l'est, vers les rochers que nomme le texte ; depuis les rives (`rochers-suspendus.png`) ; et le long du détour par les rochers.
- Ce n'est pas un blocage. Mais c'est un artefact visible au-dessus d'un fond qui doit paraître impraticable : à hauteur du couloir, ces rochers peuvent ressembler à des marches vers l'est.

**Correction attendue** (rendu seul, quelques lignes) : replacer les rochers quand le relief change. Par exemple, appeler `placeRocks()` à la fin d'`applyState`, en gardant `vertexHeight`. Avec le pont intact, leur position reste identique au bit près. Le coût est d'environ 100 matrices d'instances, sans compilation de shader.

**Test** : un test unitaire du relief vérifie que, pont effondré, chaque rocher de la bande est posé sur le sol de sa grille (même règle qu'avec le pont intact).

## 4. Choix de la remise (point 3)

| Choix | Change-t-il une règle (§7.5) ? | Risque |
|---|---|---|
| Largeur reprise de `largeur_couloir` (±5 m parcourus, ±1,458 m dessinés) | Non. Aucune valeur nouvelle : le couloir du pont (T22) a déjà cette largeur, et le §6.3 ne donne pas de largeur au fond. Avancer en travers à la marche ou au pas du duo est ce que demande D1 (`ESSAI_B1.md` §3.2) | Aucun. Je vérifie aussi que le texte d'action reste le même : la distance à P ou à Q dans le couloir est de 7,15 m au plus, sous le rayon de 8 m de la priorité 8 (`guidance.js:50`) |
| Retour sur l'axe en entrant depuis une rive (`rescue.js:134`, u = 0) | Non : c'est le comportement d'avant, gardé | Saut latéral visible, de 3,5 m dessinés au plus, si l'on entre par la rive nord hors de l'axe (3,13 m mesurés). Préexistant, non bloquant (R1). Combiné à la zone de T24, il produit le retour de 5 m de B1 |
| Garde `ACROSS_EPS` = 1e-9 (`rescue.js:11`, `:166`) | Non : c'est une garde numérique (résidu de sin(π) de 1,2e-16), sans effet perceptible pour un joueur | Aucun. Elle est nécessaire pour l'identité au bit près des automates, que j'ai vérifiée (§1) |
| Sommets du fond jusqu'à `halfWidth + 1 m` (`zones.js:119`, `:131-133`) | Non : c'est du rendu seul | Une bande plate couleur roche de 0,54 m reste au-delà de la neige marchable, puis vient la pente. Aucun effet sur les yeux (0,016 m au plus, mesuré). Acceptable |
| Part de poussée vers la rive gardée en entier contre un bord (`rescue.js:164`) | Non. C'est la projection, comme pour le glissement du mur souple ; la progression le long de l'axe est exactement celle d'avant (sortie en 12,00 s au nord, 17,00 s au nord-est) | Aucun. « Trop raide par là. » part au bout de 2 s de glissement, comme sur le sol ordinaire (`world.slide` signale aussi le blocage pendant un glissement) |

Hors de la liste de la fiche, il y a aussi `game/README.md` (description des fichiers) : la remise le justifie et cela n'a aucun effet sur le jeu. `pushAgainst` (`sim.js:120-127`) est une extraction stricte : la logique est la même sur le sol ordinaire.

## 5. Captures (point 4)

- La capture `b1-ravin-rive-visee.png` de la remise est prise **regard levé de 0,3 rad (17°)** (`b1-game.cjs:581`). Au moment de la chute, le regard est celui du joueur : cap au nord, pitch -0,08.
- Vu ainsi (`captures-T-048/fond-regard-naturel.png`), la rampe de neige claire remplit le centre de l'écran et monte entre deux pentes sombres qui se rejoignent vers le haut. Le haut de la rampe et le ciel ne se voient qu'en levant les yeux.
- **Mon avis** : sans texte, cela se lit comme une montée de neige entre deux parois. C'est nettement mieux que le mur gris uniforme de l'essai. Mais la sortie elle-même ne se voit pas sans lever le regard.
- **La Boss doit juger la lisibilité sur cette vue naturelle**, pas seulement sur la capture levée de la remise.
- Les captures est et ouest montrent une crevasse en V sans fond plat : on n'y lit pas de chemin. C'est juste, à part les rochers de C1.

## 6. Pont intact et reste du terrain (point 5)

- **Test unitaire** (`render-zones.test.js`) : avec le pont intact, le relief est identique à la formule de T-047. Hors de la bande du ravin, le relief pont effondré est identique au relief pont intact (hauteurs, couleurs de pente, sol marchable), sur les graines du test, à l'aller et au retour.
- **Couleurs** : la nouvelle condition de couleur (`scene.js:258`, `h < 0 && wall > 0`) donne le même résultat qu'avant pour le pont intact. Dans la bande, `wall` vaut toujours 1, et hors de la bande `h` est toujours positif ou nul.
- **À l'image** : mêmes états et mêmes vues dans les deux versions construites (mode manuel, graine 87138), en comparant la médiane de 3 images :
  - départ, à P face au pont intact et à P regard à l'est : pixels différents seulement sur les traînées de vent et les flocons, qui dépendent du temps entre deux images (les écarts restent sous la variation entre deux images d'une même version) ;
  - combe, après la chute : 36 pixels.
- **Conclusion** : le pont intact et le terrain hors du ravin sont inchangés.

## 7. Remarques non bloquantes

- **R1 (préexistant)** : en entrant dans le couloir hors de l'axe depuis la rive nord, le saut latéral peut atteindre 3,5 m dessinés. Il est visible mais sans conséquence. Le réduire supposerait d'entrer avec un décalage, donc de toucher à la règle d'entrée : je ne le demande pas pour l'essai.
- **R2 (préexistant, rendu)** : à deux, le randonneur est dessiné à la hauteur du joueur (`scene.js:430`, `groundY` du joueur), à 1,8 m derrière lui. Sur la rampe à 45°, il flotte donc jusqu'à 1,8 m au-dessus de la neige. À la sortie, il se retrouve au niveau de la rive, au-dessus du couloir, tant qu'il n'en est pas sorti. Cela ne se voit que si l'on se retourne pendant la remontée à deux. À corriger si c'est peu coûteux, par exemple en le posant sur `terrainHeight`.
- **R3 (télémétrie seule)** : en se déplaçant en travers vers 7,9 m de P, un joueur peut entrer et sortir du rayon de décision de P, ce qui ajoute des événements `decision`. Cela n'a aucun effet sur la ligne du formulaire ni sur le verdict.
- **R4 (outil de mesure)** : `info().ground` ignore le maillage du pont. On mesure donc un écart de 7 m sur l'image de la chute, et de 0,49 m au bord du disque de P, où la pente du maillage commence entre deux sommets. Ce n'est pas un défaut du jeu.
- **R5** : l'e2e avance la simulation par `advance()` et simule le verrouillage du pointeur. Mon rejeu en temps réel (§2) confirme le comportement dans la vraie boucle.

## 8. Points à surveiller pour la Boss

1. **B1** : refaire la reproduction du §3.1 (sortie par P puis avancer au nord) et trancher la question du §7.5. La correction ne doit toucher que la zone de T24 dans la bande du pont, pont effondré.
2. **C1** : rochers posés sur la crevasse ; positions identiques au bit près avec le pont intact.
3. **Contre-vérification** :
   - `npm run all` (code 0) ;
   - `test:b1` identique à `0c668de` ;
   - empreinte des automates identique ;
   - nouvelle taille du fichier ;
   - nouveaux tests d'entrée par P (unitaire et e2e).
4. **Lisibilité** : juger la vue naturelle `captures-T-048/fond-regard-naturel.png`, et pas seulement la capture levée de la remise.
5. **Hors périmètre, mais sur le chemin de l'essai** : D3 (texte d'action « …ou par les rochers » au fond) n'est pas corrigé, conformément à `ESSAI_B1.md` §3.2. Ce risque résiduel est accepté : le bord répond désormais « Trop raide par là. ».

Revue TD : corrections exigées (B1 bloquant pour l'essai ; C1 à corriger dans le même retour).

---

## Contre-vérification (cycle 1)

- **Date** : 2026-12-09.
- **Objet** :
  - commit `634c5ad`, diff depuis `916c7c4` (`world.js`, `sim.js`, `render/scene.js`, `render/zones.js`, tests) ;
  - fin de `docs/tech/revues/REMISE_T-048.md` (retour du cycle 1, puis ajout autorisé par la Boss) ;
  - arbitrage de la Boss en fin de `production/validations/ESSAI_B1.md`.
- **Périmètre** : seulement les quatre points demandés par la Coordination. Mêmes méthodes qu'au premier passage : vraies touches dans Chromium, boucle de jeu réelle, graine 87138. Mes scripts restent dans le dossier temporaire de la session.

### Avis final : **FAVORABLE AVEC RÉSERVES**

- **B1 et C1 sont corrigés**, de même que l'ajout de la Boss (rochers hors du ravin). La panne D1 n'est pas revenue.
- **Le chemin des rochers et les deux rives restent praticables.**
- **Contrôles** :
  - `npm run all` : code 0 ;
  - automates identiques à `0c668de`, empreinte de télémétrie comprise ;
  - données et interface inchangées.
- **Il reste deux réserves, aucune bloquante** :
  - R1 est plus grand que ce qu'annonce la remise (jusqu'à 5 m, pas 1,46 m). Je le juge acceptable pour l'essai, avec une piste de correction laissée à la Boss ;
  - un liseré de « marche dans le vide » existe déjà au bord du passage des rochers. Il est plus profond une fois le pont effondré.

**Revue TD : OK avec réserves** (R1 et bords du passage des rochers, à connaître ; aucune correction exigée avant l'essai).

### C1.1 B1 : rejoué avec de vraies touches (point 1)

| Chemin rejoué | Résultat |
|---|---|
| Seul : chute en courant, S jusqu'à la rive sud (sortie à x = -3,18), quelques pas sur la rive, puis avancer au nord jusqu'à la rive nord | Entrée dans le couloir au premier pas dans la bande ; **aucun recul** (0,00 m vers le sud en avançant) ; **écart des yeux de 0,013 m au plus** sur tout le trajet ; sortie au nord et étape 4. Le seul écart au pas normal est le retour sur l'axe à l'entrée (0,82 m de côté, soit R1) |
| À deux : chute du duo (tirage 0,2104), D, sortie par P avec Maj (x = -5,33), puis avancer au nord jusqu'à la rive nord | Aucun recul ; écart des yeux de 0,010 m au plus ; retour sur l'axe de 1,33 m à l'entrée (R1) ; sortie au nord |
| Chemin des rochers après l'effondrement : sortie par P, puis D1, D1e, D2, D2e, J2 et L au clavier | **Praticable de bout en bout**, sans saut et sans écart des yeux (0,000 m) ; étape 4 à l'arrivée sur la rive nord |
| Depuis la terrasse du tronçon T24 (dans la bande, à l'est du couloir), avancer à l'ouest vers le couloir | Mur souple à x = 1,00 et « Trop raide par là. » ; pas d'entrée dans le couloir, pas de téléportation (`sim.js:151` fait ce qu'elle dit) |
| Depuis P, avancer à l'est en déviant un peu au nord (14°) | Au premier pas dans la bande du pont, on entre dans le couloir, ce qui est cohérent avec le bord dessiné. Avec un départ décalé, on revient sur l'axe (3 m mesurés, R1) ; puis le bord du couloir répond « Trop raide par là. ». Reculer d'un pas ramène sur la rive. Rien de bloquant |
| Panne D1, vérifiée de nouveau : Q, D contre le bord, est + Maj contre le bord, ouest, sud-est, nord-ouest regard en l'air, reculer regard au sol | Chaque touche répond (mouvement de 0,5 m en 0,97 à 1,17 s, ou « Trop raide par là. » contre le bord) ; écart des yeux de 0,009 m au plus. **La panne n'est pas revenue** |

**Les deux rives** :
- la condition de `world.js:82` ne vaut que dans la bande du ravin (y entre 142 et 156 exclus) et pont effondré ;
- la rive sud (y ≤ 142) et la rive nord (combe, y ≥ 156) sont donc inchangées ;
- avec le pont intact, rien ne change (`!intact`) ; les tests unitaires le vérifient point par point (`b1-ravine.test.js:289`).

Les trois nouveaux tests unitaires couvrent bien ma reproduction : sortie par P seul et à deux, sortie décalée, terrasse de T24.

### C1.2 Rochers : C1 et ajout de la Boss (point 2)

- **Pose** :
  - `placeRocks()` est rappelé à chaque changement d'état (`scene.js:271`) ;
  - seule la hauteur change (`rockPose` de `zones.js` : position x et y, taille, rotation et teinte inchangées) ;
  - dans les états de l'aller, la pose hors du ravin est celle de T-047 par construction, puisque le relief hors de la bande est identique.
- **Mesure à moi, plus stricte que celle du programmeur** : pour chaque rocher et chaque sommet du dodécaèdre réel, j'ai comparé le sommet au sol dessiné juste sous lui. Le calcul est fait dans les quatre états (aller ou retour, pont intact ou effondré), des deux côtés de la fourche (98 et 95 rochers) :
  - **aucun rocher n'a tous ses sommets au-dessus du sol** : chacun traverse le sol en au moins un point, donc aucun ne flotte ;
  - avec la mesure du programmeur (point le plus bas du rocher moins sol le plus haut sous lui), je retrouve **-0,266 m au plus** dans les huit cas.
- **Le choix de mesure du programmeur est acceptable.** Sa mesure (« le rocher touche le sol quelque part ») est un peu plus faible que la mienne, mais ma mesure stricte la confirme.
- **Le rocher à +0,366 m sous son centre** est en (32,6 ; 56,5), dans le vallon. Il est enfoncé de 1,22 m dans la pente côté amont, et son côté aval est dégagé, comme un bloc posé dans une pente. Il est inchangé depuis T-047 (les états de l'aller doivent rester identiques au bit près). Ce n'est pas un défaut.
- **Rien d'autre ne bouge hors du ravin**, à l'image : même méthode qu'au §6, version `634c5ad` contre `0c668de` (départ, à P face au pont intact, à P regard à l'est, combe après la chute). Seuls les flocons et les traînées de vent diffèrent, et la vue de la combe ne diffère que de 32 pixels.
- **Code** : les autres changements de `scene.js` sont R2 (randonneur posé sur le sol dessiné, seulement dans la bande du pont effondré) et `rockLift`, une mesure lue uniquement par le crochet de test `info()`.

### C1.3 R1 laissé : acceptable pour l'essai, mais plus grand qu'annoncé (point 3)

- **Rectificatif** : R1 n'est pas « un pas de côté de 1,46 m au plus », et ma revue initiale le sous-estimait aussi (« 3,5 m », au §4 et dans R1).
  - On revient sur l'axe en entrant dans le couloir **depuis n'importe quel point de la rive situé dans la bande du pont**, soit jusqu'à 5 m de l'axe de chaque côté.
  - J'ai mesuré, vraies touches, **4,24 m de côté en un seul pas** sur la rive nord, de (0,24 ; 156,05) à (-4,00 ; 156,00).
  - Les 1,46 m ne valent que pour un joueur qui ressort décalé puis rentre aussitôt.
- **Où on le rencontre** :
  - au retour, après un effondrement à l'aller : le duo arrive de la combe sur la rive nord, souvent hors de l'axe ;
  - en partant de P vers les rochers avec un cap un peu au nord (3 m mesurés).
- **Le défaut existait déjà dans la version jouée.**
- **Mon avis : acceptable pour l'essai.**
  - C'est un décalage d'une image, à hauteur de rive (les yeux ne changent pas de hauteur).
  - Il pose le joueur exactement en haut de la rampe dessinée, d'où il descend normalement.
  - Rien ne bloque, et rien de ce qu'on voit ensuite ne le contredit.
  - C'est sans commune mesure avec B1 (3 s de marche dans le vide puis 5 m de recul).
- **Piste, si la Boss veut l'éliminer** (non exigée) :
  - n'autoriser l'entrée depuis une rive que dans la largeur du couloir dessiné (±1,46 m de l'axe) ;
  - ailleurs dans la bande du pont, appliquer le mur souple, ce qui correspond au dessin, puisque le bord de la crevasse s'y voit ;
  - les automates entrent à 0,15 m de l'axe au plus, donc ils ne seraient pas touchés ;
  - mais on change l'endroit où l'on peut entrer dans le couloir : c'est à la Boss de dire, au sens du §7.5, si c'est une correction de panne ou un changement de règle.

### C1.4 Exécution réelle (point 4)

| Contrôle | Résultat |
|---|---|
| `npm run build`, puis `npm run all` | **code 0** (4 min 50 s) ; unitaires 118/118 ; `test:b1` 3/3 ; b1-core 21/21 (parité A3 comprise) ; b1-game 127/127 ; lint vert. Fichier de **676 199 octets**, comme la remise |
| Rapport `test:b1` comparé à `0c668de` | **diff vide** (85 lignes, seules les lignes `duration_ms` retirées) |
| Automates : ma propre comparaison, 3 profils × 1 040 graines | **SHA-256 des résumés et des télémétries identiques à `0c668de`** (prudent `86428b36…` / `8f92ec24…`, imprudent `1036cbcc…` / `7c364b63…`, passif `1bad0241…` / `f8c9e6b9…`) ; passages par le fond : 506, 795 et 634 |
| `git diff 0c668de 634c5ad -- docs/design/data game/data game/src/ui docs/vision docs/design` | **vide** |

### C1.5 Réserve et remarques

- **Réserve (préexistante, non bloquante) : bords du passage des rochers.**
  - Le maillage a un pas de 1 m. Au bord d'un sol marchable qui donne sur le ravin, il descend entre le dernier sommet marchable et le premier sommet du ravin. Un joueur collé au bord peut donc se trouver au-dessus du sol dessiné, sur une bande de moins de 1 m.
  - Mesure sur tous les points marchables de la bande :
    - pont intact : 6,7 % des points ont le sol dessiné à plus de 1 m sous les pieds, identique à `0c668de` (T-047), pire cas 7,00 m ;
    - pont effondré, en `634c5ad` : 6,9 %, pire cas **9,96 m**, parce que la crevasse est plus profonde que l'ancienne tranchée ;
    - pont effondré, en `0c668de` : 22,8 %, à cause de la zone de T24 maintenant supprimée.
  - Au total, B1 réduit fortement le défaut. Ce qui reste est un liseré au bord du passage des rochers et de la terrasse de T24 : c'est le cas mesuré au clavier, 5,24 m au mur souple de la terrasse.
  - Il ne se voit qu'en se collant au bord et en regardant à ses pieds. Je ne demande rien pour l'essai : le corriger toucherait la règle de relief de T-047 hors du couloir.
- **R2** est fait comme proposé. R3 et R4 sont inchangés, sans effet sur l'essai.
- **Normes** : `placeRocks` alloue un petit objet par rocher (`rockPose`), mais seulement aux changements d'état (deux fois par partie au plus), pas à chaque image. C'est acceptable.

### C1.6 Points pour la Boss

1. **B1** : la correction (`world.js:82`, `sim.js:151`) rend la bande du pont non marchable une fois le pont effondré, et l'on n'entre dans le couloir que depuis une rive. Il reste à confirmer qu'au sens du §7.5, c'est une correction de panne et non un changement de règle ; mon avis est que oui. Aucune valeur ne change, les automates sont identiques, et la simulation rejoint ce qui est dessiné.
2. **R1** : le décalage peut atteindre 5 m, pas 1,46 m. Je le juge acceptable pour l'essai ; la piste pour l'éliminer est au §C1.3, à décider seulement si la Boss le souhaite.
3. **Rochers** : la mesure « touche le sol quelque part » est validée par ma mesure plus stricte (aucun rocher ne flotte, dans les quatre états et des deux côtés).
4. **Lisibilité** : la capture `game/captures/b1-ravin-regard-naturel.png` (pitch -0,08) est désormais versée par le programmeur ; c'est sur elle que se juge le couloir vu du fond.
5. **Liseré au bord du passage des rochers** : il est préexistant et plus profond pont effondré. À connaître ; rien n'est demandé.
