/**
 * LES TEXTES DU GUIDE (le prototype : `TEXTES_ENGAGEMENT.guide`, v143, v165, v169b) — les mots de Tom, tels quels. La phrase du Studio et celle de la
 * clôture sont des impératifs VOULUS (exceptions nommées de A3) ; « ! » dans les deux phrases de la clôture (exceptions nommées au « ! »).
 */
export const TEXTES_GUIDE = {
  studio: 'Choisis d’abord le monde qui te ressemble, au Studio.',
  plus: 'Promi, Chiche ou Cercle : tout commence par ce +.',
  partage: 'Étoffe ta Toile, et partage-la !',
  reste: 'Le reste s’explore à ton rythme !',
  // les noms de la zone nette, pour VoiceOver
  ariaStudio: 'Studio',
  ariaPlus: 'Planter',
  ariaPartage: 'Partager',
} as const;

/** les mots-clés de chaque phrase (PromiLate, en couleur — §11.7) : des mots, pas un texte */
export const CLES_GUIDE: Record<'studio' | 'plus' | 'partage' | 'reste', readonly string[]> = {
  studio: ['monde', 'Studio'],
  plus: ['commence'],
  partage: ['Toile', 'partage-la'],
  reste: [],
};
