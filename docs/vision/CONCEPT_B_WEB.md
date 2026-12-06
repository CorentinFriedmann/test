# DERNIÈRE POSITION CONNUE, version web : concept et critère de l'essai B1

| | |
|---|---|
| **Tâche** | T-044 |
| **Auteur** | `game-director` |
| **Version** | 1.2 du 2026-11-30 |
| **Statut** | Validé avec réserves par la Boss (`production/validations/T-044.md`). Critère de lecture (§7) v1.2 gelé avant T-045. |
| **Remplace, pour la voie web** | `docs/vision/CONCEPTS.md` §3 (écrit pour l'ancien moteur et le rendu réaliste ; conservé pour l'historique) |
| **Sources** | `production/DECISIONS.md` (lignes du 2026-11-30) · `production/validations/PORTE_P2.md`, `PORTE_P2_ESSAI2.md`, `PLAN_B1.md` · `docs/qa/REPONSES_P2.md` · `docs/vision/PERIMETRE_SOLO.md` §3 · `docs/design/P2_CORRECTIONS.md` · `docs/tech/ADR_PIVOT_WEB.md`, `docs/tech/ARCHITECTURE.md` |

## En bref

> Ne pas transmettre au propriétaire avant l'essai B1 : la troisième puce révèle les décisions du jeu. Avant l'essai, il ne reçoit plus rien sur le jeu ni sur le critère (voir §7.8).

- Vous êtes secouriste en montagne. Quelqu'un est perdu dans la tempête. Vous le retrouvez et vous le ramenez au refuge avant que le froid ne l'emporte.
- Le prototype B1 dure **environ 5 minutes**. Il n'a **pas de son** (c'est voulu : on vérifie d'abord que le jeu est amusant).
- Toutes les 20 secondes au plus, le jeu vous donne quelque chose à décider : quel chemin, quelle trace, traverser ou contourner, quand appeler, à qui donner le thermos.
- Votre seul travail : jouer une fois, puis recopier une ligne. La règle qui dira si l'essai est réussi est écrite ci-dessous **avant** que vous jouiez (§7).

---

## 1. Pitch

### 1.1 En une phrase (26 mots)

> Jeu solo pour navigateur : secouriste en montagne, sans arme, vous retrouvez un disparu dans la tempête et le ramenez vivant, avec la météo pour seul adversaire.

### 1.2 En un paragraphe

Un randonneur n'est pas rentré au refuge. Il ne reste qu'un fanion sur la carte, sa dernière position connue, et une tempête qui forcit. Vous êtes secouriste : vous partez dans la neige, vous lisez ses traces avant que le vent ne les efface, vous choisissez entre la crête rapide et glacée et le vallon abrité mais plus long, vous tentez ou non le pont de neige, vous l'appelez dans la brume jusqu'à voir clignoter sa frontale. Puis il faut le ramener, plus lentement, pendant que son temps et votre chaleur fondent. Pas d'ennemi, pas de combat : la montagne n'est pas méchante, elle est indifférente. Un jeu solo, court et tendu, sur PC, dans le navigateur, au clavier et à la souris, dans un rendu stylisé et atmosphérique : neige bleutée, brume, lumière chaude du refuge, et l'orange de celui qu'on cherche.

### 1.3 Accroche de 10 secondes (vendable)

- **0 à 4 s** : tempête bleue, on ne voit rien ; au loin, un minuscule point orange clignote.
- **4 à 8 s** : le cône d'une frontale fouille la brume ; une silhouette orange à moitié dans la neige lève la main.
- **8 à 10 s** : carton « **Il lui reste 4 minutes. Ramenez-le vivant.** » Titre.

Lecture en 3 secondes : quelqu'un est perdu, il est vivant, et le temps presse. Tout cela se fait avec des volumes simples, du brouillard et deux lumières : c'est ce que la pile web rend le mieux.

---

## 2. Les boucles

