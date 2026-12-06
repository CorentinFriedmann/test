# Rapport de remise : T-047, archivé par la Coordination

> Texte rendu par `gameplay-programmer` le 2026-12-06, résumé fidèlement par la Coordination.
> **Ne pas transmettre au propriétaire avant l'essai B1** (critère B1 v1.2, §7.2 et §7.8).

## Résumé
Le prototype se joue de bout en bout dans un fichier unique, `game/dist/derniere-position-b1.html` (672 612 octets, produit par
`npm run build`, non versionné) : accueil, mission de 5 minutes, fin, puis formulaire. Il utilise la simulation de T-046 en lecture
seule : `src/sim/` n'est pas modifié. Contrôle de la Coordination : `git diff HEAD -- game/src/sim game/data docs/design production`
est vide. `npm run all` a été exécuté, code de sortie 0, en 3 min 4 s (sortie complète : `NPM_ALL_T-047.txt`).

## Fichiers
- **Créés** :
  - `game/src/render/{scene,zones,look}.js` ;
  - `game/src/ui/{input,hud,form,session,guidance,format,url}.js` ;
  - `game/tests/e2e/b1-game.cjs`, `game/tests/perf/b1-load.cjs` ;
  - `game/tests/unit/{render-zones,ui-guidance,ui-session,ui-url}.test.js` ;
  - `game/captures/b1-{accueil,jeu,formulaire}.png` ;
  - `docs/tech/revues/NPM_ALL_T-047.txt`.
- **Modifiés** :
  - `game/src/main.js` et `game/src/index.template.html` : réécrits ;
  - `game/scripts/build.mjs` : le build échoue si `<!--LICENCE_THREE-->` ou `<!--APP-->` est absent ou répété ;
  - `game/package.json` : `test:e2e` lance b1-core puis b1-game ; nouveau script `perf:load`, hors de `npm run all` ;
  - `game/tests/e2e/b1-core.cjs` : nouvelle page, cas 18 lu dans le formulaire, critère A3, filtre d'un avertissement GL ;
  - `game/tests/unit/b1-determinism.test.js` : un test A3 ajouté ;
  - `game/README.md` et `docs/legal/LICENCES.md` (§5 et historique).
- **Supprimés** : aucun. `package-lock.json` est inchangé.

## Critères
- **Jouable de bout en bout.** Tous les textes affichés viennent de `b1_textes.csv`.
  - Partie prudente, graine 7 : victoire à 4:50, avec la carte « Il lui restait 2:20, et à vous 20 de chaleur. ».
  - Partie imprudente, graine 2 : chute du pont, puis défaite par le froid à 3:47.
- **Rendu lisible en 1280×720.**
  - Volumes simples, neige, brouillard et lumière three.js.
  - Indices orange, randonneur avec lampe clignotante, traces, pont fissuré, refuge éclairé au retour.
  - Aucun asset tiers, aucun son.
  - Aucun shader compilé en cours de partie : 13 programmes du début à la fin, vérifié en partie prudente et en partie imprudente.
- **HUD.**
  - Objectif, action suivante et chaleur affichés en permanence ; à chaque tranche, le test vérifie qu'ils correspondent au guidage.
  - « X : arrêter » est toujours visible.
  - Après confirmation de l'arrêt, le formulaire donne la minute exacte (arrêt au pas 1234 → 0:41).
- **Formulaire T-045.**
  - Minute, étape et graine remplies par le jeu.
  - Raison et 3 questions mot pour mot, sans présélection.
  - La ligne au format figé n'apparaît qu'après les 4 réponses.
  - Même formulaire après victoire, défaite et arrêt ; aucune requête réseau.
  - Stockage local sous la clé `dpc-b1-v1.2`, chaque accès dans un `try/catch`. Si le stockage est bloqué, le jeu reste jouable (cas 4) ; la réouverture fonctionne dans les cas 3 et 5.
