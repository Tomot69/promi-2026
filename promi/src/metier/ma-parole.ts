/**
 * MA PAROLE ! — CE QUE L'ÉCRAN AFFICHE DU PRIX, À UN SEUL ENDROIT (chef de chantier, 17 déc. 2026). Ce sont les textes du prototype, MOT POUR MOT
 * (lot-CERCLE-TOILE, `MOTS`, l. 33677–33683, et le libellé du bouton, `bati()`), rien d'autre : aucun modèle, aucun prix ni aucune durée n'est
 * décidé ici — C-090 (le prix et le modèle) n'est pas tranché, les achats sont le lot 7b. Un changement de montant ou de modèle ne touche que ce
 * fichier.
 */
export const PRIX_AFFICHE = {
  /** le prix en grand, et « AN » à part (v89 : deux fois et quart plus petit) */
  prix: '39 € / ',
  an: 'AN',
  /** sous le prix (v96 : sans coupure après la barre) */
  parMois: 'soit 3,25 €/⁠mois',
  /** le bouton principal */
  essai: 'Essayer 14 jours',
  /** le second bouton (v107) */
  option: 'Bon, allez d’accord — 39 € / an',
} as const;
