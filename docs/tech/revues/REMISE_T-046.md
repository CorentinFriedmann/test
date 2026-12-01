# Rapport de remise : T-046, archivé par la Coordination

> Texte rendu par `gameplay-programmer` le 2026-12-01, résumé fidèlement par la Coordination. Sortie complète de `npm run all` :
> `docs/tech/revues/NPM_ALL_T-046.txt` (copiée par la Coordination depuis le dossier temporaire de l'agent).

## 0. ESTRAN conservé
Dernier commit d'ESTRAN jouable, présent sur la branche locale et distante : `a235d493b92ff8a82790ab11e359a49bae49d137`
(« T-043 : corrections du prototype P2 »). Restauration : `git checkout a235d493b92ff8a82790ab11e359a49bae49d137 -- game/`. Aucun tag.
Consigné en tête de `game/README.md` avant tout retrait.

## 1. Résumé
- Simulation de `docs/design/B1_SPEC.md` v1.1 dans `game/src/sim/` : pure, 30 Hz, déterministe à graine ; règles lues dans les 7 `b1_*.csv`
  (`npm run sync-data`, embarquées par `gen-data`).
- Trois automates (prudent, imprudent, passif). Tous les seuils de `b1_automates.csv` tiennent (1-20, 21-40, robustesse 1001-2000).
  Passif : 2,3 %. Paires de correction du §12.5 calculées. **Les automates mesurent la difficulté et le rythme, pas l'amusement.**
- Code actif d'ESTRAN retiré, sans archive ; page provisoire minimale jusqu'à T-047.

## 2. Fichiers
- Créés : `src/sim/{world,weather,rescue,planner,telemetry,seed}.js`, `src/data/tables.js`, `data/b1_*.csv` (sync), tests
  `tests/unit/b1-{world,sim,cases,bot,determinism}.test.js`, `tests/b1/{lib.js,worker.mjs,report.mjs,automates.test.js}`, `tests/e2e/b1-core.cjs`.
- Réécrits ou modifiés : `src/sim/{sim,bot,env}.js`, `src/sim/util.js` (sin/cos/atan2 déterministes), `src/data/load.js`,
  `scripts/{sync-data,gen-data,build}.mjs` (sortie `dist/derniere-position-b1.html`), `eslint.config.js`, `package.json`, `package-lock.json` (nom),
  `src/main.js`, `src/index.template.html` (page provisoire), `tests/unit/{data.test.js,helpers.js}`, `tests/e2e/harness.cjs`, `README.md`.
- Conservés : `src/sim/{stepper,rng}.js`, `src/data/csv.js`, `tests/unit/sim-purity.test.js`.
- Retirés (ESTRAN) : `src/sim/{island,reach,threat,tide,walk}.js`, `src/audio/` (8 fichiers), `src/render/`, `src/ui/`, `scripts/captures.mjs`,
  `data/{maree,maree_effets,menace,monde,stations}.csv`. Tests retirés : `tests/unit/` 105 cas (audio-engine, audio-start, audio, guidance, island,
  render, sim, threat-cues, threat, tide, `fake-audio.js`) ; 5 cas ESTRAN de `data.test.js` remplacés par 9 cas B1 ; `tests/p2/` 10 cas et outils ;
  `tests/e2e/` 176 contrôles (audio, guidance, p2, render, run). Scripts npm retirés : `test:p2`, `p2:report`, `p2:audio-cpu`, `p2:timing`, `captures`,
  `test:render`, `test:p2file`, `test:audio`, `test:guidance` ; ajoutés : `test:b1`, `b1:report`.
- Provisoire jusqu'à T-047 : page qui affiche le titre et la graine, `window.__b1` seulement avec `?test=1`, sans three.js ; `b1-core.cjs` (fichier unique
  de 63 Kio, aucune requête réseau, crochets cachés sans `?test=1`, cas limite 18, parité paquet / Node sur 4 parties). Emplacement de la licence
  three.js à remettre par T-047.
- Laissés hors périmètre : `game/captures/` (images ESTRAN citées par des rapports), `prototypes/estran-poc/`, CSV ESTRAN de `docs/design/data/`.

