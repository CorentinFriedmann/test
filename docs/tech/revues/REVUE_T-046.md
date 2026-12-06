# Revue de pôle : T-046, noyau de simulation B1 et automates de test

- **Relecteur** : `technical-director` (revue de pôle avant la Boss, mode économe : revue ciblée du diff, sans réécriture)
- **Date** : 2026-12-06 (relecture commencée le 2026-12-01, reprise après une coupure due à la limite d'usage ; dépôt inchangé entre les deux)
- **Objet** : commit `53cf7c9` (« en revue, non validé »), remise `docs/tech/revues/REMISE_T-046.md`, sortie `docs/tech/revues/NPM_ALL_T-046.txt`
- **Références lues** : `production/DECISIONS.md`, fiche T-046 de `production/BACKLOG.md`, `docs/design/B1_SPEC.md` v1.1, les 7 `docs/design/data/b1_*.csv`, `production/validations/T-045.md` (suivi K1 à K7 compris), `production/validations/PLAN_B1.md`, `docs/tech/NORMES_CODE.md`, `docs/tech/ARCHITECTURE.md`
- **Code relu ligne à ligne** : `game/src/sim/` (12 fichiers), `game/src/data/{load,tables,csv}.js`, `game/src/main.js`, `game/src/index.template.html`, `game/scripts/{build,gen-data,sync-data}.mjs`, `game/tests/b1/*`, `game/tests/e2e/{b1-core,harness}.cjs`, `game/tests/unit/{b1-cases,b1-determinism,sim-purity,helpers}.test.js` (et `b1-sim`, `b1-bot`, `data` sur les parties citées)

## Avis final : **FAVORABLE AVEC RÉSERVES**

Aucun point bloquant. La simulation est pure, déterministe entre Node et Chromium, sans nombre de règle codé en dur, et fidèle à la spécification. Les chiffres de la remise se reproduisent **à l'identique**. Les réserves R1 à R3 sont à trancher ou à consigner par la Boss ; les réserves R4 à R12 sont non bloquantes et passent dans les critères de T-047 ou dans une mise à jour documentaire.

**Revue TD : OK**, sous réserve des points ci-dessous.

---

## 1. Exécution réelle (par moi)

`cd game && npm run all`, lancé dans cette session, **code de sortie 0**, en 54,8 s :

| Étape | Résultat | Conforme à la remise |
|---|---|---|
| `npm ci` | 82 paquets, lockfile inchangé ; 3 vulnérabilités signalées par npm (2 modérées, 1 critique), déjà présentes avant T-046 | oui |
| ESLint | 0 erreur | oui |
| Build | `dist/derniere-position-b1.html`, 63 Kio | oui |
| Unitaires | 65/65 | oui |
| `tests/b1` | 3/3 (48,7 s) | oui |
| e2e `b1-core` | 17/17 | oui |

Chiffres des automates, identiques à la remise au caractère près :

| Lot | Prudent | Imprudent | Passif |
|---|---|---|---|
| 1-20 | 20/20, 4:26 / 4:44 / 5:15, temps mort 15,7 s, au retour 18,9 s | 0/20 (froid) | 0/20 |
| 21-40 | 20/20, 4:10 / 4:38 / 5:11 | **2/20** (seuil : au plus 2) | 1/20 |
| 1001-2000 | 1000/1000, **4:01** / 4:44 / 5:30 | 2/1000 | 23/1000 |
| Paires §12.5 | base 1000 / 2 / 23 : tient ; difficulté **T 1,25 / C 0,99** (modèle C 0,97) ; tension **T 0,75 / C 1,00**, robustesse du prudent **939** pour un seuil de 930 (modèle T 0,76) | | |

Plancher jamais touché (0 pour les trois profils et les trois lots). Après l'exécution, `git status` est propre : aucun fichier versionné n'est modifié par `npm run all`.

## 2. Pureté et déterminisme de `game/src/sim/` (point 1 de la demande)

- **Aucune dépendance interdite.** `tests/unit/sim-purity.test.js` (inchangé depuis T-040) passe ; ma relecture le confirme : ni `three`, ni DOM, ni horloge murale, ni `Math.random` dans `src/sim/`. Le seul `Math.random` est dans `src/main.js:8` (tirage de la graine hors simulation, cas limite 18), ce qui est correct.
- **Aléatoire semé.** Deux générateurs séparés, comme le demande le §2.3 : `monde` (`seed ^ hashStr('monde')`) et `pont` (`seed ^ hashStr('pont')`) (`src/sim/rescue.js:18-19`). Le calendrier des rafales utilise le générateur `monde`, après les tirages de la mise en place (`src/sim/sim.js:74`, `:102`) : un comportement différent du joueur ne déplace donc jamais le randonneur. Conforme.
- **Pas fixe.** `hz = round(1/sim_pas)` et `dt = 1/hz` (`src/sim/env.js:6-9`) ; le temps vaut `tick / hz` (`src/sim/sim.js:161`). Le stepper est repris tel quel. Le cas 17 rejoue une partie avec des durées de frame de 4 à 250 ms et retrouve le même journal, octet pour octet (`tests/unit/b1-sim.test.js`, dernier test).
- **Ordre du pas (§6.7).** Il est respecté (`src/sim/sim.js:158-214`) : déplacement ou action, pertes continues, pertes et gains ponctuels, plancher, puis froid, trop tard et victoire, dans cet ordre. Le cas 15 le vérifie dans ses deux variantes.
- **Correction fdlibm (`src/sim/util.js:11-63`) : vérifiée indépendamment.** J'ai comparé, bit à bit, 12 001 valeurs entre Node v22.23.5 et le Chromium préinstallé (Chrome 157) :
  - `Math.sin` diffère sur 428 valeurs (3,6 %), `Math.cos` sur 374 (3,1 %) et `Math.atan2` sur 2 244 (18,7 %) ;
  - les versions de `util.js` donnent **0 différence** pour les trois fonctions.

  Le défaut corrigé est donc réel et la correction est juste. Les noyaux et les constantes sont ceux de fdlibm, avec une réduction de Cody-Waite en deux termes, suffisante pour les angles du jeu (moins de 20 rad). Seuls deux écarts aux cas IEEE limites existent, sans effet sur le jeu : `atan2(±0, -0)` et `atan2(-0, x<0)`.
- **Le test qui impose la correction existe** (`tests/unit/b1-determinism.test.js:32-42`) : il interdit `Math.sin`, `cos`, `tan`, `atan2`, `hypot`, `pow`, `exp`, `log` et `**` dans `src/sim/`, hors `util.js`. La parité moteur est aussi vérifiée en navigateur (`tests/e2e/b1-core.cjs:56-63`, 4 parties). Limites : voir R7.
- **Aucun nombre de règle codé en dur.** J'ai listé tous les littéraux numériques de `src/sim/`. Restent seulement :
  - les constantes non-règles déclarées : `SLIDE_DEG` (`world.js:9`), `ARRIVE_EPS` (`bot.js:12`) et les constantes fdlibm ;
  - des conversions d'unité (`/ 100` pour les pourcentages, `sim.js:37` et `planner.js:71`) ;
  - le plafond technique `MAX_LISTENER_ERRORS` (`sim.js:47`) ;
  - des identités structurelles : clés des décisions, nombre de lignes de balayage (`bot.js:110`), numéros d'étape (R10).

  Toutes les valeurs d'équilibrage passent par `rule()` ou `botParam()`, qui échouent si la valeur manque (`src/data/load.js:93-106`). Les leviers T et C ne peuvent être changés que par `withLevers` (`load.js:125-135`), qui refuse toute autre clé.

## 3. Fidélité à la spécification et au modèle (point 2)

Relu règle par règle contre le §2 au §7 et le §12, sans écart non déclaré :
- compteurs, plancher, pertes proportionnelles multipliées par C, thermos plafonné ;
- pont : un tirage par traversée au milieu, avec l'allure du moment, remontée de 24 m, fond du ravin après effondrement ;
- appel, dégagement, distance du thermos ;
- événements du §7.1 et liste de `isGameEvent` (`sim.js:19-26`) : l'appel sans réponse, l'étape, le choix, le plancher, le bord, la course à deux et la fin ne comptent pas, comme prévu ;
- automates :
  - le passif prend toujours la trace ouest (`bot.js:74`) ;
  - le prudent avance de 12 m, appelle, puis avance de 10 m entre deux appels ;
  - l'imprudent appelle dès le bonnet, puis tous les 8 m ;
  - le planificateur énumère les 32 combinaisons et écarte les plans qui ne survivent pas à une chute ; il redonne les deux exemples du §8.4 (test `b1-bot`).

Distances moyennes parcourues : à moins de 1,1 % du modèle pour les trois profils. Voici mon avis sur les interprétations déclarées au §6 de la remise.

### R1. Exposition dans la combe (§2.2 ambigu) : **à trancher par le designer, consigné par la Boss avant l'essai**

- **Ce que fait le code.** L'exposition est celle du couloir le plus proche s'il contient le joueur, sinon « normal » (`src/sim/world.js:91-99`, `src/sim/sim.js:109-117`). La spécification dit à la fois « celle du tronçon le plus proche » et « la combe et les places sont normal ».
- **Une lecture littérale « combe toujours normale » serait fausse ailleurs.** Le passage exposé D2-D2e (T27) des rochers est géométriquement **dans** le disque de la combe : D2 est à 25 m de L, au nord de la rive. Il deviendrait « normal », ce qui contredit les §6.3 et §8.5 (« deux passages exposés »). Le choix du programmeur est donc défendable.
- **Mesure de l'effet (expérience hors dépôt, sans toucher au code).** J'ai remplacé la fonction d'exposition par deux variantes :
  - (A) toujours « normal » dans la combe ;
  - (B) dans la combe, les couloirs abrités comptent comme « normal », les couloirs exposés restent exposés.

| Profil, lot | Code livré | Lecture A | Lecture B |
|---|---|---|---|
| Imprudent 21-40 | **2/20** | 0/20 | 0/20 |
| Imprudent 1001-2000 | 2/1000 | non mesuré | **0/1000** (comme le modèle) |
| Prudent 1-20 / 21-40 | 20/20 et 20/20 (min 4:26 et 4:10) | 20/20 et 20/20 (min 4:28 et 4:10) | identique à A |
| Passif 1-40 | 1/40 | 1/40 | 1/40 |
| Imprudent 21-40, T 1,25 / C 0,97 | 4/20 (C 0,97 refusée) | non mesuré | 2/20 (le lot tient ; robustesse non mesurée) |

- **Conclusion.** L'écart « imprudent pile au seuil » vient **entièrement** de l'abri du couloir T39 (J2-L), qui s'étend dans la combe là où l'imprudent cherche. Il explique aussi très probablement l'écart de 0,02 de la paire « difficulté » (C 0,99 au lieu de 0,97). Le prudent et le passif ne sont pas touchés.
- **Recommandation.** Le seuil tient et la simulation est figée pour T-047, donc ce n'est pas bloquant. Le `game-designer` choisit la règle et l'écrit au §2.2. La lecture B est la plus proche de l'intention et du modèle ; elle demanderait à T-047 un changement de deux lignes, avec relance de `npm run test:b1`. S'il garde la règle actuelle, il l'écrit telle quelle (« couloir d'abord, sinon normal »). Dans les deux cas, la Boss consigne la décision dans la validation de T-046, **avant l'essai**.

