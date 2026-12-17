/**
 * LA SYNCHRO — l'interface du stockage distant. Firebase s'y branchera en 1.1 (comptes, Cercles partagés, parts à plusieurs, vraies
 * invitations — C-023). En version 1, l'implémentation est LOCALE : tout reste sur l'appareil, rien ne part.
 *
 * ⚑ RÈGLE DE TOM (16 déc. 2026) — LA MÊME DALLE POUR TOUS LES MEMBRES : « vérifie bien que des membres d'une même dalle promi chiche cercle partagent la
 * même dalle si dans le même monde design sur sa toile ». La forme d'une dalle ne dépend que de sa CLÉ DE PLANTATION (`p.cle`, Q621 : le titre au
 * moment de la plantation) et du monde. En 1.1, la clé (et la couleur figée, `p.dalle`, Q213) est SYNCHRONISÉE entre les membres telle qu'elle a été
 * posée par celui qui a planté — JAMAIS RÉGÉNÉRÉE sur un autre appareil (ni depuis le titre courant, ni depuis un id local). ⚠ Mesuré le 16 déc. : le
 * moteur ne tient pas encore la règle pour la FORME (sa cellule de Voronoï change avec la taille de l'écran et les autres paroles) — CHANTIERS.md, C-386.
 *
 * ⚑ LA PHOTO DU PROFIL (Tom, 17 déc. 2026) : rangée à UN seul endroit, `utilisateur.photo` (schéma v5) — une image déjà réduite (256 px, JPEG 0,85,
 * `data:`), jamais l'original ; elle voyage telle quelle avec `utilisateur`, sous cette clé. Elle n'entre dans AUCUNE image partagée (le prototype ne
 * la lit jamais dans Ma Toile, Mon Folio ni Ma Pelote) : l'y faire entrer est une décision de Tom.
 */
import type { Etat } from '../donnees/schema.ts';

export interface Invitation {
  cercle: string;
  de: string;
  pour: string;
}

export interface Synchro {
  readonly nom: 'locale' | 'firebase';
  /** l'identité de l'appareil ou du compte */
  qui(): Promise<string>;
  /** envoie l'état local (rien en version 1) */
  pousser(e: Readonly<Etat>): Promise<void>;
  /** ce qui a changé ailleurs (rien en version 1) */
  tirer(): Promise<Partial<Etat> | null>;
  /** les invitations reçues (1.1) */
  invitations(): Promise<Invitation[]>;
}

export function synchroLocale(): Synchro {
  return {
    nom: 'locale',
    qui: () => Promise.resolve('appareil'),
    pousser: () => Promise.resolve(),
    tirer: () => Promise.resolve(null),
    invitations: () => Promise.resolve([]),
  };
}
