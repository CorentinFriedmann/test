# Rapport de remise : T-045, archivé par la Coordination

> Texte rendu par `game-designer` le 2026-11-30, résumé fidèlement par la Coordination.

## Fichiers (nouveaux, aucun autre fichier touché)
- `docs/design/B1_SPEC.md` (707 lignes, 18 sections, bandeau « ne pas transmettre au propriétaire avant l'essai »).
- `docs/design/data/b1_regles.csv` (67 valeurs), `b1_expositions.csv`, `b1_meteo.csv` (3 paliers), `b1_lieux.csv` (31 lieux),
  `b1_troncons.csv` (33 tronçons), `b1_automates.csv` (3 profils, graines 1-20 et 21-40), `b1_textes.csv` (80 textes, lignes du formulaire marquées GELÉ).
- Colonnes `unite` et `commentaire` partout ; les 7 CSV sont relus sans erreur par `game/src/data/csv.js`. Raisons, questions, réponses, format
  et exemple de la ligne vérifiés par script, identiques caractère par caractère au §7.1 de `CONCEPT_B_WEB.md`. Aucun texte « attendez ».

## Mission en chiffres
- Terrain ≈ 120 m × 240 m, couloirs de 10 m et une combe (disque de 60 m). Crête 59,7 m (27,6 m exposés) ou vallon 94,5 m (19,5 m exposés) ;
  fourche avec gant sur la bonne trace (côté tiré par la graine ; fausse trace +63,3 m aller-retour) ; pont de neige 14 m ou détour 61,7 m ;
  retour par le pont ou les rochers, descente de 80 m, puis crête ou vallon.
- Chaleur 100 ; pertes 0,05 / 0,16 / 0,80 par s (abri / normal / exposé), ×1,2 au palier 2, ×1,35 au palier 3, ×2 en courant, ×1,5 en rafale ;
  appel −2 ; chute −25 % seul, −20 % à deux ; thermos +20.
- Temps du randonneur 350-410 s selon la graine, double perte à deux en zone exposée ; chute à deux −50 s ; thermos +90 s.
- Vitesses : marche 2,0 m/s, course 2,5 m/s, retour en duo 1,4 m/s (course impossible).
- Météo : paliers à 0:00, 0:45, 1:30 ; au palier 3, rafale toutes les 12-16 s, traces effacées en 20 s.
- Randonneur à 28-48 m du bonnet (< 70° du nord) ; visible à 5 m sans réponse ; appel porté à 40 m. Pont : cède à 0,35 (marche), 0,55 (course), 0,50 (à deux).
- Profil de référence : fanion 0:37, pont 1:22, bonnet 1:41, découverte 2:00, fin 4:55 (4:18 à 5:39).
- Aucune fin avant 3:00 : victoire la plus rapide 3:44 par les distances, plus un plancher (chaleur ≥ 5, son temps ≥ 20 s avant 3:00).
- Aucun choix dominant (§8) : coûts par option, taux d'échange 0,22 à 0,46 point de chaleur par seconde de son temps, seuils de bascule des ponts
  (51 à l'aller, 72 au retour) ; chez le prudent, l'option la moins choisie l'est dans au moins 15 % des parties.

## Automates (`b1_automates.csv`)
| | Prudent | Imprudent | Passif |
|---|---|---|---|
| Victoires sur 20 | ≥ 18 | ≤ 2 | ≤ 2 |
| Durée | 4:00 à 6:00 | ≥ 3:00 | ≥ 3:00 |
| Temps mort | ≤ 20 s | ≤ 20 s | mesuré |
| Plancher utilisé | 0 | 0 | 0 |

Les automates mesurent la difficulté et le rythme, pas l'amusement (écrit dans le document). Prévision d'un modèle Python simplifié, hors dépôt :
prudent 19/20 et 20/20 (99,1 % et 98,4 % sur 1 000 parties) ; imprudent 0 % (mort de froid entre 3:28 et 3:50) ; passif 0/20 (0,7-0,9 %) ;
temps mort ≤ 16,1 s, mais 28,5 s sans les rafales ; plancher jamais atteint.

## Fichiers de `game/src` (§15)
- T-046 : `scripts/sync-data.mjs`, `scripts/gen-data.mjs` (CSV `b1_*`) ; `src/data/load.js` réécrit ; `src/sim/world.js`, `weather.js`, `rescue.js`,
  `planner.js` nouveaux ; `sim.js`, `bot.js`, `env.js` réécrits ; `tide.js`, `threat.js`, `island.js`, `reach.js`, `walk.js` retirés ;
  tests `tests/unit/b1-*.test.js`, `tests/b1/automates.test.js`.
- T-047 : `src/ui/guidance.js`, `hud-model.js`, `hud.js` réécrits ; `input.js` modifié ; `form.js` nouveau ; `scene.js`, `quality.js`, `shaders.js`
  réécrits ; `laisse.js`, `threat-cues.js` retirés ; `src/audio/` plus importé ; `main.js`, `index.template.html` réécrits ; sortie
  `derniere-position-b1.html` ; tests `tests/e2e/b1-*.cjs`.

## Correspondances
Critères d'acceptation (§17.1) : mission §1-§7 ; CSV et parité §0.4 ; textes §9 ; contrôles, HUD, 18 cas limites, fichiers §4.2, §10, §13, §15 ;
automates §12 ; formulaire §11 ; périmètre §0.2. Exigences de la Boss (§17.2) : ≥ 3:00 §6.7 et §3.3 ; temps mort §7 ; aucune impasse
(« Pas de réponse : il est plus loin. ») §6.4 ; pont §6.3, §8.2, §8.5 ; pause page masquée (cas limite 1) ; aucune réponse présélectionnée,
minute gardée en stockage local §11.3, §11.5 ; R3 et R4 §11, §12.

## Points à trancher (§18)
1. Retour long (2:52 en duo) ; seuils des automates tenus seulement à ±5 % : les corrections « difficulté » et « tension » du critère §7.5
   seraient d'environ ±5 % au lieu de ±25 % ; si T-046 s'écarte du modèle de plus de 5 %, un seuil peut tomber et la tâche revient au designer.
2. Les rafales tiennent la règle des 20 s au palier 3 (28,5 s sans elles au retour).
3. Thermos sur les touches 1 et 2 (une entrée de plus que les 5 commandes du concept).
4. Plancher avant 3:00 : règle, pas distance.
5. Page fermée après la fin mais avant les réponses : garder l'issue réelle.
6. Définition de « fini » affichée sous les raisons (texte du §7.1, une ligne de plus).
7. Zone jouable plus petite que l'ordre de grandeur du concept.
8. Courir est presque toujours un mauvais échange.
9. Script du modèle de contrôle à ajouter dans `docs/design/outils/` si la revue le demande.
Autre écart : piliers propres à B non écrits ; chaque mécanique cite les hypothèses H1 à H5 du concept.
