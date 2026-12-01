# Modèle de contrôle du designer pour l'essai B1 (B1_SPEC §12.4). Ce n'est pas le jeu : modèle simplifié
# (chemins droits entre les lieux, pas de 0,1 s), qui applique les règles de la spécification avec les valeurs
# lues dans docs/design/data/b1_*.csv. Son générateur aléatoire diffère de celui du jeu : ses graines ne
# correspondent pas à celles de T-046. Python 3, bibliothèque standard seulement ; jamais importé par game/.
import itertools
import math
import random

PAS = 0.1  # pas de temps du modèle (s) ; choix numérique du modèle, pas une règle du jeu

OPTIONS = {'1': ('crete', 'vallon'), '3': ('pont', 'detour'), '5': ('lui', 'vous'), '6a': ('pont', 'detour'), '6b': ('crete', 'vallon')}
ORDRE = ['1', '3', '5', '6a', '6b']
ETAPE_DE = {'1': 1, '3': 3, '5': 5, '6a': 6, '6b': 7}


def dist(a, b):
    return math.hypot(a[0] - b[0], a[1] - b[1])


class Routes:
    """Itinéraires dérivés des tronçons de b1_troncons.csv."""

    def __init__(self, D):
        self.commun = D.chaine('commun', 'R', 'S0')
        self.aller = {'crete': D.chaine('crete', 'S0', 'F'), 'vallon': D.chaine('vallon', 'S0', 'F')}
        self.piste = D.chaine('piste', 'F', 'P')
        self.fausse = D.chaine('fausse_trace', 'K', 'W')
        self.pont = D.chaine('pont', 'P', 'L')          # P, Q, ..., L ; le premier tronçon est le pont
        self.detour = D.chaine('detour', 'P', 'L')
        self.descente = D.chaine('descente', 'P', 'F')
        self.retour = {'crete': D.chaine('crete', 'F', 'S0') + self.commun[::-1][1:],
                       'vallon': D.chaine('vallon', 'F', 'S0') + self.commun[::-1][1:]}
        if D.exposition(self.pont[0], self.pont[1]) != 'pont':
            raise ValueError('le premier tronçon de l itinéraire pont doit être le pont')


class Regles:
    """Valeurs du jeu (CSV) ; seuls les deux leviers du §7.5 peuvent être fixés autrement (procédure de correction)."""

    def __init__(self, D, T=None, C=None):
        r = D.r
        self.D = D
        self.T = r('randonneur_temps_mult') if T is None else T
        self.C = r('chaleur_perte_mult') if C is None else C
        self.marche, self.course, self.duo = r('vitesse_marche'), r('vitesse_course'), r('vitesse_duo')
        self.chaleur0 = r('chaleur_depart')
        self.expo = D.expositions
        self.mult_course = r('mult_course')
        self.meteo = D.meteo
        self.debut_rafales = min(m['debut'] for m in D.meteo if m['rafales'])
        self.raf_min, self.raf_max, self.raf_duree, self.raf_mult = r('rafale_ecart_min'), r('rafale_ecart_max'), r('rafale_duree'), r('rafale_mult')
        self.cout_appel, self.appel_portee, self.appel_duree = r('cout_appel'), r('appel_portee'), r('appel_duree')
        self.visible, self.portee_degager, self.duree_degager = r('randonneur_visible'), r('degager_portee'), r('degager_duree')
        self.v_min, self.v_max = r('randonneur_temps_min'), r('randonneur_temps_max')
        self.v_base = r('randonneur_perte_base')
        self.thermos_v, self.thermos_h = r('thermos_randonneur'), r('thermos_chaleur')
        self.p_marche, self.p_course, self.p_duo = r('pont_proba_marche'), r('pont_proba_course'), r('pont_proba_duo')
        self.point_test = r('pont_point_test')
        self.chute_seul, self.chute_duo = r('chute_perte_seul') / 100, r('chute_perte_duo') / 100
        self.chute_v, self.couloir = r('chute_duo_randonneur'), r('couloir_longueur')
        self.d_min, self.d_max, self.angle, self.err = r('randonneur_distance_min'), r('randonneur_distance_max'), r('randonneur_angle_max'), r('bonnet_erreur_max')
        self.fourche_est = r('fourche_proba_est')
        self.plancher_t, self.plancher_h, self.plancher_v = r('plancher_jusqua'), r('plancher_chaleur'), r('plancher_randonneur')
        self.lumiere = r('lumiere_rayon_bonnet')
        self.r_indice, self.r_decision = r('evenement_rayon_indice'), r('evenement_rayon_decision')
        self.r_arrivee = r('refuge_rayon_arrivee')
        self.capture = D.a('tous', 'capture_rayon')

    def palier(self, t):
        i = 0
        for k, m in enumerate(self.meteo):
            if t >= m['debut']:
                i = k
        return i

    def facteur_rafale(self, palier):
        """Effet moyen des rafales sur les pertes (pour les prévisions du prudent)."""
        if not self.meteo[palier]['rafales']:
            return 1.0
        return 1 + (self.raf_mult - 1) * self.raf_duree / ((self.raf_min + self.raf_max) / 2)


