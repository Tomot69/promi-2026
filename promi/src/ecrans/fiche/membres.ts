/**
 * LA RANGÉE DES NOYAUX QUI CHANGE (D2, C-334 ; D3, C-335) — on n'ajoute et ne retire une personne que dans Peaufiner, qui couvre la fiche : la rangée
 * garde ce qu'elle montrait jusqu'à ce que Peaufiner soit parti, puis elle change sous les yeux (C-271) : un disque neuf naît en flaques, un disque
 * qui s'en va part en flaques à sa place, ceux qui restent glissent — 360 ms, aller-retour quadratique : la durée et la courbe de ce qui change de
 * taille dans une fiche (le titre déplié, C-244). « Réduire les animations » : posée d'un coup.
 */
import { horloge } from '../../animation/horloge.ts';
import { masqueFlaques } from '../../animation/flaques/passage.ts';

export const DUREE = 360;
export const doux = (u: number): number => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
const FLAQUES = 300;

interface Disque {
  cle: string;
  e: HTMLElement;
  x: number;
  y: number;
}
/** les petits disques d'une rangée, par nom, et leur place dans la rangée */
function disques(noyaux: HTMLElement): Disque[] {
  return [...noyaux.querySelectorAll<HTMLElement>('.aura-track > .kring:not(.kring-moi)')].map((e) => ({
    cle: e.dataset['nuee'] ?? e.querySelector<HTMLElement>('[data-nom]')?.dataset['nom'] ?? e.textContent ?? '',
    e,
    x: e.offsetLeft,
    y: e.offsetTop,
  }));
}

/** rebâtit la rangée (`batir`), puis joue le passage de l'ancienne à la nouvelle */
export function changerRangee(noyaux: HTMLElement, batir: () => void, anime: boolean): void {
  for (const x of noyaux.querySelectorAll('.kr-part')) x.remove();
  const av = disques(noyaux);
  batir();
  if (!anime) return;
  const ap = disques(noyaux);
  const h = horloge();
  for (const d of ap) {
    const o = av.find((q) => q.cle === d.cle);
    if (!o) {
      masqueFlaques(d.e, { mode: 'ouvre', duree: FLAQUES });
      continue;
    }
    const dx = o.x - d.x;
    if (Math.abs(dx) < 0.5) continue;
    const t0 = h.maintenant();
    const f = (): void => {
      const u = Math.min(1, (h.maintenant() - t0) / DUREE);
      d.e.style.transform = u < 1 ? `translateX(${(dx * (1 - doux(u))).toFixed(2)}px)` : '';
      if (u < 1 && d.e.isConnected) h.image(f);
    };
    f();
  }
  for (const o of av) {
    if (ap.some((q) => q.cle === o.cle)) continue;
    // l'ancien disque lui-même (son canevas est déjà peint), à sa place, le temps de partir
    o.e.classList.add('kr-part');
    o.e.style.position = 'absolute';
    o.e.style.margin = '0';
    o.e.style.left = `${String(o.x)}px`;
    o.e.style.top = `${String(o.y)}px`;
    noyaux.appendChild(o.e);
    masqueFlaques(o.e, {
      mode: 'couvre',
      duree: FLAQUES,
      fin: () => {
        o.e.remove();
      },
    });
  }
}
