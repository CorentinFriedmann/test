# Revue du plan de travail « Essai B1 » (T-044 à T-047) : Boss, 2026-11-30

Revue allégée (mode économe). Lu : `DECISIONS.md` (lignes du 2026-11-30), `PORTE_P2_ESSAI2.md`, le diff de `production/BACKLOG.md` (en-tête, tableau, sections T-044 à T-047), `ROADMAP.md` (en-tête). Je n'ai pas relu les sections détaillées des tâches abandonnées ou gelées, seulement leur statut et leurs dépendances.

## Verdict : VALIDÉ AVEC RÉSERVES

Le plan est cohérent avec les décisions du propriétaire et avec mes trois conditions. Deux corrections sont à faire avant de lancer T-044 (R1, R2). Les autres sont à intégrer dans les remises concernées.

## Grille

| Point | Note | Commentaire |
|---|---|---|
| Critère de lecture écrit avant l'essai | 4/5 | Dans T-044, daté, avec FRANCHI / ÉCHOUÉ / NON CONCLUANT, traitement de l'arrêt précoce, de la panne technique et de l'ennui, et ce qui suit chaque verdict. Je le relis avant toute réponse du propriétaire. Manque : un gel explicite (R3). |
| Minute et raison de l'arrêt | 5/5 | Formulaire de T-045 (minute remplie par le jeu, y compris pour un arrêt volontaire, six raisons, phrase libre, trois mots), réalisé en T-047 et testé par Playwright, même formulaire après victoire, défaite et arrêt. Aucun envoi réseau : bien. |
| Prouver d'abord que 5 minutes sont amusantes | 3/5 | Le périmètre l'affirme (pas de son, rendu « lisible » seulement, règle chiffrée d'« aucune attente morte »). Mais les automates à trois profils sur 20 graines sont construits avant l'essai : voir R4. |
| Décisions du propriétaire | 5/5 | Budget (abonnement, aucune dépense), le propriétaire ne fait que jouer et répondre, 3D web, stylisé, PC d'abord, Opus. Un agent à la fois, revue allégée, chaîne linéaire. |
| Minimalité | 4/5 | Quatre tâches, une mission, un terrain, pas de son, pas de sauvegarde ni manette. T-045 est chargée (textes, CSV, 8 cas limites, 3 automates, formulaire) mais reste cohérente. |
| Abandons et gels | 4/5 | Justes pour l'essentiel (voir plus bas). |

## Retours numérotés

1. **R1 (à corriger avant T-044) : le tag Git.** La proposition de la Coordination me convient : pas de tag poussé, le hash du dernier commit contenant ESTRAN jouable est consigné dans un document. Conditions : (a) ce commit doit être atteignable depuis la branche de travail poussée, sinon le hash ne sert à rien ; (b) l'en-tête du backlog (ligne 4) et le premier critère de T-046 parlent encore du tag `estran-p2-final` : le producer les réécrit en « hash consigné dans `game/archive/README.md` » (ou dans la remise de T-046), avec la commande de restauration (`git checkout <hash> -- game/src game/tests`). Un hash dans un document dans le dépôt est suffisant ; un tag local non poussé ne le serait pas. Le hash est relevé par la Coordination avant que T-046 ne retire ou déplace du code, et le critère le vérifie.
2. **R2 (à corriger avant T-044) : `ROADMAP.md` encore centrée sur ESTRAN.** Titre, tableau des portes (P2 « marée et menace », P3 qui cite T-007, T-008, T-009, T-014, T-016, T-017 désormais abandonnées) sont faux. Le producer ajoute en tête de fichier, maintenant, un bandeau de deux lignes « Obsolète pour ESTRAN : voir l'essai B1 dans le backlog ; la feuille de route sera refaite après le verdict B1 ». Pas de réécriture complète avant le verdict : ce serait du travail sur un jeu qui peut être arrêté.
3. **R3 : gel du critère de lecture.** T-044 dit que le critère n'est modifié qu'avant l'essai par une version datée. Ajouter : le critère est validé par moi dans la validation de T-044, avant T-045 ; T-047 ne peut passer en revue que si le formulaire reprend, mot pour mot, les raisons d'arrêt et les questions du critère de la version validée ; et la Coordination ne communique au propriétaire aucune interprétation du résultat avant que je rende le verdict. Seuils conseillés pour T-044 : l'arrêt avant une minute fixée (par exemple moins de 2 minutes) pour « ennuyé » ou « pas compris » compte comme ÉCHOUÉ (la leçon de l'essai 2 : un début qui ennuie est un échec de concept) ; « bug ou technique » est NON CONCLUANT ; « fini » avec un mot positif sur le plaisir est FRANCHI. Le critère doit aussi dire à l'avance que le résultat d'un seul joueur favorable décide de la porte, comme pour P2, afin qu'on ne le conteste pas après coup.
4. **R4 : automates et condition 3.** Ma condition disait de soigner les automates après la preuve du plaisir. Je tolère les trois profils de T-045 et T-046 (prudent, imprudent, passif) parce qu'ils répondent directement à la faute de T-043 (menace molle, l'automate aveugle gagnait 80 %), et qu'un essai sur un jeu où l'on gagne sans regarder les indices gaspillerait l'essai du propriétaire. Limites à écrire dans T-045 : trois profils, pas d'autre ; pas de calibrage au-delà des seuils ; l'indicateur de temps mort sert de garde-fou de « l'attente morte » et non de preuve de plaisir ; et la remise dit en une phrase que les automates mesurent la difficulté et le rythme, pas l'amusement. Si l'automate passif gagne plus de 10 %, la tâche retourne au designer (déjà prévu : bien).
5. **R5 : archive d'ESTRAN dans T-046.** Le choix « retirer ou ranger sous `game/archive/estran/` » est laissé au programmeur ; le plus simple et le moins risqué est de retirer le code actif après le relevé du hash (R1) : l'historique le garde, et un dossier d'archive hors npm devient du code mort à maintenir. Je préfère donc le retrait ; le programmeur justifie s'il choisit autrement. Dans les deux cas `npm run all` doit rester vert, sans test d'ESTRAN qui échoue ni retiré en silence : la remise liste ce qui est retiré.
6. **R6 : risque de fond, ennui de B.** Le producer le signale et T-044 demande une mitigation. J'ajoute une exigence concrète : le document dit, avant l'essai, ce qui sera changé si l'essai est NON CONCLUANT (un seul nouvel essai maximum, pas de troisième réglage). À écrire dans le critère : après un ÉCHOUÉ de B1, la Boss n'ouvre plus de nouveau concept sans nouvelle décision explicite du propriétaire (arrêt du projet à discuter honnêtement).