class Partie:
    def __init__(self, D, graine, profil, regles=None, routes=None):
        self.D, self.g, self.profil = D, (regles or Regles(D)), profil
        self.routes = routes or Routes(D)
        g = self.g
        monde = random.Random(graine * 7919 + 13)
        self.alea_pont = random.Random(graine * 31337 + 5)
        self.cote = 1 if monde.random() < g.fourche_est else -1
        self.v0 = (g.v_min + (g.v_max - g.v_min) * monde.random()) * g.T
        rr = g.d_min + (g.d_max - g.d_min) * monde.random()
        th = math.radians(-g.angle + 2 * g.angle * monde.random())
        self.n = D.noeuds(self.cote)
        L = self.n['L']
        self.victime = (L[0] + rr * math.sin(th), L[1] + rr * math.cos(th))
        self.n['VIC'] = self.victime
        self.dir_bonnet = th + math.radians(-g.err + 2 * g.err * monde.random())
        self.rafales = []
        t = g.debut_rafales + g.raf_min + (g.raf_max - g.raf_min) * monde.random()
        while t < 1000:
            self.rafales.append(t)
            t += g.raf_min + (g.raf_max - g.raf_min) * monde.random()
        self.ir = 0
        self.t, self.H, self.V = 0.0, g.chaleur0, self.v0
        self.pos = self.n['R']
        self.duo = False
        self.evenements = [(0.0, 'debut')]
        self.pont_intact = True
        self.issue = self.cause = None
        self.plancher = 0
        self.appels = self.chutes = 0
        self.distance = self.distance_course = 0.0
        self.choix, self.plan = {}, {k: OPTIONS[k][0] for k in ORDRE}
        self.t_thermos = None
        self.vu = False
        self.lumiere = False
        # lieux qui portent un événement (B1_SPEC §7.1), selon la phase
        self.ev_aller = [(k, l['aller']) for k, l in D.lieux.items() if l['aller'] in ('decision', 'indice')]
        self.ev_retour = [(k, l['retour']) for k, l in D.lieux.items() if l['retour'] in ('decision', 'repere')]
        self.faits = set()
        self.dedans = set()

    # ---------------- état
    def ev(self, nature):
        self.evenements.append((self.t, nature))

    def en_rafale(self):
        for r in self.rafales:
            if r <= self.t < r + self.g.raf_duree:
                return True
            if r > self.t:
                break
        return False

    def _lieux(self):
        g = self.g
        if not self.duo:
            for k, nature in self.ev_aller:
                rayon = g.r_decision if nature == 'decision' else g.r_indice
                pres = dist(self.pos, self.n[k]) <= rayon
                if nature == 'decision':      # un point de décision compte à chaque arrivée
                    if pres and k not in self.dedans:
                        self.dedans.add(k)
                        self.ev(f'decision:{k}')
                    elif not pres:
                        self.dedans.discard(k)
                elif pres and ('a', k) not in self.faits:
                    self.faits.add(('a', k))
                    self.ev(f'indice:{k}')
            if not self.vu and dist(self.pos, self.victime) <= g.visible:
                self.vu = True
                self.ev('decouverte:vu')
        else:
            for k, nature in self.ev_retour:
                rayon = g.r_decision if nature == 'decision' else g.r_indice
                if ('r', k) not in self.faits and dist(self.pos, self.n[k]) <= rayon:
                    self.faits.add(('r', k))
                    self.ev(f'{nature}:{k}')
            if not self.lumiere and dist(self.pos, self.n['L']) <= g.lumiere:
                self.lumiere = True
                self.ev('indice:lumiere')

    def tick(self, dt, expo, course=False):
        g = self.g
        p0 = g.palier(self.t)
        m = g.meteo[p0]['mult'] * (g.mult_course if course else 1.0)
        if g.expo[expo]['rafale'] and self.en_rafale():
            m *= g.raf_mult
        self.H -= g.expo[expo]['perte'] * m * dt * g.C
        self.V -= (g.expo[expo]['mult_duo'] if self.duo else 1.0) * g.v_base * dt
        self.t += dt
        if g.palier(self.t) != p0:
            self.ev('meteo:palier')
        while self.ir < len(self.rafales) and self.rafales[self.ir] <= self.t:
            self.ev('meteo:rafale')
            self.ir += 1
        self._lieux()
        self._plancher()
        return self._controle()

    def _plancher(self):
        g = self.g
        if self.t < g.plancher_t:
            if self.H < g.plancher_h:
                self.H = g.plancher_h
                self.plancher += 1
            if self.V < g.plancher_v:
                self.V = g.plancher_v
                self.plancher += 1

    def _controle(self):
        if self.issue:
            return False
        if self.H <= 0:
            self.issue, self.cause = 'perdue', 'froid'
            return False
        if self.V <= 0:
            self.issue, self.cause = 'perdue', 'trop_tard'
            return False
        if self.duo and dist(self.pos, self.n['R']) <= self.g.r_arrivee:
            self.issue = 'gagnee'
            return False
        return True

    # ---------------- déplacements
    def aller_vers(self, cible, vitesse, expo, course=False, arret=0.0, jusqua=None):
        while True:
            d = dist(self.pos, cible)
            if d <= arret + 1e-6:
                return True
            pas = min(vitesse * PAS, d - arret)
            f = pas / d
            self.pos = (self.pos[0] + (cible[0] - self.pos[0]) * f, self.pos[1] + (cible[1] - self.pos[1]) * f)
            self.distance += pas
            if course:
                self.distance_course += pas
            if not self.tick(pas / vitesse, expo, course):
                return False
            if jusqua and jusqua():
                return True

    def court_ici(self, expo):
        """Règle d'allure du prudent (§12.2) : courir si chaleur / son temps dépasse le taux d'échange de la course ici."""
        g = self.g
        if self.duo or expo == 'pont':
            return False
        pal = g.palier(self.t)
        r = g.expo[expo]['perte'] * g.meteo[pal]['mult'] * (g.facteur_rafale(pal) if g.expo[expo]['rafale'] else 1)
        dh = r * (g.mult_course / g.course - 1 / g.marche)
        dt = 1 / g.marche - 1 / g.course
        return self.H / self.V > dh / dt

    def chemin(self, noms, vitesse, course=False):
        """De lieu en lieu le long des tronçons ; vise le suivant à capture_rayon du lieu courant (K4)."""
        for a, b in zip(noms, noms[1:]):
            expo = self.D.exposition(a, b)
            if expo == 'expose':
                self.ev(f'danger:vent:{a}-{b}')
            if self.profil == 'prudent' and not self.duo:
                course = self.court_ici(expo)
                vitesse = self.g.course if course else self.g.marche
            if not self.aller_vers(self.n[b], vitesse, expo, course, arret=self.g.capture):
                return False
        return True

    def appeler(self):
        g = self.g
        self.appels += 1
        self.H -= g.cout_appel * g.C
        ok = self.tick(g.appel_duree, 'normal')
        if dist(self.pos, self.victime) <= g.appel_portee:
            self.ev('appel:reponse')
            return ok, True
        return ok, False

    def couloir_et_remontee(self, vers, vitesse, descente):
        """Fond du ravin : descente puis remontée (pont effondré), ou remontée seule après une chute."""
        g = self.g
        for _ in range(2 if descente else 1):
            self.ev('danger:couloir')
            n = int(round(g.couloir / vitesse / PAS))
            for _ in range(n):
                self.distance += vitesse * PAS
                if not self.tick(PAS, 'normal'):
                    return False
        self.pos = self.n[vers]
        return True

    def traverser(self, de, vers, vitesse, course):
        g = self.g
        if not self.pont_intact:
            return self.couloir_et_remontee(vers, g.duo if self.duo else g.marche, descente=True)
        self.ev('danger:pont')
        a, b = self.n[de], self.n[vers]
        milieu = (a[0] + (b[0] - a[0]) * g.point_test, a[1] + (b[1] - a[1]) * g.point_test)
        if not self.aller_vers(milieu, vitesse, 'pont', course):
            return False
        p = g.p_duo if self.duo else (g.p_course if course else g.p_marche)
        if self.alea_pont.random() >= p:
            return self.aller_vers(b, vitesse, 'pont', course, arret=g.capture)
        self.chutes += 1
        self.pont_intact = False
        self.H *= 1 - (g.chute_duo if self.duo else g.chute_seul) * g.C
        if self.duo:
            self.V -= g.chute_v
        self.ev('danger:chute')
        self._plancher()
        if not self._controle():
            return False
        return self.couloir_et_remontee(vers, g.duo if self.duo else g.marche, descente=False)


