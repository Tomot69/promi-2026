# Les lectures du mode (clair / sombre) — relevé du 16 déc. 2026, avant le correctif

Le défaut vu par Tom : « il était en sombre, il est passé en clair : Partager est resté sombre ».

**Ce que le prototype fait** : le mode est le choix de l'app (`promi_theme`), clair au premier lancement (v118 : « il ne suit plus le téléphone »). `prefers-color-scheme` n'est lu que par le relevé de diagnostic (`schema`), jamais pour le thème. Quand le réglage de l'app et le mode du téléphone ne disent pas la même chose, **le réglage de l'app gagne**, toujours. L'app fait de même : aucune lecture de `prefers-color-scheme`.

## Avant le correctif — qui lisait le mode, et comment

| Fichier                                           | Lecture                                                   | Moment                           | Défaut                                                                                                                     |
| ------------------------------------------------- | --------------------------------------------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `src/etat/magasin.ts`                             | `reglages.theme`                                          | la source                        | —                                                                                                                          |
| `src/moteur/facade.ts` (`appliquerTheme`)         | pose la classe `light` sur l'appareil, sur `choisirTheme` | à chaud (abonnée via `toile.ts`) | —                                                                                                                          |
| `src/moteur/facade.ts` (`enSombre`, `rendre`)     | `_shThemeOverride` le temps d'un rendu du moteur          | à l'appel                        | — (C-132 : fiche et page + rendues en sombre)                                                                              |
| `src/ecrans/toile.ts`                             | `choisirTheme` → classe et gris                           | à chaud                          | —                                                                                                                          |
| `src/ecrans/studio/studio.ts`                     | `reglages.theme` (les disques)                            | à chaque pose                    | —                                                                                                                          |
| `src/ecrans/partager/partager.ts`                 | la classe `light` de l'appareil                           | au rendu de l'aperçu             | **ne redessine pas à chaud** ; la Toile rendue, l'image du partage et la Pelote nette gardées en mémoire                   |
| `src/ecrans/partager/partager.ts` (`S.fondClair`) | **une copie du mode** : la rangée FOND, sombre par défaut | à l'ouverture                    | **le fond de Mon Folio et de Ma Pelote ne suivait pas le mode** (le défaut vu par Tom ; le prototype : `_sealDark = true`) |
| `src/ecrans/aura/aura.ts`                         | la classe `light`                                         | au rendu                         | **ouverte, la Pelote ne se refaisait pas** au changement de mode (invalidée seulement fermée)                              |
| `src/ecrans/personne/personne.ts` (×3)            | la classe `light`                                         | au rendu                         | lue dans la classe du DOM : un écran abonné au magasin avant la Toile lisait l'ancien mode                                 |
| `src/ecrans/index/index.ts`                       | la classe `light` (signature des cartes)                  | au rendu                         | idem                                                                                                                       |
| `src/ecrans/fiche/fiche.ts`                       | la classe `light` (le dessin partagé)                     | au geste                         | idem                                                                                                                       |
| `src/ecrans/page-plus/page-plus.ts`               | la classe `light` (le dessin)                             | au geste                         | idem                                                                                                                       |
| `src/ecrans/guide/guide.ts` (×4)                  | la classe `light`                                         | au rendu                         | idem (le guide ne vit pas pendant un changement de mode)                                                                   |
| `src/ecrans/onboarding/onboarding.ts`             | la classe `light`                                         | au rendu                         | idem (idem)                                                                                                                |
| les feuilles de style (12 fichiers `.css`)        | `.device.light …`                                         | à chaud (le navigateur)          | —                                                                                                                          |

## Après le correctif

- **Une seule source** : `src/etat/mode.ts`. `estClair()` lit le magasin, jamais le DOM ; `surMode(f)` prévient à chaud, après tous les abonnés du magasin (la Toile a posé la classe et repris ses gris).
- Toutes les lectures de la classe `light` ci-dessus passent par `estClair()`.
- **Partager** jette, au changement de mode, la Toile rendue, l'image du partage (refaite au besoin, au repos) et la Pelote nette ; l'aperçu se refait en douceur (`changer`). Le cadrage de la Pelote (zoom, place, rotation) est gardé. La rangée FOND suit le mode tant qu'on ne l'a pas touchée pendant la visite (écart nommé au prototype).
- **L'Aura ouverte** refait sa Pelote dans le mode neuf.
- Un partage déjà parti au système est une image figée (`toDataURL`) : il ne change pas.
