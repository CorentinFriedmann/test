# Revue de pôle T-045 : spécification jouable de l'essai B1 (game-director)

> Date : 2026-12-01. Revue ciblée (mode économe), avant la Boss, sans réécriture. Sources : `production/DECISIONS.md`, fiche T-045 de
> `production/BACKLOG.md`, `docs/vision/CONCEPT_B_WEB.md` v1.2 (critère B1 v1.2 gelé, §7), `production/validations/T-044.md`,
> `production/validations/PLAN_B1.md`, `docs/design/B1_SPEC.md` v1.0 et les 7 `docs/design/data/b1_*.csv` (commités par la Coordination
> en `dbd0026` pendant ma revue, contenu identique à celui relu),
> `docs/design/revues/REMISE_T-045.md`. Je n'ai modifié ni la spécification, ni les CSV, ni le backlog. Je ne rends pas de verdict de
> validation : c'est le rôle de la Boss.

## Avis final : FAVORABLE AVEC RÉSERVES

La spécification est fidèle au concept, chiffrée avec rigueur et honnête sur ses risques. Les textes gelés du formulaire sont
conformes caractère par caractère. **Deux points bloquants pour le lancement de T-046**, pas pour la soumission à la Boss : ce sont des
corrections légères de la spécification et des CSV, sans nouvelle conception. Ils peuvent être une condition de clôture contrôlée
par la Coordination, comme pour T-044.

- **B1** : au retour, la règle des 20 s ne doit pas reposer sur les seules rafales (§3 ci-dessous).
- **B2** : la correction « difficulté » ou « tension » du §7.5 doit suivre une procédure mécanique, levier par levier, avec ses valeurs
  attendues écrites avant l'essai (§4 ci-dessous).

## Vérifications faites