# ---------------- prévisions du prudent (§12.2)
class Prevision:
    def __init__(self, p, chute):
        self.p, self.g = p, p.g
        self.t, self.H, self.V, self.duo = p.t, p.H, p.V, p.duo
        self.chute = chute  # None : espérance ; 'prochain' : le prochain pont cède

    def seg(self, longueur, expo, vitesse):
        g = self.g
        dt = longueur / vitesse
        pal = g.palier(self.t)
        m = g.meteo[pal]['mult'] * (g.facteur_rafale(pal) if g.expo[expo]['rafale'] else 1)
        self.H -= g.expo[expo]['perte'] * m * dt * g.C
        self.V -= dt * (g.expo[expo]['mult_duo'] if self.duo else 1) * g.v_base
        self.t += dt

    def chemin(self, noms, vitesse):
        for a, b in zip(noms, noms[1:]):
            self.seg(dist(self.p.n[a], self.p.n[b]), self.p.D.exposition(a, b), vitesse)

    def pont(self, de, vers, vitesse):
        g = self.g
        if self.chute == 'prochain':
            q, self.chute = 1.0, None
        else:
            q = g.p_duo if self.duo else g.p_marche
        perte = g.chute_duo if self.duo else g.chute_seul
        L = dist(self.p.n[de], self.p.n[vers])
        self.seg(L * (1 - q * g.point_test), 'pont', vitesse)
        self.H *= 1 - q * perte * g.C
        if self.duo:
            self.V -= q * g.chute_v
        self.seg(q * g.couloir, 'normal', vitesse)