### R2. Marge du prudent : 4:01 en robustesse (1,7 s) : **conforme, à consigner**

- Le seuil de durée (4:00 à 6:00) ne s'applique qu'aux lots de 20 : le §12.1 ne range en robustesse que les victoires, et le §12.5 définit « la paire tient » par les victoires seulement. La lecture de la remise est donc juste.
- La partie la plus courte des lots est de 4:10. Le modèle donnait 4:09 en robustesse, la simulation 4:01 : les trajets du jeu sont un peu plus courts (couloirs de 10 m, capture à 2 m). C'est exactement le risque annoncé au §12.4 (« premier seuil à surveiller »).
- Un humain ira moins vite que le prudent. **Information pour la Boss, pas un écart.**

### R3. Paire « tension » T 0,75 / C 1,00, robustesse 939 pour 930 : **conforme à la procédure, fragile**

- La procédure du §12.5 est appliquée à la lettre (`tests/b1/lib.js:149-171`) : C revient vers 1,00 par pas de 0,01, puis T revient vers 1,00. La première paire qui tient est retenue. L'écart au modèle est de 0,01, sous le seuil de signalement de 0,05.
- La marge est de 9 victoires sur 1 000, environ 1,2 écart-type binomial : sur un autre bloc de graines, la paire pourrait ne pas tenir.
- Ce n'est pas un motif de refus, puisque la procédure fixe les graines. **Je recommande** à la Boss d'écrire cette fragilité à côté de la paire dans sa validation. Si la paire « tension » sert un jour (deuxième essai), refaire alors un contrôle sur un autre bloc de 1 000 graines, à titre d'information.

