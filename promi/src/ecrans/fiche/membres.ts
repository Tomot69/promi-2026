/**
 * LA RANGÉE DES NOYAUX QUI CHANGE (D2, C-334 ; D3, C-335) — on n'ajoute et ne retire une personne que dans Peaufiner, qui couvre la fiche : la rangée
 * garde ce qu'elle montrait jusqu'à ce que Peaufiner soit parti, puis elle change sous les yeux (C-271) : un disque neuf naît en flaques, un disque
 * qui s'en va part en flaques à sa place, ceux qui restent glissent — 360 ms, aller-retour quadratique : la durée et la courbe de ce qui change de
 * taille dans une fiche (le titre déplié, C-244). « Réduire les animations » : posée d'un coup.
 */
import { mouvementPlie } from '../../animation/plie.ts';
import { masqueFlaques } from '../../animation/flaques/passage.ts';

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
  for (const d of ap) {
    const o = av.find((q) => q.cle === d.cle);
    if (!o) {
      masqueFlaques(d.e, { mode: 'ouvre', duree: FLAQUES });
      continue;
    }
    const dx = o.x - d.x;
    const dy = o.y - d.y;
    if (Math.hypot(dx, dy) < 0.5) continue;
    mouvementPlie((e) => {
      d.e.style.transform = e < 1 ? `translate(${(dx * (1 - e)).toFixed(2)}px, ${(dy * (1 - e)).toFixed(2)}px)` : '';
    });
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