def prevoir(p, plan, etape, chute=None):
    g, R, D = p.g, p.routes, p.D
    pr = Prevision(p, chute)
    if etape <= 1:
        pr.chemin(R.aller[plan['1']], g.marche)
    if etape <= 2:
        pr.chemin(R.piste, g.marche)
    if etape <= 3:
        if plan['3'] == 'pont':
            pr.pont(R.pont[0], R.pont[1], g.marche)
            pr.chemin(R.pont[1:], g.marche)
        else:
            pr.chemin(R.detour, g.marche)
    if etape <= 4:
        pr.seg(D.a('prudent', 'plan_recherche'), 'normal', g.marche)
        pr.H -= g.cout_appel * g.C
        pr.seg(g.duree_degager * g.marche, 'normal', g.marche)
    if etape <= 5:
        if plan['5'] == 'lui':
            pr.V += g.thermos_v
        else:
            pr.H = min(g.chaleur0, pr.H + g.thermos_h)
        pr.duo = True
    if etape <= 6:
        vers_bonnet = dist(p.pos, p.n['L']) if p.t_thermos is not None or p.vu else D.a('prudent', 'plan_vers_bonnet')
        pr.seg(vers_bonnet, 'normal', g.duo)
        retour_pont = R.pont[::-1]
        if plan['6a'] == 'pont' and p.pont_intact:
            pr.chemin(retour_pont[:-1], g.duo)
            pr.pont(retour_pont[-2], retour_pont[-1], g.duo)
        elif plan['6a'] == 'pont':
            pr.chemin(retour_pont[:-1], g.duo)
            pr.seg(2 * g.couloir, 'normal', g.duo)
        else:
            pr.chemin(R.detour[::-1], g.duo)
        pr.chemin(R.descente, g.duo)
    if etape <= 7:
        pr.chemin(R.retour[plan['6b']], g.duo)
    return pr.H, pr.V, pr.t


