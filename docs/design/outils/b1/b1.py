#!/usr/bin/env python3
# Modèle de contrôle du designer pour l'essai B1 : commandes (voir README.md du même dossier).
# Lit docs/design/data/b1_*.csv et n'écrit rien dans le dépôt. Python 3, bibliothèque standard seulement.
import sys
sys.dont_write_bytecode = True  # aucun __pycache__ dans le dépôt

import argparse
import math
import os
from concurrent.futures import ProcessPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import donnees  # noqa: E402
import modele  # noqa: E402

PROFILS = ('prudent', 'imprudent', 'passif')
# Cibles des corrections du §7.5 du critère B1 v1.2 (CONCEPT_B_WEB.md §7.5, gelé) : (randonneur_temps_mult, chaleur_perte_mult)
CIBLES = {'difficulte': (1.25, 0.75), 'tension': (0.75, 1.25)}

NOMS = {'crete': 'crête', 'vallon': 'vallon', 'pont': 'pont', 'detour': 'rochers', 'lui': 'pour lui', 'vous': 'pour vous'}


def fmt(x, n=1):
    return f'{x:.{n}f}'.replace('.', ',')


# =====================================================================================================
# parcours : tableau du §7.2 (plus long trajet sans événement de terrain, itinéraires complets)
# =====================================================================================================
class Mesure:
    """Marche le long des polylignes avec la logique du §7.1 (rayons, entrées de zone exposée) ; positions exactes, sans capture."""

    def __init__(self, D, n, retour):
        self.D, self.n, self.retour = D, n, retour
        r = D.r
        self.r_ind, self.r_dec, self.lum, self.arrivee = r('evenement_rayon_indice'), r('evenement_rayon_decision'), r('lumiere_rayon_bonnet'), r('refuge_rayon_arrivee')
        self.couloir, self.point = r('couloir_longueur'), r('pont_point_test')
        if retour:
            self.lieux = [(k, l['retour']) for k, l in D.lieux.items() if l['retour'] in ('decision', 'repere')]
        else:
            self.lieux = [(k, l['aller']) for k, l in D.lieux.items() if l['aller'] in ('decision', 'indice')]
        self.s = 0.0          # distance parcourue
        self.dernier = 0.0    # distance du dernier événement
        self.ecart = 0.0
        self.entre = ('début', '')
        self.prec = 'début'
        self.faits, self.dedans = set(), set()
        self.pos = None
        self.fini = False
        self.lumiere = False

    def ev(self, nom):
        if self.fini:
            return
        e = self.s - self.dernier
        if e > self.ecart + 1e-9:
            self.ecart, self.entre = e, (self.prec, nom)
        self.dernier, self.prec = self.s, nom

    def _test(self):
        for k, nat in self.lieux:
            rayon = self.r_dec if nat == 'decision' else self.r_ind
            pres = math.hypot(self.pos[0] - self.n[k][0], self.pos[1] - self.n[k][1]) <= rayon + 1e-9
            if nat == 'decision' and not self.retour:
                if pres and k not in self.dedans:
                    self.dedans.add(k)
                    self.ev(f'décision {k}')
                elif not pres:
                    self.dedans.discard(k)
            elif pres and k not in self.faits:
                self.faits.add(k)
                self.ev(('décision ' if nat == 'decision' else 'repère ' if nat == 'repere' else 'indice ') + k)
                if not self.retour and k == 'L':
                    self.fini = True
        if self.retour:
            if not self.lumiere and math.hypot(self.pos[0] - self.n['L'][0], self.pos[1] - self.n['L'][1]) <= self.lum + 1e-9:
                self.lumiere = True
                self.ev('lumière')
            if math.hypot(self.pos[0] - self.n['R'][0], self.pos[1] - self.n['R'][1]) <= self.arrivee + 1e-9:
                self.ev('arrivée')
                self.fini = True

    def ligne(self, a, b):
        if self.pos is None:
            self.pos = a
            self._test()
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        k = max(1, int(math.ceil(L / 0.05)))
        for i in range(1, k + 1):
            if self.fini:
                return
            self.pos = (a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k)
            self.s += L / k
            self._test()

    def chemin(self, noms):
        for a, b in zip(noms, noms[1:]):
            if self.fini:
                return
            if self.D.exposition(a, b) == 'expose':
                self.ev(f'vent {a}-{b}')
            self.ligne(self.n[a], self.n[b])

    def pont(self, a, b, chute=False):
        self.ev('pont')
        if not chute:
            self.ligne(self.n[a], self.n[b])
            return
        m = (self.n[a][0] + (self.n[b][0] - self.n[a][0]) * self.point, self.n[a][1] + (self.n[b][1] - self.n[a][1]) * self.point)
        self.ligne(self.n[a], m)
        self.ev('chute')
        self.ev('couloir')
        self.s += self.couloir
        self.pos = self.n[b]
        self._test()

    def fond(self, a, b):
        self.ev('couloir')
        self.s += self.couloir
        self.ev('couloir')
        self.s += self.couloir
        self.pos = self.n[b]
        self._test()

    def finir(self):
        if not self.fini:
            self.ev('fin')


