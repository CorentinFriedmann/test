> **ESTRAN conservé dans l'historique Git (T-046, consigné avant tout retrait de code)** : dernier commit contenant ESTRAN jouable,
> déjà poussé sur la branche : `a235d493b92ff8a82790ab11e359a49bae49d137` (« T-043 : corrections du prototype P2 »).
> Restauration : `git checkout a235d493b92ff8a82790ab11e359a49bae49d137 -- game/`. Aucun tag Git.

# DERNIÈRE POSITION CONNUE : essai B1 (T-046, noyau de simulation et automates)

Jeu web 3D (three.js 0.187.0, esbuild 0.28.2, JavaScript ES2022). Dépôt autonome : tout est dans `game/`.
Spécification : `docs/design/B1_SPEC.md` (v1.1) ; données : `docs/design/data/b1_*.csv` (source de vérité).

**État** : T-046 livre la **simulation** et les **automates de test**. Le prototype jouable (rendu, HUD, guidage, formulaire de fin,
stockage local) est **T-047** ; d'ici là, `src/main.js` et `src/index.template.html` sont une page **provisoire** (voir plus bas).

```
npm ci             # dépendances exactes (package-lock.json)
npm run all        # npm ci + lint + build + tests unitaires + automates B1 + scénario navigateur
npm run lint       # ESLint 10.14.0 (vraies erreurs seulement, aucune règle de style)
npm run test:unit  # tests Node de la simulation (sans navigateur)
npm run test:b1    # automates sur les graines 1-20, 21-40, robustesse 1001-2000, procédure de correction (environ 1 min)
npm run b1:report  # même rapport chiffré, sans assertion (options : lots | graines 1001-2000 [T=1.25] [C=0.97] | correction)
npm run test:e2e   # tests/e2e/b1-core.cjs sur dist/derniere-position-b1.html (après npm run build)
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
| `rescue.js` | Tirages de la graine (générateurs `monde` et `pont` séparés), randonneur (vu, appel, dégagement, thermos, suivi), pont et chutes, fond du ravin, étapes, événements du §7.1, choix observés |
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

## Page provisoire (T-046 → T-047)

`src/main.js` affiche le titre et la graine tirée ; avec `?test=1`, il expose `window.__b1` (`play(profil, graine)`, `createSim`,
`runBot`, `summarize`) pour `tests/e2e/b1-core.cjs` (même résultat dans le paquet qu'avec Node, fichier unique, pas de réseau).
Elle n'importe pas three.js. `npm run build` écrit `dist/derniere-position-b1.html`. T-047 réécrit `main.js`, le gabarit, et crée
`src/render/`, `src/ui/` et les scénarios Playwright du jeu complet.

## Retiré en T-046

Le code actif d'ESTRAN (simulation de l'île, marée, la Laisse, rendu, audio, interface, tests et données) est retiré de `src/`,
`tests/`, `scripts/` et `data/` ; il reste dans l'historique Git (voir l'encadré en tête). Les captures versionnées de `captures/`
(images d'ESTRAN citées par des rapports archivés) ne sont pas du code et restent en place.