def meilleur_choix(p, cle):
    cles = ORDRE[ORDRE.index(cle):]
    marge_min = p.D.a('prudent', 'marge_chute_min')
    best = None
    for combo in itertools.product(*[OPTIONS[k] for k in cles]):
        plan = dict(p.plan)
        plan.update(dict(zip(cles, combo)))
        H, V, t = prevoir(p, plan, ETAPE_DE[cle])
        score = min(H / p.g.chaleur0, V / p.v0)
        Hf, Vf, _ = prevoir(p, plan, ETAPE_DE[cle], chute='prochain')
        if min(Hf, Vf) <= marge_min:
            score -= 1.0
        cand = (score, -t, plan[cle])
        if best is None or cand > best:
            best = cand
    return best[2]


# ---------------- une partie complète
def jouer(D, graine, profil, regles=None, routes=None):
    p = Partie(D, graine, profil, regles, routes)
    g, R = p.g, p.routes
    course = profil == 'imprudent'
    v = g.course if course else g.marche

    def choisir(cle, defaut):
        c = meilleur_choix(p, cle) if profil == 'prudent' else defaut
        p.choix[cle] = c
        p.plan[cle] = c
        return c

    if not p.chemin(R.commun, v, course):
        return p
    c1 = choisir('1', 'crete')
    if not p.chemin(R.aller[c1], v, course):
        return p
    piste = R.piste
    k = piste.index('K')
    if not p.chemin(piste[:k + 1], v, course):
        return p
    if profil == 'passif' and p.cote != -1:      # le passif prend toujours la trace de gauche (ouest)
        if not p.chemin(R.fausse, v, course):
            return p
        if not p.chemin(R.fausse[::-1], v, course):
            return p
    if not p.chemin(piste[k:], v, course):
        return p
    c3 = choisir('3', 'pont')
    if c3 == 'pont':
        if not p.traverser(R.pont[0], R.pont[1], v, course):
            return p
        if not p.chemin(R.pont[1:], v, course):
            return p
    else:
        if not p.chemin(R.detour, v, course):
            return p
    L = p.n['L']
    vu = lambda: dist(p.pos, p.victime) <= g.visible
    if profil == 'passif':
        lignes = [D.a('passif', f'balayage_ligne_{i}') for i in range(1, 5)]
        demi = D.a('passif', 'balayage_demi_largeur')
        pts = []
        for i, dy in enumerate(lignes):
            xs = (-demi, demi) if i % 2 == 0 else (demi, -demi)
            for x in xs:
                pts.append((L[0] + x, L[1] + dy))
        trouve = False
        while not trouve and p._controle():
            for pt in pts:
                if not p.aller_vers(pt, g.marche, 'normal', jusqua=vu):
                    return p
                if vu():
                    trouve = True
                    break
            pts = pts[::-1]
        if not trouve:
            return p
    else:
        cap = (math.sin(p.dir_bonnet), math.cos(p.dir_bonnet))
        premier = 0.0 if profil == 'imprudent' else D.a('prudent', 'appel_premier')
        pas = D.a(profil, 'appel_pas')
        if premier > 0:
            if not p.aller_vers((L[0] + cap[0] * premier, L[1] + cap[1] * premier), v, 'normal', course, jusqua=vu):
                return p
        repondu = vu()
        for _ in range(15):
            if repondu:
                break
            ok, repondu = p.appeler()
            if not ok:
                return p
            if repondu:
                break
            if not p.aller_vers((p.pos[0] + cap[0] * pas, p.pos[1] + cap[1] * pas), v, 'normal', course, jusqua=vu):
                return p
            repondu = repondu or vu()
    if not p.aller_vers(p.victime, v, 'normal', course, arret=g.portee_degager):
        return p
    if not p.tick(g.duree_degager, 'normal'):
        return p
    p.ev('decouverte:degage')
    c5 = choisir('5', 'lui')
    if c5 == 'lui':
        p.V += g.thermos_v
    else:
        p.H = min(g.chaleur0, p.H + g.thermos_h)
    p.ev('decision:thermos')
    p.t_thermos = p.t
    p.duo = True
    c6a = choisir('6a', 'pont')
    if not p.aller_vers(L, g.duo, 'normal', arret=g.capture):
        return p
    if c6a == 'pont':
        retour_pont = R.pont[::-1]
        if not p.chemin(retour_pont[:-1], g.duo):
            return p
        if not p.traverser(retour_pont[-2], retour_pont[-1], g.duo, False):
            return p
    else:
        if not p.chemin(R.detour[::-1], g.duo):
            return p
    if not p.chemin(R.descente, g.duo):
        return p
    c6b = choisir('6b', 'crete')
    p.chemin(R.retour[c6b], g.duo)
    return p