## Abandons et gels

- **Justes** : T-007 (bible artistique), T-008 (bible narrative), T-009 (direction audio), T-010 (plan de tranche), T-016 (moodboards), T-014 (UX/UI) et T-017 (localisation) dépendent toutes d'ESTRAN (T-033, T-005, T-008) ou n'ont de sens que pour un jeu validé. On les recrée si B1 est FRANCHI. Remarque : T-014 et T-017 sont génériques ; si le propriétaire valide B, elles seront recréées à neuf, ce qui est acceptable parce qu'elles n'avaient pas démarré.
- **Gels BLOQUÉ** : T-013 (stratégie de test) et T-020, T-022, T-025 (marché) : acceptables. Le passage de T-022 de À CORRIGER à BLOQUÉ est justifié par `/sprint`. Il faut seulement que le motif soit écrit dans chaque ligne de section (« gelée jusqu'au verdict B1 ») : le producer vérifie que c'est fait, pour qu'un lecteur du backlog ne croie pas à un oubli. Les données de marché ne sont pas propres à ESTRAN ; elles resteront utiles si B passe.
- Aucun autre statut à changer. Aucune tâche `À FAIRE` autre que T-044 à T-047 ne reste dans le backlog : le risque de dérive d'un `/sprint` est bien écarté.

## Ce qui est bon

- Chaîne courte et linéaire, avec un livrable de décision (le critère) placé en premier.
- Son, visuels soignés, sauvegarde, manette : reportés explicitement après le verdict.
- La remise de T-047 est exécutable et vérifiable (parcours Playwright jusqu'au formulaire, poids, `npm run all`).

## Tâches de suivi

Aucune tâche nouvelle n'est créée : les corrections R1 à R6 modifient des tâches ou des documents existants, que le producer ou les agents concernés intègrent (R1, R2 par le producer avant T-044 ; R3, R4, R6 dans les critères de T-044 et T-045 ; R5 dans la remise de T-046). Je n'ai modifié ni le backlog ni le code.

VERDICT PLAN B1 : VALIDÉ AVEC RÉSERVES

## Suivi des réserves (Coordination, 2026-11-30)

Réserves R1 à R6 et motif des gels appliqués par le `producer` dans `production/BACKLOG.md` et `production/ROADMAP.md`.
Contrôle de la Coordination : plus aucune mention du tag `estran-p2-final` ; hash d'ESTRAN `a235d493b92ff8a82790ab11e359a49bae49d137`
cité dans l'en-tête du backlog et dans T-046 ; bandeau d'obsolescence en tête de la feuille de route ; le backlog est relu sans erreur
par `studio-ui/lib/backlog.js` (T-044 prête, T-045 à T-047 en attente de leur dépendance).