**Code visuel, valable partout (lisible sans texte)** : tout ce qui appartient au randonneur est **orange** (sac, gant, veste, frontale) ; la **lumière chaude** signifie la sécurité (refuge) ; le **vent visible** (neige qui file à l'horizontale) signifie le froid qui mord.

### 2.1 Boucle de 30 secondes

Regarder (traces, vent, lumières) → choisir une direction et une allure (marcher ou courir) → trancher devant un obstacle, un indice ou une réponse à l'appel → voir l'effet sur les deux compteurs : **le temps du randonneur** et **votre chaleur**. Chaque tranche de 30 secondes contient au moins une décision (règle des 20 secondes, §3.3).

### 2.2 Boucle de 5 minutes : le prototype B1 (une mission, 6 étapes)

Les repères de temps sont ceux d'un joueur qui fait de bons choix ; T-045 les fixe et les mesure.

| # | Étape (repère) | Ce qui se passe | **La décision du joueur** | La conséquence |
|---|---|---|---|---|
| 1 | **Partir** (0:00 à 0:45) | Vous sortez du refuge. Un repère indique le fanion de la dernière position connue. Deux chemins y mènent. | **La crête** (courte, ventée) ou **le vallon** (abrité, plus long) ? | Crête : vous gagnez du temps pour lui, vous perdez votre chaleur bien plus vite. |
| 2 | **La piste** (0:45 à 1:30) | Au fanion, son sac orange et des traces de pas qui partent dans la neige. Elles se séparent bientôt en deux. | **Quelle trace suivre ?** Un indice orange (un gant) est posé un peu plus loin sur la bonne. | Bonne trace : vous avancez. Mauvaise : elle finit sous un rocher, vous perdez environ 30 s à revenir. |
| 3 | **Le pont de neige** (1:30 à 2:10) | La trace traverse un ravin sur un pont de neige fissuré. Un détour existe par les rochers. | **Traverser ou contourner ?** | Contourner : sûr, plus long. Traverser : court, mais le pont peut céder (plus souvent si vous courez) : chute, grosse perte de chaleur et de temps, jamais la mort. |
| 4 | **La tempête** (2:10 à 3:10) | La tempête forcit : on voit moins loin et les traces s'effacent. Le dernier indice indique une direction. | **Quand et où l'appeler ?** L'appel coûte un peu de chaleur ; il ne répond que si vous êtes assez près. | Sa réponse est visible : sa frontale clignote dans la brume et une flèche indique le côté. Trop tôt, vous gaspillez votre chaleur ; trop tard, vous passez à côté. |
| 5 | **La découverte** (3:10 à 3:40) | Il est là, à moitié enseveli. Vous le dégagez (une touche, 2 s). Vous avez un seul thermos, qui ne sert qu'à ce moment-là. | **Le thermos : pour lui ou pour vous ?** | Pour lui : son temps remonte. Pour vous : votre chaleur remonte. Dans les deux cas, le retour commence. |
| 6 | **Le retour** (3:40 à 5:00) | Il vous suit, plus lentement. La lumière du refuge clignote dans la tempête. | **Le chemin direct** (crête et pont) ou **le long chemin abrité** ? | Direct : il se refroidit vite, et à deux le pont cède plus facilement. Long : sûr, mais vous risquez d'arriver trop tard. Au refuge : « Vous l'avez ramené vivant. » |

**Fin de partie** : victoire au refuge avec lui ; défaite si son temps tombe à zéro (« Vous êtes arrivé trop tard ») ou si votre chaleur tombe à zéro (« Trop froid pour continuer : l'équipe vient vous chercher »). **Aucune fin de partie, défaite ou victoire, n'est possible avant 3:00 de partie** : le froid monte sans tuer d'entrée, et les distances interdisent de revenir au refuge plus tôt, même en courant (garanti par les distances et les vitesses, jamais par une attente) ; le joueur voit donc toujours au moins trois étapes (cela rend aussi le critère du §7 plus juste).

**Ce que le joueur voit en permanence** : l'objectif (« Retrouvez le randonneur », puis « Ramenez-le au refuge »), la prochaine action en une phrase, « Il tiendra encore M:SS », votre jauge de chaleur. Le repère à l'écran montre seulement les **lieux connus** (le fanion à l'aller, le refuge au retour), **jamais le randonneur** : sinon il n'y a plus de recherche.

**Commandes** (5 au plus, détail en T-045) : se déplacer, regarder à la souris, courir, une touche d'action (ramasser, dégager, donner le thermos), une touche d'appel. Plus une touche d'arrêt volontaire indiquée à l'écran.

### 2.3 Boucle d'une mission (jeu complet)

Appel radio en texte (15 s) → choix du matériel (2 objets parmi 4 : thermos, corde, fusée éclairante, couverture) → départ et choix de route → piste et indices → découverte et 1 ou 2 gestes de soin (des décisions, pas une simulation médicale) → retour ou point d'évacuation → bilan au refuge (temps, chaleur, vie sauvée) → mission suivante. **Durée visée : 8 à 12 minutes** *(hypothèse)*.

### 2.4 Le jeu complet, à l'échelle web et agents seuls *(hypothèse, décidée seulement après un essai B1 FRANCHI et une démo)*

« **Un hiver au refuge** » : **6 à 8 missions** de 8 à 12 minutes, soit **1 h à 1 h 30** de jeu, plus la rejouabilité (la graine déplace la victime et ses traces). Un seul massif stylisé d'au plus 1 km², réutilisé : la météo, l'heure et quelques zones ouvertes au fil de l'hiver changent le terrain. Victimes variées (skieur blessé qu'on guide, enfant égaré, cordée bloquée), matériel au choix, radio en texte, aucun personnage animé de près. Prix : **non fixé** ; aucun chiffre de marché nouveau ici (les données du studio restent à vérifier, T-020 est bloquée).

---

## 3. Ce qui doit être amusant

### 3.1 La source de tension

**Une décision avec conséquence, prise pendant que deux compteurs descendent** : le temps qu'il tiendra et votre chaleur. Aller vite le sauve mais vous refroidit ; vous protéger lui coûte du temps. **Le risque monte** pendant la partie : la tempête passe par trois paliers (on voit de moins en moins loin), les traces s'effacent, le pont est plus fragile au retour, à deux. Rien de tout cela ne dépend du son.

### 3.2 Hypothèses de plaisir (à prouver par l'essai)

| # | Hypothèse | Ce que le joueur ressent en 5 minutes | Ce qui la tuerait |
|---|---|---|---|
| H1 | **La course contre deux horloges** | « Chaque seconde compte, et c'est moi qui ai choisi comment la dépenser. » | Un temps trop large (on gagne en flânant) ou trop serré (on perd sans comprendre) ; un chemin toujours meilleur que l'autre |
| H2 | **Lire la piste** | « J'ai compris par où il est passé. » Petite fierté de détective. | Une trace qui se suit en pilote automatique, ou illisible (blanc sur blanc, indice invisible) |
| H3 | **Le pari** | « J'ai tenté le pont : ça a payé, ou je l'ai payé, mais c'était mon choix. » | Un danger invisible (punition au hasard) ou sans effet réel |
| H4 | **La découverte** | Soulagement : sa frontale clignote dans la brume, il lève la main. « Je l'ai trouvé ! » | Le trouver par hasard, trop tôt, ou sans mise en scène (un objet posé au sol) |
| H5 | **Ramener quelqu'un** | « Il compte sur moi. » Le retour pèse plus que l'aller. | Un retour qui n'est qu'une redite de l'aller, sans nouveau choix ni risque |

### 3.3 Règle chiffrée d'« aucune attente morte »

- **Jamais plus de 20 secondes de jeu** sans un nouvel indice visible, un point de décision (embranchement, crête, pont), un danger, une réponse à l'appel ou un changement de météo, pour un joueur qui avance vers son objectif. Une alerte de jauge ou un rappel de texte **ne compte pas**.
- **Aucune mécanique ne demande d'attendre** : pas de fenêtre de temps à guetter, pas d'accalmie à attendre. Aucun texte du jeu ne dit « attendez ».
- **Aucune action maintenue plus de 2 secondes** (ESTRAN demandait de maintenir une touche 5 secondes).
- Garde-fou mesurable pour T-045 et T-046 : le plus long intervalle sans événement de jeu, chez les automates prudent et imprudent (les deux avancent vers l'objectif et couvrent les deux familles de chemins), est d'au plus 20 s. C'est un garde-fou contre l'attente, **pas une preuve de plaisir**.

### 3.4 Règle « aucun choix dominant »

Chaque décision des étapes 1, 3, 4, 5 et 6 doit pouvoir être la bonne **ou** la mauvaise selon l'état du joueur (chaleur, temps restant). T-045 le montre par le calcul (temps et chaleur de chaque option) ; si le chemin sûr gagne toujours, la décision est morte et la spécification doit être reprise. L'automate prudent de T-045 joue donc selon son état, pas en choisissant toujours la sécurité.

---

## 4. Réponse aux échecs d'ESTRAN

| Échec d'ESTRAN | Cause probable | Parade de B1 |
|---|---|---|
| **« Pas compris quoi faire »** (essai 1) | Une règle abstraite : échelles de marée, fenêtres, profondeur lisible, manivelle, bruit dans l'eau. Six règles à connaître avant de jouer | Une fiction qui s'explique seule (quelqu'un est perdu, on va le chercher). Un objectif, un compteur, une jauge, 5 commandes. Écran d'accueil en 3 phrases. Objectif et prochaine action affichés en permanence (le guidage d'ESTRAN a marché techniquement : on le garde). Seuil d'arrêt précoce au critère (§7) |
| **Ennui** (essai 2) | La boucle faisait attendre : le guidage lui-même disait « Attendez au phare : l'échelle s'ouvre dans… », puis il fallait maintenir E 5 secondes, trois fois | Rien à attendre : le temps du randonneur coule sans arrêt, les traces s'effacent, la tempête monte. Règle des 20 secondes, actions de 2 secondes au plus, aucun texte « attendez » (§3.3). Chaque étape a une décision différente (§2.2) |
| **Menace molle** (réserve R1 de T-043 : l'automate qui ignorait la menace gagnait 80 %) | On pouvait ignorer la menace et gagner | L'adversaire est inévitable : le froid et le temps touchent tout le monde. T-045 exige que le profil passif (qui ignore les indices) et le profil imprudent perdent chacun au moins 90 % de leurs parties |
| **Peur nulle sans son** (essai 1) | La peur reposait surtout sur le son | B1 ne vise pas la peur mais **l'urgence**, portée par des compteurs visibles et des décisions. B1 est testé sans son, exprès : si la tension tient sans son, elle tiendra avec |
| **Habillage avant la preuve du plaisir** | ESTRAN a soigné son, ombres et automates avant de savoir si 5 minutes amusaient | B1 : pas de son, rendu juste lisible, trois automates seulement (§5) |

### 4.1 Le risque propre à B, dit franchement, et sa parade

**Le risque** : marcher et chercher dans un décor peut ennuyer autant que lire des échelles. Un jeu de marche dans le blanc devient vite un écran vide. Deux autres pièges : se perdre dans la brume (« pas compris ») et une piste trop facile qu'on suit sans réfléchir (ennui).

**La parade** :
1. **Des distances courtes** : un versant d'environ 400 m sur 400 m *(ordre de grandeur pour T-045)* ; quelque chose à décider toutes les 20 secondes au plus.
2. **Le temps qui coule** : on ne marche jamais « pour rien », chaque pas se paie sur son temps ou sur votre chaleur.
3. **Les traces qui s'effacent** : la paresse est punie, pas l'erreur de lecture.
4. **Jamais perdu longtemps** : repère vers les lieux connus, phrase de prochaine action, lumière du refuge visible de loin, réponse visible à l'appel.
5. **Jamais en pilote automatique** : embranchement, pont, trace qui disparaît, puis l'appel ; la piste change de forme à chaque étape.
6. **Un sommet émotionnel** (la découverte), puis un retour qui pèse plus que l'aller.

**Si B1 ennuie malgré cela**, c'est que la marche elle-même ne tient pas dans ce format. On ne la sauvera pas avec du son ou de beaux décors : c'est pourquoi « ennuyé » vaut ÉCHOUÉ (§7).

---

## 5. Périmètre de B1 : prouver d'abord que 5 minutes sont amusantes

Condition de la Boss (`PORTE_P2_ESSAI2.md`, condition 3) : **le son, les visuels soignés et les automates étendus ne commencent qu'après un essai B1 FRANCHI.**

| On fait (B1) | On ne fait pas (reporté après le verdict) |
|---|---|
| Une mission, un versant, 6 étapes, une victime | Plusieurs missions, refuge visitable, histoire de l'héroïne, radio |
| Deux compteurs (son temps, votre chaleur), un thermos | Choix du matériel, soins, portage, luge, hélicoptère |
| Météo en 3 paliers, traces qui s'effacent, pont de neige à graine, appel | Avalanches, saisons, chien, escalade |
| Vue à la première personne, rendu **lisible** : volumes simples, neige qui tombe, brume, frontale, lumière du refuge, code orange | Son et musique, direction artistique, ombres soignées, personnages animés |
| HUD minimal, écran d'accueil, écran de fin, formulaire du §7 | Menus, réglages, sauvegarde, manette, plein écran soigné |
| Trois automates (prudent, imprudent, passif), sans autre profil | Équilibrage fin, télémétrie étendue |

**Faisabilité sur le socle web** (`ARCHITECTURE.md`) :
- **Réutilisé** : simulation pure à pas fixe de 30 Hz et déterministe à graine ; marche sur un relief ; lampe attachée à la caméra ; brouillard ; guidage pur (objectif, prochaine action, repère) de T-043 ; données en CSV ; fichier HTML unique ; tests `node` et Playwright ; automates.
- **Neuf** : versant enneigé procédural, traces de pas (instances), neige qui tombe (particules), chaleur et temps du randonneur, pont à graine, appel et réponse visible, randonneur qui marche sur vos pas, paliers de météo, formulaire de fin.
- **Risque technique principal** : lire le relief et les traces dans le blanc. Parade : lumière de fin de jour (neige bleutée, ombres bleu-gris), traces plus sombres que la neige, orange saturé pour tout indice.

---

## 6. Budget et périmètre web

### 6.1 Ce qui est coupé par rapport à `CONCEPTS.md` §3

| Concept d'origine (§3) | Version web |
|---|---|
| Visages MetaHuman en gros plan (sommet émotionnel) | Coupé. Silhouette orange stylisée, frontale qui clignote, main levée |
| Géométrie scannée, Lumen, Nanite, végétation dense | Coupé. Relief procédural three.js, brouillard, particules de neige, deux ou trois lumières |
| 20 à 30 personnages, 4 000 à 6 000 répliques, doublage | Coupé. B1 : une victime, aucun dialogue ; jeu complet : radio en texte |
| Vallée jouable de 4 à 6 km² | B1 : un versant d'environ 0,16 km² ; jeu complet : au plus 1 km² *(hypothèse)* |
| Hélicoptère, portage, luge | Coupé. Le randonneur vous suit à pied ; la mission finit au refuge |
| Troisième personne, capture de mouvement | Première personne, aucune animation de corps |
| 4 saisons, chien de recherche, bilan médical à 3 variables | Coupé. 3 paliers de météo ; un seul compteur pour la victime |
| 36 à 53 ETP, 34 à 42 mois | Agents IA seuls, dans l'abonnement Claude, aucune dépense |
| 12 à 15 h, 14 à 18 missions | B1 : 5 minutes ; jeu complet : 1 h à 1 h 30, 6 à 8 missions *(hypothèse)* |
| Prix de 39,99 € | Coupé. Prix non fixé, aucun chiffre de marché nouveau |
| Sortie sur trois plateformes, profil Series S | PC d'abord, navigateur, clavier et souris ; le reste plus tard |

### 6.2 Coût en tâches d'agents et en sessions de l'abonnement *(estimations)*

| Étape | Tâches | Sessions d'agents (Opus) |
|---|---|---|
| **Essai B1** | 4 : T-044 (concept), T-045 (spécification), T-046 (simulation et automates), T-047 (prototype) | Environ **12** sans refus (4 productions, 3 revues de pôle, 4 revues de la Boss, 1 verdict d'essai) ; **environ 23** avec un refus par tâche |
| Pour comparaison, ESTRAN | Environ 15 tâches entre le GDD et le second essai | Plusieurs dizaines |
| Après un B1 FRANCHI : démo de 2 à 3 missions avec son et visuels *(hypothèse)* | 10 à 15 | 30 à 45 |
| Jeu complet *(hypothèse, à chiffrer par le `producer`)* | 40 à 60 de plus | Plus de 100 |

Coût financier : **zéro** (abonnement seulement, `DECISIONS.md` du 2026-11-23). En Opus, les limites d'usage arrivent plus vite (`DECISIONS.md` du 2026-11-30) : la chaîne B1 reste courte et linéaire pour cette raison.

### 6.3 Coût pour le propriétaire

**Une partie d'environ 5 minutes** (plus s'il veut rejouer), puis **recopier une ligne** ou répondre en quelques mots. Rien à installer : il ouvre le lien publié. Aucune décision à prendre avant l'essai.

---

## 7. Critère de lecture de l'essai B1

> **Version 1.2, écrite le 2026-11-30, avant tout essai.** Gelée par la validation de la Boss dans `production/validations/T-044.md`, avant T-045.

### 7.1 Ce que le jeu recueille (textes exacts, à reprendre mot pour mot par T-045 et T-047)

Le même formulaire s'affiche après une victoire, une défaite ou un arrêt volontaire (touche indiquée à l'écran). Le jeu remplit lui-même, pour chaque partie :
- **Issue** : `gagnée` / `perdue` / `arrêtée`.
- **Minute** : temps de jeu de la partie, compté par la simulation (écran d'accueil, formulaire et page masquée exclus), au format `M:SS`.
- **Étape** la plus loin atteinte : `étape n/6`.
- **Graine** de la partie, tirée au hasard à chaque partie, jamais choisie.

Et, pour la séance : le **nombre de parties** et le **temps cumulé**.

Le joueur répond. Aucune réponse n'est présélectionnée ; la ligne n'apparaît qu'une fois les quatre réponses données.
- **Pourquoi la partie s'est-elle arrêtée ?** `fini` · `ennuyé` · `trop dur` · `pas compris` · `bug ou technique` · `autre`, plus « En une phrase, si vous voulez : » (facultatif). `fini` signifie que la partie s'est terminée d'elle-même (gagnée ou perdue).
- **Q1. Avez-vous compris quoi faire, sans aide ?** `oui` · `en partie` · `non`
- **Q2. Vous êtes-vous senti pressé par le temps ou le froid ?** `oui` · `un peu` · `non`
- **Q3. Envie de jouer une autre mission ?** `oui` · `peut-être` · `non`

Q1 mesure la compréhension (échec n°1 d'ESTRAN), Q2 la tension (H1, réponse à la menace molle), Q3 le plaisir. Ces commentaires ne s'affichent pas.

Après le formulaire, le joueur peut rejouer. La ligne se met à jour à chaque fin de partie, et il recopie la dernière version affichée. Format : `B1 v1.2 · P1 : <issue> · <minute> · étape <n>/6 · <raison> · <Q1> / <Q2> / <Q3> · graine <g> · séance : <k> partie(s), <temps cumulé>`. Si le joueur a rejoué, il s'y ajoute : ` · dernière : <issue> · <minute> · étape <n>/6 · <raison> · <Q1> / <Q2> / <Q3> · graine <g>`. La phrase libre de chaque partie suit, entre guillemets. Exemple : `B1 v1.2 · P1 : perdue · 4:31 · étape 6/6 · fini · oui / un peu / oui · graine 48213 · séance : 1 partie, 4:31`. Aucun envoi réseau.

**Page fermée sans formulaire** : le jeu garde dans le stockage local du navigateur l'issue, la minute, l'étape et la graine de la partie en cours (aucun envoi réseau ; ce n'est pas une sauvegarde de partie). À la réouverture, il affiche le formulaire de cette partie, issue `arrêtée`, avec la minute et l'étape enregistrées. Ce formulaire fait partie de la première séance.

### 7.2 Déroulé de l'essai

- Avant l'essai, le propriétaire ne reçoit plus rien sur le jeu ni sur le critère (voir §7.8) : ni la phrase du §1.1, ni la section « En bref », ni les boucles, ni le lien vers ce document.
- Message de la Coordination, sans autre explication : « Voici le prototype de DERNIÈRE POSITION CONNUE. Il n'a pas de son, c'est normal. Jouez sans aide, aussi longtemps que vous voulez. Pour arrêter, utilisez la touche indiquée à l'écran : un petit formulaire s'affiche. Répondez franchement (une réponse négative nous est aussi utile qu'une positive), puis recopiez ici la ligne qu'il affiche. »
- Pendant l'essai, à toute question sur le jeu, la Coordination répond seulement : « Je ne peux pas vous aider pendant l'essai : le jeu doit se suffire. Si vous êtes bloqué, arrêtez avec la touche indiquée et répondez au formulaire. » La question est transmise telle quelle à la Boss. Si une aide sur la façon de jouer est quand même donnée après l'envoi du lien, Q1 est lue comme `non`. L'information donnée avant l'essai, le 2026-11-30, est traitée au §7.8 et non par cette règle.
- La Coordination transmet la ligne **brute** (phrases libres comprises) à la Boss. Elle ne donne **aucune interprétation** au propriétaire avant le verdict, et ne lui propose ni de rejouer, ni de changer une réponse.
- **Partie lue** : la première partie (P1) de la première séance. La séance va de la première ouverture de la page à sa fermeture, plus le formulaire affiché à la réouverture si la page a été fermée sans formulaire. Si le joueur a rejoué de lui-même dans cette séance et que sa dernière partie, lue avec la même table, donne FRANCHI, ce verdict remplace celui de P1 ; sinon, P1 décide. Une séance ultérieure est notée sans changer le verdict.
- Les phrases libres ne changent jamais le verdict : elles servent seulement à situer une correction de lisibilité (§7.5).
- **Le résultat d'un seul joueur, favorable au projet, décide de la porte**, comme pour P2. On le dit maintenant pour ne pas le contester après coup : un joueur favorable qui s'ennuie est un signal fort ; un joueur favorable qui dit « oui » est un signal positif suffisant pour l'étape suivante, pas pour la vente.

### 7.3 Table de lecture

**Avant la table**, quatre cas sont ramenés aux réponses de la liste, sans interprétation :
- `autre` : la Coordination pose une seule question, « Laquelle est la plus proche : ennuyé, trop dur, pas compris, bug ou technique, interrompu ? », et la réponse remplace `autre`.
- `fini` alors que la partie a été arrêtée par le joueur (issue `arrêtée`) : traité comme `autre`.
- `fini` avec Q1 = `non` : lu comme `pas compris`.
- Formulaire absent malgré la réouverture (plantage, autre machine) : la Coordination pose les mêmes questions avec les mêmes mots, plus « À peu près à quelle minute avez-vous arrêté ? ». Si le propriétaire ne sait pas, la minute est réputée être de 2:00 ou plus. L'étape est celle qu'il décrit, sinon l'étape 1.

**Seuil d'arrêt précoce : 2:00** de temps de jeu de la partie lue. La première règle vraie, de haut en bas, donne le verdict.

| Ordre | Si… | Verdict |
|---|---|---|
| 1 | Raison `bug ou technique`, à toute minute ; ou issue `gagnée` ou `perdue` avant 3:00 (impossible par conception, §2.2) | **NON CONCLUANT** (essai invalide) |
| 2 | Raison `ennuyé`, à toute minute | **ÉCHOUÉ** |
| 3 | Raison `pas compris` ou `trop dur`, **avant 2:00** | **ÉCHOUÉ** (avant 2:00, rien ne peut faire perdre : c'est le fait même de jouer qui n'a pas tenu) |
| 4 | Q3 = `non` | **ÉCHOUÉ** |
| 5 | Raison `fini`, Q3 = `oui`, et Q2 = `oui` ou `un peu` | **FRANCHI** (réserve notée si Q1 = `en partie`, si Q2 = `un peu`, ou si l'étape atteinte est 3/6 ou moins) |
| 6 | Raison `fini`, Q3 = `oui`, et Q2 = `non` | **NON CONCLUANT** (cause : tension) |
| 7 | Raison `trop dur`, à 2:00 ou après | **NON CONCLUANT** (cause : difficulté) |
| 8 | Raison `pas compris`, à 2:00 ou après | **NON CONCLUANT** (cause : lisibilité de l'étape atteinte) |
| 9 | Raison `interrompu` (issue de `autre` : cause extérieure, comme un appel ou un manque de temps) | **NON CONCLUANT** (cause : interruption) |
| 10 | Tout autre cas, par exemple `fini` avec Q3 = `peut-être` | **ÉCHOUÉ** : aucune cause corrigeable n'est nommée, et un « peut-être » d'un joueur favorable ne justifie pas d'investir |

### 7.4 Ce qui suit chaque verdict

- **FRANCHI** : le `producer` ouvre la suite, dans cet ordre : d'abord les réserves éventuelles (Q1 `en partie` : lisibilité ; Q2 `un peu` : tension ; étape 3/6 ou moins : lisibilité et rythme du début ; plus les deux réserves obligatoires du §7.8), puis **le son** (synthèse Web Audio, en partant du moteur d'ESTRAN : vent, pas dans la neige, appel), puis **les visuels** (direction artistique stylisée : neige, brume, lumière), puis **les automates et tests étendus**, enfin une démo de 2 à 3 missions avant toute idée de vente. Le propriétaire n'est consulté que sur les grandes décisions.
- **ÉCHOUÉ** : B est arrêté ; rien n'est conçu ni codé ensuite (§7.6).
- **NON CONCLUANT** : la correction prévue pour la cause (§7.5), puis **un seul** nouvel essai.

### 7.5 Si l'essai est NON CONCLUANT : ce qui sera changé (fixé dès maintenant)

| Cause | Ce qui change, et rien d'autre |
|---|---|
| Panne technique | La panne est corrigée ; aucune règle, aucun texte, aucune valeur ne change |
| Difficulté (`trop dur` à 2:00 ou après) | Valeurs CSV seulement : **+25 %** de temps pour le randonneur au départ, **-25 %** de perte de chaleur. Les seuils des trois automates de T-045 restent exigés |
| Tension (fini, Q3 = oui, Q2 = non) | Valeurs CSV seulement : **-25 %** de temps pour le randonneur au départ, **+25 %** de perte de chaleur. « Aucune fin avant 3:00 » maintenue ; les seuils des trois automates de T-045 restent exigés |
| Lisibilité (`pas compris` à 2:00 ou après) | Seulement l'étape atteinte (affichée par le formulaire) ; si la partie est allée à l'étape 6/6, l'étape que nomme la phrase libre, à défaut l'écran d'accueil : texte de prochaine action, repère, contraste de l'indice. Aucune mécanique nouvelle |
| Interruption | Rien : la même version est rejouée |

Pour la difficulté et la tension, si la valeur fixée fait sortir un automate de ses seuils, on retient la valeur la plus proche qui les respecte, et rien d'autre.

**Un seul nouvel essai au maximum**, lu avec ce même critère. Au second essai, tout NON CONCLUANT compte comme **ÉCHOUÉ**, sauf une panne technique prouvée : panne reproduite par les agents à partir de la ligne (graine, étape), ou blocage visible décrit par le propriétaire (écran figé, page blanche, commande sans effet). Dans ce cas, la même version, corrigée de la panne seulement, est rejouée une seule fois. Si une panne survient encore, la Boss en rend compte au propriétaire, sans verdict sur le concept, et rien n'est lancé avant sa décision. **Il n'y a pas de troisième réglage.**

### 7.6 Après un ÉCHOUÉ

- **Aucun nouveau concept n'est ouvert sans décision explicite du propriétaire.**
- La Boss lui présente, en langage simple, d'abord **l'arrêt du projet**, discuté honnêtement : deux concepts et au moins trois essais n'auraient pas tenu un joueur favorable 5 minutes ; l'arrêt ne coûte plus rien, garde le socle web et les outils dans le dépôt, et c'est une issue honorable. Puis, en une ligne, la possibilité d'un autre concept (par exemple AVEUX réécrit pour le web), détaillée seulement s'il le demande.
- Rien n'est lancé avant sa réponse.

### 7.7 Gel du critère

- Version 1.2 du 2026-11-30, gelée par la validation de la Boss dans `production/validations/T-044.md`, avant T-045. En cas d'écart entre ce document et cette validation, la validation fait foi.
- Toute modification avant l'essai : nouvelle version datée (1.1, 1.2…), revalidée par la Boss. Après l'essai : aucune modification.
- T-045 et T-047 reprennent **mot pour mot** les raisons, les questions et les réponses du §7.1 (condition d'entrée en revue de T-047).
- Les automates mesurent la difficulté et le rythme, **pas l'amusement** : seul l'essai du propriétaire décide de la porte.

### 7.8 Incident du 2026-11-30 : information donnée au propriétaire avant l'essai

Avant le gel du critère, la Coordination a écrit au propriétaire un résumé du jeu (les deux jauges, les 6 étapes et leurs décisions, la règle des 20 secondes) et une partie de la règle de lecture : « Si vous vous ennuyez, ou si vous n'avez pas envie d'une autre mission, l'essai est raté. » Le texte exact est dans `production/validations/T-044.md`, section « Incident de la Coordination ». Rien d'autre ne lui est envoyé avant l'essai, ni correction, ni rappel. Le propriétaire travaille seul : l'essai se fait quand même avec lui.

Conséquences, fixées avant l'essai :
- **La table du §7.3 ne change pas.** Une réponse négative (`ennuyé`, `pas compris`, Q1 = `non`, Q3 = `non` ou `peut-être`) donnée malgré cette information garde toute sa valeur.
- **Q1 = `oui` ou `en partie` ne prouve plus la compréhension sans aide**, et **Q3 = `oui` ou l'absence de `ennuyé` pèsent moins** : le propriétaire connaissait les décisions du jeu, et savait que `ennuyé` et Q3 = `non` font échouer l'essai. Q2 et les champs remplis par le jeu (issue, minute, étape, nombre de parties) ne sont pas touchés.
- **Tout FRANCHI porte deux réserves obligatoires**, en plus de celles du §7.3 : (a) compréhension sans aide non mesurée ; (b) envie déclarée en connaissant la règle. Avant toute idée de vente, le jalon suivant (démo) les mesure sur une mission que le propriétaire n'a jamais vue ni lue décrite. Son critère est écrit d'avance, ne lui est pas communiqué, et repose sur au moins une mesure de comportement (missions menées au bout, parties rejouées de lui-même, minute d'arrêt), pas seulement sur ses réponses.

---

## 8. Respect des décisions du propriétaire

| Décision (`DECISIONS.md`) | Dans ce concept |
|---|---|
| Budget : abonnement Claude seulement | Aucune dépense, aucun asset acheté ; tout est procédural (§5, §6.2) |
| Le propriétaire ne fait rien lui-même, il joue et répond | Une partie et une ligne à recopier (§6.3, §7.2) |
| Jeu 3D web, fabriqué et testé par les agents | Socle three.js réutilisé, tests `node` et Playwright, fichier unique (§5) |
| Rendu stylisé atmosphérique | Neige, brume, lumière ; pas de réalisme visé (§1.2, §5) |
| PC d'abord | Navigateur sur PC, clavier et souris (§1.2, §6.1) |
| Choix du concept B (2026-11-30) et conditions de la Boss | Critère écrit avant l'essai (§7) ; minute et raison de l'arrêt notées par le jeu (§7.1) ; plaisir prouvé avant son, visuels et automates (§5) |
| Agents sur Opus, un à la fois | Chaîne B1 courte et linéaire (§6.2) |

## 9. Journal

- **v1.0 du 2026-11-30** (T-044, `game-director`) : première version web du concept B et critère de lecture de l'essai B1.
- **v1.2 du 2026-11-30** (validation Boss T-044, incident de la Coordination compris) : critère de lecture corrigé et gelé, textes imposés par `production/validations/T-044.md` ; fin de partie impossible avant 3:00 ; temps mort mesuré sur deux automates ; information donnée au propriétaire avant l'essai traitée au §7.8 (la v1.1, jamais reportée, est remplacée).
- **Précision du 2026-12-06** (validation Boss T-047) : message d'essai du §7.2 complété d'un bloc « En pratique » limité au maniement de la page ; texte exact dans `production/validations/T-047.md` ; critère v1.2 inchangé.
