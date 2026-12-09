> **ESTRAN conservé dans l'historique Git (T-046, consigné avant tout retrait de code)** : dernier commit contenant ESTRAN jouable,
> déjà poussé sur la branche : `a235d493b92ff8a82790ab11e359a49bae49d137` (« T-043 : corrections du prototype P2 »).
> Restauration : `git checkout a235d493b92ff8a82790ab11e359a49bae49d137 -- game/`. Aucun tag Git.

# DERNIÈRE POSITION CONNUE : essai B1 (T-046 simulation et automates, T-047 prototype jouable)

Jeu web 3D (three.js 0.187.0, esbuild 0.28.2, JavaScript ES2022). Dépôt autonome : tout est dans `game/`.
Spécification : `docs/design/B1_SPEC.md` (v1.2) ; données : `docs/design/data/b1_*.csv` (source de vérité).

**État** : T-046 livre la **simulation** et les **automates de test** ; T-047 livre le **prototype jouable** (rendu, HUD, guidage,
formulaire de fin, stockage local) dans un fichier unique, `dist/derniere-position-b1.html` (produit par `npm run build`, non
versionné). Le rendu et l'interface lisent la simulation sans jamais la modifier.

```
npm ci             # dépendances exactes (package-lock.json)
npm run all        # npm ci + lint + build + tests unitaires + automates B1 + scénarios navigateur
npm run lint       # ESLint 10.14.0 (vraies erreurs seulement, aucune règle de style)
npm run test:unit  # tests Node de la simulation (sans navigateur)
npm run test:b1    # automates sur les graines 1-20, 21-40, robustesse 1001-2000, procédure de correction (environ 1 min)
npm run b1:report  # même rapport chiffré, sans assertion (options : lots | graines 1001-2000 [T=1.25] [C=0.97] | correction)
npm run test:e2e   # tests/e2e/b1-core.cjs puis tests/e2e/b1-game.cjs sur dist/derniere-position-b1.html (après npm run build)
npm run perf:load  # chargement à froid, méthode de T-041 (5 essais, rendu logiciel : indicatif) ; hors de npm run all
npm run sync-data  # recopie les 7 docs/design/data/b1_*.csv dans data/ (ne jamais éditer data/ à la main)
```

## Simulation (`src/sim/`, pure, 30 Hz)

Ni three.js, ni DOM, ni horloge murale, ni `Math.random` (`tests/unit/sim-purity.test.js`). Un appel à `sim.step(input)` avance
d'exactement un pas (`hz = round(1/sim_pas)`, pas réel 1/30 s). Tous les nombres de règle viennent des CSV (`src/data/load.js` :
`rule()`, `botParam()`, `text()` échouent si une valeur manque).

| Fichier | Rôle |
|---|---|
| `sim.js` | `createSim(data, { seed })` : pas de simulation dans l'ordre du §6.7 (déplacement ou action, pertes continues, pertes et gains ponctuels, plancher, fin : froid, trop tard, victoire), journal (`sim.events`, `sim.subscribe`), échantillons chaque seconde, `quit()` (arrêt volontaire), `telemetry()` |
| `world.js` | Versant du §2 : lieux (miroir de la fourche autour de x(K)), couloirs, places, combe, ravin, zone marchable, mur souple, exposition du tronçon le plus proche, itinéraires |
| `weather.js` | Paliers, rafales (calendrier tiré par la graine), opacité des traces |
| `rescue.js` | Tirages de la graine (générateurs `monde` et `pont` séparés), randonneur (vu, appel, dégagement, thermos, suivi), pont et chutes, fond du ravin (couloir de la largeur des couloirs, bords en mur souple : T-048), étapes, événements du §7.1, choix observés |
| `planner.js` | Prévisions du prudent (§12.2), mêmes calculs que le modèle du designer |
| `bot.js` | Les trois automates, **et aucun autre** : `prudent`, `imprudent`, `passif` |
| `telemetry.js` | Temps mort (§7.1) et résumé de partie |
| `seed.js` | Graine d'une partie : toujours tirée au hasard, `?seed=N` seulement avec `?test=1` (cas limite 18) |
| `env.js`, `stepper.js`, `rng.js`, `util.js` | Pas et vitesses ; accumulateur de pas fixe ; générateur à graine ; outils (repris du socle) |

Entrée d'un pas (`NEUTRAL_INPUT`) : `moveF`, `moveR` (de -1 à 1), `yaw` (radians, 0 = nord, positif vers l'ouest : rotation de la
caméra three.js avec `z = -y`), `run` (Maj maintenue), `act` (E), `call` (Espace), `thermos` (1 ou 2) : appuis du pas (fronts),
produits par la couche de saisie de T-047. Repère : x vers l'est, y vers le nord, porte du refuge en (0, 0).

État lisible pour T-047 (`sim.state`) : `heat`, `victimTime`, `stage`, `back` (retour), `thermos`, `player` (`x`, `y`, `yaw`,
`exposure`, `running`, `pushS`), `victim` (`x`, `y`, `seen`, `cleared`, `following`), `call` (`responseUntil`, `noResponseUntil`),
`action`, `bridge`, `ravine`, `weather` (`level`, `gust`, `traceOpacity`), `choices`, `bonnetDir`, `outcome`, `cause`, `t`.
Événements du journal (`type`, `sub`, `id`) : `decision`, `indice`, `repere`, `danger` (`vent`, `pont`, `chute`, `couloir`),
`appel` (`reponse`, `sans_reponse`), `decouverte` (`vu`, `degage`), `meteo` (`palier`, `rafale`), `etape`, `choix`, `plancher`,
`bord`, `course_duo`, `fin`. Seuls les sept premiers (et `appel` avec réponse) comptent pour le temps mort (`isGameEvent`).

