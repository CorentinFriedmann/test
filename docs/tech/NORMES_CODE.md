# Normes de code (pile web 3D)

| | |
|---|---|
| **Tâche** | T-034 : mise à jour pour la voie web (remplace la version T-003, archivée) ; v2.1 : condition de lancement L2 de T-047 |
| **Auteur** | `technical-director` |
| **Version** | 2.1 du 2026-12-06 (voir l'historique en fin de document) |
| **Statut** | v2.0 validée avec réserves (T-034) ; v2.1 contrôlée par la Coordination (`production/validations/T-046.md`, L2) |
| **S'applique à** | Tout le code de `game/` (src, scripts, tests), écrit par un agent IA ou un humain |
| **Documents liés** | [`ARCHITECTURE.md`](ARCHITECTURE.md) · [`BUDGETS.md`](BUDGETS.md) · [`PIPELINE_WEB.md`](PIPELINE_WEB.md) |
| **Ancienne version** | [`archive/NORMES_CODE.md`](archive/NORMES_CODE.md) (ancienne pile ; portage éventuel seulement) |

Légende : **[AUTO]** vérifié par un test ou un outil qui existe aujourd'hui ; **[REVUE]** vérifié en revue par le TD ; **[PROPOSÉ]** nécessite un outil ou un test qui n'existe pas encore (voir §11).

---

## 1. Langage, typage, outils : décisions

| Sujet | Décision | Justification |
|---|---|---|
| Langage | **JavaScript ES2022, modules ES** (`"type": "module"`), comme le code existant. Les fichiers de test e2e restent en `.cjs` (Playwright préinstallé, CommonJS) | 5 100 lignes testées ; aucune compilation ajoutée |
| Typage | **JSDoc + `// @ts-check`**, introduit fichier par fichier (`sim/`, `data/` d'abord) ; **TypeScript non adopté pour l'instant** (réévaluation : `ARCHITECTURE.md` §3) | Garanties de types sans réécriture ni risque sur les tests de parité |
| Lint | **ESLint 10.14.0** (version exacte, `--save-exact`), config « flat » `game/eslint.config.js`, `npm run lint` (inclus dans `npm run all`) [AUTO, T-040]. Règles : uniquement celles qui attrapent de vraies erreurs (`no-undef`, `no-unreachable`, `no-dupe-keys`, `no-redeclare`, `no-const-assign`, `no-dupe-else-if`, `no-unsafe-negation`, `use-isnan`, `valid-typeof`...) et une règle locale `local/imports-resolve` (import relatif vers un fichier existant, noms importés réellement exportés ; sans plugin). **Aucune règle de style.** Globals déclarés à la main par dossier : navigateur dans `src/`, aucun (ES seul) dans `src/sim/` et `src/data/`, Node dans `scripts/` et `tests/`. `no-unused-vars`, `eqeqeq`, `prefer-const` ne sont **pas** activés (non nécessaires pour rattraper de vraies erreurs ; à réévaluer) | Rattrape variable non définie, import cassé, code inatteignable, clé dupliquée, que personne ne verrait à l'écran |
| Formatage | **Prettier non adopté.** À la place : **`game/.editorconfig`** (UTF-8, LF, 2 espaces, fin de ligne finale) [AUTO, T-040] et la règle d'imitation du §2 | Prettier reformaterait des milliers de lignes (le code compte des lignes denses de plus de 120 caractères), brouillant l'historique et les revues, sans gain de fiabilité. Choix à rouvrir si plusieurs agents produisent des styles divergents |
| Dépendances | Exactes (sans `^`), `package-lock.json` versionné, `npm ci` | reproductibilité |

Tout outil à installer est une **tâche future** (jamais installé par une tâche de documentation). Tant qu'ESLint n'est pas installé, les règles ci-dessous sont en [REVUE].

## 2. Langue, style, formatage

| Règle | Détail |
|---|---|
| Langue du code | Anglais : identifiants, commentaires, messages de log et d'erreur |
| Langue de la documentation | Français : `docs/`, README, rapports. Les textes affichés au joueur sont en français (données de localisation à venir) |
| Style | **Imiter le fichier voisin** : 2 espaces, point-virgule, guillemets simples, virgules finales sur les listes multilignes. Pas de reformatage hors de la zone modifiée |
| Longueur des fonctions | Indicatif : au-delà de 60 lignes, justifier ou découper (dette connue : `createView`, `threat.update()`, `sim.step()`) |
| Longueur des lignes | Indicatif 120 ; les tables de constantes sont tolérées plus longues |
| Encodage | UTF-8, fins de ligne LF |

## 3. Nommage

| Élément | Règle | Exemple |
|---|---|---|
| Fichiers | `kebab-case.js` ; un module = une responsabilité | `sim-purity.test.js`, `gen-data.mjs` |
| Fonctions, variables | `camelCase`, verbe pour une fonction | `createSim`, `drawSetup`, `pickSeed` |
| Fabriques | `createXxx(...)` qui renvoie un objet de fonctions (style actuel) ; pas de classes sauf besoin motivé | `createStepper`, `createWorld`, `createRescue` |
| Constantes de module | `UPPER_SNAKE_CASE` pour une table figée (`Object.freeze`) | `NEUTRAL_INPUT`, `PROFILES`, `B1_TABLES` |
| Paramètres de données (CSV) | `snake_case`, **noms français de la spécification** (colonne `param_id` des `b1_*.csv`), lus par l'accesseur de leur table (§7) | `rule(data, 'chaleur_perte_mult')`, `botParam(data, 'prudent', 'plan_recherche')` |
| Unités | Suffixe dans le nom quand ce n'est pas évident : `S` (secondes), `Ticks` (durée en pas), `Steps` (compte de pas) | `pushS`, `responseS`, `callTicks`, `heatSteps` |
| Booléens | `is`, `has`, `can` ou un adjectif | `seen`, `cleared`, `running` |
| Évènements de simulation | `snake_case`, **vocabulaire français du §7.1 de `docs/design/B1_SPEC.md`** : `type`, puis `sub` ou `id` (`{ t, type, ...extra }`, `sim.js`). Noms stables : une chaîne d'évènement est un contrat avec le temps mort (`isGameEvent`), la télémétrie, les tests et l'interface de T-047. Exception assumée à la règle « identifiants en anglais » du §2, comme les `param_id` : ce sont des identifiants de la spécification | `danger` (`vent`, `pont`, `chute`, `couloir`), `decouverte` (`vu`, `degage`), `course_duo` |

## 4. Modules et dépendances [REVUE]

Respecter le tableau de `ARCHITECTURE.md` §4.1. En particulier : `sim/` et `data/` ne dépendent d'aucun autre module ; `render/`, `audio/` et `ui/` **lisent** la simulation et ne l'écrivent jamais ; `main.js` est le seul à tout brancher. Pas d'import circulaire. Pas d'état global de module modifiable (singleton caché) : l'état vit dans les objets créés par les fabriques.

## 5. Interdits dans la simulation (`src/sim/`) [AUTO : `tests/unit/sim-purity.test.js`, `tests/unit/b1-determinism.test.js`]

Pour garantir déterminisme, rejeu et tests sans navigateur, `src/sim/` n'utilise **jamais** : `three` (tout import), `document`, `window`, `navigator`, `Date.now`, `new Date`, `performance.now`, `requestAnimationFrame`, `setTimeout`, `setInterval`, `Math.random` (liste vérifiée par `tests/unit/sim-purity.test.js`, T-040 : lecture des fichiers de `src/sim/`, message `fichier:ligne`). Limites du test : les commentaires sont ignorés, pas les chaînes de caractères ; un accès indirect (`globalThis['Math']`, alias) n'est pas détecté ; il attrape les accidents, pas la mauvaise foi.

**Fonctions mathématiques qui dépendent du moteur [AUTO : `tests/unit/b1-determinism.test.js`]** : hors de `src/sim/util.js`, `src/sim/` n'appelle jamais `Math.sin`, `cos`, `tan`, `asin`, `acos`, `atan`, `atan2`, `sinh`, `cosh`, `tanh`, `asinh`, `acosh`, `atanh`, `hypot`, `pow`, `exp`, `expm1`, `log`, `log1p`, `log2`, `log10`, `cbrt`, ni l'opérateur `**`. Leur dernier bit diffère d'un moteur JavaScript à l'autre (mesuré en T-046 entre Node 22 et le Chromium préinstallé : 3 à 18 % des valeurs) : la même graine jouerait autrement dans le navigateur et dans les tests Node. On utilise à la place les fonctions de `src/sim/util.js`, écrites avec les seules opérations de base IEEE 754 (`+`, `-`, `*`, `/`, `Math.sqrt`) : `sin`, `cos`, `atan2` (noyaux fdlibm, environ 1 ulp), `hypot(a, b)`, `sq(v)` (au lieu de `v ** 2`). Restent permises les fonctions à résultat exact ou correctement arrondi, déjà utilisées dans `src/sim/` : `Math.sqrt`, `round`, `floor`, `ceil`, `abs`, `min`, `max`, `imul`. Le même test vérifie que `sin`, `cos` et `atan2` de `util.js` s'écartent de moins de 2e-15 de `Math`. Limites : `util.js` est exclu en entier (resserrement prévu par le critère A3 de T-047) ; les commentaires sont retirés ligne par ligne. La preuve de bout en bout est la parité Node / navigateur du §8.

Aléatoire : `rng.js` (`mulberry32`) avec graine ; un sous-système qui a besoin d'un flux indépendant dérive sa propre graine (`(seed ^ hashStr('nom')) >>> 0`, comme les générateurs `monde` et `pont` de `drawSetup`, `rescue.js`) et ne l'avance que par pas de simulation. La graine d'une partie est tirée **hors** de la simulation (`pickSeed(data, location.search, Math.random)` dans `main.js`, `src/sim/seed.js`) ; `?seed=N` n'est lu qu'avec `?test=1` (cas limite 18). Le temps est le compteur de pas (`tick`, `t`), jamais l'horloge murale. Pas d'itération sur des objets dont l'ordre dépend de l'engine (préférer des tableaux). Pas d'état caché dans des variables de fermeture quand il devra être sauvegardé : préférer un objet d'état explicite (`sim.state` ; `ARCHITECTURE.md` §7).

## 6. Règles de la boucle de rendu et de la performance

| Règle | Statut |
|---|---|
| **Pas d'allocation dans la boucle** : pas de `new THREE.Vector3()`, `new Color()`, tableau, objet littéral ou fermeture créés à chaque frame ou à chaque pas ; réutiliser des variables de module ou de fabrique. Exception : objets minuscules d'évènements (journal) | [REVUE] |
| **Libération des ressources GPU** : tout objet qui possède une ressource GPU (`BufferGeometry`, `Material`, `Texture`, `WebGLRenderTarget`, `ShaderMaterial`) est libéré par `.dispose()` quand on le remplace ou qu'on détruit la vue. Créer à l'initialisation, jamais par frame. Le changement de niveau de qualité libère ce qu'il remplace | [REVUE] |
| **Libération audio** : chaque voix se déconnecte et arrête ses sources à la fin (`onended`, repli temporisé) ; LFO arrêtés ; respect du plafond de 28 voix et des priorités | [REVUE ; test unitaire déterministe PROPOSÉ] |
| **Pas de recompilation de shader en jeu** : ne pas ajouter ni retirer de lumière en cours de partie (intensité 0 plutôt que `visible = false`) ; matériaux créés à l'initialisation puis `renderer.compile` ; ne pas changer `defines` ou `onBeforeCompile` en jeu | [REVUE] ; le contrôle automatique du nombre de programmes a été retiré avec le rendu d'ESTRAN (T-046), à recréer avec `src/render/` (T-047) |
| **Instanciation** pour toute répétition (`InstancedMesh`) ; budget d'appels de dessin de `BUDGETS.md` | [REVUE] |
| **Pas de chargement bloquant ni d'asset externe** : tout est procédural ou embarqué ; aucune requête réseau | [AUTO] `tests/e2e/b1-core.cjs` (fichier autonome, aucune requête réseau) |
| **Pas de lecture GPU synchrone** (`readPixels`, requêtes de temps) en jeu ; seulement dans les crochets de test | [REVUE] |
| **Pas de recherche coûteuse par frame** (`scene.getObjectByName`, parcours de scène) ; garder des références | [REVUE] |
| `console.log` hors du code de mise au point : interdit en production ; `console.error` réservé aux erreurs signalées | [REVUE] |
| **Mesure avant d'optimiser** : écran F2 (`?perf=1`) ; `renderer.info` ; profileur du navigateur sur un vrai PC. Une optimisation sans mesure avant et après est refusée en revue | [REVUE] |

## 7. Données et équilibrage

1. **Aucun nombre de règle en dur** dans `sim/` (`B1_SPEC.md` §0.4) : tout vient des sept tables `b1_*.csv` (liste `B1_TABLES`, `src/data/tables.js`), typées par `loadData()` (`src/data/load.js`), qui refuse une table absente, un nombre manquant ou invalide, un lieu ou une exposition inconnus dans `b1_troncons.csv`, et un identifiant de règle, de lieu ou de texte en double. Les accès échouent si la valeur manque, jamais de valeur par défaut silencieuse : `rule(data, 'id')` (`b1_regles.csv`), `botParam(data, profil, 'id')` (`b1_automates.csv` : ligne du profil, puis ligne `tous`), `exposure(data, 'id')` (`b1_expositions.csv`), `text(data, 'id')` (`b1_textes.csv`, textes affichés). Lieux, tronçons et paliers se lisent dans `data.places`, `data.segments` et `data.weather`, validés au chargement. Une règle absente de la spécification devient une ligne de `b1_regles.csv` (unité, statut `FIXE` / `A_REGLER`, commentaire), écrite par le `game-designer` dans `docs/design/data/`.
2. Seuls les deux leviers de la procédure de correction (`B1_SPEC.md` §12.5) peuvent différer des CSV, par `withLevers(data, { T, C })` (`randonneur_temps_mult`, `chaleur_perte_mult`) ; toute autre clé est refusée.
3. Source de vérité des CSV : `docs/design/data/` ; ne jamais éditer la copie de `game/data/` à la main (`npm run sync-data` recopie les sept tables). `scripts/gen-data.mjs` les embarque dans `src/data/generated.js` (fichier généré, non versionné, refait par `npm run build`, `test:unit` et `test:b1`). [AUTO] `tests/unit/data.test.js` vérifie que les copies de `game/data/` sont identiques à `docs/design/data/`.
4. Le rendu et l'interface (T-047) **lisent les mêmes paramètres et la même géométrie** que la simulation quand ils représentent la même chose, jamais une copie : zones abritées et exposées tirées de `createWorld` et de `b1_troncons.csv` (critère A4 de T-047), textes tirés de `text()`. La visibilité des paliers (`b1_meteo.csv`) ne sert qu'au brouillard du rendu ; la simulation n'en dépend pas (`B1_SPEC.md` §0.4).
5. Les constantes purement visuelles vivront dans `src/render/` (créé par T-047), jamais dans `src/sim/`. L'essai B1 n'a pas de son (`B1_SPEC.md` §0.2).

## 8. Tests

| Niveau | Outil | Où | Exigence |
|---|---|---|---|
| Unitaire | `node --test` | `tests/unit/*.test.js` (`npm run test:unit`) | Tout code pur nouveau (simulation, données ; en T-047, le guidage du §10.2 de la spécification et tout module pur de l'interface ou du rendu) arrive avec ses tests. Rapide, sans navigateur, déterministe |
| Automates (équilibrage) | `node --test`, parties en parallèle (`worker_threads`) | `tests/b1/` (`npm run test:b1` ; rapport sans assertion : `npm run b1:report`) | Les trois automates `prudent`, `imprudent` et `passif`, et aucun autre, rejouent les graines 1-20 et 21-40, la robustesse sur 1001-2000 et la procédure de correction (`B1_SPEC.md` §12) contre les seuils de `b1_automates.csv`. Si un seuil tombe, la tâche revient au `game-designer` : les seuils ne sont jamais recalés dans les tests. Ils mesurent la difficulté et le rythme, pas l'amusement |
| Navigateur | Playwright (Chromium préinstallé, rendu logiciel ; jamais `playwright install`) | `tests/e2e/*.cjs` (`npm run test:e2e`, après `npm run build`) | Sur `dist/derniere-position-b1.html` en `file://` : fichier unique d'au plus 1,5 Mio, autonome, **aucune erreur de console ni de page**, aucune boîte de dialogue, aucune requête réseau, crochets de test absents et `?seed=` ignoré sans `?test=1`. Aujourd'hui `b1-core.cjs` (page provisoire) ; T-047 ajoute les scénarios du jeu complet et le test de la licence de three.js (critère A1) |
| Parité Node / navigateur | e2e | `tests/e2e/b1-core.cjs` | Le fichier construit joue les mêmes parties qu'avec Node : résumés (`summarize`) identiques pour quatre parties d'automates. T-047 étend la comparaison au journal complet de télémétrie (empreinte, critère A3). Dès que `src/render/` existe, la règle de parité de `ARCHITECTURE.md` §1 s'y applique : aucun réglage de rendu ne change un pas |

Règles :
- **Un défaut corrigé reçoit un test** qui échoue avant la correction.
- **Un test e2e doit pouvoir échouer** : il atteint réellement la condition qu'il vérifie (leçon T-038 : un test peut passer sans jamais atteindre le plafond de voix) ; sinon, doubler par un test unitaire déterministe.
- **Pas de temps réel dans les tests** quand on peut avancer la simulation pas à pas (`sim.step(input)`, `runBot(sim, profil)`) ; les crochets `window.__b1` n'existent qu'avec `?test=1`.
- `npm run all` (`npm ci`, lint, build, unitaires, automates, e2e) doit être **vert depuis un dépôt propre** avant toute remise. Durée mesurée en T-046 : environ 55 s, dont 49 s d'automates ; elle augmentera avec les scénarios du jeu complet (T-047). En travail courant, lancer seulement les suites concernées et le dire dans la remise.
- Ce qui n'est pas exécuté est écrit comme **non vérifié** dans la remise.

## 9. Sécurité, robustesse, confidentialité

- **Stockage** (`localStorage`, IndexedDB) : toujours sous `try/catch` ; le jeu doit fonctionner s'il est bloqué ou vide ; données lues validées (type, plage) et jamais exécutées. Pas de `eval`, `new Function`, `innerHTML` avec du texte de joueur ou de fichier (préférer `textContent`).
- **Pas de boîte de dialogue** (`alert`, `confirm`, `prompt`) : impossible dans le cadre verrouillé de la page publiée.
- **Presse-papiers** : `navigator.clipboard.writeText` avec repli sur une zone de texte sélectionnée.
- **Aucune requête réseau, aucune télémétrie envoyée, aucun identifiant du joueur** sans décision écrite du propriétaire.
- **Écouteurs d'évènements** : chaque écouteur de `sim.subscribe` est isolé ; une exception ne casse jamais un pas.
- **Audio** : `AudioContext` créé seulement sur un geste ; niveau plafonné ; son jamais requis pour jouer (sous-titres disponibles).
- **Dépendances** : toute nouvelle dépendance (npm) suit la règle de `CLAUDE.md` : licence compatible avec la vente, consignée dans `docs/legal/LICENCES.md` **avant** l'intégration ; version exacte ; justification du TD. Les avis `@license` du bundle sont conservés (esbuild `legalComments: 'inline'`).

## 10. Revue de code par le TD

Pour chaque tâche de programmation, avant la Boss, relecture du diff : architecture (§4), interdits (§5), performance et ressources (§6), données (§7), tests (§8). En **mode économe** : relecture ciblée sur le diff et exécution des suites concernées, sans relecture ligne à ligne du dépôt. Résultat dans le rapport : « **Revue TD : OK** » ou liste de corrections exigées ; les réserves non bloquantes sont listées et reprises dans les critères de la tâche suivante.

Une remise de code contient : fichiers modifiés, commandes exécutées avec leur résultat réel, ce qui n'a pas été exécuté, et les écarts aux budgets de `BUDGETS.md`.

Messages de commit et de remise en français ; identifiants en anglais.

## 11. Outils à mettre en place (propositions de tâches futures)

| Proposition | Effet | Priorité |
|---|---|---|
| Installer **ESLint** (version exacte) avec la configuration du §1 et un script `npm run lint` dans `npm run all` | Rattrape variables non définies, imports inutilisés, `==` | **fait (T-040)** |
| Ajouter `.editorconfig` | Uniformise l'encodage, les fins de ligne et l'indentation | **fait (T-040)** |
| Installer **TypeScript** en devDependency pour `tsc --noEmit --checkJs`, puis `// @ts-check` sur `sim/` et `data/` | Typage sans compilation | moyenne |
| **Test unitaire des interdits de `sim/`** (recherche de `Math.random`, `Date.now`, `document`... dans `src/sim/`) | Vérification automatique du §5 | **fait (T-040)** |
| **Test unitaire déterministe de `engine.js`** (contexte audio factice : vol de voix, `priorityOf`) | Solde la réserve de T-038 | **fait (T-040)** : `tests/unit/audio-engine.test.js` |
| Budget de poids unique (1,5 Mio) | Aligne les tests e2e, `BUDGETS.md` et `PERF_P2.md` ; vérifié aujourd'hui par `tests/e2e/b1-core.cjs` | **fait (T-040)** |

## 12. Archive : normes de l'ancienne pile

Les normes de l'ancienne pile (Unreal Coding Standard, préfixes `A`/`U`/`F`, Gameplay Tags, frontière C++ / Blueprints, interdits de Tick, `.clang-format`) sont conservées dans [`archive/NORMES_CODE.md`](archive/NORMES_CODE.md) pour un portage éventuel. Elles ne s'appliquent pas à `game/`.

## Historique

- **v2.0 du 2026-11-26** (T-034, `technical-director`) : normes de la voie web (JavaScript ES2022, JSDoc, interdits de `sim/`, boucle de rendu, données, tests) ; outils du §11 mis en place par T-040.
- **v2.1 du 2026-12-06** (condition de lancement L2 de T-047, `production/validations/T-046.md` ; tableau du §7 de `docs/tech/revues/REVUE_T-046.md`) : §3, §5, §7 et §8 décrivent la simulation B1 de T-046 au lieu d'ESTRAN. §5 : interdiction des fonctions mathématiques qui dépendent du moteur et de `**` hors de `util.js`, [AUTO] par `b1-determinism.test.js` ; graine tirée hors de la simulation. §7 : `param()`, `worldParam()`, `monde.csv` et `render/quality.js` remplacés par `rule()`, `botParam()`, `exposure()`, `text()`, `withLevers()` et les sept `b1_*.csv`. §8 : `tests/p2`, `p2.cjs`, `render.cjs`, `estran-p2.html` et `__estran` remplacés par `tests/b1`, `b1-core.cjs`, `derniere-position-b1.html` et `__b1`. §3 : exemples tirés du code B1. §6 et §11 : seules les cellules qui citaient `render.cjs` et `p2.cjs`. Non mis à jour (hors commande L2) : §1, §2, §4, le reste du §6 et du §11, qui gardent quelques mentions d'ESTRAN (`createView`, `threat.update()`, écran F2, audio, `audio-engine.test.js`).