def itineraires(D):
    R = modele.Routes(D)
    n = D.noeuds(1)
    out = []
    piste, k = R.piste, R.piste.index('K')
    for route in ('crete', 'vallon'):
        for fausse in (False, True):
            for passage in ('pont', 'pont_chute', 'detour'):
                m = Mesure(D, n, retour=False)
                m.chemin(R.commun)
                m.chemin(R.aller[route])
                m.chemin(piste[:k + 1])
                if fausse:
                    m.chemin(R.fausse)
                    m.chemin(R.fausse[::-1])
                m.chemin(piste[k:])
                if passage == 'detour':
                    m.chemin(R.detour)
                else:
                    m.pont(R.pont[0], R.pont[1], chute=passage == 'pont_chute')
                    m.chemin(R.pont[1:])
                m.finir()
                nom = f"{NOMS[route]}{', fausse trace d abord' if fausse else ''}, {'pont' if passage == 'pont' else 'pont avec chute' if passage == 'pont_chute' else 'rochers'}"
                out.append(('aller', nom, m))
    L = n['L']
    v = (L[0], L[1] + D.r('randonneur_distance_max'))  # randonneur le plus loin du bonnet (pire cas)
    for passage in ('pont', 'pont_chute', 'fond', 'detour'):
        for route in ('crete', 'vallon'):
            m = Mesure(D, n, retour=True)
            m.ev('thermos')
            m.ligne(v, L)
            retour_pont = R.pont[::-1]
            if passage == 'detour':
                m.chemin(R.detour[::-1])
            else:
                m.chemin(retour_pont[:-1])
                if passage == 'fond':
                    m.fond(retour_pont[-2], retour_pont[-1])
                else:
                    m.pont(retour_pont[-2], retour_pont[-1], chute=passage == 'pont_chute')
            m.chemin(R.descente)
            m.chemin(R.retour[route])
            m.finir()
            nom = {'pont': 'pont', 'pont_chute': 'pont avec chute à deux', 'fond': 'fond du ravin (pont effondré à l aller)', 'detour': 'rochers'}[passage]
            out.append(('retour', f'combe, {nom}, descente, {NOMS[route]}', m))
    return out


def cmd_parcours(args):
    D = donnees.Donnees()
    marche, duo = D.r('vitesse_marche'), D.r('vitesse_duo')
    seuil_m = 28.0
    seuil_s = D.a('prudent', 'temps_mort_retour_max')
    ok = True
    print('Plus long trajet sans événement de terrain (B1_SPEC §7.1 : rayons, entrées de zone ; rafales et paliers exclus)')
    print('Itinéraires complets ; aller : de la porte du refuge à l indice L ; retour : du randonneur (48 m de L, pire cas) à l arrivée (6 m du refuge)')
    for phase in ('aller', 'retour'):
        v = marche if phase == 'aller' else duo
        print(f'\n{phase.upper()} (durée à {fmt(v)} m/s)')
        print(f"{'itinéraire':66s} {'longueur':>9s} {'sans événement':>15s} {'durée':>7s}  entre")
        for ph, nom, m in itineraires(D):
            if ph != phase:
                continue
            flag = ''
            if phase == 'retour' and (m.ecart > seuil_m + 1e-9 or m.ecart / v > seuil_s + 1e-9):
                flag, ok = '  AU-DELÀ DU SEUIL', False
            print(f'{nom:66s} {fmt(m.s):>7s} m {fmt(m.ecart):>13s} m {fmt(m.ecart / v):>5s} s  {m.entre[0]} -> {m.entre[1]}{flag}')
    print(f'\nRetour : seuil {fmt(seuil_m)} m et {fmt(seuil_s)} s à {fmt(duo)} m/s : ' + ('tenu sur tous les itinéraires' if ok else 'NON TENU'))
    return 0 if ok else 1


