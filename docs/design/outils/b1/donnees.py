# Modèle de contrôle du designer pour l'essai B1 : lecture des CSV (seule source de vérité).
# Outil de conception, pas le jeu : jamais importé par game/. Python 3, bibliothèque standard seulement.
# Ce module ne fait que lire docs/design/data/b1_*.csv ; aucun script de ce dossier n'écrit dans docs/design/data/.
import csv
import math
import os

RACINE = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', '..'))
DOSSIER = os.path.join(RACINE, 'docs', 'design', 'data')


class ErreurDonnees(Exception):
    pass


def _lire(nom):
    chemin = os.path.join(DOSSIER, nom)
    with open(chemin, encoding='utf-8', newline='') as f:
        lignes = list(csv.DictReader(f))
    for r in lignes:
        if None in r or any(v is None for v in r.values()):
            raise ErreurDonnees(f'{nom} : ligne mal formée {r}')
    return lignes


def _nombre(v, ou):
    try:
        x = float(v)
    except ValueError:
        raise ErreurDonnees(f'{ou} : nombre invalide « {v} »')
    if not math.isfinite(x):
        raise ErreurDonnees(f'{ou} : nombre invalide « {v} »')
    return x


class Donnees:
    """Toutes les valeurs du modèle viennent d'ici ; une valeur absente est une erreur, jamais une valeur par défaut."""

    def __init__(self):
        self.regles = {r['param_id']: _nombre(r['valeur'], 'b1_regles.csv ' + r['param_id']) for r in _lire('b1_regles.csv')}
        self.expositions = {}
        for r in _lire('b1_expositions.csv'):
            self.expositions[r['exposition_id']] = dict(
                perte=_nombre(r['perte_chaleur'], 'b1_expositions.csv'),
                mult_duo=_nombre(r['mult_randonneur_duo'], 'b1_expositions.csv'),
                rafale=_nombre(r['rafale'], 'b1_expositions.csv') == 1)
        self.meteo = sorted(({'palier': int(_nombre(r['palier'], 'b1_meteo.csv')), 'debut': _nombre(r['debut'], 'b1_meteo.csv'),
                              'mult': _nombre(r['mult_perte_chaleur'], 'b1_meteo.csv'), 'rafales': _nombre(r['rafales'], 'b1_meteo.csv') == 1}
                             for r in _lire('b1_meteo.csv')), key=lambda m: m['debut'])
        self.lieux = {}
        for r in _lire('b1_lieux.csv'):
            aller, retour = None, None
            for part in r['evenement'].split('/'):
                if part.startswith('retour:'):
                    retour = part.split(':', 1)[1]
                elif part != 'aucun':
                    aller = part
            self.lieux[r['lieu_id']] = dict(x=_nombre(r['x'], 'b1_lieux.csv'), y=_nombre(r['y'], 'b1_lieux.csv'),
                                            aller=aller, retour=retour, miroir=r['miroir'] == '1', libelle=r['libelle'])
        self.troncons = []
        for r in _lire('b1_troncons.csv'):
            for n in (r['de'], r['a']):
                if n not in self.lieux:
                    raise ErreurDonnees(f"b1_troncons.csv {r['troncon_id']} : lieu inconnu {n}")
            if r['exposition'] not in self.expositions:
                raise ErreurDonnees(f"b1_troncons.csv {r['troncon_id']} : exposition inconnue {r['exposition']}")
            self.troncons.append(dict(id=r['troncon_id'], de=r['de'], a=r['a'], exposition=r['exposition'],
                                      itineraire=r['itineraire'], sens=r['sens'], longueur=_nombre(r['longueur'], 'b1_troncons.csv')))
        self.automates = {}
        for r in _lire('b1_automates.csv'):
            self.automates[(r['profil'], r['param_id'])] = _nombre(r['valeur'], 'b1_automates.csv ' + r['param_id'])
        self._verifier()

    # ---------- accès qui échouent si la valeur manque
    def r(self, cle):
        if cle not in self.regles:
            raise ErreurDonnees(f'b1_regles.csv : valeur absente {cle}')
        return self.regles[cle]

    def a(self, profil, cle):
        for p in (profil, 'tous'):
            if (p, cle) in self.automates:
                return self.automates[(p, cle)]
        raise ErreurDonnees(f'b1_automates.csv : valeur absente {profil} {cle}')

    # ---------- géométrie
    def axe_miroir(self):
        """Axe de symétrie de la fourche : la verticale de la fourche K (B1_SPEC §2.1)."""
        return self.lieux['K']['x']

    def noeuds(self, cote):
        """Coordonnées des lieux ; cote = +1 bonne trace à l'est (valeurs du CSV), -1 à l'ouest (miroir autour de l'axe)."""
        ax = self.axe_miroir()
        out = {}
        for k, l in self.lieux.items():
            x = l['x'] if (cote == 1 or not l['miroir']) else 2 * ax - l['x']
            out[k] = (x, l['y'])
        return out

    def exposition(self, a, b):
        for t in self.troncons:
            if (t['de'], t['a']) in ((a, b), (b, a)):
                return t['exposition']
        raise ErreurDonnees(f'aucun tronçon entre {a} et {b}')

    def chaine(self, itineraire, depart, arrivee):
        """Suite ordonnée des lieux d'un itinéraire, de depart à arrivee, en suivant ses tronçons."""
        voisins = {}
        for t in self.troncons:
            if t['itineraire'] == itineraire:
                voisins.setdefault(t['de'], []).append(t['a'])
                voisins.setdefault(t['a'], []).append(t['de'])
        chemin, prec = [depart], None
        while chemin[-1] != arrivee:
            suite = [n for n in voisins.get(chemin[-1], []) if n != prec and n not in chemin]
            if len(suite) != 1:
                raise ErreurDonnees(f'itinéraire {itineraire} ambigu ou coupé après {chemin[-1]}')
            prec = chemin[-1]
            chemin.append(suite[0])
        return chemin

    def _verifier(self):
        n = self.noeuds(1)
        for t in self.troncons:
            calc = math.hypot(n[t['de']][0] - n[t['a']][0], n[t['de']][1] - n[t['a']][1])
            if abs(calc - t['longueur']) > 0.06:
                raise ErreurDonnees(f"b1_troncons.csv {t['id']} : longueur {t['longueur']} ≠ {calc:.2f} calculée depuis b1_lieux.csv")
        if len(self.meteo) < 1 or self.meteo[0]['debut'] != 0:
            raise ErreurDonnees('b1_meteo.csv : le palier 1 doit commencer à 0')


def mmss(s):
    s = max(0, int(math.floor(s + 1e-9)))
    return f'{s // 60}:{s % 60:02d}'
