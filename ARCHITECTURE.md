# ARCHITECTURE — Promi construit de zéro, proprement (étude « copie blanche », v206, 17 nov. 2026)

Aucune ligne de code ici. Ce document propose une façon de construire la vraie app (iOS et Android) pour qu'une seule personne, aidée d'agents IA,
puisse la faire vivre pendant des années. **Rien ne démarre avant l'accord de Tom.** Le prototype `app.html` est figé comme référence
(étiquette `reference-v205`, dossier `Promi-reference-v205`).


## ⚑ L0 — LA VRAIE APP EST COMMENCÉE (chef de chantier et Tom, 20 nov. 2026, L0). RÈGLE PERMANENTE. Le plan : PLAN-APP.md.
- **Le prototype `app.html` (main = v214b) est le CAHIER DES CHARGES FIGÉ** : on n'y touche plus, sauf correction demandée par Tom. La vraie app vit dans `promi/`.
- **iOS et Android sur une seule base : Capacitor, TypeScript strict.** Écrite de zéro ; seuls le moteur, le tracé, les flaques, les jetons et le moteur de la Pelote sont
  repris (copies octet pour octet, `outils/reprendre.py`, `promi/src/repris.json`), chacun derrière une interface typée. Aucune autre ligne d'`app.html` n'est copiée.
  ⚑ Lot 6 (Tom, 28 nov. 2026 : « Oui, le reprendre ») : **le moteur de la Pelote est la cinquième pièce** — le bloc `lot-AURA-PELOTE-MOTEUR` du prototype
  (le velours, ses îles, son semis, son peintre WebGL 2 et son secours), copié tel quel dans `promi/src/moteur/repris/pelote-moteur.js`, derrière UNE
  façade (`src/moteur/pelote.ts`), seule à toucher `PeloteMoteur` et ses réglages `window._pelote…` ; le lint l'impose (`no-restricted-syntax`).
