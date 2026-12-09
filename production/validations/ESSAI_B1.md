# Essai B1 (DERNIÈRE POSITION CONNUE) : lecture de la Boss

- **Date** : 2026-12-09
- **Pièce lue** : `docs/qa/REPONSES_B1.md` (ligne recopiée et message du propriétaire, consignés mot pour mot par la Coordination)
- **Critère appliqué** : `docs/vision/CONCEPT_B_WEB.md` v1.2, §7 (gelé par `production/validations/T-044.md`, qui fait foi en cas d'écart)
- **Version jouée** : page publiée le 2026-12-06 (version 4), construite sur un code identique à `821076c`. Au commit actuel `0c668de`, `git diff 821076c` est vide sur `game/src`, `game/data`, `game/scripts`, `game/package*.json` et `docs/design/data`. Mon `npm run build` redonne **673 704 octets**, la taille publiée.
- **Mode** : économe. Ce document dépasse une page parce qu'il contient le texte exact du message au propriétaire et la fiche T-048, à la demande de la Coordination.
- **Verdict** : **NON CONCLUANT (essai invalide)**. Cause au sens du §7.5 : **panne technique**, prouvée (reproduite à partir de la graine et de l'étape).

> **Ne pas transmettre au propriétaire** : ce document décrit le jeu, la sortie du ravin et la règle de lecture. Avant le nouvel essai, il ne doit rien savoir de cela (§7.2, §7.8). Seule exception : le texte de la section 5, fait pour lui être envoyé.

---

## 1. Verdict selon la table du §7.3, appliquée à la lettre

| Champ | Valeur recopiée |
|---|---|
| Partie lue | P1, seule partie de la première séance (« séance : 1 partie, 1:38 ») : aucune « dernière » ne peut la remplacer |
| Issue · minute · étape | `arrêtée` · 1:38 · 3/6 |
| Raison | `bug ou technique` |
| Q1 / Q2 / Q3 | `en partie` / `non` / `peut-être` |
| Graine | 87138 |
| Phrase libre | « Je suis tombé dans le précipice pas réussi à sortir » |

- **Cas ramenés avant la table** : aucun. La raison n'est ni `autre` ni `fini`, et le formulaire est présent.
- **Règle 1** : « Raison `bug ou technique`, à toute minute » est **vraie**. Le verdict est donc **NON CONCLUANT (essai invalide)**. Comme le veut le §7.3, la première règle vraie décide : les règles 2 à 10 ne sont pas lues.
- **Ce que je ne fais pas** :
  - Je ne requalifie pas la raison en `pas compris`, ce qui donnerait la règle 3, ÉCHOUÉ avant 2:00. Ce serait une interprétation. Le §7.2 interdit aussi qu'une phrase libre change le verdict.
  - Je ne lis pas Q3 = `peut-être` (règle 10), parce que la règle 1 passe avant. Pour qu'on ne se raconte pas d'histoire en interne : cette partie ne contient aucun signal favorable. Elle n'en contient pas non plus de défavorable : 1:38 bloqué dans un ravin ne dit rien de la tension ni de l'envie.
- **Ce qui suit (§7.4 et §7.5)** :
  1. La panne est corrigée, et rien d'autre : ni règle, ni texte, ni valeur (T-048, section 6).
  2. Puis **un seul** nouvel essai, lu avec le même critère v1.2 ; les deux réserves obligatoires du §7.8 restent dues sur tout FRANCHI.
  3. **Au second essai, tout NON CONCLUANT compte comme ÉCHOUÉ**, sauf une panne technique prouvée. Dans ce cas, la même version, corrigée de la panne seulement, est rejouée une seule fois. Si une panne survient encore, je rends compte au propriétaire, sans verdict sur le concept, et rien n'est lancé avant sa décision.

## 2. Faits établis sur la panne signalée

### 2.1 Méthode

J'ai utilisé la simulation sous Node (`createSim`, `createBot`, `createGuidance`) et la page construite dans Chromium sans affichage (`?test=1&seed=87138`, touches réelles, captures en 1280×720). Mes scripts et mes captures sont restés dans le dossier temporaire de la session, hors du dépôt. T-048 versera un test de reproduction durable.

Ce que je ne connais pas : les entrées exactes du propriétaire (trajet, allure, regard). Les faits ci-dessous viennent de la graine, de l'étape, du code et du rendu.

### 2.2 La chute : reproduite, et conforme à la règle (ce n'est pas la panne)

- **Tirages de la graine 87138** : bonne trace à l'ouest ; temps de départ du randonneur 6:43. Générateur du pont (`graine ^ hash('pont')`) :
  - **0,5223 au premier passage** : le pont **cède si l'on court** (seuil 0,55) et **tient si l'on marche** (seuil 0,35) ;
  - 0,2104 au deuxième passage : il cède quelle que soit l'allure.
- **Automates sur cette graine** :
  - le prudent marche sur le pont et ne tombe pas (P à 1:13, étape 4 à 1:24, victoire à 4:29) ;
  - l'imprudent court, tombe à 1:04 et ressort à 1:16 ;
  - un joueur qui marche jusqu'à P (1:17), puis court sur le pont, tombe à 1:20.
- **Conclusion** : « tombé dans le précipice » est l'effondrement du pont du §6.3, un risque prévu, annoncé à P par les fissures et par le texte « traversez en marchant, ou contournez par les rochers ». Le propriétaire a très probablement traversé en courant (ou traversé deux fois). **La chute est reproduite et elle est juste** (H3 : le pari).

### 2.3 Sortie du fond du ravin : ce que le joueur pouvait faire

Après la chute, le joueur est au fond, au milieu d'un trajet de 48 m (24 m de chaque côté). Le code (`src/sim/rescue.js`, `moveInRavine`) ne retient que **la part du déplacement dirigée d'une rive à l'autre** (axe nord-sud) et jette le reste. `src/sim/sim.js` (`move`) remet à zéro la poussée contre le mur : le message « Trop raide par là. » ne peut jamais s'afficher au fond.

Résultats mesurés sur la graine 87138, d'abord dans la simulation, puis contrôlés avec de vraies touches dans Chromium :

| Ce que fait le joueur au fond | Résultat |
|---|---|
| Avancer vers la rive nord (sens de la traversée), en marchant ou en courant | Sorti en **12,0 s**, étape 4 (la course n'y change rien, comme prévu) |
| Avancer vers la rive sud | Sorti en 12,0 s, retour à P (étape 3) |
| Avancer à 45° (nord-est) | Sorti en 17,0 s |
| **Avancer vers l'est (le long du ravin, vers les rochers) ou vers l'ouest** | **0,00 m en 30 s** ; aucun message |
| **Pas de côté (D ou Q), regard au nord** | **0,00 m en 30 s** ; aucun message. Dans Chromium, touche D pendant 10 s : 0,40 m, dû au léger écart du regard |
| Avancer à 80° du nord | 3 m en 30 s, toujours au fond |

Trois directions sur quatre ne font rien. Il n'y a ni « Trop raide par là. », ni mouvement de caméra : seule la neige bouge.

### 2.4 Ce que le joueur voyait

- **Textes** :
  - 3 s de « Le pont cède ! Vous tombez au fond du ravin. », puis 3 s de « Remontez par le couloir. », sans direction ;
  - **pendant tout le séjour au fond**, la prochaine action affiche « Le pont s'est effondré : passez par le fond du ravin, ou par les rochers. ». C'est la priorité 8, prévue pour un joueur au bord, sur la rive : le trajet du fond est projeté sur la ligne du pont, si bien que le joueur reste à 7 m au plus de P ou de Q ;
  - aucun repère (étapes 2 à 5) et aucune flèche.
- **Image** :
  - **Le couloir du §6.3 n'existe pas à l'écran.** `render/zones.js` creuse toute la bande du ravin à 7 m sous le sol, sauf le passage des rochers. Pendant la remontée, la caméra s'élève en ligne droite, dans le vide, vers la paroi.
  - Face à la rive visée, c'est-à-dire le regard au moment de la chute : **un mur gris uniforme qui remplit l'écran**.
  - Vers l'ouest : une longue tranchée plate, qui a tout d'un chemin.
  - Vers l'est : la tranchée et **les rochers**, ceux que nomme le texte.
  - Même aspect au palier 3 de la tempête (capture à 1:35).
- Le rendu du fond contredit donc la simulation : il dessine un sol où l'on ne peut pas marcher, et il ne dessine pas le seul chemin praticable. C'est l'inverse du critère A4 de T-047 (« ce que le joueur voit est exactement ce que la simulation fait »).
- **Temps passé au fond** : inconnu. La chute la plus précoce possible a lieu vers 1:00, et la partie s'arrête à 1:38 : de quelques secondes à environ 38 s. Avancer 12 s de suite vers une rive suffisait. Le propriétaire ne l'a pas fait : il n'avait aucune raison de le faire.

### 2.5 Qualification

- **Vraie panne, au sens du §7.5** : oui, sur les deux définitions. Elle est **reproduite par les agents à partir de la ligne** (graine, étape 3). Et c'est un **blocage visible de type « commande sans effet »** : on appuie, rien ne bouge, rien ne répond.
- **Ce n'est pas un plantage** : aucune erreur, aucun écran figé ; la simulation tourne et les deux sorties existent.
- **Nature** : un défaut de réalisation du fond du ravin (simulation de T-046, rendu de T-047) par rapport à la spécification. Le §6.3 dit « remonte par le couloir », et le §2.2 met un mur souple partout. Il y a deux défauts techniques et une conséquence :
  - **D1, commandes avalées** : toute poussée hors de l'axe d'une rive à l'autre est jetée en silence, sans glissement ni « Trop raide par là. », alors que le mur souple s'applique partout ailleurs (§2.2, cas limite 14).
  - **D2, couloir absent du rendu** : la sortie est invisible, et une tranchée praticable en apparence (qui ne l'est pas) invite à aller le long du ravin, vers les rochers que nomme le texte.
  - **D3, texte d'action inadapté au fond** : c'est une conséquence de la projection sur la ligne du pont. Le texte et la table du §9.3 ne sont pas fautifs.
- **Défaut de lisibilité ?** En partie (D2, D3), mais la voie « lisibilité » du §7.5 est fermée : la raison donnée n'est pas `pas compris`. Elle n'est d'ailleurs pas nécessaire : D1 et D2 se corrigent sans toucher ni règle, ni texte, ni valeur. D3 n'est pas corrigé (voir 3.2).
- **Pourquoi personne ne l'a vu** :
  - les tests poussent toujours vers le nord au fond du ravin (`b1-cases.test.js`, regard à 0) ;
  - les automates avancent dans l'axe ;
  - ni la revue du directeur technique ni mes captures de T-047 (départ, randonneur trouvé, retour) ne passaient par la chute.

  **Je l'ai laissée passer en validant T-047.** T-048 impose donc des contrôles dans toutes les directions et des captures au fond du ravin.

## 3. Ce qui doit être corrigé, par qui, dans quelles limites

### 3.1 Qui

`gameplay-programmer` (auteur de T-046 et de T-047), revue de pôle du `technical-director`, puis ma revue. Tâche **T-048** (section 6), à lancer tout de suite : aucune décision du propriétaire n'est nécessaire.

### 3.2 Quoi, et rien d'autre (§7.5 : « la panne est corrigée ; aucune règle, aucun texte, aucune valeur ne change »)

- **D1** : au fond du ravin, plus aucune commande sans effet. Le joueur se déplace, ou bien il reçoit la réponse du mur souple **déjà spécifiée** (glissement, puis « Trop raide par là. » au bout de `borne_message_delai`). C'est une règle et un texte existants, que le code n'appliquait pas au fond : **ce n'est pas un changement de texte**.
- **D2** : le couloir de remontée vers chaque rive est dessiné, seulement dans l'état où la simulation le rend praticable (pont effondré). Hors du couloir, le fond n'a pas l'air d'un sol praticable, et la caméra suit le sol dessiné.
- **D3 n'est pas corrigé** : la table du §9.3 et `guidance.js` ne bougent pas. Changer une condition d'affichage, ce serait changer une règle du guidage. Risque résiduel accepté : une fois D1 et D2 corrigés, le texte ne piège plus personne, puisque le couloir se voit et que pousser vers les rochers répond « Trop raide par là. ».
- **Nouvel essai** : la version de T-047, corrigée de T-048 seulement. Même lien (version 5), même message que dans `T-047.md`, mot pour mot, bloc « En pratique » compris. La Coordination refait les contrôles de publication de `T-047.md`, avec la nouvelle taille consignée dans la validation de T-048. Après l'envoi, plus aucune republication jusqu'à la réception de la ligne.

## 4. La remarque sur les graphismes (« Mais les grapgismes sont horribles là par contre »)

- **Le verdict** : elle ne le change pas. Elle ne figure pas dans la ligne, et le §7.3 ne la lit pas.
- **Avant le nouvel essai** : elle ne change rien au jeu. La seule retouche visuelle autorisée fait partie de la panne : rendre le couloir visible au fond du ravin (D2). Pas d'habillage avant le nouvel essai, pour trois raisons :
  1. **Le critère gelé** veut un nouvel essai sur la même version, corrigée de la cause seulement. Il ne peut plus être modifié après l'essai (§7.5, §7.7).
  2. **La condition que le propriétaire a acceptée en choisissant B** le 2026-11-30 (`DECISIONS.md`) : prouver d'abord que 5 minutes amusent, avant de soigner le son et les visuels. Habiller avant la preuve, c'est l'erreur d'ESTRAN (§4 du concept).
  3. **Un jeu plus joli gonflerait Q3** sans prouver le plaisir, et coûterait plusieurs dizaines de sessions avant de savoir si le jeu tient.
- **Ce n'est pas une vraie décision à lui soumettre maintenant** :
  - c'est un avis, pas une instruction ;
  - il ne porte ni sur le concept, ni sur une dépense, ni sur une étape légale, ni sur un changement d'objectif ;
  - lui demander « voulez-vous de plus beaux graphismes avant de rejouer ? » appellerait un oui et casserait la mesure.
- **Ce qu'on en fait** :
  - Une phrase honnête dans le message du verdict (section 5) : les graphismes sont volontairement réduits au minimum. Je l'autorise malgré le « rien sur le jeu » du §7.2. Elle répond à sa remarque, elle est analogue au « pas de son, c'est normal », et elle ne dit rien de la façon de jouer ni de la règle de lecture.
  - Le message d'essai, lui, reste mot pour mot.
  - La remarque est consignée ici comme **le premier avis visuel du propriétaire**, point de départ de la phase visuelle si l'essai est FRANCHI. Rien n'est ajouté à `DECISIONS.md`, faute de décision.
  - Leçon de protocole : nous avions annoncé l'absence de son, pas les visuels réduits au minimum. On l'annoncera dès le premier message de tout futur essai.
- **Question de réserve**, à n'envoyer **que si** le propriétaire répond qu'il veut des graphismes soignés avant de rejouer (alors, et seulement alors, c'est une vraie décision) :

  > Vous préférez :
  > 1. Rejouer d'abord la version corrigée ; les graphismes seront travaillés ensuite, si le projet continue.
  > 2. Soigner d'abord les graphismes, puis rejouer : beaucoup plus long, et l'essai repart de zéro.
  >
  > Répondez 1 ou 2.

  **Je recommande 1.** Si le choix est 2, sa décision prime. Je lui dirai alors que le critère v1.2 ne s'applique plus tel quel : un nouveau critère est à écrire avant tout essai, et la phase visuelle est à chiffrer par le `producer`.

## 5. Message de la Coordination au propriétaire (texte exact)

À envoyer tel quel, maintenant, sans pièce jointe ni lien vers les documents du dépôt :

> Merci pour votre partie et pour votre réponse.
>
> Résultat : cet essai ne compte pas. Ce n'est ni une réussite ni un échec. Le jeu a eu un problème technique, et c'est de notre faute, pas de la vôtre : nous avons rejoué votre partie à partir de votre ligne, et au fond du ravin le jeu ne montrait pas le chemin pour remonter, et certaines directions ne répondaient pas.
>
> La suite : les agents corrigent ce seul problème, sans rien changer d'autre au jeu. Ensuite, nous vous enverrons le lien de la version corrigée pour un seul nouvel essai, avec les mêmes consignes que la première fois.
>
> Les graphismes : vous avez raison, ils sont volontairement réduits au strict minimum dans ce prototype, qui sert seulement à vérifier que le jeu est amusant. Ils seront travaillés dans une étape suivante, si le projet continue. Votre remarque est notée.
>
> Vous n'avez rien à faire pour l'instant.

**La Coordination ne peut pas tout lui dire maintenant.** Un second essai suit, lu avec le même critère, et avant lui le propriétaire ne doit rien recevoir sur le jeu ni sur la règle de lecture.

Elle peut dire :
- le résultat (l'essai ne compte pas) ;
- que la faute vient du jeu ;
- la suite (correction, puis un seul nouvel essai) ;
- la réponse sur les graphismes.

Elle ne dit pas avant le verdict du second essai :
- la règle de lecture et le poids de chaque réponse (Q1, Q2, Q3, seuil de 2:00, « peut-être ») ;
- que ce nouvel essai est le dernier et ce que donnerait un second NON CONCLUANT ;
- comment sortir du ravin, comment marche le pont, ou le rôle de la course ;
- ce document, la fiche T-048 et les captures.

Si le propriétaire pose une question sur le jeu, la seule réponse est celle du §7.2. Après le verdict du second essai, tout peut lui être dit.

## 6. Tâche de correction : T-048 (à écrire au backlog par la Coordination)

| T-048 | Correction de la panne du fond du ravin (essai B1, §7.5 « panne technique ») | gameplay-programmer | T-047, `ESSAI_B1.md` | À FAIRE |

### T-048 : Correction de la panne du fond du ravin (essai B1, §7.5 « panne technique »)
- **Assigné à** : `gameplay-programmer` · **Revue de pôle** : technical-director (code de game/) · **Dépend de** : T-047, lecture de l'essai (`production/validations/ESSAI_B1.md`) · **Jalon** : Essai B1, nouvel essai unique · **Statut** : À FAIRE
- **Contexte** : `ESSAI_B1.md` §2. Au fond du ravin, toute poussée hors de l'axe d'une rive à l'autre est jetée sans réponse (D1), et le couloir de remontée n'est pas dessiné (D2). Correction limitée par le §7.5 du critère gelé : la panne est corrigée ; aucune règle, aucun texte, aucune valeur ne change.
- **Livrables** : `game/src/sim/` (ravin seulement), `game/src/render/` (ravin seulement), `game/tests/unit/`, `game/tests/e2e/`, `game/captures/b1-ravin-*.png`, remise dans `docs/tech/revues/`.
- **Critères d'acceptation** :
  - [ ] **Reproduction** : un test unitaire, graine 87138, mène le joueur à P puis lui fait traverser le pont en courant. Le pont cède au premier passage (tirage 0,5223) ; en marchant, il tient. Le test passe avant et après la correction : la chute n'est pas la panne.
  - [ ] **Plus aucune commande sans effet au fond (D1)**. Le test unitaire couvre :
    - les situations : après une chute seul, après une chute à deux, et dans le passage par le fond après un effondrement, à l'aller comme au retour ;
    - les poussées : avancer avec le regard dans chacune des 8 directions (N, NE, E, SE, S, SO, O, NO), et pas de côté à gauche et à droite, regard au nord ;
    - le résultat attendu : en 2,5 s de jeu au plus, le joueur se déplace d'au moins 0,5 m, ou bien le journal reçoit l'événement `bord` (« Trop raide par là. »), comme partout ailleurs (§2.2, cas limite 14).
  - [ ] **Sortie inchangée** : pousser vers une rive fait toujours sortir en 24 m, à la marche ou au pas du duo, jamais en courant. Le test existant de `b1-cases.test.js` (nombre de pas exact) reste inchangé et vert. Les événements `danger couloir` sont identiques.
  - [ ] **Couloir visible et rendu conforme à la simulation (D2)** :
    - dans l'état « pont effondré » seulement, le relief dessine un couloir de remontée vers chaque rive ; hors du couloir, aucun fond plat qui ait l'air praticable ;
    - un test unitaire du relief (`render-zones.test.js`) le vérifie, comme le critère A4 de T-047 pour le reste du versant ;
    - au fond et pendant toute la remontée, les yeux restent à `hauteur_yeux` au-dessus du sol dessiné, à 0,5 m près (contrôle e2e par `info().ground`) ;
    - l'état « pont intact » n'est pas modifié.
  - [ ] **Touches réelles (e2e Chromium)** : graine 87138, chute, puis Q (ou A), D, et avancer regard à l'est. À chaque fois, un mouvement ou « Trop raide par là. » affiché en 2,5 s au plus. Ensuite, avancer vers la rive : sortie et étape 4.
  - [ ] **Captures 1280×720**, graine 87138, après la chute : regard vers la rive visée, vers l'autre rive, vers l'est, vers l'ouest, et à mi-remontée. Elles sont versées (`captures/b1-ravin-*.png`) et jointes à la remise. Depuis le fond, face à la rive visée, le couloir se voit sans texte (jugé par la Boss).
  - [ ] **Automates inchangés** :
    - résumés des trois profils identiques à ceux du commit `0c668de` (issue, durée au pas près, choix, temps morts, distance à 0,01 m près) sur les graines 1-20, 21-40 et 1001-2000 ;
    - paires de correction de T-046 identiques ;
    - parité Node / Chromium (A3) ;
    - `npm run all` exécuté réellement, code 0, sortie jointe.
  - [ ] **Budgets** :
    - fichier construit sous 1,5 Mio (nouvelle taille déclarée) ;
    - aucune requête réseau ;
    - aucun shader compilé en cours de partie (tout nouveau maillage passe par `compile()`) ;
    - au plus 3 appels de dessin de plus au fond du ravin qu'aujourd'hui (`info().calls`).
  - [ ] **Stockage (contrôle, sans changement de code)** : test e2e. Un navigateur qui contient la séance répondue de la version précédente (clé `dpc-b1-v1.2`) ouvre l'accueil et commence une nouvelle séance, dont la ligne commence par `B1 v1.2 · P1 :`.
  - [ ] **Remise** :
    - liste des fichiers modifiés ;
    - avant et après pour chaque ligne du tableau du §2.3 de `ESSAI_B1.md` ;
    - texte d'action affiché au fond, à mi-remontée et en haut (table du §9.3 inchangée) ;
    - captures ;
    - revue du technical-director avant la Boss.
- **Interdits (ce qui ne bouge pas)** :
  - **Aucune valeur** : `git diff` vide sur les sept `docs/design/data/b1_*.csv` et sur `game/data/` (probabilités du pont, 24 m, vitesses, pertes, rayons, largeurs).
  - **Aucun texte** : `b1_textes.csv` intact ; invites, HUD, accueil, pause, arrêt, fin et formulaire inchangés.
  - **Aucune règle** :
    - tirage du pont et effets de la chute ;
    - allure au fond (marche ou pas du duo, jamais la course) et exposition « normal » ;
    - événements du §7.1, étapes, plancher, fins de partie ;
    - guidage : table du §9.3 et `game/src/ui/guidance.js`, conditions comprises ; repère toujours absent aux étapes 2 à 5.
  - **Aucune mécanique nouvelle** : pas de sortie automatique, pas de téléportation, pas de touche d'escalade, pas de flèche ni de repère vers la sortie.
  - **Hors du ravin, rien** : aucun autre changement visuel (la remarque du propriétaire sur les graphismes n'est pas traitée ici), pas de son ; formulaire, ligne `B1 v1.2`, séance et stockage inchangés.
  - **Documents** : `docs/vision/CONCEPT_B_WEB.md`, `docs/design/B1_SPEC.md` et les validations ne sont pas modifiés. Fichiers touchés limités à `game/src/sim/rescue.js`, `sim.js`, `world.js`, `game/src/render/` et aux tests ; tout autre fichier est justifié dans la remise.
  - **Propriétaire** : rien ne lui est envoyé, et rien n'est publié avant ma validation de T-048.
- **Effort** : S à M, environ 3 sessions (production, revue de pôle, Boss).

## 7. Ce que j'ai fait et pas fait

- J'ai écrit ce fichier seulement. Je n'ai modifié ni le code, ni le backlog, ni aucun autre document, et je n'ai rien commité.
- `npm run build` a régénéré `game/src/data/generated.js` et `game/dist/derniere-position-b1.html`, sans différence suivie par Git.
- Je n'ai pas relancé `npm run all` : je n'ai rien changé au code.

VERDICT ESSAI B1 : NON CONCLUANT (essai invalide ; panne technique prouvée ; correction T-048, puis un seul nouvel essai)

## Arbitrage du 2026-12-09 : élargissement de la fiche T-048 (rochers suspendus hors du ravin)

- **2026-12-09, Boss** : OUI, le défaut des rochers suspendus au retour (`REMISE_T-048.md`, fin : 13 rochers de 0,37 à 3,35 m, déjà présents dans la version jouée au premier essai) entre dans T-048 comme correction de panne au sens du §7.5. C'est un défaut technique, le rendu contredit son propre relief, et sa correction ne change ni règle, ni texte, ni valeur. Le laisser dans le nouvel essai unique serait une faute.
- **Limite exacte** :
  - fichiers : `game/src/render/scene.js`, les fonctions pures déjà créées dans `game/src/render/zones.js` par C1, et les tests ;
  - seule change la hauteur de pose des rochers hors de la bande du ravin, recalculée sur le relief de l'état en cours, comme en C1 ;
  - emplacements (x, y), nombre, taille, rotation et teinte inchangés ;
  - dans les états de l'aller, poses identiques au bit près à `5115c36` ;
  - tests unitaire et e2e : aucun rocher ne dépasse le sol dessiné (hauteur ≤ 0 m) dans les quatre états ;
  - automates : 0 différence avec `0c668de`, empreinte de télémétrie comprise.
- **Pour la suite** : l'exception « Hors du ravin, rien » de la fiche T-048 se limite à ce point. Tout autre défaut trouvé hors du ravin est signalé, et il n'est pas corrigé sans mon arbitrage.
