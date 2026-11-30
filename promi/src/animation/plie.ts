/**
 * CE QUI SE PLIE ET SE DÉPLIE (C-348, Tom, 30 nov. 2026 : « la même partout même language pour même elements ») — une seule durée, une seule courbe, un
 * seul code : le titre déplié (C-244), la NOTE qui grandit, les rangées de Peaufiner (À QUI, AVANT, LE TRAIT…) et MEMBRES, les disques d'une fiche.
 * 360 ms, aller-retour quadratique, à l'horloge unique ; interrompu, le mouvement repart de ce qu'on voit. « Réduire les animations » : posé d'un coup.
 */
import { horloge } from './horloge.ts';

export const PLIE = { duree: 360 } as const;
export const doux = (u: number): number => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
export const reduit = (): boolean => {
  try {
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
};

/** l'avancée `e` (0 → 1, adoucie) à chaque image, puis `fin` ; rend ce qui l'arrête */
export function mouvementPlie(image: (e: number) => void, fin?: () => void): () => void {
  let mort = false;
  if (reduit()) {
    image(1);
    fin?.();
    return () => undefined;
  }
  const h = horloge();
  const t0 = h.maintenant();
  const pas = (): void => {
    if (mort) return;
    const u = Math.min(1, (h.maintenant() - t0) / PLIE.duree);
    image(doux(u));
    if (u < 1) h.image(pas);
    else fin?.();
  };
  pas();
  return () => {
    mort = true;
  };
}

const EN_COURS = new WeakMap<HTMLElement, () => void>();

interface Vue {
  /** l'encre : sa place, sa largeur */
  x: number;
  y: number;
  w: number;
  /** du coin de la boîte à l'encre (l'origine de la transformation) */
  ox: number;
  oy: number;
}
/** les parties d'une rangée qui changent de place en se pliant (son libellé, sa valeur), vues dans la rangée (pt) */
function vues(r: HTMLElement, parties: readonly HTMLElement[]): Vue[] {
  const R = r.getBoundingClientRect();
  const k = R.width / (r.offsetWidth || 1) || 1;
  return parties.map((p) => {
    const g = document.createRange();
    g.selectNodeContents(p);
    const b = g.getBoundingClientRect();
    const B = p.getBoundingClientRect();
    return {
      x: (b.left - R.left) / k,
      y: (b.top - R.top) / k,
      w: b.width / k,
      ox: (b.left - B.left) / k,
      oy: (b.top - B.top) / k,
    };
  });
}

/**
 * UNE RANGÉE va de ce qu'on voit à un autre état : `poser(true)` la déplie (son contenu est dans la rangée), `poser(false)` la replie (son contenu
 * retiré) — sa hauteur va de l'une à l'autre, découpée à son bord, son libellé et sa valeur glissent à leur place ; ce qui suit glisse avec elle
 * (en flux, ou replacé par `suite` à chaque image). Repliée, son contenu reste dedans jusqu'à la fin du mouvement.
 */
export function plier(
  r: HTMLElement,
  ouvre: boolean,
  poser: (ouverte: boolean) => void,
  o: { parties?: readonly HTMLElement[]; suite?: () => void; fin?: () => void; de?: { h: number; vues: Vue[] } } = {},
): void {
  EN_COURS.get(r)?.();
  EN_COURS.delete(r);
  const P = o.parties ?? [];
  const nu = (): void => {
    r.style.height = '';
    r.style.overflow = '';
    for (const p of P) {
      p.style.transform = '';
      p.style.transformOrigin = '';
    }
  };
  // ce qu'on voit
  const h0 = o.de?.h ?? r.offsetHeight;
  const v0 = o.de?.vues ?? vues(r, P);
  // ce qu'on verra
  nu();
  poser(ouvre);
  const h1 = r.offsetHeight;
  const v1 = vues(r, P);
  if (!ouvre) poser(true);
  const vb = ouvre ? v1 : vues(r, P);
  r.style.overflow = 'hidden';
  const arreter = mouvementPlie(
    (e) => {
      r.style.height = `${(h0 + (h1 - h0) * e).toFixed(2)}px`;
      P.forEach((p, i) => {
        const [a, b, c] = [v0[i]!, v1[i]!, vb[i]!];
        // de la place vue (a) à la place finale (b), dite depuis la place posée (c)
        const x = a.x + (b.x - a.x) * e - c.x;
        const y = a.y + (b.y - a.y) * e - c.y;
        const s = c.w ? (a.w + (b.w - a.w) * e) / c.w : 1;
        p.style.transformOrigin = `${c.ox.toFixed(2)}px ${c.oy.toFixed(2)}px`;
        p.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${s.toFixed(4)})`;
      });
      o.suite?.();
    },
    () => {
      EN_COURS.delete(r);
      nu();
      if (!ouvre) poser(false);
      o.suite?.();
      o.fin?.();
    },
  );
  // (« Réduire les animations » : déjà fini)
  if (r.style.overflow) EN_COURS.set(r, arreter);
}

/** ce qu'on voit d'une rangée, avant de la rebâtir (Peaufiner se rebâtit à chaque choix) : le mouvement de la neuve en repart */
export function vueDe(r: HTMLElement, parties: readonly HTMLElement[]): { h: number; vues: Vue[] } {
  return { h: r.offsetHeight, vues: vues(r, parties) };
}
/** la rangée est en train de se plier ou de se déplier */
export const enMouvement = (r: HTMLElement): boolean => EN_COURS.has(r);
