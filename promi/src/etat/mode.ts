/**
 * LE MODE (CLAIR / SOMBRE) — UNE SEULE SOURCE (Tom, 16 déc. 2026 : « il était en sombre, il est passé en clair : Partager est resté sombre » ; « une
 * seule source du mode, lue par tous les écrans, qui se met à jour quand le mode change, à chaud ; aucun écran ne garde une copie du mode »).
 * La source est le magasin (`reglages.theme`, le choix du Studio — et des Réglages, lot 8). Le mode du téléphone n'est jamais lu : depuis v118 le
 * prototype ne suit plus le téléphone (« sans choix mémorisé, le thème est CLAIR »), il ne lit `prefers-color-scheme` que pour son relevé.
 *  · `estClair()` : le mode à l'instant — jamais une classe du DOM (elle n'est posée qu'après, par la Toile, abonnée au magasin comme les écrans :
 *    un écran abonné avant elle lisait l'ancien mode) ;
 *  · `surMode(f)` : f est appelé à chaque changement de mode (à chaud), avec le mode neuf ; rend de quoi se désabonner.
 */
import type { Magasin } from './magasin.ts';

export type Mode = 'clair' | 'sombre';
let source: Magasin | null = null;
let dernier: Mode | null = null;
const suivants = new Set<(m: Mode) => void>();

/** la source (src/main.ts, une fois, au démarrage) */
export function poserSourceMode(m: Magasin): void {
  source = m;
  dernier = m.etat().reglages.theme;
  m.abonner((e) => {
    const n = e.reglages.theme;
    if (n === dernier) return;
    dernier = n;
    // après TOUS les abonnés du magasin (la Toile pose la classe du mode et reprend les gris du thème, `regriser`) : un écran qui se redessine
    // le fait sur la Toile du mode neuf
    queueMicrotask(() => {
      if (dernier !== n) return;
      for (const f of [...suivants]) f(n);
    });
  });
}
export function modeCourant(): Mode {
  return source?.etat().reglages.theme ?? 'clair';
}
export function estClair(): boolean {
  return modeCourant() === 'clair';
}
export function surMode(f: (m: Mode) => void): () => void {
  suivants.add(f);
  return () => suivants.delete(f);
}
