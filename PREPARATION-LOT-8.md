# Préparation du lot 8 — Réglages, Soutenir Promi, Ma Parole ! (lecture seule, 15 déc. 2026)

Rien n'est commencé : on attend le message de Tom. Sources : le prototype `app.html` (lignes données ci-dessous, relues), `PLAN-APP.md` l. 286 et suivantes.

## Réglages (`#settingsScreen`)
- **Prototype** : HTML l. 3110–3124. Il est retouché par `lot-V16` (l. 37882 ; ses branchements l. 38208–38250), `lot-REGLAGES-PROFIL` (l. 22779), `lot-CERCLE-MUR` (`encartReglages`, l. 33438), `lot-V147-SANS-MAIN` (l. 42068) et `lot-V109-NOTIFS` (l. 40830). On l'ouvre par `#settingsBtn` (l. 3489).
- **Au repos, de haut en bas**
  - le titre (son « s » clignote) ;
  - « Toi » : la photo et le prénom ;
  - l'encart « Découvre Ma Parole ! » ; chez un membre, « Tu es Membre Ma Parole ! » ;
  - « Soutenir Promi », puis « Revoir la présentation » ;
  - Partager : « Inviter » ;
  - App : « Notifications », « Vie privée » ;
  - Données : « Sauvegarde locale », « Tout effacer » ;
  - Compte : « Garder ta Toile », et « Se déconnecter » seulement avec un compte ;
  - Légal : Conditions, Politique, À propos ;
  - le pied.
- **Décisions de Tom** : C-195, C-233, C-200 (①③⑦⑧), C-197, C-314, C-315, C-317, C-217.
- **Juges à porter** : `redteam_tout_effacer`, `redteam_effacer_net`, `redteam_garder_toile`, `redteam_v164b`, `redteam_audit_v163` §16, `redteam_couleurs_ref` (E30, E31).
- **Dans l'app** : rien. `'reglages'` est déclaré dans la navigation, sans écran derrière.

## Soutenir Promi (`lot-V174-SOUTIEN`, l. 44733–44857)
- **À l'écran**
  - la Toile de l'écran de vente (`_vendToileSur`, 346 × 188) ;
  - le texte de Tom ;
  - la rangée 5 · 10 · 25 · 50 · 100 · 150 € ;
  - le champ « Autre montant » (paliers 15 à 1 000 €, 360 ms, le corps suit `visualViewport`) ;
  - payé : le prix seul, au centre, puis « Un grand Merci » (C-319).
- **Juges** : `redteam_soutien`, `redteam_soutien_autre`, `redteam_soutien_paye`, avec leurs sondes.
- **Dans l'app** : la partie métier existe (`src/metier/achats.ts`, `src/natif/achats.ts`, `achats/Promi.storekit`, `soutien.test.ts`), mais aucun écran.

## Ma Parole ! (`#plusScreen`, `ouvreCercle` l. 3502, reconstruit par `lot-CERCLE-TOILE` l. 33484–34200)
- **On l'ouvre** par l'encart des Réglages, par PROMI de l'accueil en gratuit (C-316), par les murs et par l'Aura. Il s'ouvre par-dessus l'écran en cours ; après l'achat, on revient au même écran.
- **À l'écran**
  - la Toile de vente ;
  - « Retourne ta Toile » et trois arguments ;
  - « 39 € / AN » ;
  - « Essayer 14 jours » et « Bon, allez d'accord — 39 € / an » ;
  - la mention légale ;
  - « Avant d'acheter » (C-190).
- **Juges** : `redteam_promi_porte`, `redteam_maparole` (avec sa sonde), `redteam_v164b` ⑤, `redteam_avant_acheter`.
- **Dans l'app** : rien. `'offre'` est demandé par l'accueil et par l'Aura.

## Les murs (`lot-V104-MURS`, l. 40554–40788)
- Les flous sont déjà posés dans l'app. Il manque leur phrase : les 18 de C-063, le compteur global, la première fois qui ouvre l'offre, et C-198.
- **Juges** : `redteam_murs`, `redteam_murs_toucher`.

## Risques
1. **Montant tapé** : l'app doit montrer l'arrondi avant la confirmation (C-321), mais le prototype n'en a aucun dessin. **C'est une question pour Tom.**
2. **Abonnement absent du fichier StoreKit** : `subscriptionGroups` est vide, et RevenueCat attend sa clé. Le profil gratuit n'a pas la capacité « In-App Purchase ».
3. **L'Aura s'écarte peut-être du prototype** : elle montre encore l'encart `.au-enc2` et floute à 2,4 px, alors que le prototype final cache l'encart et floute à 4,8 px. À vérifier en portant les murs.
4. **Le clavier numérique** ne se juge que sur l'iPhone : les fenêtres du banc n'ont pas de clavier.
5. **« Tout effacer »** doit vider l'état de l'app dans la vue web, pas seulement `localStorage`.

## Étapes proposées (chacune avec son critère)
1. **L'état « membre »** dans le magasin. Critère : PROMI n'ouvre rien chez un membre, et ses flous se lèvent (`redteam_promi_porte`).
2. **Ma Parole !**, au repos et sans Toile. Critère : identique au pixel, en clair et en sombre, aux échelles 1 et 0,79 ; `redteam_maparole` passe.
3. **Les Réglages**, gratuit et membre. Critère : identiques au pixel ; E30 et E31 passent.
4. **« Tout effacer »**. Critère : `redteam_tout_effacer` et `redteam_effacer_net` passent.
5. **Soutenir Promi**. Critère : les trois juges et leurs sondes passent ; le clavier est vu sur l'iPhone.
6. **La phrase des murs**, sur tous les murs. Critère : `redteam_murs`, et `redteam_murs_toucher` à 20 sur 20 ; l'écart de l'Aura est réglé.
7. **L'achat par-dessus, avec « Avant d'acheter »**. Critère : `redteam_avant_acheter` passe, et l'écran d'avant est retrouvé net.