Autres interprétations du §6 de la remise : **acceptées**.
- Balayage du passif limité à la combe marchable (`bot.js:108-119`) : nécessaire, puisque les points du §12.3 sortent de la zone marchable.
- Course du prudent selon le terrain sous ses pieds (`bot.js:143-146`) : prudente et conforme à « sur ce terrain » du §12.2.
- Plans sûrs classés d'abord (`planner.js:159-164`) : même ordre que le modèle dès qu'un plan sûr existe.
- Piste du fond du ravin, de 2 × 24 m le long de l'axe du pont.
- `t = pas / hz`, la bonne formule (l'écart de 0,1 % vient du texte du §11.2 ; le designer le corrige).
- Événements ajoutés hors temps mort.

## 4. Retrait d'ESTRAN (point 3)

- Le hash `a235d493b92ff8a82790ab11e359a49bae49d137` et la commande de restauration sont consignés en tête de `game/README.md` et au §0 de la remise. Aucun tag n'a été créé, aucun dossier d'archive non plus (conforme à R5 de `PLAN_B1.md`).
- **Aucun test retiré en silence** : chaque fichier retiré est listé dans la remise. J'ai recompté au commit parent `56e3e0f` :
  - unitaires : 105 cas retirés (exact), plus les 5 cas ESTRAN de `data.test.js` remplacés ;
  - inventaire chiffré **légèrement inexact** sur deux points (R11) : `tests/p2` compte 10 déclarations `test(` mais **19 cas exécutés**, à cause des boucles (19/19 dans `REVUE_T-043.md`) ; pour les e2e, la remise annonce 176 contrôles, alors que `REVUE_T-043.md` comptait 181 lignes PASS. Les fichiers retirés sont bien tous nommés.
- **Scripts npm cohérents** (`game/package.json`) : `test` enchaîne `test:unit`, `test:b1` et `test:e2e` ; `all` enchaîne `npm ci`, lint, build et `test`. Plus aucun script ne pointe vers un fichier retiré. ESLint suit le changement (`tests/b1`, `__GAME_BUILD__`).
- **Page provisoire minimale : acceptable jusqu'à T-047.** Elle affiche le titre et la graine. `window.__b1` n'existe qu'avec `?test=1`, ce que vérifie l'e2e. three.js n'est pas embarqué (fichier de 63 Kio), il n'y a aucune requête réseau et aucune trace d'ESTRAN dans le fichier construit.
- **Point à reprendre en T-047 (R5).** Le gabarit n'a plus l'emplacement `<!--LICENCE_THREE-->` (`src/index.template.html`, et `scripts/build.mjs:177-179` n'insère rien sans lui), et le test e2e des deux chaînes MIT a disparu avec `p2.cjs`. Ce n'est pas un défaut aujourd'hui, puisque three.js n'est pas embarqué. Mais dès que T-047 importe three.js, le texte MIT et son test doivent revenir (`docs/legal/LICENCES.md` §5).

## 5. Tests (point 4)

- 65 unitaires, 3 tests d'automates, 17 contrôles e2e : **comptes confirmés**.
- **Cas limites 6 à 18 du §13 : couverts côté simulation.** Les cas 1 à 5 (pause, stockage, formulaire) relèvent bien de T-047.

| Cas | Test | Couverture |
|---|---|---|
| 6 appel hors de portée | `b1-cases` « case 6 », `b1-sim` « call » | oui (coût 2, 3 s, nouvel appel tout de suite) ; texte affiché : T-047 |
| 7 appels en rafale | « case 7 » | oui (immobile, coût de chaque appel, plancher) |
| 8 course en rond sur une brèche | « case 8 » | oui (plancher journalisé puis défaite après 3:00) |
| 9 fausse trace | « case 9 » | oui (indice W une fois, décision K à chaque arrivée) |
| 10 pont effondré | « case 10 » | oui pour le fond du ravin au pas du duo ; la branche des rochers après effondrement n'est pas testée isolément (couverte par les automates) |
| 11 chute à chaleur très basse | « case 11 » | oui |
| 12 thermos non choisi | « case 12 » | oui ; invite et texte : T-047 |
| 13 refuge sans lui | « case 13 » | oui (pas de victoire) ; texte : T-047 |
| 14 mur souple | « case 14 » | oui (reste dans la zone, `bord` une fois après 2 s) |
| 15 deux réserves à zéro, arrivée au même pas | « case 15 » | oui, les deux variantes |
| 16 Maj au retour | « case 16 » | oui |
| 17 frame lent ou rapide | `b1-sim` « case 17 » | oui pour la simulation ; la parité entre niveaux de qualité relève de T-047 |
| 18 `?seed=` sans `?test=1` | « case 18 » et e2e | oui |

- Les tests peuvent échouer : ils trouvent par recherche des graines dont le tirage du pont est connu (`b1-cases.test.js:13-14`) et vérifient la condition atteinte (chute ou non, distance du couloir, nombre de pas de remontée). Ce sont de bons tests de règle, pas des tests de fumée.

## 6. Réserves non bloquantes (à reprendre dans T-047 ou dans la mise à jour documentaire)

- **R4. Allocation par pas dans `util.js:21-24`.** `reduce()` renvoie un objet `{ r, q }` à chaque `sin`/`cos`, au moins deux fois par pas (`sim.js:128`). C'est minuscule, et le compilateur V8 l'élimine probablement, mais c'est contraire à la lettre de `NORMES_CODE.md` §6. À corriger seulement si une mesure le montre, ou au passage. Le journal (`log`, copies pour les abonnés) reste dans l'exception admise.
- **R5. Licence de three.js.** À remettre par T-047, avec le texte complet dans le fichier et un test e2e des chaînes « three.js authors » et « Permission is hereby granted » (voir §4). **À ajouter aux critères de T-047.**
- **R6. `parseQuery` peut lever une exception** (`src/sim/seed.js:11`) : `decodeURIComponent` lève `URIError` sur une adresse mal formée (`?%`), et la page reste blanche. T-047 entoure l'appel dans `main.js` d'un `try/catch`, avec repli sur une graine tirée au hasard.
- **R7. Garde du déterminisme entre moteurs.**
  - Le test exclut `util.js` entier (`b1-determinism.test.js:35`). Il faudrait n'y autoriser que `Math.sqrt`, `round`, `floor`, `abs`, `imul`, `min` et `max`.
  - La parité navigateur ne compare que le résumé de 4 parties (`b1-core.cjs:62`). Le résumé contient des nombres à virgule à pleine précision, ce qui le rend sensible au dernier bit, mais T-047 devrait comparer le journal entier de télémétrie (un hash suffit).
- **R8. Exposition `pont` et `normal` lue sans contrôle** dans `planner.js:105` et `:108` (`data.exposures.pont`, `data.exposures.normal`). `sim.js:43-44` les valide au démarrage, donc il n'y a pas de risque réel ; passer par `exposure()` par cohérence.
- **R9. Constantes de procédure dans les tests** (`tests/b1/lib.js:22-30`) : cibles du §7.5, paires et prévisions du modèle. Elles sont déclarées et ne servent qu'à comparer, comme `CIBLES` dans `b1.py`. Acceptable. Si le designer change un CSV, les constantes du modèle seront périmées sans faire échouer le test : prévoir de les régénérer depuis `b1.py`.
- **R10. Numéros d'étape écrits dans le code** (`rescue.js:179-182` : étape 2 au fanion, 3 au pont, 4 au bonnet, 5 à la découverte), alors que `b1_lieux.csv` a une colonne `etape`. C'est une identité de la spécification, pas un nombre d'équilibrage ; à dériver de la colonne lors d'un prochain passage.
- **R11. Inventaire chiffré de la remise** : 10 cas déclarés pour 19 cas exécutés dans `tests/p2`, et 176 contrôles e2e annoncés pour 181 PASS comptés en T-043. Correction de texte seulement ; aucune incidence sur le code.
- **R12. Mur souple** : la réaction au toucher reste à juger en T-047, avec les mains, comme la remise le dit. Le §2.2 de la spécification décrit la course du prudent sur le terrain sous ses pieds ; le texte du §12.2 peut le préciser (designer).

## 7. Documents techniques périmés (point 5) : quoi et quand

| Document | Ce qui est faux aujourd'hui | Quand |
|---|---|---|
| `NORMES_CODE.md` | §5 : ajouter l'interdiction des fonctions mathématiques dépendantes du moteur (et `**`) dans `src/sim/`, hors `util.js`, [AUTO] par `b1-determinism.test.js` (proposition de la remise, approuvée). §7 : `param()`, `worldParam()`, `monde.csv` et `render/quality.js` deviennent `rule()`, `botParam()`, `text()` et les 7 `b1_*.csv`. §8 : `tests/p2`, `p2.cjs`, `render.cjs`, `estran-p2.html` et `__estran` deviennent `tests/b1`, `b1-core.cjs`, `derniere-position-b1.html` et `__b1`. §3 : exemples d'événements d'ESTRAN | **Avant T-047** : le programmeur de T-047 suit ces règles. Passe courte (environ 15 lignes), par le TD |
| `ARCHITECTURE.md` | §2 : fichier de sortie et poids. §4 et §4.1 : arborescence et rôle de `sim/` (île, marée, Laisse). §5 : `sim_step` dans `menace.csv`, automates `prudent/noisy/win`, journal de 88 364 octets. §6 : `monde.csv`. §9 à §11 : `render/`, `audio/` et `ui/` sont marqués « réel » **alors qu'ils n'existent plus**, ce qui contredit la règle même du document | **Maintenant** : un bandeau de deux lignes (« §4 à §6 et §9 à §11 décrivent ESTRAN ; état B1 dans `game/README.md` jusqu'à T-047 »). **Après T-047** : réécriture de ces sections, une seule fois, quand `render/` et `ui/` seront recréés (les réécrire avant serait du travail perdu) |
| `BUDGETS.md` | Lignes 43, 57, 111, 117 : `estran-p2.html` (655 Kio), `p2.cjs`, `render.cjs`, la Laisse ; ligne 69 : `tests/p2/audio-cpu.cjs` (son retiré) | **Après T-047** : poids et chargement remesurés sur le vrai fichier B1 (critère de T-047) |
| `PIPELINE_WEB.md` | §2 (lignes 62-69) : `test:p2file`, `p2.cjs`, `run.cjs`, `render.cjs`, `audio.cjs`, `estran-p2.html` | **Après T-047** : les scripts e2e et le fichier de sortie changent encore avec T-047 |
| `docs/legal/LICENCES.md` | §5 (lignes 61-66) : `estran-p2.html` et le test `p2.cjs` ; ligne 80 : fichier publié ; lignes 119 et 135 : recherche d'antériorité du titre « ESTRAN », à remplacer par le nouveau titre | **Avec T-047** pour le §5 (texte MIT et test réintroduits, R5). **Au verdict B1** pour la question du titre (sans objet si B1 échoue) |

---

## 8. Points à surveiller pour la Boss

1. **R1** : faire trancher le §2.2 (exposition dans la combe) par le designer et consigner la règle **avant l'essai**. La lecture actuelle met l'imprudent pile au seuil (2/20 sur 21-40) et décale la paire « difficulté » de 0,02.
2. **Paires à consigner** (exigence de `T-045.md`) : base 1000 / 2 / 23 ; difficulté T 1,25 / C 0,99 (robustesse 1000 / 16 / 24) ; tension T 0,75 / C 1,00 (robustesse 939 / 2 / 23). Aucun écart supérieur à 0,05 avec le modèle versé. La correction « difficulté » ne réduit les pertes de chaleur que de 1 % : c'est presque uniquement du temps.
3. **Marges minces, écrites d'avance** : durée minimale du prudent 4:01 en robustesse (hors seuil, 4:10 dans les lots) et paire « tension » à 939 pour 930. Aucune ne bloque la version jouée à l'essai (T = C = 1,00).
4. **Critères à ajouter à T-047** : R5 (licence three.js et son test), R6 (graine robuste à une adresse mal formée), R7 (parité navigateur sur le journal complet) ; puis mise à jour de `NORMES_CODE.md` avant T-047 et des autres documents après.
5. **Les automates mesurent la difficulté et le rythme, pas l'amusement** : la remise l'écrit, et rien dans ce code ne prouve que 5 minutes sont amusantes.

## 9. Vérifié / non vérifié

- **Vérifié par moi** :
  - `npm run all` vert, avec les chiffres de la remise reproduits ;
  - lecture ligne à ligne de `src/sim/`, `src/data/`, de la page provisoire, des scripts et des tests B1 ;
  - écart de `Math.sin`, `cos` et `atan2` entre Node et Chromium, et identité bit à bit des versions de `util.js` (script hors dépôt) ;
  - effet chiffré de la lecture du §2.2 (expérience hors dépôt, par remplacement de la fonction d'exposition à l'exécution, sans modifier le code) ;
  - comptes des tests retirés au commit parent.
- **Non vérifié** :
  - modèle Python relancé (je me fie au suivi K1 à K7 de la Coordination dans `T-045.md`) ;
  - robustesse complète des lectures A et B du §2.2 pour tous les profils et pour les paires de correction ;
  - matériel réel et autre navigateur que Chromium ;
  - Electron.
- **Sans objet** dans cette tâche : rendu, son, formulaire, stockage local.

Je n'ai modifié ni le code de `game/`, ni le backlog, ni la spécification, et je n'ai rien commité. Les scripts d'expérience sont restés dans le dossier temporaire de la session.
