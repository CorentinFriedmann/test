# Porte P2, nouvel essai : évaluation de la Boss (2026-11-30)

Revue allégée (mode économe). Lu : `PORTE_P2.md` (mon critère fixé à l'avance), `docs/qa/REPONSES_P2.md` (section « Nouvel essai »), `DECISIONS.md`, `T-043.md`, `docs/vision/CONCEPTS.md` (fiches B et C). Je n'ai pas rejoué le prototype.

## Verdict : P2 ÉCHOUÉE

### Application du critère de lecture (fixé le 2026-11-26, avant l'essai)

| Condition du critère | Réponse du propriétaire | Résultat |
|---|---|---|
| Son entendu dès le début | oui | essai valide sur ce point |
| Peur « un peu » ou « oui » ? | **pas du tout** | non atteint |
| « Peur pas du tout, avec le son entendu, partie finie » : échec | le son était là ; partie non finie | échec |
| « Partie arrêtée par ennui : même conclusion qu'un échec » | **ennuyé** | échec |

Deux conditions d'échec sur deux sont remplies. Les corrections demandées par le propriétaire (guidage, son impossible à manquer, menace visible, partie de 5 minutes) étaient en place, et la règle n'a pas été expliquée à l'avance. L'essai est donc valide au sens que j'avais fixé. Changer de critère maintenant, après avoir vu la réponse, serait de la complaisance.

### Ce que l'essai mesure, et ce qu'il ne mesure pas (honnêteté)

- **Un seul joueur**, et favorable au projet. Quand un joueur favorable s'ennuie et n'a pas peur, le signal est plutôt plus fort que s'il était hostile.
- **Moment de l'arrêt inconnu.** Il a pu s'arrêter à 1 minute (alors il n'a peut-être jamais vu la menace) ou à 4 minutes. Si c'est très tôt, le rythme du début est en cause plus que la menace. Cela ne change pas le verdict : un jeu de 5 minutes qui ennuie dans ses premières minutes est un problème de concept ou de rythme, pas un détail de réglage.
- **Cohérence avec l'essai précédent.** Premier essai : « pas compris quoi faire », arrêt avant la fin. Second essai, guidage ajouté : « ennuyé », arrêt avant la fin. Le défaut a changé de nom mais le résultat est le même : le propriétaire quitte la partie. Cela suggère que le problème est dans la boucle de jeu (lire des échelles, attendre une fenêtre de marée, faire de petites actions), pas dans l'habillage.
- **Signal technique concordant.** Ma réserve R1 de T-043 notait qu'un automate qui ignore la menace gagne 80 % du temps : la menace est molle par construction. Un joueur qui ne ressent pas la menace s'ennuie, c'est cohérent.
- **Ce que cela ne prouve pas** : que l'univers d'ESTRAN (île, marée, phare) soit mauvais, ni que le propriétaire soit le public cible. Cela prouve que **cette boucle, telle que réalisée, n'a pas tenu un joueur favorable 5 minutes.** C'est suffisant pour la porte, qui est faite pour arrêter tôt et à bas coût.
- **Positif conservé** : fluidité (P1), son qui part, guidage qui fonctionne techniquement, partie courte. Le socle web et la méthode de test sont réutilisables.

## Décision à prendre par le propriétaire : options classées

Contrainte commune : budget limité à l'abonnement Claude, 3D web, PC d'abord, le propriétaire ne fait rien lui-même sauf jouer et répondre. Les concepts B et C ont été écrits pour Unreal et le photoréalisme (MetaHuman, Nanite, capture d'acteurs) : **les deux devraient être réécrits pour le web stylisé**, ce qui coûte déjà une étape de conception avant tout prototype.

### Rang 1 : concept C « AVEUX » réécrit pour le web (mon avis)
- **Ce que c'est** : un thriller d'interrogatoire. On questionne des suspects dans une nuit de garde à vue, et on lit leurs visages et leurs réactions pour deviner qui ment. Dans la version web, les visages seraient stylisés (dessinés ou en 3D simple) et les « signes » seraient pilotés par le programme, sans acteurs ni capture.
- **Coût agents** : moyen. Une réécriture du concept pour le web (1 à 2 tâches de conception), puis un prototype d'**une seule affaire courte (10 minutes)**. Le gros du travail est de l'écriture et de la logique de dialogue, ce que les agents font bien ; pas de terrain, pas de capture, pas de physique.
- **Ce que le propriétaire doit faire** : donner son accord sur le concept réécrit, puis jouer 10 minutes et répondre à quelques questions.
- **Pourquoi je le classe premier** : la tension vient de la décision (qui croire), pas d'une menace à rendre crédible en 3D ; l'ennui et l'incompréhension se voient vite ; c'est le plus économe pour l'abonnement. **Risques à dire franchement** : sans photoréalisme, le pilier « le visage est l'interface » est affaibli ; le marché des jeux bavards est étroit (risque C4) ; le propriétaire peut aussi s'ennuyer d'un jeu de lecture.

### Rang 2 : repli B « DERNIÈRE POSITION CONNUE » réécrit pour le web
- **Ce que c'est** : une secouriste en montagne cherche des disparus dans la tempête et les ramène vivants. Pas d'ennemis, la météo est l'adversaire. Version web : un petit massif stylisé, neige, brouillard, une seule mission.
- **Coût agents** : élevé. Le plus lourd des trois (déplacement dans un terrain, météo, indices, portage, plus 30 à 50 % de travail selon le document de départ). Un prototype jouable est plus long à faire que pour C.
- **Ce que le propriétaire doit faire** : accord sur le concept, puis jouer et répondre.
- **Avis** : l'ambiance stylisée (brume, neige, lumière) est exactement ce que la pile web sait faire de mieux, et l'univers non violent est sympathique. **Mais** le risque de répétition est réel, et marcher et chercher dans un décor peut ennuyer aussi, comme ESTRAN a ennuyé. À ne choisir que si le propriétaire est plus attiré par la montagne que par l'enquête.

### Rang 3 : arrêt du projet
- **Ce que c'est** : on s'arrête ici, sans nouveau concept.
- **Coût agents** : nul.
- **Ce que le propriétaire doit faire** : rien.
- **Avis** : raisonnable, et honorable. Deux essais ont échoué, et les portes servent à éviter de s'acharner. Cela perd le socle web déjà construit et ne laisse aucune chance de produire un jeu à vendre. Le propriétaire avait dit « envie d'en voir plus : oui » avant ce second essai : s'il veut encore un jeu, ce n'est pas la première option.

### Rang 4 : retravailler ESTRAN une troisième fois
- **Ce que c'est** : changer la boucle (menace plus vive, rythme plus nerveux) et refaire un essai.
- **Coût agents** : moyen à élevé, avec la logique de simulation et ses automates à recalibrer.
- **Ce que le propriétaire doit faire** : rejouer 10 minutes.
- **Avis** : **pas raisonnable après deux essais**. Le premier échec venait d'un manque d'explication, le second d'un ennui malgré l'explication et le son. Un troisième essai sur la même boucle misera sur un réglage alors que le signal pointe la conception. Je ne le recommande que si le propriétaire tient à ESTRAN pour des raisons personnelles : dans ce cas, avec un ultimatum clair (c'est le dernier essai) et un changement de fond de la boucle, pas du réglage.

## Conditions à poser quelle que soit l'option choisie (leçons des deux essais)
1. **Critère de lecture écrit avant l'essai**, comme cette fois, avec un test de seulement 5 à 10 minutes.
2. **Mesurer le moment de l'arrêt** : dire au propriétaire de noter à peu près à quelle minute il a arrêté et pourquoi en une phrase.
3. **Un prototype « plaisir » avant tout le reste** : on valide d'abord que 5 minutes sont amusantes, puis on soigne le son, les visuels et les automates. ESTRAN a eu l'inverse.
4. Aucune tâche n'est créée ici ; le producer s'en chargera selon la décision.

## Ce que la Coordination demande au propriétaire (langage simple)

> Merci d'avoir rejoué. Vous avez entendu le son, suivi les consignes à l'écran, et pourtant vous n'avez eu aucune peur et vous vous êtes ennuyé jusqu'à arrêter. C'est le résultat que nous avions décidé d'avance comme signal d'échec : ESTRAN, tel qu'il est conçu, ne tient pas 5 minutes. Il vaut mieux le savoir maintenant plutôt qu'après des mois de travail. Ce n'est qu'un seul joueur, mais c'est vous, qui étiez favorable au projet.
>
> Que voulez-vous faire ? Quatre choix :
> 1. **Un jeu d'interrogatoire (AVEUX)**, adapté à notre technique : vous questionnez des suspects et vous devinez qui ment. Peu coûteux pour nous, vous rejouez 10 minutes ensuite. C'est ce que je recommande.
> 2. **Un jeu de sauvetage en montagne (DERNIÈRE POSITION CONNUE)** : plus long à faire pour les agents, avec le même risque de répétition.
> 3. **Arrêter le projet** ici.
> 4. **Refaire ESTRAN** une troisième fois : je le déconseille.
>
> Si vous choisissez 1 ou 2, vous n'avez rien à faire de plus que dire oui, puis rejouer une fois et nous dire à quelle minute vous avez arrêté, et pourquoi, en une phrase.

VERDICT PORTE P2 (essai 2) : ÉCHOUÉE
