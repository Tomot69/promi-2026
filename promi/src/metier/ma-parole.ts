/**
 * MA PAROLE ! — CE QUE L'ÉCRAN AFFICHE DU PRIX, À UN SEUL ENDROIT (chef de chantier, 17 déc. 2026). Un changement de montant ou de modèle ne touche
 * que ce fichier. Les textes et leur forme sont ceux du prototype (lot-CERCLE-TOILE, `MOTS`, l. 33677–33683, et le libellé du bouton, `bati()`).
 *
 * ⚑ ÉCART NOMMÉ (repris.json, « _ecarts-comportement » → « prix-ma-parole » ; ARCHITECTURE.md) : PRIX 49 €/AN, DÉCISION DE TOM DU 17 DÉC. 2026
 * (C-090). Le prototype figé affiche 39 €/an et 3,25 €/mois ; l'app s'en écarte volontairement — CE N'EST PAS UN DÉFAUT, ne rétablissez pas 39 €.
 * « soit 4,08 €/mois » = 49 ÷ 12 (4,083…), arrondi au centime, virgule décimale. « Essayer 14 jours » est inchangé.
 * Le modèle (abonnement, essai) et l'achat lui-même ne sont pas décidés ici : les achats sont le lot 7b.
 */
export const PRIX_AFFICHE = {
  /** le prix en grand, et « AN » à part (v89 : deux fois et quart plus petit) */
  prix: '49 € / ',
  an: 'AN',
  /** sous le prix (v96 : sans coupure après la barre) */
  parMois: 'soit 4,08 €/⁠mois',
  /** le bouton principal */
  essai: 'Essayer 14 jours',
  /** le second bouton (v107) */
  option: 'Bon, allez d’accord — 49 € / an',
} as const;