| Contrôle | Résultat |
|---|---|
| Textes gelés du §7.1 (script : extraction depuis `CONCEPT_B_WEB.md`, comparaison avec `b1_textes.csv` et `B1_SPEC.md` §11) | **Identiques caractère par caractère** : question des raisons, 6 raisons, phrase libre, Q1 à Q3 et leurs réponses, définition de `fini`, format de la ligne P1, morceau « dernière » (avec l'espace de tête que le jeu ajoute), exemple rendu depuis le modèle CSV. Mêmes caractères des deux côtés : apostrophe U+0027, point médian U+00B7, espace simple devant « : » et « ? » (aucune espace insécable ni d'un côté ni de l'autre) |
| Lecture des 7 CSV par `game/src/data/csv.js` (Node) | 0 ligne mal formée ; colonnes `unite` et `commentaire` partout |
| Longueurs des 33 tronçons recalculées depuis les coordonnées de `b1_lieux.csv` | 0 écart (au plus 0,05 m) |
| Victoire la plus rapide | 224,5 s recalculés (181 m et 25,5 m à 2,5 m/s, 3,5 s d'actions, 193,7 m à 1,4 m/s) : **3:44** confirmé |
| Coûts et seuils du §8 | crête 13,6 et vallon 9,7 de chaleur ; bascules du pont à 51 (aller) et 72 (retour) ; taux de la course 0,15 / 0,48 / 2,4 : tous confirmés |
| Modèle de contrôle du designer, relancé sans modification (1 000 graines) | prudent 991/1000, imprudent 0/1000, passif 7/1000 ; temps mort 16,0 s, **28,5 s hors rafales** ; plancher jamais atteint : conforme à la remise |
| Mot « attendez » ou « attendre » dans `b1_textes.csv` | absent |

## 1. Fidélité au concept : conforme

| Exigence du concept | Dans B1_SPEC | Avis |
|---|---|---|
| 6 étapes, chacune avec sa décision | §1, §6.1 à §6.6 ; l'étape 6 est même enrichie (pont ou rochers au bonnet, puis crête ou vallon au fanion) | conforme |
| Au plus 20 s sans indice, choix, danger, réponse ou météo | §7 : 16,0 s mesurés, mais grâce aux rafales | conforme à la lettre ; voir §3 |
| Aucune attente | rafales imprévisibles et sans intérêt à attendre, aucune accalmie, thermos sans délai ; aucun texte « attendez » | conforme |
| Aucune action maintenue plus de 2 s | E (2 s) et Espace (1,5 s) en un appui ; Maj est un modificateur d'allure continu, comme marcher | conforme |
| Aucune fin avant 3:00 | victoire au plus tôt 3:44 par les distances ; défaite bloquée par le plancher, qu'aucun automate ne touche | conforme (point 4 du §18 ci-dessous) |
| Aucun choix dominant | §8 : taux d'échange de 0,22 à 0,46 point par seconde contre une valeur d'environ 0,26 ; l'option minoritaire est choisie dans au moins 15 % des parties | conforme, fragile (§8.7 le dit) |
| Le repère ne montre jamais le randonneur | §6.2, §10.2 : le repère disparaît du fanion jusqu'à la découverte ; la flèche de 4 s après une réponse est celle du concept (« une flèche indique le côté ») | conforme |

**Écart de rythme assumé (§1 de la spécification)** : la courbe du concept est inversée. La découverte arrive à 2:00 au lieu de 3:10.
Chez l'automate, les étapes 3 à 5 tiennent en 40 s au lieu de 2:10, et le retour dure 2:52 au lieu de 1:20 (58 % de la partie). La
recherche, qui donne son titre au jeu et fait l'accroche de 10 secondes, sera plus longue chez un humain, ce qui atténue l'écart. J'accepte
la structure, pour les raisons données au §3 : raccourcir le retour aggraverait la fragilité des seuils.

## 2. Formulaire et ligne de résultat : conformes mot pour mot

Tout le §7.1 est repris à l'identique (voir le tableau des vérifications). Les règles d'affichage sont conformes : aucune réponse
présélectionnée, ligne affichée seulement une fois les quatre réponses données, même formulaire après victoire, défaite et arrêt,
stockage local qui n'est pas une sauvegarde, séance conforme au §7.2. Deux trous mineurs, sans écart au texte gelé : R1 et R2 du §7.

## 3. Risque d'ennui : le retour long et les rafales

**Ce que le joueur vit au retour** : pendant 2:52 en moyenne chez le prudent, il avance à 1,4 m/s (70 % de la marche), sans pouvoir
courir, sans appel ni action. Il a deux décisions à prendre (au bonnet, puis au fanion) et un pari, le pont à deux. À l'aller, il en
avait cinq en 2:00. Sur le terrain seul, la descente laisse deux trajets de 32 m sans événement (22,9 s chacun au pas du duo), et la fin
par le vallon jusqu'à 25 s (§7.2). Ce sont les rafales qui ramènent le temps mort à 16 s.

**Ma lecture de la règle, en tant qu'auteur du §3.3 du concept** : une rafale compte comme « changement de météo ». Elle a un effet
visible (voile blanc, neige à l'horizontale) et un effet réel (pertes de chaleur × 1,5). La règle est donc tenue. Dans la combe, je
l'accepte telle quelle : la tempête fait l'identité de l'étape 4, et les réponses à l'appel s'y ajoutent.

**Au retour, non** : une rafale toutes les 12 à 16 s, sans décision attachée, devient un bruit de fond après trois ou quatre occurrences.
Or le retour est la phase la plus longue, la plus lente et la plus pauvre en commandes. Un `ennuyé` y vaut ÉCHOUÉ, sans correction
possible (§7.3, règle 2). Le concept nomme ce piège : « un jeu de marche dans le blanc devient vite un écran vide » (§4.1). Chaque trajet
du retour doit donc apporter quelque chose de nouveau par le terrain lui-même ; les rafales restent une marge en plus.

**Ce que je ne demande pas** : raccourcir le retour. Cela resserrerait la fenêtre de défaite de l'imprudent, entre 3:00 et son
arrivée, et aggraverait la fragilité du §4. Je ne demande pas non plus de nouvelle mécanique, ni la course à deux.

**Correction demandée avant T-046 : point bloquant B1 (§6).** Elle est légère : 2 ou 3 repères de retour, sans effet sur l'équilibrage
s'ils ne changent pas l'exposition.

**À noter pour la lecture de l'essai, sans changer le critère** : l'étape affichée par le formulaire dira si un éventuel ennui est venu du
retour (étape 6/6). Ce serait l'information la plus utile sur le format « marche, puis escorte ».

## 4. Fragilité des seuils (± 5 %) et corrections du §7.5

**Le constat du designer est exact, mais seulement pour une variation des deux leviers ensemble.** J'ai relancé son modèle, sans le
modifier, levier par levier (1 000 graines ; prudent / imprudent / passif) :

| Correction (§7.5) | Levier appliqué | Victoires sur 1 000 | Seuils tenus ? |
|---|---|---|---|
| Difficulté | temps du randonneur × 1,25 seul | 1000 / 0 / 7 | **oui, en entier** |
| Difficulté | pertes de chaleur × 0,75 seul | 1000 / 698 / 353 | non |
| Difficulté | temps × 1,25, pertes × 0,97 / × 0,95 / × 0,93 / × 0,90 | 1000 / 0 / 20 ; 1000 / 18 / 24 ; 1000 / 89 / 29 ; 1000 / 148 / 73 | oui jusqu'à × 0,95 |
| Tension | temps × 0,75 seul | 761 / 0 / 7 | non (prudent) |
| Tension | pertes × 1,25 seul | 564 / 0 / 0, plancher atteint dans 861 parties de l'imprudent | non |
| Tension | temps × 0,95 ; × 0,93 | 947 ; 927 (prudent) | oui jusqu'à × 0,95 |
| Tension | pertes × 1,05 ; × 1,07 ; temps × 0,95 avec pertes × 1,03 | 996 ; 898 ; 917 (prudent) | limite vers × 1,03 à × 1,05 |

**Pourquoi le levier chaleur est bridé, et pourquoi on ne le débridera pas en réglant** : les deux profils perdants meurent de froid
(imprudent 100 %, passif 89 %). Réduire les pertes de chaleur les sauve donc tous les deux. Pour l'imprudent, la fenêtre de défaite est
étroite : il meurt entre 3:28 et 3:50 sans plancher, et il arriverait vers 3:47 à 4:34 s'il survivait. Au-delà d'environ 5 % de pertes en
moins, il survit ; avec 25 % de pertes en plus, il meurt avant 3:00 et touche le plancher. Le levier temps, lui, ne sauve personne : le
passif meurt de froid et l'imprudent donne le thermos au randonneur. J'ai essayé une piste de rééquilibrage (course plus coûteuse, pertes
de base plus basses, randonneur visible à 3 m). Elle n'élargit pas vraiment le levier chaleur. Je ne demande donc pas de rééquilibrage.

**Ma responsabilité d'auteur** : en v1.0, j'ai promis −25 % de pertes de chaleur sans vérifier que c'était compatible avec les seuils
maintenus. La clause ajoutée par la Boss (C10 c, « la valeur la plus proche qui les respecte ») couvre exactement ce cas. Le critère reste
donc applicable sans nouvelle version.

**Conséquence réelle, à faire savoir à la Boss avant l'essai** :
- la correction « difficulté », appliquée levier par levier, garde son **+25 % de temps du randonneur** (environ +1:35) ; seule la baisse
  des pertes est limitée, à environ −5 % ;
- la correction « tension » est réduite à environ −5 % de temps ou +3 à +5 % de pertes ; cette sortie est peu probable (voir ci-dessous) ;
- appliquer les deux leviers ensemble au même pourcentage, comme le suggèrent le §12.5 et le point 1 du §18, réduirait inutilement la
  correction de difficulté à ± 5 %. D'où le point bloquant B2.

**Information pour la Boss : marge d'un joueur débutant.** Ce n'est pas un quatrième profil : c'est la sensibilité du prudent, calculée
dans le modèle. Un joueur 10 % moins efficace que le prudent gagne 71 % de ses parties ; 15 % moins efficace, 45 % ; 20 % moins efficace,
25 %. Ses défaites se partagent à peu près à parts égales entre le temps et le froid. Or une seule mauvaise trace coûte déjà 32 s. Le
propriétaire perdra donc probablement sa première partie. C'est compatible avec le critère : `fini` (partie perdue) + Q2 + Q3 = `oui`
donne FRANCHI. Deux conséquences : l'affichage de la définition de `fini` compte (point 6 ci-dessous), et la moitié « temps » de la
correction de difficulté est utile. Je ne demande pas de marge plus large : elle rendrait dominantes les options sûres (vallon, rochers,
thermos pour soi) et tuerait la règle du §3.4 du concept.

## 5. Avis sur les 9 points du §18

| # | Point | Avis |
|---|---|---|
| 1 | Retour long ; corrections du §7.5 limitées | **Durée acceptée** : ne pas raccourcir, cela aggraverait la fragilité. **Densité exigée** (B1). **Procédure levier par levier exigée** (B2) : la correction de difficulté garde ses +25 % de temps (§4) ; corriger le texte « ± 5 % au lieu de ± 25 % », qui ne vaut que pour les deux leviers ensemble. |
| 2 | Rafales et temps mort | **Elles comptent** (ma lecture d'auteur du §3.3). Elles suffisent dans la combe, pas seules au retour (B1). T-047 doit rendre chaque rafale impossible à manquer (R4). |
| 3 | Thermos sur 1 et 2 | **Accepté.** C'est un choix contextuel affiché à ce moment seulement, pas une sixième commande permanente. L'alternative E et Espace est rejetée : Espace sert à l'appel, et la confusion tomberait sur l'instant le plus chargé. `KeyboardEvent.code` couvre l'AZERTY. |
| 4 | Plancher avant 3:00 | **Accepté** comme filet contre les jeux aberrants. Ce n'est ni une attente ni le mécanisme de la règle : la victoire est impossible par les distances, et aucun automate ne doit le toucher (seuil 0, journalisé). |
| 5 | Page fermée après la fin, avant les réponses : issue réelle | **Accepté.** Le §7.1 vise « la partie en cours » ; une partie finie ne l'est plus, et l'issue est un fait rempli par le jeu. À mon sens, c'est une application du critère, pas une modification (pas de v1.3). À confirmer par la Boss. |
| 6 | Définition de `fini` affichée sous les raisons | **Accepté et recommandé.** C'est le texte gelé du §7.1. Il oriente vers `fini` un joueur qui a perdu, cas probable (§4), au lieu de `trop dur`, qui mènerait à une correction limitée et coûteuse. Il évite aussi `fini` après un arrêt volontaire. |
| 7 | Zone plus petite que l'ordre de grandeur du concept | **Accepté.** Mes 400 m sur 400 m étaient un ordre de grandeur « pour T-045 » (concept §4.1). La densité prime sur la surface. L'horizon peut être plus large au rendu, sans espace marchable en plus. |
| 8 | Courir est presque toujours un mauvais échange | **Accepté sur le fond, formulation à corriger** (R5). Les chiffres du §8.6 rendent la course rentable à l'abri (0,15 point par seconde, sous la valeur de 0,26) et quand son temps devient critique ; elle est mauvaise dans le vent et sur le pont. C'est une règle lisible, portée par le code visuel « vent visible = froid qui mord ». |
| 9 | Script du modèle de contrôle | **Exigé avant T-046** (R3). Il est aujourd'hui dans le dossier temporaire de la session, `/tmp/claude-0/-home-user-test/6d7ae673-add9-59f2-909d-ae48146b0a04/scratchpad/b1/`, qui peut être effacé. Avec des seuils tenus à ± 5 %, c'est la référence dont T-046 a besoin pour situer un écart. Règle du studio : un livrable est un fichier versionné. |
| — | Piliers propres à B non écrits | **Accepté.** Les piliers de B seront écrits après un essai FRANCHI (concept §5) ; d'ici là, H1 à H5 en tiennent lieu. |

## 6. Points bloquants (à lever avant le lancement de T-046)

**B1. Retour : un événement de terrain au moins tous les 28 m, sans compter les rafales.**
- Fichiers : `docs/design/data/b1_lieux.csv` (colonne `evenement`, nouvelle valeur pour un indice du retour seulement), `b1_troncons.csv`
  si un tronçon est coupé, `b1_textes.csv` si une invite est ajoutée, `b1_automates.csv` (nouveau seuil), `docs/design/B1_SPEC.md` §6.6,
  §7.1 (« indice : à l'aller seulement »), §7.2 (tableau), §12.1, et §12.4 si l'exposition change.
- Exigence : sur tous les itinéraires du retour (de la combe au bonnet, pont ou rochers, fond du ravin, descente, crête ou vallon),
  au plus 28 m (20 s à `vitesse_duo`) entre deux événements de terrain (décision, danger, indice). Nouveau seuil, prudent et imprudent :
  temps mort au retour hors rafales ≤ 20 s (T-046 mesure déjà le temps mort hors rafales, §12.1). Ni nouvelle mécanique, ni nouvelle
  commande, ni changement des paliers.
- Moyen au choix du designer. Ma préférence : des repères du retour comptés comme indices, dans les deux trajets de 27 m de la descente
  et à la fin du vallon s'il le faut. Par exemple des jalons qui balisent le chemin du refuge, de couleur chaude (sécurité), **jamais
  orange** (l'orange est réservé au randonneur). Sans changement d'exposition, l'équilibrage ne bouge pas. Si le designer choisit plutôt
  de courtes épaules ventées, il relance le modèle et met le §12.4 à jour.

**B2. Corrections du §7.5 : procédure mécanique, levier par levier, et valeurs attendues écrites avant l'essai.**
- Fichiers : `docs/design/B1_SPEC.md` §12.5 et §18 point 1 (corriger « ± 5 % au lieu de ± 25 % »), §12.1 et §15 (rapport de T-046),
  `docs/design/data/b1_automates.csv` (pas, ordre, marges de robustesse).
- Procédure à écrire : pour « difficulté », puis pour « tension », chaque valeur (`randonneur_temps_mult`, `chaleur_perte_mult`) part
  de sa cible du §7.5. Elle est ramenée vers 1,00 par pas de 1 point, **le temps d'abord**, jusqu'à ce que les trois automates tiennent
  tous les seuils du §12.1 sur les graines 1 à 20 et 21 à 40, dans la simulation de T-046. Contrôle de robustesse sur 1 000 graines :
  prudent au moins 93 %, imprudent et passif au plus 5 % (les marges que le designer s'est données dans sa recherche). Sans ce contrôle,
  une valeur pourrait passer sur 40 graines par chance.
- Valeurs attendues d'après le modèle, à écrire dans la spécification : difficulté ≈ temps × 1,25 et pertes × 0,95 ; tension ≈ temps × 0,95
  et pertes × 1,00 à × 1,02 (à confirmer par le designer).
- T-046 calcule les deux paires réelles et les met dans sa remise. La Boss les consigne dans sa validation de T-046, avant l'essai :
  le §7.5 promet une correction « fixée dès maintenant », pas choisie après coup. À mon sens, c'est une précision d'application de la
  clause C10 c (« la valeur fixée » vaut pour chacune des deux valeurs), pas une v1.3. À confirmer par la Boss.

## 7. Réserves non bloquantes

- **R1. Valeurs gelées absentes de `b1_textes.csv`** : les issues `gagnée`, `perdue`, `arrêtée` (§7.1) et les mots « partie » / « parties »
  de la ligne ne sont que dans le texte (§11.2, §11.4). Les ajouter en lignes « GELÉ », pour que T-047 les lise dans les données comme le
  reste du formulaire.
- **R2. Phrase libre (§11.4)** : avec « seulement si elles ne sont pas vides », une phrase seule ne dit pas si elle vient de P1 ou de la
  dernière partie. Dès que la séance compte deux parties, écrire toujours l'emplacement de P1 (`« »` s'il est vide) : c'est plus proche du
  texte gelé (« la phrase libre de chaque partie suit, entre guillemets »). Remplacer les retours à la ligne par des espaces.
- **R3. Écart entre le modèle et la simulation** : le modèle suit des chemins droits ; la simulation aura des couloirs de 10 m et des
  rayons d'événement de 6 à 8 m, donc des trajets plus courts. Le prudent n'a que 18 s de marge sur sa durée minimale (4:18 pour un seuil
  de 4:00). Il faut préciser au §12 que les automates suivent les lignes des tronçons (rayon de capture d'au plus 2 m), ou que le rapport
  de T-046 compare la distance parcourue à celle des tronçons. Il faut aussi verser le modèle (`model4.py`, `geo.py`, `search.py`,
  `final.py`, `gen_csv.py`) dans `docs/design/outils/`, avec la commande pour le relancer (point 9).
- **R4. Rafales lisibles (T-047, §10.3)** : voile, neige à l'horizontale et jauge qui accélère visiblement, à chaque rafale. Le temps mort
  de la combe repose sur elles.
- **R5. Course (§8.6, §12.2, §18 point 8)** : remplacer « presque toujours un mauvais échange » par la règle « courir à l'abri ou quand son
  temps presse, marcher dans le vent et sur le pont ». Vérifier que le prudent l'applique : sa règle du §12.2 le fait courir dans le vallon
  en début de partie (100 / 380 > 0,15), ce qui contredit « il ne court pratiquement jamais ».
- **R6. Texte « Pas de réponse : il est plus loin. »** (`action_pas_de_reponse`, §6.4, §9.3) : il peut pousser à continuer tout droit
  alors que le randonneur est sur le côté. « Pas de réponse : il est trop loin. » est neutre ; la Boss avait demandé un texte « du type ».
- **R7. Places des lieux de la descente (§2.2)** : M1 à M2e sont des lieux, donc leurs places sont marchables d'après la règle générale,
  y compris à l'aller. Préciser qu'elles ne le sont qu'au retour, pour que T-046 ne crée pas de passage imprévu près de K et de H.
- **R8. Temps cumulé (§11.2)** : écrire « somme des minutes affichées », pour que la ligne se vérifie à la main.

## 8. Ce qui est bon

- Les chiffres sont justes et vérifiables : tout ce que j'ai recalculé tombe juste, et chaque coût du §8 se refait à la main depuis les CSV.
- Chaque mécanique est reliée aux hypothèses de plaisir H1 à H5. La règle « aucun choix dominant » est démontrée, pas affirmée.
- Le formulaire est exact. Les 18 cas limites et la liste des fichiers par tâche sont directement exploitables par le programmeur.
- Le §18 nomme lui-même les deux vrais risques (retour long, fragilité). Cette revue ne fait que les trancher.