# ---------------- mesures
def temps_mort(p, terrain=False, depuis=None):
    """Plus long intervalle entre deux événements (B1_SPEC §7.1) ; terrain : rafales et paliers exclus ; depuis : à partir de cet instant."""
    ts = [t for t, e in p.evenements if not (terrain and e.startswith('meteo:')) and (depuis is None or t >= depuis - 1e-9)]
    if depuis is not None and (not ts or ts[0] > depuis + 1e-9):
        ts = [depuis] + ts
    ts.append(p.t)
    return max(b - a for a, b in zip(ts, ts[1:])) if len(ts) > 1 else 0.0


def bilan(parties):
    n = len(parties)
    d = [p.t for p in parties]
    out = dict(n=n, victoires=sum(p.issue == 'gagnee' for p in parties), duree_min=min(d), duree_moy=sum(d) / n, duree_max=max(d),
               tm=max(temps_mort(p) for p in parties), tm_terrain=max(temps_mort(p, terrain=True) for p in parties),
               tm_retour=max((temps_mort(p, terrain=True, depuis=p.t_thermos) for p in parties if p.t_thermos is not None), default=0.0),
               plancher=sum(p.plancher > 0 for p in parties), distance=sum(p.distance for p in parties) / n,
               course=sum(p.distance_course for p in parties) / max(1e-9, sum(p.distance for p in parties)),
               causes={}, choix={})
    for p in parties:
        out['causes'][p.cause or 'victoire'] = out['causes'].get(p.cause or 'victoire', 0) + 1
        for k, c in p.choix.items():
            out['choix'].setdefault(k, {}).setdefault(c, 0)
            out['choix'][k][c] += 1
    return out
