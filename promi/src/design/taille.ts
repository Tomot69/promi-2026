/**
 * TOUTES TAILLES (lot T0, C-352) — LA LARGEUR ET LA HAUTEUR RÉELLES DE L'ÉCRAN, en pt. 390 × 844 est la référence (identique au pixel au
 * prototype) ; ailleurs l'app S'ADAPTE (Tom, 20 nov. 2026). Les jetons CSS disent la même chose (`--l-ecran`, `--l-contenu`, jetons.css).
 * C'est ici, dans la base, que vivent les cotes de référence : hors de `src/design/`, aucune cote 342, 390 ou 844 neuve
 * (tests/unitaires/cotes.test.ts).
 */
import { miseEnPage } from './jetons.ts';

export const REF_L = miseEnPage.reference.largeur;
export const REF_H = miseEnPage.reference.hauteur;

function appareil(): HTMLElement | null {
  return typeof document === 'undefined' ? null : document.getElementById('device');
}
/** la largeur de l'écran (celle de l'appareil, qui le couvre tout entier) */
export function largeurEcran(): number {
  return appareil()?.clientWidth || (typeof window === 'undefined' ? 0 : window.innerWidth) || REF_L;
}
/** la hauteur de l'écran */
export function hauteurEcran(): number {
  return appareil()?.clientHeight || (typeof window === 'undefined' ? 0 : window.innerHeight) || REF_H;
}
/** la largeur du contenu : l'écran moins les deux marges latérales (342 à la référence) */
export function largeurContenu(): number {
  return largeurEcran() - 2 * miseEnPage.marge_laterale;
}