# =====================================================================================================
# couts : tableaux du §8 et victoire la plus rapide (§6.7)
# =====================================================================================================
def cmd_couts(args):
    D = donnees.Donnees()
    g = modele.Regles(D)
    R = modele.Routes(D)
    n = D.noeuds(1)

    def cout(noms, vitesse, palier, duo=False, course=False):
        T = H = V = L = 0.0
        for a, b in zip(noms, noms[1:]):
            d = math.hypot(n[a][0] - n[b][0], n[a][1] - n[b][1])
            e = D.exposition(a, b)
            t = d / vitesse
            m = g.meteo[palier]['mult'] * (g.mult_course if course else 1) * (g.facteur_rafale(palier) if g.expo[e]['rafale'] else 1)
            H += g.expo[e]['perte'] * m * t * g.C
            V += t * (g.expo[e]['mult_duo'] if duo else 1)
            T += t
            L += d
        return L, T, H, V

    def ligne(nom, c):
        print(f'  {nom:34s} {fmt(c[0]):>6s} m  {fmt(c[1]):>5s} s  chaleur {fmt(c[2]):>5s}  son temps {fmt(c[3]):>5s} s')

    print('§8.1 Étape 1, seul, à la marche, palier 1')
    c, v = cout(R.aller['crete'], g.marche, 0), cout(R.aller['vallon'], g.marche, 0)
    ligne('crête', c); ligne('vallon', v)
    arr = round(c[2] - v[2], 1) / round(v[1] - c[1], 1)
    print(f'  écart : {fmt(v[1] - c[1])} s pour {fmt(c[2] - v[2])} de chaleur ; taux {fmt((c[2] - v[2]) / (v[1] - c[1]), 2)} point par seconde'
          f' ({fmt(arr, 2)} avec les valeurs arrondies du tableau)')
    cc = cout(R.aller['crete'], g.course, 0, course=True)
    print(f'  crête en courant : {fmt(cc[1])} s et {fmt(cc[2])} de chaleur')

    print('\n§8.2 Étape 3, seul, à la marche, palier 2')
    pont = cout(R.pont, g.marche, 1)
    det2, det3 = cout(R.detour, g.marche, 1), cout(R.detour, g.marche, 2)
    ligne('pont puis jusqu au bonnet', pont); ligne('rochers (palier 2)', det2); ligne('rochers (palier 3)', det3)
    lp = math.hypot(n['P'][0] - n['Q'][0], n['P'][1] - n['Q'][1])
    t_chute = g.couloir / g.marche - lp * g.point_test / g.marche
    h_chute = t_chute * g.expo['normal']['perte'] * g.meteo[1]['mult']
    print(f'  si le pont cède (p = {fmt(g.p_marche, 2)}) : {fmt(g.chute_seul * 100, 0)} % de la chaleur courante, + {fmt(t_chute)} s, + {fmt(h_chute)} de chaleur')
    seuil = (det2[2] - pont[2] - g.p_marche * h_chute) / (g.p_marche * g.chute_seul)
    arr = (round(det2[2], 1) - round(pont[2], 1) - g.p_marche * round(h_chute, 1)) / (g.p_marche * g.chute_seul)
    print(f'  pont en moyenne : {fmt(pont[1] + g.p_marche * t_chute)} s ; les rochers économisent de la chaleur en moyenne au-dessus de H = {fmt(seuil)}'
          f' ({math.floor(arr + 0.5 + 1e-9)} avec les valeurs arrondies du tableau)')

    print('\n§8.5 Retour, à deux, palier 3 : au bonnet')
    rp = R.pont[::-1]
    p6 = cout(rp, g.duo, 2, duo=True)
    d6 = cout(R.detour[::-1], g.duo, 2, duo=True)
    ligne('pont (bonnet, jalon, Q, P)', p6); ligne('rochers', d6)
    t6 = g.couloir / g.duo - lp * g.point_test / g.duo
    h6 = t6 * g.expo['normal']['perte'] * g.meteo[2]['mult'] * g.facteur_rafale(2)
    print(f'  si le pont cède (p = {fmt(g.p_duo, 2)}) : {fmt(g.chute_duo * 100, 0)} % de votre chaleur, + {fmt(g.chute_v, 0)} s et + {fmt(t6)} s pour lui, + {fmt(h6)} de chaleur')
    seuil6 = (d6[2] - p6[2] - g.p_duo * h6) / (g.p_duo * g.chute_duo)
    arr6 = (round(d6[2], 1) - round(p6[2], 1) - g.p_duo * round(h6, 1)) / (g.p_duo * g.chute_duo)
    print(f'  pont en moyenne : son temps {fmt(p6[3] + g.p_duo * (g.chute_v + t6))} s ; meilleur en chaleur que les rochers sous H = {fmt(seuil6)}'
          f' ({math.floor(arr6 + 0.5 + 1e-9)} avec les valeurs arrondies du tableau)')
    print('§8.5 Retour, à deux, palier 3 : au fanion')
    c6, v6 = cout(R.retour['crete'], g.duo, 2, duo=True), cout(R.retour['vallon'], g.duo, 2, duo=True)
    ligne('crête (F au refuge)', c6); ligne('vallon (F au refuge)', v6)
    print(f'  la crête lui fait gagner {fmt(v6[3] - c6[3])} s pour {fmt(c6[2] - v6[2])} de chaleur ; taux {fmt((c6[2] - v6[2]) / (v6[3] - c6[3]), 2)}')

    print('\n§8.6 Taux d échange de la course (palier 1, point de chaleur par seconde gagnée)')
    for e in ('abri', 'normal', 'expose'):
        dh = g.expo[e]['perte'] * (g.mult_course / g.course - 1 / g.marche)
        print(f'  {e:7s} {fmt(dh / (1 / g.marche - 1 / g.course), 2)}')

    print('\n§6.7 Victoire la plus rapide possible')
    aller = sum(math.hypot(n[a][0] - n[b][0], n[a][1] - n[b][1]) for route in (R.commun, R.aller['crete'], R.piste, R.pont) for a, b in zip(route, route[1:]))
    recherche = g.d_min - g.portee_degager
    retour = g.d_min + sum(math.hypot(n[a][0] - n[b][0], n[a][1] - n[b][1]) for route in (R.pont[::-1], R.descente, R.retour['crete']) for a, b in zip(route, route[1:])) - g.r_arrivee
    t = (aller + recherche) / g.course + g.appel_duree + g.duree_degager + retour / g.duo
    print(f'  aller {fmt(aller)} m et recherche {fmt(recherche)} m à {fmt(g.course)} m/s, actions {fmt(g.appel_duree + g.duree_degager)} s, retour {fmt(retour)} m à {fmt(g.duo)} m/s : {fmt(t)} s = {donnees.mmss(t)}')
    return 0