- **Un état unique** (`src/etat/magasin.ts`), un propriétaire par information ; **une seule horloge** (`src/animation/horloge.ts`, posée à la place des
  minuteurs du navigateur : elle mène aussi les pièces reprises) ; **la façade du moteur** (`src/moteur/facade.ts`), seule à toucher `window.Toile` (le lint l'impose) ;
  **un seul système de tracé et de transitions** (C-271, C-279) ; **les jetons générés** (`outils/jetons_engendrer.py`, jamais retouchés) ; **un schéma versionné**
  avec ses migrations ; **les juges deviennent des tests**, lancés à chaque commit par l'intégration continue — pas de fusion au rouge ; **pas de code mort, pas de
  correctif empilé** : une correction se fait dans le code qu'elle corrige.
- **IDENTIQUE AU PROTOTYPE** : chaque écran porté est comparé au pixel à celui du prototype, dans le même WebKit, aux échelles 1 et 0,79 ; les juges concernés
  passent ; Tom vérifie sur son iPhone, dans l'app. Un écart non demandé est un défaut.
- **Décisions de Tom** : profil gratuit (re-signer chaque semaine) ; achats testés en local (fichier StoreKit, `promi/achats/`) ; RevenueCat ; Firebase derrière
  l'interface Synchro (implémentation locale en v1, Firebase et les vraies invitations en 1.1) ; Android préparé sans console ; l'engagement (Délier d'abord)
  construit dans la vraie app APRÈS le portage. **Soutenir** : la grille de consommables (5 en 5 jusqu'à 200 €, 25 en 25 jusqu'à 500 €, 50 en 50 jusqu'à 1 000 €),
  le montant tapé arrondi au produit le plus proche et affiché AVANT la confirmation (PREUVE-CAPACITOR.md).
- ⚠ **Le prototype vivant n'est pas une référence au pixel sur l'état de Tom** (son démarrage en temps réel varie) : la preuve au pixel se fait par le protocole
  de `banc_rendu` (`promi/tests/rendu/banc-rendu.spec.ts`), en neutralisant côté prototype les travaux de fond des écrans pas encore portés.

## ⚑ LES RÈGLES DE LA VRAIE APP (Tom, 17 nov. 2026 — elles passent avant tout le reste de ce document)

1. **Le prototype emballé ne sera JAMAIS publié.** La preuve Capacitor (`preuve-capacitor`) sert à mesurer, et c'est tout.
2. **La vraie app est écrite de zéro en TypeScript strict.** Le seul code repris : le moteur, le tracé, les flaques, les jetons et le moteur de la Pelote (lot 6) — chacun derrière une
   interface typée et documentée. **Les 53 appels au moteur passent par UNE façade TypeScript (`src/moteur/facade.ts`), et nulle part ailleurs.**
3. **Un état unique, un seul propriétaire par information, aucune minuterie dispersée : une seule horloge d'animation.**
4. **Les jetons : UNE source, le JSON**, d'où un outil RANGÉ DANS LE DÉPÔT (`outils/`, jamais `scratchpad/`) GÉNÈRE le CSS et le TypeScript. Plus aucune
   retouche à la main d'un fichier généré.
5. **Les juges deviennent des tests automatiques, lancés à chaque commit** (intégration continue). Pas de fusion si un test est rouge.
6. **Un schéma de données versionné avec ses migrations, dès la version 1.**
7. **Décisions prises** : **Capacitor — RETENU par Tom le 18 nov. 2026, la preuve sur son iPhone étant concluante** (PREUVE-CAPACITOR.md : fluidité au moins égale à Safari, rendu identique, vibration ressentie, notification remise, plein écran) ; Android sur la même base, publié un ou deux lots après iOS ; la version 1 sur
   l'appareil, Firebase en 1.1 ; les correctifs à distance pour les défauts seulement ; l'assainissement du prototype limité aux modules repris.

## a) L'audit du prototype

### Ce qui est solide, et se garde

| Pièce | Pourquoi elle vaut de l'or |
|---|---|
| **Le moteur de la Toile** (`promi-moteur.js`, 8 373 lignes, 20 mondes) | Validé monde par monde par Tom. Déterministe : `banc_rendu` le juge au pixel sur 280 images (20 mondes × clair, sombre, sans titres, plus des dalles à trois tailles). Il est déjà presque un module : une porte d'entrée (`Toile.*`), des déclarations lues par l'app (`__dalleInfo`, `dalleAvenir`). |
| **Le tracé des lettres** (`variantes/trace-lettres.js` et ses trois tables de chemins) | Le langage d'animation de l'app (C-125, C-279) : un seul module, une seule cadence (40 car/s), le détracé, le repli sans ouvrier (C-206). |
| **Les flaques** (`variantes/flaques.js`) | La matière de toutes les transitions (C-130, C-271). |
| **Les jetons de design** (`PROMI-TOKENS.json`, 460 lignes) | Une seule source, déjà engendrée vers le CSS et vers Swift (`Promi+Design.swift`). Les couleurs de Tom sont exactes (C-204). |
| **Les juges** (267 `redteam_*.py`, 12 relevés et bancs) | Ce sont des **spécifications de comportement exécutables** : chacun écrit en dur une décision de Tom (une cote, une durée, une couleur, un ordre) et rougit sur la version fautive. `SPEC-JUGES.md` en donne la liste. |
| **Le dossier `portage/`** (10 documents, 5 300 lignes, un schéma JSON de 27 définitions) | Les données, les écrans, le geste, le rendu, les textes mot pour mot, les règles. Écrit pour Swift, mais presque entièrement indépendant de la technologie. |
| **Les textes** (`portage/TEXTES.json`) et **la grille anti-coercition** (CLAUDE.md §12) | Le ton et les interdits du produit, prêts à porter. |

### La dette, avec des exemples précis

1. **Un seul fichier de 46 524 lignes**, fait de **288 blocs `lot-…`** posés les uns sur les autres : 209 `<script>` et 173 `<style>`. Un correctif de v205
   enveloppe une fonction de v203, qui enveloppait celle de v186. Pour comprendre une fiche, il faut lire dix lots dans l'ordre.
2. **9 805 `!important`, et environ 54 % de règles CSS mortes** (mesuré en août) : une règle tardive en bat une autre, une troisième la rebat. CLAUDE.md
   §8 en garde dix pièges (`#createSheet>*`, `:not(#id)` qui pèse un id, un `!important` battu par une animation dans WebKit…).
3. **Des états à plusieurs propriétaires.** La phrase de la page + a eu trois écrivains (la frappe, le curseur, la composition — C-274) ; la hauteur
   d'une fiche de Cercle, deux observateurs qui se répondaient sans fin (la page figée, v203) ; la nature de la page +, deux variables `createKind`
   (C-224) ; « Peaufiner ouvert » vivait à deux endroits (C-228). **779 propriétés `window._…`** servent de messagerie entre les lots.
4. **Des minuteries dispersées** : 498 `setTimeout`, 50 `setInterval`, 244 `requestAnimationFrame`, 87 `MutationObserver`. Une composition qui se
   fait « par minuteurs » se montre avant d'être finie (le flash de v103, `redteam_flash`).
5. **L'état lu dans le DOM** : un écran est « ouvert » parce qu'il porte `.show` — et le Studio et l'Aura ne la perdent jamais (§8, trois défauts).
6. **Des mesures en deux unités** : `clientWidth` (mise en page) comparé à `getBoundingClientRect` (écran) — la ligne d'état d'une fiche à 11 pt de sa
   place sur l'iPhone de Tom (C-207, Q592).
7. **Des doublons** : plusieurs chemins pour la même chose (un ancien carrousel qui écoutait encore le doigt et changeait la nature — 13 sept., §8 ; l'ancien
   chemin « garder de côté » qui ne gardait que le titre — C-149), le code des écrans abandonnés resté en place.
8. **Le fil principal surchargé sur l'iPhone** (relevé du 15 nov.) : l'ouvrier du tracé est prouvé, mais lent (600 à 924 ms par lettre en file) ; une
   lettre calculée sur le fil coûte ≈ 100 ms (11 au banc).

**Ce qu'il faut retenir** : le **comportement** du prototype est juste et prouvé ; c'est sa **forme** qui ne peut plus porter des années de mises à jour.

## b) L'architecture cible, en six couches

Chaque couche ne parle qu'à celle du dessous. Une information n'a **qu'un propriétaire**.

1. **Les données et l'état unique.** Un seul magasin : les paroles, les Cercles, les personnes, les réglages, les achats. Il est décrit par le schéma
   de `portage/SPEC-DONNEES.schema.json`, versionné (champ `schema`), sauvegardé en une écriture atomique au moment du geste (la leçon de C-226 :
   une parole plantée est écrite AVANT toute animation). Toute modification passe par une **action nommée** (`planter`, `tenir`, `renommer`…) ; aucun
   écran n'écrit directement. Les écrans **s'abonnent** à ce qu'ils montrent (le principe de `_paroles` de v130, généralisé).
2. **La logique métier**, sans écran : les natures (Promi, Chiche, Cercle), les deux états (en cours, tenu — C-210), les parts à plusieurs (`p.parts`),
   l'échéance comme date (C-160), les membres d'un Cercle, et demain Délier (C-082). Ce sont des fonctions pures, testées seules, en millisecondes.
3. **Le moteur de la Toile**, inchangé, derrière une porte unique : on lui donne les paroles et le monde, il rend une Toile, une dalle, une Pelote. Il
   ne lit jamais le reste de l'app.
4. **Un seul système d'animation** : un **ordonnanceur** qui possède l'horloge, les images et les transitions. Il porte les trois verbes de l'app :
   *tracer / détracer* (le module de C-125), *flaques* (naître, couvrir, se retirer), *glisser* (une boîte va de sa place vue à sa nouvelle place, C-278).
   Il sait à tout instant ce qui s'anime (la règle v201 ② : aucun travail lourd pendant une animation de texte) et répartit le travail de fond dans les
   temps morts. **Aucun écran n'appelle `setTimeout` pour composer.**
5. **Le design system** : les jetons (couleurs exactes, cinq faces de police, l'échelle typographique, les rayons, l'air), engendrés depuis
   `PROMI-TOKENS.json`, et une vingtaine de **composants** (le plateau, la barre, le trait et sa flèche, la pastille, la carte, l'encart « Un mot… »,
   le mur de Ma Parole !…). Un composant porte sa géométrie ; un écran ne pose jamais une cote.
6. **Les écrans**, minces : ils assemblent des composants, lisent l'état, déclenchent des actions. L'accueil, la page +, la fiche, Peaufiner, l'Index,
   le Fil, l'Aura, le Studio, Partager, les Réglages, l'onboarding et le guide.

### Les règles qui empêchent de recréer la dette

- **Un propriétaire par information** : chaque donnée et chaque propriété visible ont un module propriétaire, écrit dans une table. Deux écrivains = refus en revue.
- **Aucun correctif empilé** : on corrige la fonction elle-même, jamais en l'enveloppant d'un lot.
- **Aucune cote dans un écran** : elles vivent dans les jetons ou dans le composant.
- **Aucune minuterie de composition** : l'ordonnanceur seul gère le temps.
- **L'état ne se lit jamais dans l'affichage** (une classe CSS, une hauteur rendue) : on le demande à son propriétaire (C-172).
- **Chaque décision de Tom devient un test**, nommé par son chantier (C-xxx), qui rougit sur la version fautive (la règle des juges, gardée).
- **Chaque module a une taille plafond** (≈ 400 lignes) : au-delà, il se découpe.

## c) iOS et Android en même temps : cinq voies comparées

| | Fidélité Toile et tracé (60 i/s) | Vibrations, notifications, achats | Firebase | Une personne + agents | Vitesse des mises à jour | Juges → tests | Réutilisable de `portage/` |
|---|---|---|---|---|---|---|---|
| **Deux apps natives** (Swift + Kotlin) | Moteur réécrit **deux fois** (CoreGraphics, Skia) : jamais identique au pixel | Excellent (Core Haptics, StoreKit 2, Play Billing) | Excellent | **Lourd** : deux langages, deux apps à tenir | Lente (deux revues, deux codes) | À réécrire deux fois | Tout le texte ; rien du code |
| **Flutter** (Dart) | Moteur réécrit **une fois** en Dart ; très fluide (Impeller) ; proche mais pas identique au pixel | Bon (paquets officiels ; motifs Core Haptics par un petit pont) | Bon (FlutterFire) | Bon : un langage | Bonne | Tests « golden » au pixel : bon terrain | Tout le texte ; le moteur à porter |
| **Kotlin Multiplatform** (+ Compose) | Logique partagée ; l'interface iOS encore jeune ; moteur à réécrire | Bon | Bon | Moyen : outillage iOS moins mûr | Bonne | Moyens | Tout le texte |
| **React Native** | Le moteur Canvas 2D ne tourne pas tel quel (il faudrait Skia) | Bon | Bon | Bon | Bonne (mises à jour à distance possibles) | Partiels | Une partie du JavaScript |
| **Le moteur JavaScript gardé, dans une vue web** (une coquille native mince : Capacitor) | **Identique par construction sur iOS** : la vue web d'iOS est le moteur de Safari, celui sur lequel Tom a validé chaque écran | Bon par greffons (Haptics, notifications locales, achats StoreKit 2 / Play Billing) ; un petit greffon Swift pour les motifs Core Haptics | Bon (SDK web, ou greffons natifs pour la connexion Apple) | **Le meilleur** : un seul langage (TypeScript), celui que les agents connaissent le mieux | La plus rapide (une seule base ; correctifs JavaScript possibles à distance, dans les limites d'Apple) | **Presque directs** : les juges tournent déjà dans WebKit | Le moteur, le tracé, les flaques, les jetons, les juges, les textes |

**Les risques de la vue web, mesurés plutôt que supposés** : la fluidité sur iPhone (le relevé montre des images longues pendant les tracés : il faut
l'ordonnanceur et l'ouvrier bien employés, pas une autre technologie) ; Android rend avec Chromium (un moteur différent : il faut un banc Chromium au
pixel, en plus de WebKit) ; le clavier et le défilement natif (déjà maîtrisés : `visualViewport`, Q598) ; la revue d'Apple (acceptée quand l'app apporte
des fonctions natives : notifications, achats, vibrations).

### La recommandation : le moteur gardé, l'app reconstruite autour, en TypeScript, dans une coquille Capacitor

1. **La fidélité est le cœur du produit**, et c'est la seule voie où la Toile, le tracé et les flaques sont **ceux que Tom a validés**, au pixel, sans
   rien réécrire. Réécrire 20 mondes en Swift, en Kotlin ou en Dart, c'est des mois, et des écarts visibles à rattraper un par un.
2. **Une seule personne et des agents** : une base, un langage, des tests qui existent déjà. C'est le critère qui décide sur des années.
3. **On n'hérite pas de la dette** : seuls le moteur, le tracé, les flaques et les jetons passent tels quels. Les écrans sont **réécrits** dans les six
   couches, avec les juges comme cahier des charges.
4. **Ce qui n'est pas pris** : la sensation 100 % native de SwiftUI. Si un jour un écran l'exige, il peut devenir natif seul (la coquille le permet).
5. **Ce que ça change à ce qui était prévu** : `portage/` visait Swift. Ses documents restent la spécification ; `Promi+Design.swift` sert si un écran
   devient natif. **C'est une décision de Tom** (question 1).

## d) Le plan de migration

Le prototype figé (`reference-v205`) reste la référence : **chaque écran neuf est jugé contre lui**, avec les mêmes juges, au pixel quand c'est possible.

| Étape | Contenu | Ce qui se porte tel quel | Estimation |
|---|---|---|---|
| 0 | Le squelette : TypeScript, la coquille iOS et Android, l'intégration continue, les juges branchés sur la nouvelle app | les juges, `banc_rendu` | 2 lots |
| 1 | Le magasin de données et la logique métier (paroles, natures, états, parts, échéance), leurs tests | le schéma JSON, `_migreEtats` (lecture de l'état de Tom) | 2 lots |
| 2 | Le moteur derrière sa porte, l'ordonnanceur d'animation, le tracé, les flaques | moteur, `trace-lettres`, `flaques` | 2 lots |
| 3 | Le design system : jetons, polices, les vingt composants | `PROMI-TOKENS.json` | 2 lots |
| 4 | Les écrans, un par lot, du plus simple au plus délicat : Réglages, Index, Fil, Aura, Studio, Partager, fiche, Peaufiner, page +, onboarding et guide | les textes, les juges de l'écran | 11 lots |
| 5 | Le natif : vibrations, notifications locales, achats (StoreKit 2, Play Billing), Firebase (comptes, Cercles partagés, parts à plusieurs) | les règles §12, `redteam_notifs` | 4 lots |
| 6 | La recette : l'état de Tom rejoué, ses testeurs, TestFlight et le test interne Google Play | — | 2 lots |

**Environ 25 lots.** L'ordre protège Tom : rien de visible ne change avant l'étape 4, et chaque écran porté est comparé à la référence avant d'être livré.

## e) Les mises à jour pour la suite

- **Versions** : numéro sémantique (1.4.2) ; chaque version porte son commit (comme `?diag=1` aujourd'hui).
- **Schéma de données versionné** : chaque changement de forme a sa migration, testée sur l'état réel de Tom (`etats/`). Aucune perte de parole.
- **Fonctions activables à distance** (Firebase Remote Config) : une fonction neuve part éteinte, s'allume pour Tom, puis pour ses testeurs, puis pour tous.
- **Tests automatiques** : la logique (rapide, à chaque modification), les juges d'écran en WebKit et en Chromium, `banc_rendu` au pixel.
- **Intégration continue** (GitHub Actions) : rien ne fusionne si un test rougit ; la porte A1–A6 devient automatique.
- **Distribution** : TestFlight (iOS) et le test interne de Google Play (Android) à chaque version ; Tom valide sur son iPhone avant la publication.

## f) Les questions pour Tom (5) — TRANCHÉES le 17 nov. (voir les règles en tête)

1. **La voie technique** : le moteur JavaScript gardé dans une coquille native (Capacitor), plutôt que Swift (prévu jusqu'ici) puis Kotlin ?
   *Recommandé : oui* — la fidélité au pixel de ce que tu as validé, et une seule base à tenir.
2. **Android en même temps qu'iOS, ou juste après ?** *Recommandé : la même base dès le départ, publiée sur Android un ou deux lots après iOS* (le
   rendu Chromium se vérifie à part).
3. **Les comptes et les Cercles partagés (Firebase) dès la première version publique, ou une version 1 seule sur l'appareil ?**
   *Recommandé : une version 1 sur l'appareil, Firebase en version 1.1* — le cœur (planter, tenir, la Toile) sort plus tôt.
4. **Les correctifs à distance du JavaScript (sans passer par la revue d'Apple)** : on s'en sert ?
   *Recommandé : seulement pour corriger un défaut, jamais pour une fonction neuve* (c'est la limite d'Apple).
5. **L'assainissement du prototype (ASSAINISSEMENT.md) continue-t-il pendant la construction ?**
   *Recommandé : non, au-delà des lots sûrs* — le prototype est la référence ; chaque heure va à la vraie app.

## g) L'arborescence de la vraie app (une page)

```
promi/
├─ package.json · tsconfig.json (strict) · vite.config.ts · capacitor.config.ts
├─ jetons/promi-jetons.json        LA source des jetons (l'actuel PROMI-TOKENS.json, cobalt50 compris)
├─ outils/jetons-engendrer.ts      JSON → src/design/jetons.css + jetons.ts (fichiers GÉNÉRÉS, jamais retouchés)
├─ src/
│  ├─ main.ts                      monte l'app : le magasin, l'horloge, le premier écran
│  ├─ donnees/                     schema.ts (version 1) · migrations/001-… · stockage.ts (écriture atomique au geste, C-226)
│  ├─ etat/                        magasin.ts (l'état unique) · actions/ (planter, tenir, renommer, effacer…) · selecteurs.ts · abonnements
│  ├─ metier/                      fonctions pures : parole, nature, deux états, parts, échéance, cercle, (délier)
│  ├─ moteur/                      promi-moteur.js (repris, lecture seule) · facade.ts (les 53 appels, typés) · types.ts
│  │                               pelote-moteur.js (repris, lot 6) · pelote.ts (sa façade, la seule à le toucher)
│  ├─ animation/                   horloge.ts (la seule) · trace/ (trace-lettres + chemins, repris) · flaques/ (repris) · glisse.ts
│  ├─ design/                      jetons.css · jetons.ts (générés) · composants/ (plateau, barre, trait, pastille, carte, mur, encart « Un mot… »…)
│  ├─ ecrans/                      accueil · page-plus · fiche · peaufiner · index · fil · aura · studio · partager · reglages · onboarding · guide
│  ├─ natif/                       vibrations.ts · notifications.ts · achats.ts (RevenueCat) · firebase/ (en 1.1)
│  └─ textes/                      textes.json (mot pour mot, portage/TEXTES.json) · accès typé
├─ tests/
│  ├─ unitaires/                   métier, données et migrations, état (rapides, à chaque modification)
│  ├─ ecrans/                      les juges portés (Playwright, WebKit et Chromium), un fichier par chantier
│  └─ rendu/                       le banc de rendu au pixel (280 images, références de la v205)
├─ ios/ · android/                 engendrés par Capacitor
└─ .github/workflows/ci.yml        à chaque commit : typage strict, tests, banc de rendu ; la fusion est refusée au rouge
```
**Les sens de dépendance** : `ecrans` → `design`, `etat`, `animation`, `moteur/facade` ; `etat` → `metier`, `donnees` ; `metier` ne dépend de rien. Un écran
n'importe jamais `promi-moteur.js` ni un autre écran. L'outil d'architecture des imports (dependency-cruiser) le vérifie en intégration continue.

## g ter) La même dalle pour tous les membres (Tom, 16 déc. 2026)
« Vérifie bien que des membres d'une même dalle Promi, Chiche, Cercle partagent la même dalle si dans le même monde design sur sa Toile. » **La forme
d'une dalle ne dépend que de sa clé de plantation (`p.cle`, Q621) et du monde** — jamais de l'appareil, de la taille d'écran, de la densité, du thème, des
autres paroles ni de l'ordre d'arrivée. **En 1.1, la Synchro transporte la clé (et la couleur figée `p.dalle`) telle que celui qui a planté l'a posée ; elle
n'est jamais régénérée sur un autre appareil** (`src/synchro/synchro.ts`). ⚠ Mesuré le 16 déc. (la dalle rendue seule par le moteur, sa silhouette
normalisée, 20 mondes × Promi et Chiche) : **le moteur ne tient pas la règle pour la forme** — elle ne change ni avec le thème ni au rechargement, mais
change avec la taille de l'écran et avec les autres paroles dans 37 cas sur 40 (sa cellule de Voronoï) ; seuls Chamade et Bobinette (Chiche) tiennent.
Le moteur n'a pas été modifié : CHANTIERS.md, C-386 (lot moteur).
**⚑ LA VOIE RETENUE (chef de chantier, sur délégation de Tom, 19 déc. 2026) : la forme engendrée par la clé.** La dalle seule se rend dans la forme que la clé de la parole engendre, avec ses voisines engendrées par la même clé — jamais dans la cellule du moment. Rien n'est stocké : `p.forme` et la migration 5 → 6 sont abandonnées, le schéma reste en version 5. **C-386 ne bloque plus la 1.1. La forme de la dalle se recalcule sur n'importe quel appareil à partir de la clé de la parole : rien à synchroniser, rien à migrer.** Neuf mondes bâtissent leur dalle seule sur toute la Toile et ne tiennent pas encore la règle : C-417, à faire avant que les Cercles soient synchronisés et visibles des autres membres.
**Le prix et la contrepartie (chef de chantier, 19 déc. 2026), pour que personne ne les redécouvre :** « La dalle seule n'est plus la cellule touchée sur la Toile — on ne peut pas avoir les deux. En échange, la forme d'une parole ne change plus jamais : avant, elle se modifiait à chaque parole plantée à côté. » Sur la Toile, rien ne change : chaque cellule garde la forme que lui donnent ses voisines du moment.
**⚑ LA RÈGLE (décision du chef de chantier, validée par Tom, 19 déc. 2026) :** « La dalle d'une parole est identique pour tous ses membres partout où elle paraît seule — fiche, Index, Partager, et tout affichage à venir de la dalle seule. Sur la Toile, chaque cellule prend la forme que lui donnent ses voisines du moment : la Toile est un pavage vivant, et deux membres n'ont pas les mêmes paroles autour. Ce n'est pas un défaut, c'est la nature de la Toile. »

## g quater) Les fonds de l'image partagée (Tom, 17 déc. 2026 — tranché, ne se repose plus)

- **Ma Toile** : l'image partagée est la Toile telle qu'elle s'affiche (C-105) ; son fond en clair est **#DFCAA4** (le fond de la Toile), jamais #EAD9B9.
- **Mon Folio et Ma Pelote** : **#EAD9B9** en clair, **#050302** en sombre.
- Le mode vient d'une seule source (`src/etat/mode.ts`, C-390, validé par Tom le 17 déc.) : aucun écran ne garde de copie d'un état global ; c'est le modèle pour tout état global à venir.

## g quinquies) Aucune suppression tant qu'aucune copie n'existe hors du Mac (Tom, 17 déc. 2026)

Tom n'utilise pas Google Drive. Tant qu'aucune copie de Promi n'existe hors du Mac (le dépôt GitHub excepté, pour ce qu'il porte), **rien n'est supprimé
localement** : aucune suppression, aucune proposition de suppression, aucun nettoyage — ni dans le dépôt, ni dans `etats/`, ni dans les dossiers de Tom liés à
Promi, ni dans l'archive (`~/Documents/Archives Promi/`). La corbeille elle-même n'est pas une destination tant que cette règle vaut.

## g sexies) La porte complète : sa durée, et le levier qu'on ne tire pas encore (Tom, 17 déc. 2026, C-392)

- **Décidé** : chaque sonde est bornée à 3 fois sa durée prévue, 15 min au plus ; à la borne, tout son groupe de processus est arrêté et la porte
  ÉCHOUE en nommant la sonde dépassée — jamais en silence. Attendu : la porte complète tient en ≈ 5 h 40 (relevé du 16 déc. : 932 min, dont
  582 pour la seule sonde `app-erreur`, lancée sans limite).
- **Le levier B, NON ACTIVÉ** : un échantillon tournant des cotes et des mondes (socle-2, tailles : un tiers chaque nuit, la matrice entière le
  dimanche ; ≈ 4 h la semaine). **Seuil : on ne le tire que si la porte complète repasse au-dessus de 7 h**, et sur décision de Tom — on ne troque
  pas de la couverture contre un temps dont on n'a pas besoin.

## g septies) Le prix de Ma Parole ! : 49 €/an — un écart VOULU au prototype (Tom, 17 déc. 2026, C-090)

- **Prix 49 €/an, décision de Tom du 17 déc. 2026 (C-090) ; le prototype figé affiche 39 €/an et 3,25 €/mois ; l'app s'en écarte volontairement,
  ce n'est pas un défaut.** Ne rétablissez jamais 39 € en croyant corriger une régression. Les textes affichés (un seul endroit :
  `promi/src/metier/ma-parole.ts`) : « 49 € / », « AN », « soit 4,08 €/mois » (49 ÷ 12, arrondi au centime), « Essayer 14 jours » (inchangé),
  « Bon, allez d'accord — 49 € / an ». Écart nommé dans `promi/src/repris.json` (`_ecarts-comportement` → `prix-ma-parole`) ; le test au pixel
  de l'écran excepte la zone du prix et la juge contre ces textes.
- L'achat lui-même, l'essai et le modèle ne sont pas tranchés ici : les achats sont le lot 7b (écart nommé `achat-ma-parole` : en v1 l'achat ne
  débloque rien).

## g octies) Quitter Ma Parole ! ramène toujours exactement d'où l'on vient (Tom, 17 déc. 2026)

- **Quitter Ma Parole ! ramène toujours exactement d'où l'on vient, dans l'état où on l'a laissé, la veille comprise.** Sa croix, comme toute
  sortie (le panneau « Avant d'acheter » refermé, la veille quittée), rend l'écran d'origine tel quel : le même écran, le même défilement, les mêmes
  choix ouverts, la même saisie — jamais l'accueil par défaut, jamais un écran rebâti (C-193, la pile de retour du prototype).

## g nonies) On reprend le dessin du prototype, jamais ses bogues (chef de chantier, 18 déc. 2026)

- **Les défauts évidents du prototype ne se recopient pas.** « Identique au prototype » porte sur le DESSIN (la place, la taille, la couleur, le
  mot, le mouvement), jamais sur un bogue : la page « À propos » du prototype affiche « Promi · [object Object] » ; l'app affiche « Promi · » et sa
  version. **Chaque cas est un écart NOMMÉ** (`promi/src/repris.json`, la liste des écarts : son nom, ce que fait le prototype, ce que fait l'app,
  pourquoi), et son test juge le texte juste, jamais celui du prototype. Ce qui n'est pas évident (un comportement qui pourrait être voulu) se
  demande à Tom d'abord : la règle ne sert pas à corriger le prototype à sa place.
- **Les barres du bas se tiennent au-dessus du trait d'accueil** (chef de chantier, 19 déc. 2026, C-416 ; écart nommé « barres-trait-accueil »).
  Le prototype tournait dans Safari, dont la fenêtre s'arrête au-dessus du trait ; dans l'app en plein écran, 12 textes des barres du bas (Peaufiner
  de la fiche, d'un Cercle, de la page + ; « Inviter » et « Partager ») tombaient dessous. Ils remontent de la zone elle-même (`--zone-bas` :
  0 dans Safari et au banc) : la barre Peaufiner garde sa hauteur et son fond jusqu'au bord, son contenu se centre au-dessus du trait ; Partager
  remonte d'un bloc, son image se cale sur la hauteur qui reste.

## g decies) La version 1 : iOS 17, plancher 375 pt ; la porte d'installation (chef de chantier, 18 déc. 2026)

- **La cible est iOS 17.0** (C-415, 19 déc. 2026 ; iOS 26 d'abord, mais l'outil de Capacitor ne sait pas l'écrire) : iPhone XS, XR, 11 et suivants,
  iPhone SE de 2e et 3e génération. **Le plancher de largeur est 375 pt** (l'iPhone SE, 375 × 667) ; 320, 330 et 360 ne sont pas jugés pour la
  version 1 (C-398, C-410). Elle se relève d'une ligne quand les outils Swift suivront (CLAUDE.md §11).
- **⚑ LA PORTE D'INSTALLATION (remplace C-391) : la porte rapide VERTE sur le commit exact + la CI Linux VERTE sur le même commit. Rien d'autre.**
  La CI de GitHub n'a AUCUNE part macOS : ses machines manquaient (des parts jamais servies) et, plus lentes, elles faisaient naître des instables ;
  le pixel, les gestes au doigt et « enchaîner deux écrans » sont jugés par la porte rapide, sur le Mac, dans le vrai WebKit. Aucune machine de
  CI sur le Mac de Tom (un accès au dépôt sur sa machine personnelle ; deux charges graphiques face à face l'ont déjà fait planter, C-392).
- **La quarantaine déclarée** (`@dette`, `tests/rendu/quarantaine.json`, 15 tests au plus, chacun avec son numéro, sa cause et sa date) ne bloque
  pas, n'est jamais rejouée, tourne dans la porte, et reste un défaut à réparer (C-391 amendé, C-409).
- **Sous Linux** (`outils/parts-linux.ts`, une seule liste) : ce qui ne compare aucune image ET tient sous le WebKit de Linux (six fichiers de gestes au
  doigt et « enchaîner » y rougissaient : ils restent dans la porte).

## g undecies) Ma Parole ! : la page élastique (chef de chantier, sur délégation de Tom, 19 déc. 2026 — C-398)

- **La page se resserre seulement là où elle ne tient pas.** Une page coupée d'un point se lit comme un accident, et un défilement de 35 pt est un
  faux défilement ; mais resserrer partout ferait flotter la page en haut d'un grand écran. Une seule règle, pas des cas particuliers : les quatre
  plus grands intervalles entre les blocs (Toile → titre 34, sous-titre → argument 1 31,9, « Bon, allez d'accord » → mention légale 28, « Essayer »
  → « Bon, allez d'accord » 18) sont ÉLASTIQUES, entre leur valeur resserrée (plancher : 35 pt retirés au prorata) et celle du prototype (plafond,
  jamais dépassé). Le manque de place (`--mp-r`, de 0 à 35 pt) se mesure à chaque ouverture : le bas de la page aux cotes du prototype, moins la
  hauteur visible. **L'ancrage de 40 au-dessus du plateau ne bouge sur aucun écran** : ce n'est pas de l'air entre des blocs (le plateau est fixe,
  hors du défilement, partagé par tous les écrans et tenu par la zone sûre du haut). Aucune police, aucun bloc, aucun ordre ne change. **Le
  défilement reste en place** là où même le plancher ne tient pas.

## g bis) L'écran du téléphone (Tom, 18 nov. 2026 : C-299 annulé, C-300)

- **C-299 est ANNULÉ (Tom, 18 nov. : « tu as changé toute la mise en page ; ce n'était pas demandé »).** La mise en page est celle de b9f98bd, dans l'app comme
  dans Safari. **Une seule différence, dans l'app seulement : l'encart du haut de chaque page descend de 3 pt** (un demi-millimètre ; posé par la coquille
  Capacitor, une règle : `.enh`, `#accPlat`, `#stpHaut`, `.dz-plateau`). La vraie app reprendra ce décalage dans le module de l'écran, une seule variable.
- **La veille (C-300) rebondit sur la forme réelle de l'écran** : son fond couvre tout l'écran, le logo va partout où il y a de l'écran (aucune zone sûre
  retranchée), et **la découpe de la caméra est un obstacle** sur lequel il rebondit (la découpe agrandie de la boîte du logo, calculée par événements, comme
  les bords). **La forme de la découpe** : iOS n'a pas d'API — une table par modèle (l'identifiant du module Device : encoches des X à 14 et du 16e, Dynamic
  Island des 14 Pro à 17) ; modèle inconnu : la bande centrale de la zone sûre du haut ; zone sûre du haut ≤ 24 pt : aucune découpe. **Android** :
  `DisplayCutout.getBoundingRects()` (API 28+), transmis à la page par un petit module natif Capacitor — décrit, pas construit. La page reçoit
  `window.__ecranForme = {modele, source, decoupe:{x, y, w, h}}` en px de l'écran ; sans elle (Safari), la veille est celle de b9f98bd.
- ⚠ **Mesuré (C-300)** : un logo de 140 pt ne tient pas entre le bord et la découpe d'un iPhone à encoche (114 pt sur le 16e) ni à île (138 pt sur le 16 Pro) :
  les deux coins du haut y sont hors d'atteinte ; le logo rebondit sous la découpe (à 33 pt sur le 16e au lieu de 47, à 51 pt sur le 16 Pro au lieu de 62).

## h) Les tests — les spécifications venues du prototype

Chaque décision de Tom devient un test, nommé par son chantier, qui rougit sur la version fautive. Les juges du prototype (267) en sont la source ; ceux-ci
sont les 42 états rares que Tom a confiés aux tests (17 nov.) — une ligne chacun : ce que le test vérifie (le juge du prototype qui le porte).

| Chantier | Ce que le test vérifie (juge d'origine) |
|---|---|
| C-006 | la dernière page de l'onboarding : quatre paragraphes mot pour mot, « Deuxio » seul penché de 3°, les voisines en cellules vides (redteam_onboarding) |
| C-009 | Ramage : une plume arrive en une image, aucun disque autour (redteam_ramage_onde) |
| C-010 | Studio : appui long puis glissé vertical ou en diagonale fait varier la palette, au doigt (redteam_studio_geste) |
| C-028 | la Toile vit au repos : une ou deux dalles bougent 1 à 2 s, puis l'image revient au pixel près (redteam_vivant, redteam_retour) |
| C-043 | l'onboarding en Gilbert, l'air entre ses phrases (redteam_onboarding) |
| C-045 | le trait personnalisé : un concept, rien de construit — un test s'écrira avec lui |
| C-055 | les phrases des murs de Ma Parole !, mot pour mot (MA-PAROLE-PHRASES.md) |
| C-061 | le dessin sans Ma Parole ! : l'encre du mode, le panneau des couleurs est un mur (redteam_dessin) |
| C-063 | les dix-huit phrases des murs, dans l'ordre, puis au hasard sans répéter ; les mots en orange (redteam_murs, redteam_maparole) |
| C-067 | depuis la page +, toucher la photo ou le dessin l'affiche en entier ; un second toucher rend la page (redteam_entier) |
| C-068 | le partage d'un dessin : le logo toujours, la mention réglable, jamais une photo importée, jamais un dessin masqué (redteam_partage_dessin) |
| C-073 | stockage vierge → l'onboarding ; terminé puis deux rechargements → il ne revient pas (redteam_verrou_onboarding) |
| C-074 | la main fantôme : seulement sur une fiche à tenir, 3 s après l'ouverture, jamais ailleurs (redteam_gestes) |
| C-075 | l'onboarding mot pour mot, « Plus tard » à chaque étape (redteam_onb_sorties) |
| C-078 | les écrans vides : deux lignes, la seconde seule touchable mène à son action (redteam_vides) |
| C-085 | la photo d'une fiche se cadre au pincement et au glissé, cadrage gardé (redteam_cadre) |
| C-086 | des photos dans le dessin, déplaçables et redimensionnables, posées avec lui (redteam_dessin_photo) |
| C-092 | au Studio, la phrase du mur paraît sur le panneau flouté, pour chaque zone (redteam_studio_mur) |
| C-095 | « TRACE TA MOITIÉ » à quelqu'un, « TRACE POUR PLANTER » à soi (redteam_gestes) |
| C-097 | partager une parole seule : la case centrée, 56 % de la largeur, à 44 % de la hauteur (redteam_partage_fiche) |
| C-098 | une photo se tourne à deux doigts, l'angle gardé (redteam_tourne) |
| C-099, C-188 | le symbole « recadrer » : quatre coins, naît en flaques au déplacement de la vue, part après 4 s (redteam_recadre_bouton) |
| C-100 | chaque mur : vingt touchers sur vingt, répartis sur toute la zone floutée (redteam_murs_toucher) |
| C-123 | à « Promi planté ! », les voisines naissent une à une (redteam_onboarding_texte) |
| C-124 | les textes de Tom dans l'onboarding, leurs tailles (redteam_onb_mots) |
| C-126 | la page du trait, en clair : départ orange, consigne `#00341A`, points noirs (redteam_onb_mots) |
| C-138 | une seule échelle pour l'onboarding et le guide : même rôle, même taille (redteam_echelle_onboarding) |
| C-150 | page + d'un Cercle : la couleur choisie en attente survit à la réouverture (redteam_cercle_couleur) |
| C-152 | le menu du + : l'encart « Cercle » ouvre la page + au doigt, à chaque fois (redteam_menu_plus) |
| C-159 | rejouer l'onboarding avec des dalles : « Une nouvelle dalle sur ta Toile, félicitations. » (redteam_onb_rejeu) |
| C-162 | en sombre, chaque mot coloré du clair l'est aussi, à 3:1 au moins (redteam_mots_sombre) |
| C-165 | « T'APPARTIENT. » lettre à lettre aux quatre tons exacts de la palette (redteam_appartient) |
| C-169 | le départ du trait orange ; dans l'onboarding il clignote avec le I jusqu'au premier toucher (redteam_depart_orange) |
| C-175 | au Studio, en glissant sous Mascaret, Ramage, Guingois : aucune image au-delà de 33 ms, au relevé (redteam_studio_saccade) |
| C-187 | Ramage sans rosace, la même Toile d'une ouverture à l'autre (banc_rendu) |
| C-208 | l'image où la zone nette du guide s'ouvre ne porte aucun travail lourd (relevé) |
| C-211 | la page de la parole : l'ordre d'apparition de ses textes (redteam_onb_ordre) |
| C-212 | après « Promi planté ! », les attentes réduites de 15 % (redteam_onb_ordre) |
| C-255 | le haut d'une fiche stable pendant et après le défilement, trois natures (redteam_haut_fiche) |
| C-266 | « trace pour planter » paraît avec la flèche, à 50 ms près (redteam_onb_ordre) |
| C-286 | aucun reste pendant un détracé (redteam_aspect D) |
| C-296 | rien ne quitte une phrase d'un coup : une place qui part amincit son filet pendant son détracé (redteam_je) |
| C-297 | défiler juste après « tenir » : le geste n'est jamais annulé, la nappe passe sous l'en-tête (banc_apres_tenir) |
