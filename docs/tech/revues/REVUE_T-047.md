# Revue de pôle : T-047, prototype jouable de l'essai B1 (« DERNIÈRE POSITION CONNUE »)

> **Ne pas transmettre au propriétaire avant l'essai B1.**
>
> **Avis en vigueur** : **FAVORABLE AVEC RÉSERVES**, après la contre-vérification du cycle 1 (commit `24bdad5`), en fin de document. L'avis défavorable ci-dessous porte sur le commit `f66b1b5` et reste ici pour l'historique.

- **Relecteur** : `technical-director`. Revue de pôle avant la Boss, en mode économe : revue ciblée sur les six points demandés par la Coordination, pas une relecture ligne à ligne.
- **Date** : 2026-12-06.
- **Objet** :
  - commit `f66b1b5`, diff depuis `a3043d8` ;
  - remise `docs/tech/revues/REMISE_T-047.md` ;
  - sortie `docs/tech/revues/NPM_ALL_T-047.txt`.
- **Références lues** :
  - fiche T-047 de `production/BACKLOG.md` (critères, A1 à A5) et `production/DECISIONS.md` ;
  - `docs/design/B1_SPEC.md` v1.2 (§11 et §13) et `docs/design/data/b1_textes.csv` (lignes « GELÉ ») ;
  - `docs/vision/CONCEPT_B_WEB.md` §7.1 (critère de lecture de T-044), `production/validations/T-046.md` et `docs/tech/NORMES_CODE.md` v2.1.
- **Code relu** :
  - en entier : `game/src/main.js`, `game/src/index.template.html`, `game/scripts/build.mjs` ;
  - en entier : `game/src/ui/{input,session,url,format,form,hud,guidance}.js` ;
  - en partie : `game/src/render/scene.js` (boucle `draw`, `warm`, `compile`) ;
  - pour les points cités : `game/tests/e2e/{b1-game,harness}.cjs` et `game/tests/unit/render-zones.test.js`.

## Avis final : **DÉFAVORABLE en l'état, avec un seul défaut bloquant (B1) dont la correction est courte**

Presque tout tient, et je l'ai vérifié moi-même :
- le build et `npm run all` sont verts, et le fichier fait le même poids au octet près ;
- la sortie de `test:b1` est identique à celle de T-046 ;
- `src/sim/` n'a pas changé ;
- A1 à A4 sont prouvés ;
- le formulaire reprend les textes gelés mot pour mot, il est le même après les trois fins et la minute est juste ;
- le jeu ne fait aucune requête réseau ;
- dans une iframe sandboxée d'une autre origine, sans stockage ni verrouillage du pointeur, la partie se joue de bout en bout.

**Ce qui bloque (B1)** : le jeu bascule définitivement en « regard au glisser » après deux refus de suite du verrouillage du pointeur, sans jamais le redemander ni l'afficher. À partir de là, déplacer la souris ne tourne plus la caméra alors que l'accueil dit « Souris : regarder ». C'est exactement le genre de défaut qui produit un « bug ou technique » ou un « pas compris », donc un essai NON CONCLUANT. Le chemin qui y mène est plausible : Échap, puis clic de reprise rapide ou double clic. Or le propriétaire a l'habitude d'Échap, puisqu'il s'en servait pour la pause et le questionnaire de P2.

Je recommande aussi de corriger R2 (HUD superposé sous 1 060 px de large) dans le même retour. Après correction, une **contre-vérification ciblée** suffit (B1, R2 et `npm run all`), pas une nouvelle revue complète.

**Revue TD : corrections exigées** (B1 ; R2 fortement recommandée).

---

## 1. Exécution réelle, faite par moi (point 1)

| Contrôle | Résultat |
|---|---|
| `npm run build` | code 0 ; `dist/derniere-position-b1.html` = **672 612 octets**, identique à la remise (seuil 1,5 Mio) |
| `npm run all` (`npm ci`, lint, build, test) | **code 0** ; unitaires 97/97 ; `test:b1` 3/3 ; e2e b1-core 21/21 ; e2e b1-game 84/84 ; lint vert |
| A5 : `test:b1` comparé à T-046 | section `test:b1` extraite des deux sorties, durées exclues : **106 lignes identiques** (diff vide). Elle est aussi identique à `NPM_ALL_T-047.txt`. Les paires consignées par la Boss restent valables |
| `git diff a3043d8 f66b1b5 -- game/src/sim game/data docs/design` | vide |
| `npm audit --omit=dev` | 0 vulnérabilité dans ce qui est embarqué (three.js seul). Les 3 alertes restantes touchent des outils de développement (cross-spawn, une faille propre à Windows, via eslint), qui ne sont pas dans le fichier |