## Automates et rapport (`tests/b1/`)

Les automates mesurent la difficulté et le rythme, pas l'amusement. `lib.js` (lots, agrégats, seuils de `b1_automates.csv`,
robustesse, procédure de correction du §12.5), `worker.mjs` (parties en parallèle, `worker_threads`), `report.mjs` (rapport),
`automates.test.js` (assertions). Si un seuil tombe ou si le passif gagne plus de 10 %, la tâche revient au `game-designer` :
les seuils ne sont jamais recalés ici.

## Prototype jouable (T-047)

Ouvrir `dist/derniere-position-b1.html` dans un navigateur (aucune requête réseau, aucun son). Écrans : accueil, mission, pause,
question d'arrêt, fin avec formulaire (identique après victoire, défaite et arrêt), réouverture d'une séance non répondue.

Commandes : Z/W ou flèche haut (avancer), S ou flèche bas (reculer), Q/A ou flèche gauche, D ou flèche droite (pas de côté),
souris (regarder ; le pointeur est verrouillé par le clic de départ ou de reprise ; s'il est refusé, le jeu passe en regard au
glisser, affiche la ligne `regard_libre` et redemande le verrouillage à chaque clic sur la vue), Maj maintenue (courir),
E (agir), Espace (appeler), 1 et 2 (thermos), X (arrêter : O pour confirmer, N ou Échap pour reprendre), Échap (pause si le
pointeur n'est pas verrouillé). Les touches sont lues par position (`KeyboardEvent.code`) : AZERTY et QWERTY marchent.

| Fichier | Rôle |
|---|---|
| `main.js` | Écrans, boucle d'images (pas fixe de 30 Hz par `createStepper`, interpolation de la pose), verrouillage du pointeur, pause sur perte de focus, arrêt volontaire, fin, séance, crochets de test |
| `render/scene.js` | Vue three.js : relief, teinte des zones, rochers, indices et randonneur, traces, pont, ravin, refuge, jalons, neige, traînées de vent, brouillard et ciel par palier ; `compile()` au démarrage (aucun shader compilé en jeu) |
| `render/zones.js` | Partie pure de la vue (sans three.js) : classes de zone et relief calculés avec la géométrie de la simulation (`createWorld`, `b1_troncons.csv`, largeur des couloirs, combe), cellules des traînées, emplacements des rochers (critère A4) |
| `render/look.js` | Constantes d'aspect (couleurs, intensités, tailles) : rendu seulement, aucune valeur d'équilibrage |
| `ui/input.js` | Clavier (par `code`), souris, fronts des appuis par pas |
| `ui/hud.js` | Objectif, compteur, ligne d'aide du regard libre, chaleur, action suivante, invitations, repère et flèche de réponse, voile de rafale, rappel « X : arrêter » |
| `ui/guidance.js` | Guidage pur du §9.3 (objectif, action, repère) et invitations ; testé sous Node |
| `ui/form.js`, `ui/session.js` | Formulaire de fin (questions et réponses du critère T-044 mot pour mot), ligne à recopier au format figé, copie, séance et stockage local `dpc-b1-v1.2` (chaque accès dans un `try`/`catch` : jouable sans stockage) |
| `ui/url.js` | Lecture de l'adresse qui ne lève jamais d'exception (critère A2) ; `?seed=` lu seulement avec `?test=1` (cas 18) |
| `ui/format.js` | Minutes `M:SS`, chaleur affichée, gabarits de texte |

Tous les textes affichés viennent de `data/b1_textes.csv`. Crochets de test : `window.__b1` **seulement avec `?test=1`** (`play`,
`telemetryOf`, `state`, `guide`, `invites`, `setBot`, `setManual`, `advance`, `line`, `session`, `info`, `lookAt` : rendu seulement).

Scénarios navigateur (Playwright et Chromium préinstallés : ne jamais lancer `playwright install`) :
`tests/e2e/b1-core.cjs` (fichier unique, pas de réseau, crochets cachés, cas 18, mêmes parties et même télémétrie complète que sous
Node : critère A3) et `tests/e2e/b1-game.cjs` (licence MIT complète : A1 ; adresses malformées : A2 ; partie prudente jusqu'à la
victoire et au formulaire, partie imprudente jusqu'à la défaite, arrêt volontaire et minute exacte, focus clavier, pause, stockage
bloqué, cas 3 et 5 de réouverture, verrouillage du pointeur accordé, refusé deux fois puis accordé de nouveau ou refusé dès le
départ, aucun recouvrement du HUD de 700 à 1920 px de large ; fond du ravin de T-048 : touches réelles, mur souple, sortie, yeux,
appels de dessin, sortie par P puis retour par le fond, rochers du ravin ; séance répondue de la version précédente). Captures
1280×720 : `captures/b1-accueil.png`, `captures/b1-jeu.png`, `captures/b1-formulaire.png`, `captures/b1-ravin-*.png` (copiées
depuis `captures/.tmp/`, que les scénarios réécrivent à chaque passage).

## Retiré en T-046

Le code actif d'ESTRAN (simulation de l'île, marée, la Laisse, rendu, audio, interface, tests et données) est retiré de `src/`,
`tests/`, `scripts/` et `data/` ; il reste dans l'historique Git (voir l'encadré en tête). Les captures versionnées de `captures/`
(images d'ESTRAN citées par des rapports archivés) ne sont pas du code et restent en place.