## 3. Critères
1. ESTRAN conservé puis retiré : fait. 2. Simulation conforme, pure, déterministe (journal identique, même résultat Chromium/Node), 30 Hz, sans nombre
codé en dur : fait. 3. Automates ≥ 20 graines, 3 profils, sans calibrage : fait. 4. 65 tests unitaires (déterminisme, victoire, défaites, plancher,
aucune fin avant 3:00, victoire la plus rapide 3:44, cas limites 6 à 18 du §13 ; 1 à 5 relèvent de T-047). 5. `npm run all` vert, sans
`playwright install`, ni son ni rendu. 6. Revue du technical-director : à faire.

## 4. Automates
| Lot | Prudent | Imprudent | Passif |
|---|---|---|---|
| 1-20 | 20/20, 4:26 / 4:44 / 5:15, temps mort 15,7 / 18,9 / 18,9 s | 0/20 (froid), 3:26-3:47 | 0/20, 4:31-6:45 |
| 21-40 | 20/20, 4:10 / 4:38 / 5:11 | **2/20 (pile au seuil)** | 1/20 |
| 1001-2000 | 1000/1000, **4:01** / 4:44 / 5:30 | 2/1000 | 23/1000 |

Temps mort : global, hors rafales et paliers, au retour (prudent 18,9 s au retour). Plancher jamais touché. Choix du prudent proches du modèle
(ex. étape 1 crête/vallon 682/318 contre 667/333). Paires de correction : base T 1,00 / C 1,00 tient (1000/2/23) ; **difficulté T 1,25 / C 0,99**
(modèle C 0,97) ; **tension T 0,75 / C 1,00**, robustesse prudent **939** pour un seuil de 930 (modèle T 0,76). Aucun écart > 0,05.

## 5. `npm run all`
`npm ci` (3 vulnérabilités déjà présentes, lockfile inchangé hors nom), ESLint 0 erreur, build 63 KiB, unitaires 65/65, `tests/b1` 3/3 (44 s),
e2e `b1-core` 17/17. Durée 51 s, code 0.

## 6. Écarts avec le modèle et interprétations
1. Exposition dans la combe (§2.2 ambigu) : couloir d'abord, sinon « normal » ; le couloir abrité T39 s'étend dans la combe, ≈ 1 point de chaleur gagné
   par l'imprudent → 2/20 sur 21-40, 2/1000 en robustesse. **À trancher par le designer.**
2. Balayage du passif limité à la combe (points hors zone marchable au §12.3).
3. Course du prudent appliquée au terrain sous les pieds (jamais en zone exposée ni sur le pont).
4. Planificateur : plans sûrs classés d'abord (au lieu de −1,0 au score) ; reproduit les exemples du §8.4.
5. **Durée minimale du prudent en robustesse : 4:01 (marge 1,7 s ; modèle 4:09)** ; 3 parties sur 1 000 sous 4:10, aucune sous 4:00. Le seuil de
   durée ne s'applique qu'aux lots de 20.
6. Fond du ravin : piste de 2 × 24 m le long de l'axe du pont.
7. Déterminisme entre moteurs : `Math.sin/cos/atan2` diffèrent au dernier bit entre Node et Chromium ; versions fdlibm dans `util.js` et test qui
   interdit les fonctions dépendantes du moteur dans `src/sim/`. Proposition : l'ajouter au §5 de `NORMES_CODE.md`.
8. Minute : `t = pas / hz` (1/30 s exact) ; le §11.2 dit « pas × sim_pas » (0,1 % d'écart).
9. Événements ajoutés hors temps mort : `etape`, `choix`, `plancher`, `bord`, `course_duo`.

## 7. Imprécisions de la spécification (non modifiée)
§2.2 combe ; §12.3 balayage ; §11.2 formule de la minute ; §14 échantillonnage « chaque seconde » sans CSV ; §2.2 places de P et Q qui se chevauchent.

## 8. Limites
Constantes non-règles (`SLIDE_DEG`, `ARRIVE_EPS`, fdlibm). Mur souple à juger en T-047. Appels possibles au retour. Documents techniques
périmés (ARCHITECTURE §2/§4/§5, NORMES_CODE §5/§8, BUDGETS, PIPELINE_WEB, LICENCES) non modifiés. Exécuté seulement dans Chromium headless.

## 9. À arbitrer (non bloquant)
Exposition dans la combe (imprudent au seuil sur 21-40) ; marge de 1,7 s du prudent en robustesse.