# =====================================================================================================
# automates : §12.1 et §12.4
# =====================================================================================================
_D = None


def _init():
    global _D
    _D = donnees.Donnees()


def _lot(arg):
    profil, graines, T, C = arg
    g = modele.Regles(_D, T, C)
    routes = modele.Routes(_D)
    res = []
    for s in graines:
        p = modele.jouer(_D, s, profil, g, routes)
        res.append(p)
    return modele.bilan(res), [(p.issue, p.t) for p in res]


def _fusion(parts):
    tot = dict(parts[0])
    n = sum(b['n'] for b in parts)
    tot['n'] = n
    for k in ('victoires', 'plancher'):
        tot[k] = sum(b[k] for b in parts)
    tot['duree_min'] = min(b['duree_min'] for b in parts)
    tot['duree_max'] = max(b['duree_max'] for b in parts)
    tot['duree_moy'] = sum(b['duree_moy'] * b['n'] for b in parts) / n
    for k in ('tm', 'tm_terrain', 'tm_retour'):
        tot[k] = max(b[k] for b in parts)
    tot['distance'] = sum(b['distance'] * b['n'] for b in parts) / n
    tot['course'] = sum(b['course'] * b['distance'] * b['n'] for b in parts) / max(1e-9, sum(b['distance'] * b['n'] for b in parts))
    tot['causes'], tot['choix'] = {}, {}
    for b in parts:
        for k, v in b['causes'].items():
            tot['causes'][k] = tot['causes'].get(k, 0) + v
        for k, d in b['choix'].items():
            for c, v in d.items():
                tot['choix'].setdefault(k, {}).setdefault(c, 0)
                tot['choix'][k][c] += v
    return tot


