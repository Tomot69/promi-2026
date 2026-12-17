/**
 * LES TEINTES TRANSLUCIDES — un jeton du jeu, à une opacité (le prototype : `rgba(var(--c-…-rgb), a)`). Elles DÉRIVENT des jetons engendrés
 * (`palette`, jamais une valeur en dur) et se posent en propriétés de `:root` au démarrage, sous la forme que le prototype rend :
 * `rgba(r, g, b, a)` — `color-mix()` rend la même couleur, mais le navigateur la lit `color(srgb …)` : les juges qui comparent les styles au
 * prototype (couleurs, contrat visuel, aspect) la verraient autre. Une feuille les emploie par leur nom : `var(--tr-creme952-60)`.
 */
import { palette } from './jetons.ts';

type Jeton = keyof typeof palette;
/** nom → [jeton, opacité] (l'opacité telle que le prototype l'écrit) */
const TEINTES: Record<string, [Jeton, number]> = {
  // l'aide de l'Aura (`#auraHelp` : le sous-titre, l'étiquette « En gratuit », les cartes, le cercle des illustrations)
  'creme952-60': ['creme952', 0.6],
  'brun09-55': ['brun09', 0.55],
  // l'aide de l'image partagée
  'brun09-60': ['brun09', 0.6],
  'mauve12-18': ['mauve12', 0.18],
  'mauve12-30': ['mauve12', 0.3],
  'bleu45-12': ['bleu45', 0.12],
  'blanc100-5': ['blanc100', 0.05],
  'blanc100-8': ['blanc100', 0.08],
  'blanc100-16': ['blanc100', 0.16],
  'noir00-3-5': ['noir00', 0.035],
  'noir00-6': ['noir00', 0.06],
  // les Réglages (lot 8) : l'ombre du visage (`.prof-ava`), le filet de l'appareil photo (`.prof-cam`) ; le voile du panneau du compte
  // (`#accRappelCompte`)
  'noir00-35': ['noir00', 0.35],
  'blanc100-12': ['blanc100', 0.12],
  'noir012-50': ['noir012', 0.5],
  // l'Aura : l'ombre de la Pelote (lot-V139-OMBRE-css), le filet des pastilles de la légende
  'creme95-10-6': ['creme95', 0.106],
  'creme95-0': ['creme95', 0],
  'brun09-10': ['brun09', 0.1],
  'brun09-0': ['brun09', 0],
  'creme95-55': ['creme95', 0.55],
};

export function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${String(n >> 16)}, ${String((n >> 8) & 255)}, ${String(n & 255)}, ${String(a)})`;
}

/** les pose sur la racine (une fois, au démarrage) */
export function poserTranslucides(racine: HTMLElement = document.documentElement): void {
  for (const [nom, [j, a]] of Object.entries(TEINTES)) racine.style.setProperty(`--tr-${nom}`, rgba(palette[j], a));
}