## 2. Page publiée dans une iframe sandboxée (point 2)

### 2.1 Essai Playwright

Le script `iframe-check.cjs` est resté dans le dossier temporaire de la session et n'est pas dans le dépôt. Montage :
- une page hôte sur `127.0.0.1` ;
- le jeu servi depuis `localhost` (autre origine) dans une iframe de 1280×720 ;
- de vraies entrées clavier et souris de Playwright ;
- Chromium headless préinstallé (`playwright install` n'a jamais été lancé).

| Configuration | Résultat |
|---|---|
| **Iframe stricte** (`sandbox="allow-scripts"` seul) : le stockage lève `SecurityError` et le verrouillage est refusé | **Jouable de bout en bout.** Avant tout clic, le clavier ne joue pas (le focus est dans l'hôte). Un clic sur l'accueil lance la partie et donne le focus au canevas (`document.hasFocus()` vrai). Z/W maintenu fait avancer le joueur (3 m en 1,5 s). Le regard au glisser tourne la caméra. Échap met en pause et un clic reprend. X puis O ouvre le formulaire, avec « arrêtée » et la minute juste (pas 184 donne 0:06). Réponses à la souris, ligne, « Copier la ligne » (message affiché), « Rejouer » ; victoire (automate prudent) puis défaite (imprudent), avec chaque fois le même formulaire. Une page rechargée en cours de partie revient sur l'accueil (cas 4 : pas de reprise sans stockage). Aucune requête réseau, aucune boîte de dialogue, aucune erreur du jeu. Seul message en console : celui de Chromium sur le verrouillage bloqué par la sandbox, qui n'est pas visible du joueur |
| **Iframe proche de claude.ai** (`allow-scripts allow-same-origin allow-forms allow-modals allow-popups allow-pointer-lock`) | Jouable de bout en bout, verrouillage **accordé**. Une page rechargée en cours de partie rouvre le formulaire (cas 3). Aucune requête, aucune erreur. Deux contrôles ne sont pas concluants à cause du banc d'essai, pas du jeu : sous verrouillage, la souris simulée par Playwright n'envoie pas de `movementX`, et Échap ne libère pas le verrouillage en headless. Le code s'appuie sur l'événement `pointerlockchange`, que tout navigateur réel émet sur Échap (`main.js:109-111`) |
| **Page publiée sans `?test=1`**, iframe stricte | `window.__b1` est absent ; HUD visible ; le compteur défile ; l'action est affichée ; l'arrêt à la souris mène au formulaire (`Issue : arrêtée · Minute : 0:03 · Étape 1/6 · Graine 66066`) |
| **Verrouillage simulé**, accordé, puis refusé deux fois, puis de nouveau accordé (script d'initialisation ci-dessous) | **Défaut B1 reproduit** : après le 2e refus, le mode passe à `free`. Les clics suivants ne redemandent plus le verrouillage (3 appels au total, puis plus aucun) et la souris sans bouton ne tourne plus la caméra |

D'après les consignes des pages publiées sur claude.ai :
- le verrouillage du pointeur y est possible après un clic ;
- `localStorage` peut lever une exception ou revenir vide.

La voie normale de l'essai est donc le mode verrouillé. Les deux cas dégradés (stockage bloqué, verrouillage refusé dès le départ) sont gérés : le premier est sans effet visible ; le second laisse le jeu jouable mais muet sur le glisser, voir B1.

### 2.2 B1 (bloquant) : regard libre définitif et silencieux après deux refus du verrouillage

- **`game/src/main.js:105`** : `if (!everLocked || refusals >= 2) { lockMode = 'free'; input.freeLook = true; return; }`.
- **`game/src/main.js:93`** : `requestLock()` sort aussitôt quand `lockMode === 'free'`, et rien ne remet le mode à `lock`, sauf un `pointerlockchange` réussi (`main.js:110`), qui ne peut plus arriver puisque le verrouillage n'est plus jamais demandé.
- **`game/src/ui/input.js:44-48`** : hors verrouillage, la caméra ne tourne qu'au glisser (`freeLook && dragging`).
- **`docs/design/data/b1_textes.csv:5`** : l'accueil annonce « Souris : regarder ». Aucun texte ne parle du glisser, ni sur l'accueil, ni sur la pause, ni dans le HUD.

Chemin réaliste : la souris est verrouillée, le joueur appuie sur Échap (pause), puis clique deux fois de suite pour reprendre (double clic, ou second clic parce que le premier « n'a rien fait »). Chromium refuse une nouvelle demande de verrouillage pendant environ une seconde après une sortie par Échap. C'est un comportement connu, que je n'ai pas pu reproduire en headless et que j'ai donc simulé. Deux refus consécutifs suffisent pour que la caméra ne suive plus la souris jusqu'à la fin de la séance.

Le seul moyen d'en sortir est de recharger la page. Or c'est pire : la partie en cours devient P1 « arrêtée » à la réouverture (§11.5) et la ligne de l'essai est faussée.

Le même mutisme touche le cas où le navigateur refuse le verrouillage dès le départ (`main.js:105`, `!everLocked`). C'est peu probable sur claude.ai, mais je l'ai vérifié dans l'iframe stricte.

**Correction exigée** (au choix du programmeur, en quelques lignes) :
1. Ne jamais rester en regard libre sans redemander le verrouillage au clic suivant. Par exemple, dans `requestLock()`, ne pas sortir sur `lockMode === 'free'`. Et en mode libre, un `mousedown` sur le canevas appelle `requestLock()` (c'est un geste utilisateur) ; le `pointerlockchange` de `main.js:110` repasse déjà en mode `lock`. Autre solution : après `everLocked`, un refus mène toujours à la pause, d'où le clic suivant réessaie.
2. **Fortement recommandé** : en mode libre seulement, une ligne visible qui dit de cliquer et glisser pour regarder. C'est un nouveau texte, non gelé, de `b1_textes.csv`, à faire écrire par le `game-designer` ou à faire approuver par la Coordination. Il ne touche ni le formulaire ni les lignes gelées.
3. Un scénario e2e dans `b1-game.cjs` qui simule le verrouillage (accordé, refusé deux fois, accordé) et vérifie qu'un clic après les refus redonne le regard à la souris. Script d'initialisation utilisé (`page.addInitScript`, il s'applique aussi aux iframes) :

```js
let el = null, calls = 0;
Object.defineProperty(Document.prototype, 'pointerLockElement', { configurable: true, get() { return el; } });
Element.prototype.requestPointerLock = function () {
  calls++;
  if (calls === 2 || calls === 3) { setTimeout(() => document.dispatchEvent(new Event('pointerlockerror')), 0); return Promise.reject(new DOMException('cooldown', 'SecurityError')); }
  el = this; setTimeout(() => document.dispatchEvent(new Event('pointerlockchange')), 0); return Promise.resolve();
};
Document.prototype.exitPointerLock = function () { if (el) { el = null; setTimeout(() => document.dispatchEvent(new Event('pointerlockchange')), 0); } };
```

### 2.3 Autres constats du point 2 (non bloquants)

- **Stockage** : `createStore` (`src/ui/session.js:84-97`) protège l'accès à `localStorage` (`main.js:25` le passe dans une fonction), la lecture et l'écriture. C'est vérifié avec une vraie `SecurityError` de sandbox, et pas seulement avec un accesseur redéfini comme dans `b1-game.cjs` §7.
- **Focus** : un clic est nécessaire et suffisant. `#accueil` entier est cliquable (`main.js:200`) et le canevas a `tabIndex = -1` (`render/scene.js:64`).
- **`blur` met en pause** (`main.js:214`) : si la page claude.ai reprend le focus (clic dans la conversation, nouveau message), la partie se met en pause. Un clic la reprend et le temps ne s'écoule pas pendant la pause. C'est acceptable, mais à dire au propriétaire.

## 3. Formulaire (point 3)

- **Textes gelés mot pour mot.** Les lignes 63 à 72 de `b1_textes.csv` (raison, ses 6 réponses, la définition de « fini », « En une phrase, si vous voulez : », Q1 à Q3 et leurs réponses) correspondent à `CONCEPT_B_WEB.md:205-208` et à `B1_SPEC.md` §11.3. Le texte affiché vient de ces lignes (`ui/form.js:8-13`, `ui/session.js:19-22`).
  - Les intitulés relevés dans l'iframe sont identiques.
  - `b1-game.cjs` les compare à une copie écrite à la main (`FROZEN`), pour qu'une modification du CSV ne passe pas inaperçue.
- **Même formulaire après victoire, défaite et arrêt**, vérifié dans l'iframe sur les trois fins d'une même séance : mêmes intitulés, mêmes réponses, aucune réponse présélectionnée (`form.js:102` recoche selon l'enregistrement, qui est vide pour une nouvelle partie).
- **Minute juste** :
  - `minuteOf = Math.floor(tick / hz)` (`ui/format.js:18`), appliquée à la fin (`main.js:162`) ;
  - la simulation n'avance qu'à l'écran `jeu` (`main.js:234`) : la pause, l'accueil et le formulaire sont donc exclus, comme le veut le §11.2 ;
  - vérifié : 184 pas donnent 0:06 (iframe) et 1234 pas donnent 0:41 (e2e).
- **À savoir pour la consigne au propriétaire** : « Rejouer » et « Copier la ligne » n'apparaissent qu'une fois les quatre réponses données (`form.js:78` et `form.js:89`). C'est conforme au §11.4, où les boutons sont sous la ligne. Mais un joueur qui cherche « Rejouer » sans répondre ne le trouvera pas : il faut le dire dans la consigne.

## 4. A1 à A4 : les preuves de la remise tiennent (point 4)

- **A1** : vérifié par moi sur le fichier construit.
  - Le bloc `<script type="text/plain" id="licence-three">` contient **à l'identique** les 1 079 caractères de `node_modules/three/LICENSE`, et le code garde 2 avis `SPDX-License-Identifier: MIT`.
  - `build.mjs:32-33` fait échouer le build si `<!--LICENCE_THREE-->` ou `<!--APP-->` manque ou est répété, et `build.mjs:17-19` le fait échouer si la licence source n'a pas le texte MIT.
  - `docs/legal/LICENCES.md:69-72` est à jour.
  - Il n'y a pas d'écran de crédits : c'est suffisant pour un essai privé, mais obligatoire avant toute diffusion publique (limite déclarée par le programmeur ; je la confirme).
- **A2** :
  - `src/ui/url.js:11-31` : `safeQuery`, `isTestMode` et `drawSeed` ne lèvent jamais d'exception ; `main.js` ne lit l'adresse que par eux (test unitaire 97) ; `src/sim/seed.js:11` n'a pas changé ;
  - les e2e passent sur les quatre adresses (`?%`, `?seed=%E0%A4%A`, et ces deux-là avec `?test=1`).
  - Une précision : `?test=1&%=1&seed=7` donne une graine **au hasard** et non 7, car `pickSeed` relit l'adresse brute. C'est conforme à A2 (« la graine est alors tirée au hasard ») et sans effet sur l'essai.
- **A3** : les empreintes SHA-256 de la télémétrie complète sont identiques entre Node et Chromium pour prudent 7, imprudent 7, passif 7 et prudent 1059. Je les ai revues dans ma propre exécution (par exemple `37c1fbf1b126918d` pour prudent 7). Un test vérifie que `util.js` se limite aux sept fonctions exactes.
- **A4** :
  - `render/zones.js` n'importe que la géométrie de la simulation et un bruit de rendu (`sim/rng.js`) ;
  - `tests/unit/render-zones.test.js:24-53` place le joueur au centre d'une cellule sur trois et compare la classe dessinée à l'exposition que la simulation **facture** à ce point ; 8 états sont couverts (graines 7 et 2, aller et retour, pont intact et tombé) ;
  - limite acceptable : la frontière à l'intérieur d'une cellule (`LOOK.zoneCell`) n'est pas testée.

## 5. Réseau, simulation, crochets de test (point 5)

- **Aucune requête réseau** : en iframe, seules la page hôte et le fichier du jeu sont demandés. Le fichier construit ne contient ni `fetch(`, ni `XMLHttpRequest`, ni `sendBeacon`, ni `WebSocket`, et le jeu ne charge aucune ressource externe.
- **`src/sim/` intact** : le diff est vide.
- **`window.__b1` seulement avec `?test=1`** :
  - c'est l'unique occurrence dans le fichier construit, à l'intérieur de `if (testMode)` (`main.js:274`) ;
  - `testMode` exige `test === '1'` (`url.js:25`) ;
  - vérifié : absent dans la page publiée, en iframe comme en `file://`.

## 6. La première minute d'un débutant (point 6)

J'ai regardé les trois captures de la remise et pris les miennes, au départ, après 6 s de marche et à 700, 1024 et 1366 px de large.

**Ce qui marche** :
- L'accueil donne la règle en trois phrases, « pas de son : c'est voulu » et toutes les touches. Il est lisible jusqu'à 700 px.
- En jeu, on voit en permanence :
  - l'objectif (« Retrouvez le randonneur. ») ;
  - le compteur en gros (« Il tiendra encore 6:16 ») ;
  - la chaleur (barre et nombre) ;
  - l'action suivante (« Rejoignez le fanion : par la crête (courte, ventée) ou par le vallon (abrité, plus long). ») ;
  - un losange avec la distance (« 62 m ») vers le fanion ;
  - « X : arrêter ».
- Les lignes d'action donnent la touche quand il en faut une (E, Espace, 1 et 2).
- Les touches sont lues par position physique (`KeyboardEvent.code`) : ZQSD sur AZERTY, WASD comme ZQSD sur QWERTY.

**R2 (fortement recommandée) : HUD superposé sous environ 1 060 px de large.**
- `index.template.html:30` : `#hud-bottom` a pour largeur `max(420px, min(900px, calc(100% - 700px)))` et est centré.
- `#heat` (`:21`) occupe les 18 à 320 premiers pixels en bas à gauche, à la même hauteur.
- Résultat : sous environ 1 060 px, la ligne d'action recouvre la jauge de chaleur.
  - À 1024 px, 18 px de chevauchement, le nombre reste lisible.
  - **À 700 px, le nombre et la plus grande partie de la barre sont cachés** par la ligne d'action.
- Or la chaleur est « la ressource du joueur, visible en tout temps » (critère HUD). Si le propriétaire ouvre la page dans le panneau latéral de la conversation (environ 700 px), il ne voit plus sa chaleur.
- Correction simple (je ne la fais pas, car je ne touche pas au code) : sous 1 100 px, remonter `#hud-bottom` au-dessus de `#heat`, ou l'empiler, puis contrôler les captures à 700 et 1024 px.
- À défaut, la Coordination doit demander d'ouvrir le lien **dans un onglet entier, fenêtre agrandie**.

**Remarques de lisibilité (pour la Boss et le designer, pas des défauts techniques)** :
- Au départ, le fanion orange n'est pas visible, caché par les rochers ; seul le losange et sa distance le désignent.
- La crête (bande bleutée avec traînées de vent, à gauche) et le vallon (bordé de rochers) ne sont pas nommés à l'écran. Le tas de rochers, juste devant, peut être pris pour « la crête ».
- C'est conforme au critère (« identifiables sans texte » vaut pour les indices et la victime), mais c'est un risque sur Q1. L'action et le losange suffisent pour avancer.
- Les flèches gauche et droite font un pas de côté et ne tournent pas : c'est cohérent avec « flèches : marcher ».

## 7. Points à surveiller pour la Boss et la Coordination

1. **B1 corrigé et testé** avant toute validation (§2.2). Sans cela, je ne recommande pas l'essai.
2. **R2**, ou à défaut la consigne « onglet entier, fenêtre agrandie ».
3. **Consigne au propriétaire**, à intégrer à la question d'essai sans révéler les décisions du jeu :
   - ouvrir le lien sur un ordinateur, dans un onglet entier, et cliquer pour commencer ;
   - Échap met en pause, un clic reprend ;
   - les boutons « Copier la ligne » et « Rejouer » apparaissent une fois les quatre réponses données.
4. **Après publication** :
   - relire la page publiée (action `read`) pour confirmer le build (`0.1.0 2026-12-06`) et le poids ;
   - **ne rien republier pendant l'essai** : une republication rechargerait la page et ferait passer la partie en « arrêtée » à la réouverture.
5. **Même lien que P2** : il n'y a pas de conflit de stockage (clé `dpc-b1-v1.2`, différente de celles d'ESTRAN), mais la publication enveloppe la page dans son propre squelette. Le précédent de P2 a fonctionné ; la relecture du point 4 le confirme.
6. **Limites restantes, non bloquantes pour un essai privé** :
   - pas de gestion de la perte du contexte WebGL ni de message si WebGL2 manque. Le propriétaire a joué P2 (three.js, WebGL) sans souci ;
   - pas d'écran de crédits ;
   - les alertes npm ne touchent que les outils de développement ;
   - les mesures sont faites en rendu logiciel seulement.

## 8. Vérifié et non vérifié

- **Vérifié par moi** :
  - build et `npm run all` (code 0, mêmes comptes et même poids que la remise) ;
  - A5 (diff vide) ;
  - A1 (texte intégral) ;
  - `src/sim/` intact ;
  - absence de requête réseau et de `__b1` sans `?test=1` ;
  - parcours complet dans une iframe sandboxée d'une autre origine, avec et sans stockage, avec et sans verrouillage (vraies entrées clavier et souris) ;
  - formulaire identique après les trois fins et minute juste ;
  - défaut B1 (verrouillage simulé) ;
  - superposition R2 (mesure des boîtes à 700, 1024 et 1366 px).
- **Non vérifié** :
  - le délai réel de Chromium après Échap, sur un vrai navigateur avec écran ;
  - le cadre exact de claude.ai (attributs `sandbox` et `allow`), que je déduis des consignes de la plateforme ;
  - la copie réelle dans le presse-papiers (« Copié » en headless) ;
  - la fluidité sur matériel réel ;
  - Firefox et Safari.

---

**Résumé (10 lignes)**
1. Avis de pôle : **DÉFAVORABLE en l'état**, avec un seul défaut bloquant et une correction courte ; ensuite, contre-vérification ciblée seulement.
2. Build et `npm run all` refaits : code 0, 97 + 3 + 21 + 84 tests verts, 672 612 octets.
3. A5 : la sortie de `test:b1` est identique à T-046 (106 lignes, diff vide) ; `src/sim/` est intact.
4. Iframe sandboxée d'une autre origine, sans stockage ni verrouillage : jouable de bout en bout, aucune requête, aucune erreur du jeu.
5. **B1 (bloquant)** : après deux refus du verrouillage (Échap puis double clic), le regard passe définitivement au glisser, sans message (`main.js:93`, `:105`).
6. Correction exigée : redemander le verrouillage au clic, une ligne d'aide en mode libre, et un test e2e (script fourni au §2.2).
7. **R2** : sous environ 1 060 px, la ligne d'action cache la jauge de chaleur (`index.template.html:21`, `:30`) ; à corriger, sinon faire jouer en onglet entier.
8. Formulaire : textes gelés mot pour mot, même formulaire après les trois fins, aucune présélection, minute juste.
9. A1 à A4 : les preuves tiennent (licence intégrale, adresses mal formées, empreintes Node et Chromium, zones de la même géométrie).
10. Pour la Boss : consigne au propriétaire (onglet entier, Échap et clic, boutons après les quatre réponses), ne pas republier pendant l'essai.

---

## Contre-vérification (cycle 1)

- **Objet** :
  - commit `24bdad5`, diff depuis `94cf5e7` ;
  - retour du programmeur en fin de `REMISE_T-047.md` (section « Retour de la revue de pôle (cycle 1) ») ;
  - nouvelle sortie `NPM_ALL_T-047.txt`.
- **Périmètre** : seulement B1, R2, `npm run all`, A5, `src/sim/` et le diff de `b1_textes.csv`, comme convenu. Code relu : le diff de `game/src/main.js`, `game/src/ui/hud.js` et `game/src/index.template.html`.
- **Date** : 2026-12-06.

### Avis final : **FAVORABLE AVEC RÉSERVES**

B1 et R2 sont corrigés, et je l'ai vérifié par l'essai, pas seulement par la lecture. Aucune autre correction de code n'est exigée. Les réserves qui restent sont des conditions de publication et des limites déjà déclarées (voir plus bas). **Revue TD : OK.**

### C1. B1, verrouillage du pointeur : corrigé

**Ce que fait la correction** (`game/src/main.js:92-121`, `game/src/ui/hud.js:35` et `:130`) :
- Le mode libre n'est plus définitif : `requestLock()` ne sort plus que si la simulation est en pas manuel (tests) ou si le verrouillage est déjà obtenu.
- En regard libre, un `mousedown` sur la vue redemande le verrouillage (`main.js:121`). Ce clic est un geste de l'utilisateur, ce que le navigateur exige.
- Si le verrouillage est perdu pendant que le jeu le tient, la partie passe en pause (`main.js:118-119`).
- Un refus qui arrive en retard, après un succès, est ignoré (`main.js:104-106`).
- La ligne d'aide `#free-look` (`regard_libre`) n'est affichée qu'à l'écran `jeu` en mode libre. Elle s'affiche et se cache sur événement (`show()` et `setLockMode()`), sans test à chaque image.

**Rejoué dans mes deux iframes** (stricte `allow-scripts`, et proche de claude.ai avec `allow-pointer-lock`), avec de vraies entrées de Playwright et le verrouillage simulé du §2.2 :

| Scénario | Stricte | Proche claude.ai |
|---|---|---|
| Accordé : la souris tourne la caméra, pas de ligne d'aide | PASS | PASS |
| Échap (perte du verrouillage) : pause | PASS | PASS |
| Clic de reprise refusé : la partie continue en regard libre, la ligne d'aide s'affiche avec le texte exact du CSV | PASS | PASS |
| Clic sur la vue de nouveau refusé : toujours libre, la ligne reste, le verrouillage a bien été redemandé (3 appels) | PASS | PASS |
| **Clic suivant, accordé : verrouillage repris (4e appel), ligne cachée, la souris tourne de nouveau la caméra** | PASS | PASS |
| Nouvelle perte du verrouillage : pause (plus de bascule silencieuse) | PASS | PASS |
| Refus dès le départ : la partie tourne, ligne d'aide, glisser opérationnel, puis un clic redonne le verrouillage et le regard à la souris | PASS | PASS |
| La ligne d'aide disparaît hors partie (question d'arrêt) | PASS | PASS |
| Aucune erreur ni avertissement du jeu | PASS | PASS |

**Refus réel de Chromium, sans simulation, dans l'iframe stricte** :
- la ligne d'aide s'affiche ;
- glisser tourne la caméra (1,3 rad) et ne met pas en pause ;
- les seuls messages en console sont ceux de Chromium (« Blocked pointer lock… ») : un par clic sur la vue, invisibles du joueur. C'est une limite déclarée par le programmeur et elle est acceptable.

Le parcours complet du §2.1 a été rejoué sur le nouveau fichier, avec les mêmes résultats qu'au cycle 0 : stockage bloqué ou présent, formulaire après arrêt, victoire et défaite, aucune requête réseau. Les quatre contrôles qui ne passent pas sont ceux qui échouaient déjà au cycle 0, et pour les mêmes raisons :
- en headless, Échap ne libère pas le verrouillage et Playwright n'envoie pas de `movementX` sous verrouillage ;
- les messages de Chromium sur la sandbox stricte apparaissent en console.

Les nouveaux tests e2e du programmeur (§6b et §6c de `b1-game.cjs`, 15 contrôles) reprennent ces scénarios. Ils figurent dans les 99 contrôles verts.

### C2. R2, HUD : corrigé

Correction (`index.template.html:19` et `:26-35`, plus la règle `@media (max-width: 1119px)`) :
- `#hud-top` limité à `100% - 280px` ;
- jauge de taille fixe (304×68 px) ;
- `#hud-bottom` limité à `100% - 680px`, et placé au-dessus de la jauge sous 1 120 px.

Mon contrôle, distinct de celui du programmeur :
- les textes les plus longs du CSV sont injectés : action la plus longue, les deux invitations les plus longues, ligne d'aide affichée, compteur à 10:00 ;
- je mesure les boîtes `#hud-top`, `#stop-hint`, `#heat` et `#hud-bottom` sur **18 tailles**, de 700×600 à 1920×1080, dont 1119 et 1120 px de part et d'autre du seuil.
- Résultat : **aucun recouvrement, aucun débordement.**

À 700 px, la chaleur est entièrement lisible sous la ligne d'action. Une remarque cosmétique, qui n'est pas une réserve : sur une fenêtre basse (600 px), le losange de guidage peut passer sur la ligne d'aide quand le but est haut à l'écran.

### C3. `npm run all`, A5, `src/sim/`, CSV : conformes

- `npm run all` : **code 0**. Unitaires 97/97, `test:b1` 3/3, e2e b1-core 21/21, e2e b1-game **99/99**, lint vert. Fichier de **673 704 octets**, comme dans la remise (seuil 1,5 Mio).
- A5 : la section `test:b1` de ma sortie est **identique** à celle de T-046 (106 lignes extraites, durées exclues, diff vide). Les paires consignées restent valables.
- `git diff a3043d8 24bdad5 -- game/src/sim` : vide. Dans `game/data` et `docs/design`, rien n'a changé en dehors de `b1_textes.csv`.
- `b1_textes.csv` : **une seule ligne ajoutée** (`+1 -0`, à l'identique dans `docs/design/data/` et `game/data/`). Il s'agit de `regard_libre`, en fin de fichier, **non gelée** ; aucune ligne « GELÉ » n'est touchée.

### C4. Points restants pour la Boss et la Coordination

**Réserves (conditions de publication et limites déjà déclarées)** :
1. **Après la publication** au lien de P2 :
   - relire la page publiée (action `read`) et vérifier le build `0.1.0 2026-12-06` ainsi que l'absence de trace d'ESTRAN ;
   - **ne rien republier pendant l'essai** : une republication recharge la page et la partie en cours compte alors comme « arrêtée ».
2. **Pas d'écran de crédits** : le texte MIT complet n'est que dans le fichier. C'est suffisant pour l'essai privé, mais un écran est obligatoire avant toute diffusion publique.
3. **Ce qui n'est pas vérifié** :
   - le délai réel de Chromium après Échap (simulé seulement) ;
   - les attributs exacts du cadre de claude.ai (déduits des consignes de la plateforme) ;
   - la copie réelle dans le presse-papiers ;
   - la fluidité sur matériel réel (mesures en rendu logiciel seulement) ;
   - Firefox et Safari ;
   - pas de message si WebGL2 manque ni de reprise après une perte du contexte WebGL (le propriétaire a joué P2 sans souci).
4. Aucun document de revue ni la remise ne doivent être transmis au propriétaire avant l'essai.

**Consignes pratiques à donner au propriétaire** (rien sur les choix ni les règles internes du jeu) :
- Ouvrir le lien sur un ordinateur avec clavier et souris, **dans un onglet entier, fenêtre agrandie**. Le panneau à côté de la conversation fonctionne, mais l'image y est petite.
- Cliquer sur l'écran d'accueil pour commencer : la souris est alors capturée par le jeu. Les touches sont rappelées sur l'écran d'accueil. Le jeu n'a pas de son, et c'est voulu.
- Si une ligne en haut de l'écran demande de cliquer, cliquer dans l'image pour reprendre la souris, ou cliquer et glisser pour regarder.
- **Échap** met en pause et rend la souris ; un clic reprend la partie. **X** arrête la partie à tout moment (confirmer par O).
- Ne pas recharger ni fermer la page pendant une partie : la partie compterait comme arrêtée.
- À la fin, répondre aux quatre questions. La ligne à recopier et les boutons « Copier la ligne » et « Rejouer » apparaissent ensuite. Coller la ligne dans la conversation ; si la copie est bloquée, la ligne est déjà sélectionnée : faire Ctrl+C.
- Rejouer est possible : la ligne garde la première partie et y ajoute la dernière.

**Résumé (cycle 1)**
1. Avis final : **FAVORABLE AVEC RÉSERVES** (Revue TD : OK) ; aucune correction de code exigée.
2. B1 corrigé : dans les deux iframes, le regard à la souris revient au clic après les refus ou un refus dès le départ, et la ligne d'aide s'affiche en mode libre.
3. R2 corrigé : aucun recouvrement du HUD sur 18 tailles de 700 à 1920 px, avec les textes les plus longs.
4. `npm run all` en code 0 (97 + 3 + 21 + 99), 673 704 octets ; A5 identique à T-046 ; `src/sim/` intact ; une seule ligne non gelée ajoutée au CSV.
5. Réserves : relire la page publiée, ne pas republier pendant l'essai, écran de crédits avant toute diffusion publique, matériel réel non vérifié.
6. Consignes au propriétaire : onglet entier, clic pour commencer, Échap pour la pause et clic pour reprendre, X pour arrêter, quatre réponses puis copier la ligne.
