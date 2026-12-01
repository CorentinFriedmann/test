# Modèle de contrôle du designer : essai B1 (DERNIÈRE POSITION CONNUE)

## Ce que c'est

L'outil du `game-designer` qui a servi à choisir et à vérifier les valeurs de `docs/design/B1_SPEC.md` (§7.2, §8, §12.4, §12.5). **Ce n'est pas le jeu** : c'est un modèle simplifié (chemins droits entre les lieux, pas de temps de 0,1 s), qui applique les règles de la spécification aux trois automates du §12 (prudent, imprudent, passif). Son générateur aléatoire diffère de celui du jeu : ses graines ne correspondent pas à celles de T-046. Il ne remplace pas la mesure de T-046 ; il sert de référence pour situer un écart.

Il n'est **jamais importé par `game/`** et n'entre pas dans le build.

## Une seule source de vérité : les CSV

- Le modèle lit **toutes** ses valeurs et toute sa géométrie dans `docs/design/data/b1_*.csv` (`donnees.py`) : règles, expositions, météo, lieux (avec le miroir de la fourche autour de la verticale de K), tronçons, automates.
- Une valeur absente arrête la commande (« Erreur de données »), jamais de valeur par défaut. La longueur de chaque tronçon de `b1_troncons.csv` est recalculée depuis les coordonnées de `b1_lieux.csv` ; un écart de plus de 0,06 m arrête aussi la commande.
- **Aucun script de ce dossier n'écrit dans `docs/design/data/`**, ni ailleurs dans le dépôt (pas de fichier `__pycache__` : `b1.py` désactive le cache Python). Seuls les deux leviers du §7.5 (`randonneur_temps_mult`, `chaleur_perte_mult`) peuvent être donnés en option, pour la procédure de correction ; ils ne sont jamais réécrits dans le CSV.
- Choix propres au modèle, qui ne sont pas des règles du jeu : le pas de 0,1 s (`modele.PAS`) et les cibles du §7.5 du critère gelé (difficulté 1,25 / 0,75, tension 0,75 / 1,25), recopiées de `docs/vision/CONCEPT_B_WEB.md` dans `b1.py` (`CIBLES`).

## Prérequis

Python 3 avec sa bibliothèque standard seulement (vérifié avec Python 3.13). Aucune installation.

## Fichiers

| Fichier | Rôle |
|---|---|
| `donnees.py` | Lecture et contrôle des sept CSV ; géométrie (miroir, chaînes de tronçons) |
| `modele.py` | Une partie : compteurs, météo, rafales, pont, appel, retour à deux, événements du §7.1, plancher ; les trois automates (le prudent planifie, §12.2) ; mesures (temps mort, distance) |
| `b1.py` | Les commandes ci-dessous |

## Commandes (depuis la racine du dépôt)

| Commande | Ce qu'elle refait | Durée indicative (4 cœurs) |
|---|---|---|
| `python3 docs/design/outils/b1/b1.py parcours` | Tableau du §7.2 : plus long trajet sans événement de terrain, par itinéraire complet, aller et retour ; code de sortie 1 si un itinéraire du retour dépasse 28,0 m ou 20,0 s (contrôle K1 a) | 1 s |
| `python3 docs/design/outils/b1/b1.py couts` | Tableaux du §8 (coûts, taux d'échange, seuils des ponts) et victoire la plus rapide du §6.7 | 1 s |
| `python3 docs/design/outils/b1/b1.py automates --graines 1-20` | §12.4, lot de réglage (aussi `--graines 21-40`, lot de contrôle) | 1 s |
| `python3 docs/design/outils/b1/b1.py automates --graines 1001-2000` | §12.4, graines de robustesse (contrôle K1 b) | 20 s |
| `python3 docs/design/outils/b1/b1.py correction` | §12.5 : procédure de correction du §7.5, base comprise | 2 min |

Options : `--processus N` (nombre de processus, par défaut le nombre de cœurs) ; pour `automates`, `--profils prudent imprudent passif`, `--T` et `--C` (leviers du §7.5, par défaut la valeur du CSV).

## Sorties attendues (données de la v1.1 de B1_SPEC)

`parcours` : le tableau reproduit tel quel au §7.2 ; dernière ligne :

```text
Retour : seuil 28,0 m et 20,0 s à 1,4 m/s : tenu sur tous les itinéraires
```

`couts` (extraits) :

```text
  écart : 17,4 s pour 3,9 de chaleur ; taux 0,23 point par seconde (0,22 avec les valeurs arrondies du tableau)
  pont en moyenne : 15,0 s ; les rochers économisent de la chaleur en moyenne au-dessus de H = 50,3 (51 avec les valeurs arrondies du tableau)
  pont en moyenne : son temps 48,2 s ; meilleur en chaleur que les rochers sous H = 71,4 (72 avec les valeurs arrondies du tableau)
  la crête lui fait gagner 19,1 s pour 8,8 de chaleur ; taux 0,46
  aller 181,0 m et recherche 25,5 m à 2,5 m/s, actions 3,5 s, retour 193,7 m à 1,4 m/s : 224,5 s = 3:44
```

Le §8 donne les valeurs calculées avec les nombres arrondis de ses tableaux (0,22 ; 51 ; 72) ; la commande donne aussi la valeur exacte.

`automates --graines 1-20` :

```text
prudent   victoires 20/20 | durée 4:21 / 4:46 / 5:26 | temps mort 15,6 s ; hors rafales et paliers 18,9 s ; au retour 18,9 s | plancher 0 | distance 478 m (en courant 11 %) | issues victoire 20
imprudent victoires 0/20 | durée 3:28 / 3:37 / 3:44 | temps mort 15,6 s ; hors rafales et paliers 18,6 s ; au retour 18,6 s | plancher 0 | distance 395 m (en courant 54 %) | issues froid 20
passif    victoires 0/20 | durée 4:57 / 5:50 / 6:43 | temps mort 16,0 s ; hors rafales et paliers 259,6 s ; au retour 18,6 s | plancher 0 | distance 646 m (en courant 0 %) | issues froid 19, trop_tard 1
```

`automates --graines 21-40` : prudent 20/20, imprudent 0/20, passif 1/20. `automates --graines 1001-2000` : prudent 1000/1000, imprudent 0/1000, passif 22/1000 ; temps mort au retour hors rafales 18,9 s (prudent) et 18,6 s (imprudent). Les durées, distances et choix du prudent sont recopiés au §12.4.

`correction` (fin de chaque bloc) :

```text
base T 1,00 / C 1,00 : tient (robustesse 1000 / 0 / 22 sur 1000)
  paire retenue : T 1,25 / C 0,97
  paire retenue : T 0,76 / C 1,00
```

La trace complète (chaque paire essayée et la raison de son refus) est résumée au §12.5.

## Ce qui n'est pas versé

Les brouillons de conception (recherche aléatoire de valeurs, versions précédentes du modèle, sorties intermédiaires) restent hors dépôt. L'ancien générateur des CSV n'est pas versé : depuis la v1.1, les CSV sont édités directement et font seuls foi.