- **A1, licence.**
  - Le texte MIT complet de `node_modules/three/LICENSE` (1079 caractères, à l'identique) est dans `<script type="text/plain" id="licence-three">`, et l'avis SPDX MIT reste dans le code.
  - `b1-game.cjs` vérifie « three.js authors » et « Permission is hereby granted ».
  - LICENCES.md §5 est à jour.
- **A2, adresse mal formée.**
  - `src/ui/url.js` (`safeQuery`, `isTestMode`, `drawSeed`) ne lève jamais d'exception ; une graine mal formée est remplacée par une graine tirée au hasard.
  - `src/sim/seed.js:11` n'est pas modifié et lève toujours si on l'appelle directement. `main.js` ne l'appelle plus, ce que vérifie un test statique.
  - Preuves : 5 tests unitaires, et des scénarios e2e sur `?%`, `?seed=%E0%A4%A`, `?test=1&seed=%E0%A4%A` et `?test=1&%=1&seed=7`.
- **A3, parité Node / Chromium.**
  - Les empreintes SHA-256 de la télémétrie complète (journal et échantillons) sont identiques sous Node et dans le paquet, pour prudent 7, imprudent 7, passif 7 et prudent 1059.
  - Exemple, prudent 7 : 59 événements et 292 échantillons, empreinte `37c1fbf1b126918d…`.
  - Un test unitaire vérifie que `util.js` n'utilise que sqrt, round, floor, abs, imul, min, max (plus PI) et pas `**`.
- **A4, zones abritées et exposées.**
  - `render/zones.js` utilise `createWorld`, `b1_troncons.csv` et la largeur des couloirs, combe comprise.
  - 12 tests sur les graines 7 et 2, à l'aller et au retour, pont intact et tombé : chaque cellule échantillonnée a la classe que la simulation facture au même point.
  - Les pertes de chaleur sont bien ordonnées (expose > normal > abri).
  - Les traînées de vent n'apparaissent que dans les cellules exposées, et les rochers bordent les tronçons abrités.
- **A5, `npm run test:b1`.** Les 91 lignes de rapport de `NPM_ALL_T-047.txt` sont identiques à celles de `NPM_ALL_T-046.txt` (diff vide, durées exclues).

## Chiffres du §12.1
Graines 1-20 / 21-40 / 1001-2000. Durées : minimale / moyenne / maximale.

| Automate | Victoires | Durées | Temps mort ; hors rafales et paliers ; au retour |
|---|---|---|---|
| prudent | 20/20, 20/20, 1000/1000 | 4:26/4:44/5:15 ; 4:10/4:38/5:11 ; 4:01/4:44/5:30 | 15,7 ; 18,9 ; 18,9 s (1-20) |
| imprudent | 0/20, 2/20, 2/1000 | 3:26/3:40/3:47 ; 3:25/3:38/3:45 ; 3:26/3:39/3:52 | 16,0 ; 17,2 ; 17,2 s |
| passif | 0/20, 1/20, 23/1000 | 4:31/5:40/6:45 ; 4:48/5:49/6:41 ; 4:05/5:42/6:47 | 16,0 ; 279,1 ; 17,4 s |

Seuils tenus sur les deux lots. Chiffres identiques à T-046.

## Inventaire des tests (sortie de `npm run all`)
- Tests unitaires : **97/97**. Aux 65 de T-046 s'ajoutent render-zones (12), ui-guidance (7), ui-session (7), ui-url (5), et 1 test A3 dans b1-determinism, qui passe à 3.
- `test:b1` : **3/3**.
- e2e b1-core : **21/21**.
- e2e b1-game : **84/84**.
- Lint : vert.

## Poids et chargement
- **Poids** : 672 612 octets (0,64 Mio), pour un seuil de 1,5 Mio.
- **Chargement à froid** (`npm run perf:load`, méthode de T-041) :
  - conditions : 5 essais, navigateur neuf à chaque fois, 1280×720, Chromium 157 headless avec rendu logiciel SwiftShader (mesure indicative), 4 cœurs Xeon à 2,1 GHz ;
  - scène prête : médiane 1369 ms (borne supérieure) ;
  - première peinture : médiane 1024 ms ;
  - 2e image : médiane 1448 ms (au plus 1616 ms) ;
  - du clic de départ à la 2e image de mission : médiane 117 ms.

## Captures 1280×720
`game/captures/b1-accueil.png`, `game/captures/b1-jeu.png` (fourche et traces), `game/captures/b1-formulaire.png`.

## Interprétations
- La chaleur affichée est arrondie à l'entier supérieur.
- Étape 5, randonneur vu mais pas dégagé : l'action proposée est celle de la combe ; s'il est à portée de vue, elle invite à le dégager.
- Le voile de rafale est atténué à l'abri.
- Les traces de la fausse piste s'effacent comme les autres.
- La distance « NN m » s'affiche sous le repère.
- La lueur du refuge reste visible à travers le relief.
- **Pas d'écran de crédits** : le texte MIT complet n'est que dans le fichier. C'est suffisant pour un essai privé ; il faudra un écran avant toute diffusion publique.
- **Verrouillage du pointeur** : si le navigateur le refuse avant de l'avoir jamais accordé, le jeu passe en regard libre (glisser avec la souris).
- La séance stockée accepte toute graine entière positive ou nulle, pour que les graines de test (`?test=1&seed=7`) fonctionnent.
- `window.__b1` n'existe qu'avec `?test=1`. Son crochet `lookAt` n'agit que sur le rendu.

## Limites déclarées
- **Avertissement GL filtré** : le pilote GL logiciel émet « GPU stall due to ReadPixels » autour des captures et à la fermeture de la page. Ce message ne vient pas du code du jeu ; c'est le seul que les deux scénarios e2e acceptent.
- **Vulnérabilités npm** : 3 alertes dans les dépendances de développement, déjà présentes en T-046.
- **Mesures** : rendu logiciel seulement ; le chargement et le rendu restent à confirmer sur un vrai PC.
- **Manette** : pas de manette, la spécification B1 n'en prévoit pas.
- `playwright install` n'a jamais été lancé.

## Retour de la revue de pôle (cycle 1) : corrections B1 et R2

> Texte rendu par `gameplay-programmer` le 2026-12-06 après `REVUE_T-047.md` (défavorable, B1 bloquant), résumé par la Coordination.

- **B1 (verrouillage du pointeur)** : le jeu ne reste plus jamais en regard libre.
  - Un clic qui démarre ou reprend la partie demande le verrouillage. En cas de refus, la partie continue en regard au glisser avec une ligne d'aide, et chaque clic sur la vue redemande le verrouillage. Il n'y a plus de bascule définitive ; un refus dès le départ suit la même règle.
  - `game/src/main.js` :
    - `refusals` et `lockPending` sont supprimées ;
    - `requestLock()` (l. 95) ne sort plus en mode libre ;
    - `lockRefused()` (l. 104) est idempotente et ignore un refus tardif arrivé après un succès ;
    - `setLockMode()` et `freeHint()` (l. 108, 114) affichent la ligne d'aide sur événement ;
    - un `mousedown` sur la vue (l. 121) redemande le verrouillage dans le geste de l'utilisateur ;
    - la perte du verrouillage en cours de partie mène toujours à la pause.
  - `game/src/ui/hud.js` : `#free-look` (l. 35) et `freeLook(on)` (l. 130).
  - Texte : une seule ligne ajoutée en fin de `docs/design/data/b1_textes.csv` (l. 87), `regard_libre`, non gelée, texte approuvé par la Coordination : « Cliquez pour reprendre la souris, ou cliquez et glissez pour regarder. » `npm run sync-data` a été lancé. Contrôle de la Coordination : le diff du CSV ne montre que cette insertion.
- **R2 (recouvrement du HUD)** : `game/src/index.template.html` :
  - `#hud-top` limité à `calc(100% - 280px)` ;
  - `#heat` de taille fixe (304×68 px) ;
  - `#hud-bottom` limité à `min(900px, calc(100% - 680px))` ;
  - sous 1120 px de large, la ligne d'action et les invitations passent au-dessus de la jauge.
  - La nouvelle mesure repère bien l'ancien recouvrement (700, 800 et 1024 px).
- **Nouveaux tests** (`b1-game.cjs`, 15 contrôles de plus) :
  - §6b, scénario de la revue (accordé, Échap, refusé deux fois, puis accordé) : 9 contrôles ;
  - §6c, refus dès le départ : 5 contrôles ;
  - §6c, non-recouvrement du HUD à 10 tailles de fenêtre, de 700×600 à 1920×1080, avec les textes les plus longs.
- **Inventaire** : tests unitaires 97/97, `test:b1` 3/3, e2e b1-core 21/21, e2e b1-game 99/99, lint vert. `npm run all` donne le code 0 ; sa sortie remplace `NPM_ALL_T-047.txt`.
- **Poids** : 673 704 octets (0,64 Mio).
- **A5** : les sections `test:b1` de T-046 et de T-047 sont identiques (91 lignes, diff vide). `src/sim/` n'est pas touché.
- **Captures** : `b1-jeu.png` rafraîchie.
- **Limite** : si le cadre interdit pour de bon le verrouillage, chaque clic le redemande. Chromium écrit alors un message en console, invisible pour le joueur, et la ligne d'aide reste affichée.
