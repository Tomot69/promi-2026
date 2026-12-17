/**
 * MA PAROLE ! — LE PRIX ET LE MODÈLE, À UN SEUL ENDROIT (chef de chantier, 17 déc. 2026 : « la décision de Tom sur C-090 n'est pas prise ; un changement
 * de montant et de modèle ne touche qu'un seul endroit »). Les valeurs sont celles du prototype (lot-CERCLE-TOILE, `MOTS` ; v107, v164b C-200 ⑤) :
 * l'année à 39 €, soit 3,25 €/mois ; un essai de 14 jours ; le mois à 5,99 € existe (`mois`) mais l'écran ne le montre plus (C-200 ⑤).
 * Tous les textes de prix de l'écran se DÉDUISENT d'ici : aucun nombre écrit ailleurs.
 */
export const MA_PAROLE = { annuel: 39, mois: 5.99, essaiJours: 14 } as const;

/** « 3,25 » : un montant en euros, à la française, sans décimales inutiles */
function eur(n: number): string {
  const r = Math.round(n * 100) / 100;
  return Number.isInteger(r) ? String(r) : r.toFixed(2).replace('.', ',');
}

/** les textes de prix de l'écran (le prototype, mot pour mot, nombres compris) */
export function textesPrix(m: { annuel: number; mois: number; essaiJours: number } = MA_PAROLE): {
  prix: string;
  an: string;
  parMois: string;
  essai: string;
  option: string;
} {
  return {
    // « 39 € / AN » : « AN » à part (v89 : deux fois et quart plus petit)
    prix: `${eur(m.annuel)} € / `,
    an: 'AN',
    // « soit 3,25 €/mois » — l'espace insécable avant l'euro, le liant sans coupure après la barre (v96)
    parMois: `soit ${eur(m.annuel / 12)} €/⁠mois`,
    essai: `Essayer ${String(m.essaiJours)} jours`,
    option: `Bon, allez d’accord — ${eur(m.annuel)} € / an`,
  };
}
