# ECART-PROTOTYPE — ce qui sépare l'app (promi/src) du prototype figé (app.html)

Relevé le 17 déc. 2026 sur `app-L2` `c7fcb53`, mis à jour le 18 déc. après le lot 8b (`travail-lot8b` : `a2a0808` le prix, `37dd1c1` les six rangées). Prototype : `app.html` de la branche, figé = `main` `f0c2320` (v214b) ; la référence `reference-v205` = `74958fe`.
Méthode : écrans du prototype (`.screen`, `.sheet`, couches de `#device`, pages créées par `page()`), destinations de `navigation.ts` (une destination sans `nav.poser` = écran non porté), textes visibles du prototype cherchés dans `promi/src`, puis CHANTIERS.md (OUVERT / EN COURS / REPORTÉ qui touchent l'app).
Légende : coût petit < 1 h, moyen ≈ une demi-journée, gros = plus. « Moteur » = dépend d'une pièce reprise (moteur de la Toile, tracé, flaques, Pelote).

## 0. Ce qui est porté (pour situer) et ce qui ne l'est pas

Toutes les destinations de `navigation.ts` sont posées depuis le lot 8b (les six rangées des Réglages comprises).
Aucun code de veille, de Wake Lock, d'envoi de notification ni de mur parlant (« la phrase ») dans `promi/src` (`veille` n'y désigne que des veilles de transition ; `LocalNotifications`, `wakeLock`, `isIdleTimerDisabled`, `promi_murs` : 0 occurrence).

## 1. Accueil (`#device` : `#brandBtn`, `#settingsBtn`, `#stage`, `#cap` et sa barre, l. 2905–2925 ; lot-ACCUEIL l. 34923, lot-ZOOM l. 35076, lot-V163-RECADRE l. 35105, lot-V178C-VIDES l. 45144)

