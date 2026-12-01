/**
 * LE TIROIR (C-347, Tom, 30 nov. 2026 : « le peaufiner c'est sec l'apparition et disparition […] smooth rapide glissé vers le haut et vers le bas ») — un
 * panneau posé sur une page (Peaufiner, sur la page + et sur la fiche) monte du bas et y redescend : le mouvement de l'écran qui monte du bas
 * (`MONTE` : la durée et la courbe de l'Index, de l'Aura, de son aide, d'une fiche — base.css les lit ici, par `--monte-duree` et `--monte-courbe`).
 * Le déplacement est une transformation seule (le compositeur), calculée à l'horloge unique ; un geste rapproché repart de la place du moment.
 * « Réduire les animations » : posé d'un coup.
 */
import { horloge } from './horloge.ts';
import { relever } from './releve.ts';

export const MONTE = { duree: 400, courbe: [0.32, 0.72, 0, 1] } as const;

/** la courbe de Bézier d'un mouvement CSS (`cubic-bezier`), lue en JavaScript : le temps x → l'avancée y */
export function bezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const B = (a: number, b: number, t: number): number => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 40; i++) {
      const m = (lo + hi) / 2;
      if (B(x1, x2, m) < x) lo = m;
      else hi = m;
    }
    return B(y1, y2, (lo + hi) / 2);
  };
}
const COURBE = bezier(...MONTE.courbe);

export interface Tiroir {
  /** il monte (montré par l'appelant, rempli, dans la même tâche) */
  monter(): void;
  /** il redescend ; `fin` une fois parti (jamais si on l'a rouvert entre-temps) */
  descendre(fin: () => void): void;
  /** à sa place ou caché, d'un coup (la page qui le porte s'en va) */
  arreter(): void;
}

/** `nom` : celui du relevé de l'iPhone (R3) */
export function tiroir(e: HTMLElement, nom: string): Tiroir {
  let j = 0;
  /** sa place : 0 posé, 1 sous le bas */
  let place = 1;
  const reduit = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pose = (v: number): void => {
    place = v;
    e.style.transform = v > 0 ? `translate3d(0, ${(v * e.offsetHeight).toFixed(2)}px, 0)` : '';
  };
  function aller(vers: 0 | 1, fin?: () => void): void {
    const moi = ++j;
    const h = horloge();
    if (reduit()) {
      pose(vers);
      fin?.();
      return;
    }
    const de = place;
    let t0 = -1;
    e.style.willChange = 'transform';
    e.dataset['tiroir'] = vers ? 'part' : 'monte';
    const pas = (): void => {
      if (moi !== j) return;
      if (t0 < 0) {
        t0 = h.maintenant();
        relever(`${nom} : ${vers ? 'fermeture' : 'ouverture'}`, MONTE.duree + 100);
      }
      const u = Math.min(1, (h.maintenant() - t0) / MONTE.duree);
      pose(de + (vers - de) * COURBE(u));
      if (u < 1) {
        h.image(pas);
        return;
      }
      e.style.willChange = '';
      delete e.dataset['tiroir'];
      fin?.();
    };
    // il monte : sa mise en page et sa matière se font dans la première image, à sa place de départ — le mouvement part à la suivante
    if (!vers && de === 1) {
      pose(de);
      h.image(() => {
        if (moi === j) h.image(pas);
      });
    } else pas();
  }
  return {
    monter() {
      aller(0);
    },
    descendre(fin) {
      aller(1, fin);
    },
    arreter() {
      j++;
      place = 1;
      e.style.transform = '';
      e.style.willChange = '';
      delete e.dataset['tiroir'];
    },
  };
}