def lancer(pool, profil, graines, T=None, C=None, morceaux=8):
    graines = list(graines)
    parts = [graines[i::morceaux] for i in range(morceaux) if graines[i::morceaux]]
    out = list(pool.map(_lot, [(profil, p, T, C) for p in parts]))
    return _fusion([o[0] for o in out])


def plage(texte):
    a, b = texte.split('-')
    return range(int(a), int(b) + 1)


def afficher(profil, b):
    print(f"{profil:9s} victoires {b['victoires']}/{b['n']} | durée {donnees.mmss(b['duree_min'])} / {donnees.mmss(b['duree_moy'])} / {donnees.mmss(b['duree_max'])}"
          f" | temps mort {fmt(b['tm'])} s ; hors rafales et paliers {fmt(b['tm_terrain'])} s ; au retour {fmt(b['tm_retour'])} s"
          f" | plancher {b['plancher']} | distance {fmt(b['distance'], 0)} m (en courant {fmt(100 * b['course'], 0)} %)"
          f" | issues {', '.join(f'{k} {v}' for k, v in sorted(b['causes'].items()))}")
    if profil == 'prudent':
        ch = []
        for k in modele.ORDRE:
            d = b['choix'].get(k, {})
            ch.append(f"{k} : " + ', '.join(f'{NOMS[c]} {d.get(c, 0)}' for c in modele.OPTIONS[k]))
        print('          choix (étape 1 ; 3 ; 5 thermos ; 6a bonnet ; 6b fanion) : ' + ' | '.join(ch))


def cmd_automates(args):
    with ProcessPoolExecutor(max_workers=args.processus, initializer=_init) as pool:
        print(f'Graines {args.graines[0]} à {args.graines[-1]} ; randonneur_temps_mult {args.T if args.T is not None else "CSV"} ; chaleur_perte_mult {args.C if args.C is not None else "CSV"}')
        for profil in args.profils:
            afficher(profil, lancer(pool, profil, args.graines, args.T, args.C))
    return 0


# =====================================================================================================
# correction : procédure du §12.5 (validation T-045, K2)
# =====================================================================================================
def seuils_lot(D, profil, b, durees):
    a = D.a
    if b['plancher'] > a('tous', 'plancher_atteint_max'):
        return 'plancher'
    if any(t < a('tous', 'duree_min') for _, t in durees):
        return 'durée < min'
    if profil == 'prudent':
        if b['victoires'] < a('prudent', 'victoires_min'):
            return 'victoires'
        if any(t < a('prudent', 'duree_partie_min') or t > a('prudent', 'duree_partie_max') for _, t in durees):
            return 'durée hors 4:00-6:00'
    else:
        if b['victoires'] > a(profil, 'victoires_max'):
            return 'victoires'
    if profil in ('prudent', 'imprudent'):
        if b['tm'] > a(profil, 'temps_mort_max') + 1e-9:
            return 'temps mort'
        if b['tm_retour'] > a(profil, 'temps_mort_retour_max') + 1e-9:
            return 'temps mort au retour'
    return None