Porté : `ecrans/accueil/accueil.ts`, `ecrans/toile.ts` (plateau, barre, menu du +, recadrer C-188, toucher tolérant C-239, PROMI → offre C-316 l. 189, bandeau « Garder ta Toile », Toile vide « Rien n'est planté. »).

| Élément | Où dans le prototype | Ce qu'il fait | Dans l'app | Coût | Moteur |
|---|---|---|---|---|---|
| La question « Je te le rappelle ? · oui · pas besoin » | `#rapQuestion` posé dans `#device`, lot-V109-NOTIFS l. 40905–40935 | après la plantation d'une parole datée (1,9 s), demande si on veut un rappel ; « oui » demande la permission (R-020, R-021), deux « pas besoin » et plus jamais (R-022) ; s'efface derrière un écran ouvert, part seule à 12 s | rien (« Je te le rappelle » : 0) | moyen | non |
| La veille (voir § 18) | lot-V161-VEILLE l. 44350 | part de l'accueil comme de tout écran | rien | (§ 18) | |
| Les membres (Ma Parole !) : PROMI inerte, mention « Tu es Membre » | lot-V12-js l. 36988, lot-V106-LEXIQUE-css | au membre, PROMI n'ouvre plus l'offre | l'app n'a pas d'état de membre (écart nommé « achat-ma-parole », § 13) | — (écart voulu) | non |

## 2. La page + (`#createSheet` l. 2929 ; lot-V172-INVITE l. 44858, lot-PINCEAU l. 26222, lot-V132-DESSIN l. 41620…)

Porté : `ecrans/page-plus/*` (trois natures, phrase, genèse, trait, naissance, Peaufiner, pinceau, dessin, photo, plein écran C-067 par `monterEntier`).

| Élément | Où | Ce qu'il fait | Dans l'app | Coût | Moteur |
|---|---|---|---|---|---|
| La phrase des murs sur le Peaufiner de la page +, les traits payants du pinceau, les couleurs du dessin | lot-V104-MURS `murs()` l. 40635–40640 (`#createSheet.pp-peauf .s2-cercle`, `#csPinceau .pc-t.pc-mur`, `#dessinMode .dz-couleurs.dz-mur`) | au toucher d'un mur flouté, la phrase de Ma Parole ! | les murs sont flous et sans prise (`briques.murs`, `pc-mur`, `dz-mur`), **aucune phrase** — `textes/page-plus.ts` l. 214 : « leur phrase : lot 8 », `dessin.ts` l. 14 de même | (§ 17) | |
| C-241 — une seule et même dalle (Esquille, Tesselle) | `Toile.dalleAvenir`, lot-V180-NAISSANCE | la dalle d'avance n'a pas la forme que la Toile peint sous les mondes faits de leurs paroles | identique au prototype (moteur repris) | (§ 21) | |

## 3. La fiche (`#detailPoster` l. 3006 ; lot-S5, lot-V145-COMM, lot-V189-JONCTION, lot-V146-MAREE, lot-V145-PARTS…)

Porté : `ecrans/fiche/*` (fiche, tenir, jonction, titre modifiable, mots, Peaufiner, photo, dessin, partage d'une fiche, parts, vu tenu, pierre tombale).

| Élément | Où | Ce qu'il fait | Dans l'app | Coût | Moteur |
|---|---|---|---|---|---|
| La phrase du mur sur le Peaufiner d'une fiche et du trait payant (`#dpTraitReg`) | lot-V104-MURS l. 40637, 40642 | idem § 17 | murs flous sans phrase (`peaufiner.ts` l. 788) | (§ 17) | |
| Vibration au lever de « tenir » | lot-E3-HAPTIQUE l. 43523 (`promiHaptique('tenir')`, crochet vide) | — | **porté et branché** : `natif/haptique.ts`, `fiche.ts` l. 1201 (`Haptics.impact Heavy`) ; plus `saisir` (C-370) | (§ 16) | |
| C-262 — la page figée après « tenir » | CHANTIERS l. 273 | vu une fois dans Safari | non reproduit ; inscrit au lot moteur | (§ 21) | |

## 4. La fiche d'un Cercle (`openNueeDetail`, lot-NUEE-PEAUFINER l. 21822, lot-CERCLE-MUR l. 33287, lot-V179B-CERCLE-PLUS l. 45216, lot-V181A-CERCLE l. 38880)

Porté (lot 5) : `ecrans/fiche/cercle.ts`, `membres.ts`, `peaufiner.ts` (menu « Planter dans le Cercle » `#cpChoix` C-230, DISSOUDRE, MEMBRES, PIÈCES JOINTES, « Un mot… » C-351).

| Élément | Où | Ce qu'il fait | Dans l'app | Coût | Moteur |
|---|---|---|---|---|---|
| Phrase du mur (Peaufiner du Cercle, `#npTrait .pc-t.pc-mur`, LA COULEUR) | lot-V104-MURS l. 40637, 40642 | idem § 17 | murs flous sans phrase | (§ 17) | |
| C-386 — une même dalle pour les membres d'un même Promi dans le même monde | CHANTIERS l. 397 | règle de Tom | forme qui change avec la taille d'écran et les voisines (37 cas sur 40) | (§ 21) | |
| C-395 — l'initiale des membres | CHANTIERS l. 406 | — | REPORTÉ 1.1 (identique au prototype aujourd'hui) | — | non |

## 5. L'Index (`#indexSheet` l. 3001 ; lot-S4 l. 19923, lot-V163-MENU-TRI) — porté (`ecrans/index/*` : recherche, ⇅ TRIER / NE MONTRER QUE, Récents C-245, vides E4, pastille « pas encore vu »). Aucun manque trouvé.

## 6. Le Fil (`#feedView` l. 2915 ; lot-FIL-V21, `_s4Fil`) — porté (`ecrans/fil/*` : appui maintenu TRACER / REPORTER, tri, filtres, vides). Aucun manque trouvé. (`#feedScreen` l. 3148 est l'ancien écran vide — voir § 24.)

## 7. La fiche d'une personne (`#personSheet` l. 3161 ; lot-FICHE-PERSONNE l. 32996) — porté (`ecrans/personne/personne.ts`, « Tenu ensemble »). Aucun manque trouvé.

## 8. L'Aura et son aide (`#auraScreen` l. 3051, `#auraHelp` l. 3081 ; lot-AURA-PELOTE l. 30834, lot-AURA-PELOTE-MOTEUR l. 27686)

Porté (lot 6) : `ecrans/aura/*` (Pelote, gestes, chiffres, légende, « Ce que tu as tenu », « Ce qu'on t'a tenu » flouté avec l'encart ✦ Ma Parole !, l'aide).

| Élément | Où | Ce qu'il fait | Dans l'app | Coût | Moteur |
|---|---|---|---|---|---|
| Phrase du mur sur « Ce qu'on t'a tenu » et sur les cartes verrouillées de l'aide | lot-V104-MURS l. 40638–40639 (`#auCadre.au-voile .au-gr2`, `#auraHelp .ah-locked`) | idem § 17 | flou présent (`aura.ts` l. 106, `aide.ts` l. 139), pas de phrase ; l'encart ✦ ouvre l'offre (`aura.ts` l. 474) | (§ 17) | |
| C-338, C-366, C-385 | CHANTIERS l. 349, 377, 396 | secours processeur de la Pelote (couleurs, quatre lignes), second contexte WebGL | identiques au prototype ; lot moteur | (§ 21) | |

## 9. Partager (`#shareScreen` l. 2955 ; lot-PARTAGE-FEUILLE l. 23950, lot-PARTAGE-PLEIN l. 27255, lot-V117-PARTAGE-FICHE, lot-V137-MENTION) — porté (`ecrans/partager/*` : Mon Folio, Ma Toile, Pelote, une fiche, un dessin et sa mention `promi_dessin_mention`, Inviter). Manque : C-359 (§ 22).

## 10. Le Studio (`#studioScreen` l. 3126 ; lot-STUDIO-PLATEAUX, lot-V7-STUDIO-COULEUR, lot-V20-STUDIO-AURA l. 38508, lot-V155-DEVERROUILLE l. 43550, lot-V71-REOUVERTURE l. 40261)

Porté (lot 7a, C-365 EN COURS) : `ecrans/studio/*` (vingt mondes, 24 palettes, jauge, geste de couleur, clair/sombre, avec/sans texte, barrettes, « Adopte ce design pour 4 € / 6 € » posé).

| Élément | Où | Ce qu'il fait | Dans l'app | Coût | Moteur |
|---|---|---|---|---|---|
| L'adoption d'un design | `#stLockBuy` l. 3126, script l. 9108, lot-ACHAT-SANS-COMPTE l. 3188, `valideAchat` l. 39825, lot-V155-DEVERROUILLE | « Avant d'acheter » (achat perdu sans compte), le paiement, `_ownedDesigns[m]=true`, le flou s'ouvre en flaques sur le monde net, la Toile de l'accueil rendue dans le monde neuf, « Garder ton achat », toast « Design débloqué ✓ » (amande) | le bouton n'a aucune action (`studio.ts` l. 10, 177 : « son action : lot 7b ») ; `achatsLocaux().acheterDesign` existe mais n'est appelé nulle part ; « Design débloqué » : 0 | gros | oui (flaques, `setTheme` de la Toile) |
| Les designs acquis gardés au rechargement | lot-V71-REOUVERTURE l. 40279–40291 (`s.acquis`) | un monde payant acquis le reste | rien à garder (aucun achat) | petit | non |
| La phrase du mur au Studio (panneau, palettes, Toile floutée) ; le X ferme pendant la phrase (C-198) | lot-V104-MURS l. 40645–40660 | idem § 17, le mur = le panneau entier (C-100) | tons flous sans prise (`studio.ts` l. 298), pas de phrase | (§ 17) | |
| Étape 3 : le confort de Ramage, la mémoire bornée des aperçus | PLAN-APP lot 7 ; `studio.ts` l. 14 | — | « Pas encore (étape 3) » | moyen | oui |
| C-369 — Chantourné saccade au 2e mouvement | CHANTIERS l. 380 | — | EN COURS | moyen | oui |

## 11. Ma Parole ! (`#plusScreen` l. 3131, refait par lot-CERCLE-TOILE / lot-CERCLE-MUR l. 33287)

Porté : `ecrans/ma-parole/*` (Toile de vente, arguments, prix, « Essayer 14 jours », « Bon, allez d'accord »).

| Élément | Où | Ce qu'il fait | Dans l'app | Coût | Moteur |
|---|---|---|---|---|---|
| L'achat et l'état de membre | `setPremium` / `isPremium` l. 3525, boutons `#buyMonth` `#buyYear` l. 3541 | `setPremium(true)` pour la séance : `#device.premium`, murs levés, « Ce qu'on t'a tenu » net, mondes débloqués, « Tu es Membre Ma Parole ! », notifications « en l'air » et l'heure | **ÉCART NOMMÉ « achat-ma-parole »** (`repris.json` `_ecarts-comportement`, décision du 17 déc.) : le bouton s'enfonce, « Avant d'acheter » paraît, rien n'est acheté, aucun état de membre (`ma-parole.ts` l. 9, 115) | — (décision v1, lot 7b) | non |
| C-396 — quitter Ma Parole ! ramène exactement d'où l'on vient (la veille comprise) | CHANTIERS l. 407 | — | OUVERT | moyen | non |
| C-397 — 49 €/an | CHANTIERS ; `repris.json` « prix-ma-parole » | — | **FAIT (lot 8b, `a2a0808`), en attente de Tom** — écart voulu, nommé | — | non |
| Ma Parole ! aux petites tailles [ajout, mesuré au lot 8b] — **FAIT (19 déc., C-398, `2acee0c`)** | l'écran est posé aux cotes du prototype (390 × 844) | le prototype se réduit tout entier (une seule taille) | **la page élastique** (ARCHITECTURE.md g undecies) : les quatre plus grands intervalles se resserrent jusqu'à 39 pt, au prorata (« Essayer » → « Bon, allez d'accord » jamais sous 13 pt) ; sur les 11 iPhone, ne défile plus que là où même le plancher ne tient pas (SE 136 pt, mini 31, XS 25) ; le 16e tient avec 4 pt de réserve, les 393 × 852 tiennent ; aucune police réduite | — | non |

## 12. Les Réglages (`#settingsScreen` l. 3109 ; lot-V16 l. 37882, lot-V109-NOTIFS, lot-V147-SANS-MAIN)

Porté (lot 8 ; lot 8b pour les six rangées) : `ecrans/reglages/reglages.ts` (visage, prénom, « Découvre Ma Parole ! », Soutenir, Inviter, Sauvegarde locale, Tout effacer, Garder ta Toile ; « Se déconnecter » caché : aucun compte en v1) ; `ecrans/reglages/pages.ts` (lot 8b) : le légal (Conditions d'utilisation, Politique de confidentialité : « Bientôt disponible. »), À propos (le texte, « Les lettres », **les crédits de Gilbert CC BY-SA 4.0 et d'Atkinson OFL avec sa licence dépliable** — C-025 levé pour cette page), la Vie privée (le nombre de Promi, l'export au presse-papier), les Notifications (« Mes paroles datées » écrit `reglages.notifOn` ; « en l'air » et « L'heure » floutés comme murs ; « Ce qu'on me lance » éteint) ; « Revoir la présentation » rejoue l'onboarding sur les données de Tom sans en rien retirer (`presentation.spec`). Au pixel contre le prototype, deux thèmes (`reglages-lot8.spec`).

| Élément | Où | Ce qu'il fait | Dans l'app | Coût | Moteur |
|---|---|---|---|---|---|
| La dernière ligne d'À propos | `_v16APropos` l. 38200 | « Promi · [object Object] » (un défaut du prototype : `PROMI_VERSION` est un objet depuis v145) | **écart nommé « version-a-propos »** : « Promi · » et la version construite | — | non |
| La permission des notifications | lot-V109-NOTIFS `demande()` l. 40843 | `Notification.requestPermission`, absent de la WebView d'iOS : rien n'est demandé sur l'iPhone | **écart nommé « notifs-permission »** : rien n'est demandé ; la permission vient avec les rappels (§ 19) | — | non |

## 13. Soutenir (`soutienScreen`, lot-V174-SOUTIEN l. 44769) — porté (`ecrans/reglages/soutien.ts` : rangée, « Autre montant », paliers, arrondi à la grille, « Un grand Merci »).

| Élément | Où | Ce qu'il fait | Dans l'app | Coût | Moteur |
|---|---|---|---|---|---|
| Le paiement réel | prototype : aucun paiement (simulé) | — | `achatsLocaux().soutenir` réussit tout de suite ; RevenueCat (`@revenuecat/purchases-capacitor` dans package.json) jamais importé (`natif/achats.ts` l. 5) | moyen | non |

## 14. Le panneau du compte (« Garder ta Toile », « Avant d'acheter », « Garder ton achat » ; lot-ONB-V20 `_onbCompte`) — porté (`ecrans/compte/compte.ts`). Apple / Google y sont notés comme dans le prototype, sans connexion réelle (la 1.1). « Garder ton achat » existe comme variante mais rien ne l'appelle (aucun achat, § 10).

## 15. L'onboarding (`#promiOnb`, lot-ONB-V20 l. 39218, lot-ONB-ECART l. 38768, lot-V147-TRANSITIONS l. 38794) et le guide (lot-V141-GUIDE l. 42352)

Porté (lot 9) : `ecrans/onboarding/onboarding.ts` (prénom, parole, trait, « Promi planté ! » pas à pas `finPas`, le compte), `ecrans/guide/guide.ts` (Studio, +, Partager, « Le reste s'explore à ton rythme ! »).

| Élément | Où | Ce qu'il fait | Dans l'app | Coût | Moteur |
|---|---|---|---|---|---|
| C-380 / C-383 — identique au prototype ; « manque les flous » (`Toile.ecarte`) | CHANTIERS l. 391, 394 | — | EN COURS | moyen | oui (Toile, flaques) |
| C-382 — un prénom de 24 caractères sort par la droite | CHANTIERS l. 393 | le prototype aussi | OUVERT | petit | non |
| Le rejeu (« Revoir la présentation ») | § 12 | | **porté (lot 8b)** | — | |

## 16. Les vibrations (lot-E3-HAPTIQUE l. 43523)

| Élément | Où | Ce qu'il fait | Dans l'app | Coût | Moteur |
|---|---|---|---|---|---|
| `promiHaptique('tenir')` | lot-E3-HAPTIQUE | crochet vide dans Safari | **porté** : Haptics branché (`natif/haptique.ts`, `fiche.ts` l. 1201) ; reste au lot 11 : le test du branchement (PLAN-APP l. 371) et la décision « rien sous Réduire les animations ? » (non tranchée) | petit | non |

## 17. Les murs de Ma Parole ! (lot-V104-MURS l. 40593–40829)

| Élément | Où | Ce qu'il fait | Dans l'app | Coût | Moteur |
|---|---|---|---|---|---|
| La phrase du mur, partout | lot-V104-MURS : `TEXTES` l. 40608–40626 (18 phrases, mots en orange), `murs()` l. 40635, `dans()`, compteur global `promi_murs`, 14 jours | au toucher d'un mur (Peaufiner ×3, pinceau ×3, dessin, Aura, aide, Notifications, Studio : panneau, palettes, Toile floutée), la phrase paraît seule sur le flou (34 px réduite à 3 lignes, encre/crème), le temps d'être lue (3 à 5,5 s), puis s'efface ; la toute première fois l'offre s'ouvre à la fin de la lecture ; pendant la lecture, toucher ouvre l'offre (R-027 à R-031, C-063, C-092, C-100, C-198) | les murs sont flous (4,8 px) et sans prise, **aucune phrase, aucun compteur** (« titille », « pourparlers », `promi_murs` : 0) | gros | non |

## 18. La veille « DVD » (lot-V161-VEILLE l. 44350–44587 ; lot-V167-DOIGTS l. 41)

| Élément | Où | Ce qu'il fait | Dans l'app | Coût | Moteur |
|---|---|---|---|---|---|
| La veille — **n'existe pas dans l'app** (vérifié le 18 déc. : aucun fichier, aucun minuteur) | lot-V161-VEILLE | après 75 s sans toucher (C-249 ; jamais en saisie ni en geste ; le temps de sommeil ne compte pas, C-232 ; compteur des doigts posé avant tout écouteur, C-181 §3), fond plein, le logo PROMI qui rebondit (×1,5, tons exacts, C-300), amande au coin seul, bords de l'app et forme de l'écran (`__ecranForme`), entrée et sortie en flaques ; un toucher rend l'écran exact sans rien actionner | **n'existe pas** (aucun fichier, aucun minuteur ; PLAN-APP lot 10) | gros | oui (flaques) |
| L'écran retenu allumé | lot-V161-VEILLE (Wake Lock, vidéo `#promiEveil`, C-236) ; Swift `isIdleTimerDisabled` | l'écran ne s'éteint pas pendant l'usage | rien : ni plugin (package.json), ni ligne Swift (`ios/`) | petit | non |

## 19. Les notifications (lot-V109-NOTIFS l. 40830–41008 ; R-020 à R-026)

| Élément | Où | Ce qu'il fait | Dans l'app | Coût | Moteur |
|---|---|---|---|---|---|
| Le plan et l'envoi | `plan()` l. 40870, `tick()` l. 40884, `MOTS` l. 40846–40855 | la veille à l'heure choisie (« Demain, c'est « … ». », « Ton Chiche à … arrive demain. »), « C'est aujourd'hui. » le jour même, rien quand la date est passée, une par jour au plus, « en l'air » une fois la semaine (membre) | rien ; `@capacitor/local-notifications` est dans package.json et n'est importé nulle part ; il faut des notifications PROGRAMMÉES (le prototype n'envoie que page ouverte) | gros | non |
| La question à la plantation | § 1 | | | (§ 1) | |
| La page des Réglages | § 12 | | | (§ 12) | |
| « Mes paroles en l'air », « L'heure » (murs) | l. 40942–40944 | réservés au membre | **posés (lot 8b)**, floutés comme murs (aucun membre en v1) ; leur phrase : § 17 | — | non |

## 20. Les cotes « toutes tailles » (C-352 EN COURS ; `promi/tests/unitaires/cotes.test.ts`, `PLAFOND = 72`)

| Élément | Où | Ce qu'il fait | Dans l'app | Coût | Moteur |
|---|---|---|---|---|---|
| 72 cotes figées 342 / 390 / 844 hors de `src/design/` (73 jusqu'au 19 déc. : `mots.ts` lit la barre sur la page) | **72 = le plafond**, dans 28 fichiers — fiche.css 13 ; page-plus.ts 5 ; dessin.css 5 ; facade.ts 4 ; metier/partage.ts 4 ; personne.ts 4 ; mots.ts, fiche.ts, onde.ts, naissance.ts, dessin.ts, aura.css, photo/entier.ts 3 chacun ; flaques/passage.ts, partager.ts 2 ; dix fichiers à 1 | le prototype n'a qu'une taille (390 × 844, réduit) ; l'app doit s'adapter (décision de Tom du 20 nov.) | le test ne fait que borner (le compte ne monte pas) ; rien ne descend depuis T0 | gros | en partie (facade.ts, onde, naissance) — compté « non » |
| Le lot « toutes tailles », zones sûres réelles (19 déc., C-416) | `tailles.spec`, écran posé, état réel | **19 défauts distincts sur les 11 iPhone supportés** (relevé avec les zones du haut et du trait d’accueil de chacun ; 7 avant, sans elles) : 12 « coupés » sur les 10 iPhone à trait d’accueil — un texte de la barre du bas qui y entre (Peaufiner de la page +, trois natures ; les deux boutons de Partager ; la ligne d’état et Peaufiner d’une fiche et d’une fiche de Cercle), posé là par le prototype ; 7 chevauchements à 375 × 667 et 375 × 812 (la fiche 2, la fiche d’un Cercle 5). **Total du lot : 73 cotes + 19 défauts = 92.** Ma Parole ! : 0 (elle défile, C-398) ; l’Aura et la page + à 320 et 360 : hors du périmètre. | les 7 défauts restent dans les écarts datés de `tailles.spec` | moyen | non |
| Le lot « toutes tailles » après les barres et le crible (19 déc., C-416, `52cd096`) | `tailles.spec`, l'ENCRE vue (plus la boîte) | les 12 textes du bas remontés au-dessus du trait d'accueil (écart nommé « barres-trait-accueil ») ; la barre de la fiche grandie de la zone (+15 pt sur le 16e) ; le juge mesure l'encre rognée par la boîte de l'élément : 5 artefacts de boîte disparus, 2 vrais défauts apparus (vus à l'image, au SE : « garder de côté » sur les pastilles du pinceau d'un Chiche ; « Un mot… » qui coupe le titre d'un Cercle) | **restent 5 défauts distincts, tous à 375 pt** : SE 4 (la fiche 1, la fiche d'un Cercle 3 dont les 2 neufs, la page + 1), mini 1 et XS 1 (`#nfAdd`, « + Planter dans le Cercle ») ; les 8 autres iPhone : 0. Datés dans `tailles.spec`. **Total du lot : 72 cotes + 5 défauts = 77** (92 le matin) | moyen | non |

## 21. Les défauts moteur reportés (le moteur repris est le même ; « on n'y touche pas d'ici le lot moteur », PLAN-APP l. 459–466)

| Chantier | Ligne CHANTIERS | Ce que c'est | Dans l'app | Coût | Moteur |
|---|---|---|---|---|---|
| C-366 | l. 377, OUVERT | le secours sans WebGL 2 de la Pelote porte quatre lignes horizontales claires, fixes, tous les 60 pt | identique ; ne touche pas l'iPhone (WebGL 2) | moyen | oui |
| C-377 | l. 388, REPORTÉ | une dalle lâchée loin d'une cellule vide se repose à 33 pt de sa place au rechargement (place notée au lâcher) | identique au prototype ; l'épingle mesurée à 0 pt est gardée (`promi/moteur-futur/C-377-epingle.diff`) | petit | oui |
| C-381 | l. 392, REPORTÉ | sous Esquille, l'appui long attrape la dalle par sa cellule, pas par l'éclat visible | identique | moyen | oui |
| C-338 | l. 349, REPORTÉ | le secours processeur de la Pelote n'a pas les couleurs exactes du rendu WebGL 2 (21,8 à 38,4 niveaux) | exception acceptée, bornée | gros | oui |
| C-385 | l. 396, REPORTÉ | `glDispo` ouvre un second contexte WebGL d'essai jamais rendu | identique | petit | oui |
| C-386 | l. 397, **EN COURS — voie retenue (19 déc.)** | une même dalle pour tous les membres d'une parole dans un même monde | **la forme engendrée par la clé** (mesure « d », 11 mondes sur 20 tiennent à ≥ 0,98) : rien de stocké, rien à synchroniser — C-386 ne bloque plus la 1.1 ; diff du moteur écrit (`c386-cle`, écart nommé), montré avant d'être posé | moyen | oui |
| C-417 [ajout, 19 déc.] | OUVERT | les neuf mondes qui bâtissent leur dalle seule sur toute la Toile (Brouillamini, Chamade, Volubilis, Chantourné, Mascaret, Guingois, Ramage, Esquille, Madrure) : la forme fournie ne fait que rogner leur trame | identique au prototype ; avant que les Cercles soient synchronisés, un diff par monde (Ramage figé, C-375) | gros | oui |
| C-418 [ajout, 19 déc.] | OUVERT | Madrure reconstruit tout son cache pour chaque dalle rendue seule (vingt minutes sans un résultat) | identique au prototype | moyen | oui |
| C-241 | l. 252, REPORTÉ | la dalle d'avance ≠ la dalle peinte sous Esquille et Tesselle | identique | gros | oui |
| C-262 | l. 273, OUVERT | la page figée après « tenir » (vue une fois dans Safari) | jamais reproduite ; la boîte noire du prototype (lot-V192-BOITE) n'est pas portée (§ 25) | gros (non reproduit) | oui |

## 22. Partager / la Pelote — chantiers ouverts sur l'app

| Élément | Où | Ce que c'est | Dans l'app | Coût | Moteur |
|---|---|---|---|---|---|
| C-359 [ajout] | CHANTIERS l. 370, EN COURS | la Pelote du partage : zoomer, replacer, plus grosse de base | en cours (`pelote-moteur.js` porte déjà l'écart `o.dens`) | moyen | oui |
| C-363 [ajout] | l. 374, OUVERT | les îles de la Pelote « se génèrent deux fois » en passant derrière (Aura et Partager) | ouvert | moyen | oui |
| C-367 [ajout] | l. 378, OUVERT | la Pelote tourne dans le mauvais sens, la double surface passée à gauche | ouvert | moyen | oui |

## 23. Natif et Android [ajouts]

| Élément | Où | Ce que c'est | Dans l'app | Coût | Moteur |
|---|---|---|---|---|---|
| Le bouton retour d'Android [ajout] | PLAN-APP lot 12 ; la pile C-193 (lot-V163B-PILE l. 44588) | fermer Peaufiner seul, puis la fiche, puis rendre l'Index au même défilement | `@capacitor/app` est installé, jamais importé (aucun `backButton`) | moyen | non |
| Les plugins installés et inertes [ajout] | package.json | `@capacitor/local-notifications`, `@revenuecat/purchases-capacitor`, `@capacitor/app` | aucun import dans `src` (comptés avec § 13, § 19 et la ligne ci-dessus) | — | |

## 24. Écrans et blocs MORTS dans le prototype (rien à porter, non comptés)

`#previewScreen` l. 3154 (« Appliquer cette Toile » : `openPreview` l. 7176 n'est appelée nulle part) · `#sealOv` l. 3168 (`openSealShare` l. 6930 jamais appelée) · `#essaimSheet` l. 3160 (`openEssaim` renvoie à `openNueeDetail`, l. 4051) · `#feedScreen` l. 3148 (le Fil vit dans `#feedView`) · `#cellCard` l. 3049 (sans porte depuis C-189) · `#kBestNue`, `#kessaims`, `#kpers` (masqués sous `#auraScreen.au2`, l. 27538) · `#stLockCta` « Ou débloque-les tous » (masqué, l. 40562) · l'écran « La langue » (supprimé v164b) · le Zzz (lot-V118-ZZZ l. 40415, COUPÉ depuis v120 ; C-012 « à réintroduire » reste ouvert, décision de Tom).

## 25. Outils de banc du prototype (non portés par nature, non comptés)

`?export=1` (lot-V160-EXPORT l. 2815) · `?diag=1` / `?mesure=1` et la marque de version, le rechargement au changement de commit (lot-V145-VERSION l. 2636) · le chronométrage des rappels (lot-V203-TACHES l. 6) · **la boîte noire** `promi_boite_noire` (lot-V192-BOITE l. 61 ; seul instrument prévu pour C-262 — l'app a son relevé R3, `animation/releve.ts`, pas de boîte noire) · `?parts=1` (tracer la part d'un autre) · `?mot_neuf=1` · `?veille=N` · la fusion entre onglets (`_etatDepasse`, `_etatFusion` : sans objet dans une app native à une seule vue). L'app a déjà `?jour=+N` (main.ts l. 60).

## 26. Hors du prototype (à construire, non comptés comme écart)

Le chapitre de l'engagement : C-079 E5 (phrases d'accueil), C-080 / C-081 E6A–E6B (la Pelote qui s'enrichit), C-082 « Délier » (absent du prototype : 0 occurrence) ; la 1.1 : Firebase, vraies invitations, parts réelles, connexion Apple / Google réelle (C-023, C-026, C-093).

## Ajouts au-delà de la liste demandée

| Élément | Où | Coût | Moteur |
|---|---|---|---|
| [ajout] La phrase des murs (18 phrases, compteur, offre à la 1re fois), sur tous les murs de l'app | lot-V104-MURS | gros | non |
| [ajout] La question « Je te le rappelle ? » après une parole datée | lot-V109-NOTIFS l. 40905 | moyen | non |
| [ajout] L'écran retenu allumé (Wake Lock / `isIdleTimerDisabled`, C-236) | lot-V161-VEILLE | petit | non |
| [ajout] Les crédits de licence (Gilbert CC BY-SA : exigé) — **posés au lot 8b** dans « À propos » | `_v16APropos` l. 38191 | — | non |
| [ajout] L'adoption d'un design au Studio sans action ; « Design débloqué ✓ », « Garder ton achat », déverrouillage net (C-170) | § 10 | gros | oui |
| [ajout] Les designs acquis gardés au rechargement | lot-V71-REOUVERTURE l. 40279 | petit | non |
| [ajout] Le paiement réel de Soutenir (RevenueCat jamais importé) | `natif/achats.ts` | moyen | non |
| [ajout] Étape 3 du Studio (Ramage, mémoire bornée des aperçus) | `studio.ts` l. 14 | moyen | oui |
| [ajout] C-369 Chantourné | CHANTIERS l. 380 | moyen | oui |
| [ajout] C-380 / C-383 onboarding identique, les flous | CHANTIERS l. 391, 394 | moyen | oui |
| [ajout] C-382 prénom long | CHANTIERS l. 393 | petit | non |
| [ajout] C-396 retour depuis Ma Parole ! | CHANTIERS l. 407 | moyen | non |
| [ajout] C-397 prix 49 € — **fait au lot 8b** | CHANTIERS | — | non |
| [ajout] Ma Parole ! aux petites tailles (le bas de l'écran sort, police non réduite) | § 11 | moyen | non |
| [ajout] C-359, C-363, C-367 (la Pelote) | § 22 | moyen ×3 | oui |
| [ajout] Le bouton retour d'Android | § 23 | moyen | non |
| [ajout] Deux commentaires d'en-tête périmés (`onboarding.ts`, `navigation.ts`) — **corrigés au lot 8b** | — | — | non |
| [ajout] La boîte noire (C-262) — outil, non compté | lot-V192-BOITE | — | — |
| Non vérifié : « Aucun fichier. » (E4, l. 9727) contre « aucun fichier » de l'app (`peaufiner.ts` l. 55) — la même chose ou non, non comparé au rendu ; l'ancien rappel par parole `_armReminder` (l. 4173, `p.remind`) — encore vivant ou non, non vérifié ; la Toile sous VoiceOver (C-026), non vérifié. | | | |

## Compte (18 déc. 2026, après le lot 8b)

Au relevé du 17 déc. : 36 manques. Faits au lot 8b : les six rangées des Réglages (4 petits, 1 moyen, 1 gros), « en l'air » / l'heure (petit), C-397 (petit). Ajouté au lot 8b, mesuré : Ma Parole ! aux petites tailles (moyen). **Restent 28** (les deux commentaires périmés, corrigés au lot 8b, ne comptent plus). Non comptés : les écarts nommés (« achat-ma-parole », « prix-ma-parole », « version-a-propos », « notifs-permission »), les blocs morts, les outils de banc, le hors-prototype.

| Coût | Nombre | Lesquels |
|---|---|---|
| petit | 6 | haptique (test et décision), écran allumé, designs gardés, C-377, C-385, C-382 |
| moyen | 13 | la question du rappel, paiement de Soutenir, C-366, C-381, C-359, C-363, C-367, étape 3 du Studio, C-369, C-380/C-383, C-396, retour Android, Ma Parole ! aux petites tailles |
| gros | 9 | plan et envoi des notifications, la veille, la phrase des murs, l'adoption au Studio, les 73 cotes, C-338, C-386, C-241, C-262 |

| Dépend d'un moteur repris | Nombre |
|---|---|
| oui | 16 (veille, adoption au Studio, les huit de § 21, C-359, C-363, C-367, étape 3 du Studio, C-369, C-380/C-383) |
| non | 12 |

**Jusqu'à la parité complète, au rythme mesuré des 10 derniers jours (8–17 déc. : 5 installations, soit une étape installée tous les deux jours) : environ 15 étapes, soit une trentaine de nuits — dont les 8 défauts moteur, qui attendent l'ouverture du lot moteur par Tom.**

## Compte (19 déc. 2026, après C-416, C-398 et la décision de C-386)

Fait : Ma Parole ! aux petites tailles (la page élastique, `2acee0c`). Ajoutés : C-417 (gros, moteur), C-418 (moyen, moteur). C-386 passe de gros à moyen (la voie est
choisie, le diff est écrit). Le lot « toutes tailles » : 72 cotes + 5 défauts (77 ; 92 le matin), compté une fois avec les cotes. **Restent 29.**

| Coût | Nombre | Lesquels |
|---|---|---|
| petit | 6 | haptique (test et décision), écran allumé, designs gardés, C-377, C-385, C-382 |
| moyen | 14 | la question du rappel, paiement de Soutenir, C-366, C-381, C-359, C-363, C-367, étape 3 du Studio, C-369, C-380/C-383, C-396, retour Android, C-386, C-418 |
| gros | 9 | plan et envoi des notifications, la veille, la phrase des murs, l'adoption au Studio, les cotes et les 5 défauts « toutes tailles », C-338, C-241, C-262, C-417 |

| Dépend d'un moteur repris | Nombre |
|---|---|
| oui | 18 (les 16 d'avant, moins rien, plus C-417 et C-418) |
| non | 11 (Ma Parole ! aux petites tailles retirée) |