def tient(pool, D, T, C):
    """La paire tient si les trois automates respectent les seuils sur 1-20 et 21-40, puis la robustesse sur 1001-2000."""
    a = D.a
    lots = [range(int(a('tous', 'graine_reglage_debut')), int(a('tous', 'graine_reglage_fin')) + 1),
            range(int(a('tous', 'graine_controle_debut')), int(a('tous', 'graine_controle_fin')) + 1)]
    for lot in lots:
        for profil in PROFILS:
            parts = [lot[i::4] for i in range(4)]
            out = list(pool.map(_lot, [(profil, list(p), T, C) for p in parts if len(p)]))
            b = _fusion([o[0] for o in out])
            durees = [x for o in out for x in o[1]]
            raison = seuils_lot(D, profil, b, durees)
            if raison:
                return False, f'{profil} {lot[0]}-{lot[-1]} : {raison} ({b["victoires"]}/{b["n"]})'
    rob = range(int(a('tous', 'graine_robustesse_debut')), int(a('tous', 'graine_robustesse_fin')) + 1)
    res = {}
    for profil in PROFILS:
        b = lancer(pool, profil, rob, T, C)
        res[profil] = b['victoires']
        if profil == 'prudent' and b['victoires'] < a('prudent', 'robustesse_victoires_min'):
            return False, f'robustesse prudent {b["victoires"]}/{b["n"]}'
        if profil != 'prudent' and b['victoires'] > a(profil, 'robustesse_victoires_max'):
            return False, f'robustesse {profil} {b["victoires"]}/{b["n"]}'
    return True, f"robustesse {res['prudent']} / {res['imprudent']} / {res['passif']} sur {len(rob)}"


def cmd_correction(args):
    D = donnees.Donnees()
    pas = D.a('tous', 'correction_pas')
    with ProcessPoolExecutor(max_workers=args.processus, initializer=_init) as pool:
        ok, msg = tient(pool, D, 1.0, 1.0)
        print(f'base T 1,00 / C 1,00 : {"tient" if ok else "NE TIENT PAS"} ({msg})')
        if not ok:
            print('La version de base ne tient pas : écart à renvoyer au designer (B1_SPEC §12.5, point 4).')
            return 1
        for nom in args.corrections:
            T0, C0 = CIBLES[nom]
            essais = [(T0, round(C0 + i * pas * (1 if C0 < 1 else -1), 2)) for i in range(int(round(abs(1 - C0) / pas)) + 1)]
            essais += [(round(T0 + i * pas * (1 if T0 < 1 else -1), 2), 1.0) for i in range(1, int(round(abs(1 - T0) / pas)) + 1)]
            print(f'\n{nom} : cible T {fmt(T0, 2)} / C {fmt(C0, 2)}')
            retenue = None
            for T, C in essais:
                ok, msg = tient(pool, D, T, C)
                print(f'  T {fmt(T, 2)} / C {fmt(C, 2)} : {"tient" if ok else "ne tient pas"} ({msg})')
                if ok:
                    retenue = (T, C)
                    break
            print(f'  paire retenue : T {fmt(retenue[0], 2)} / C {fmt(retenue[1], 2)}' if retenue else '  aucune paire (impossible si la base tient)')
    return 0


def main():
    ap = argparse.ArgumentParser(description='Modèle de contrôle du designer pour l essai B1 (lit docs/design/data/b1_*.csv).')
    sub = ap.add_subparsers(dest='cmd', required=True)
    sub.add_parser('parcours', help='tableau du §7.2 (temps mort de terrain par itinéraire complet)')
    sub.add_parser('couts', help='tableaux du §8 et victoire la plus rapide')
    pa = sub.add_parser('automates', help='les trois automates sur une plage de graines (§12.4)')
    pa.add_argument('--graines', type=plage, default=plage('1-20'))
    pa.add_argument('--profils', nargs='+', default=list(PROFILS), choices=PROFILS)
    pa.add_argument('--T', type=float, default=None, help='randonneur_temps_mult (par défaut : la valeur du CSV)')
    pa.add_argument('--C', type=float, default=None, help='chaleur_perte_mult (par défaut : la valeur du CSV)')
    pa.add_argument('--processus', type=int, default=os.cpu_count())
    pc = sub.add_parser('correction', help='procédure de correction du §7.5 (§12.5)')
    pc.add_argument('--corrections', nargs='+', default=['difficulte', 'tension'], choices=list(CIBLES))
    pc.add_argument('--processus', type=int, default=os.cpu_count())
    args = ap.parse_args()
    try:
        return {'parcours': cmd_parcours, 'couts': cmd_couts, 'automates': cmd_automates, 'correction': cmd_correction}[args.cmd](args)
    except donnees.ErreurDonnees as e:
        print(f'Erreur de données : {e}', file=sys.stderr)
        return 2


if __name__ == '__main__':
    sys.exit(main())
