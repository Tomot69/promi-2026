/**
 * LE PANNEAU DES PALETTES ET LA JAUGE DE TEINTE DU STUDIO (lot 7a, étape 2 ; défaut 1 de Tom, 16 déc. 2026 : « au studio j'ai pas les couleurs […] au
 * doigt et le menu palette ») — le prototype : `buildStudio` (`.st3-pals`, `.st3-spec`), lot-STUDIO-PLATEAUX (`posePals`, `#stpPals`), lot-NEUF-POINTS-js
 * (« ← Retour »), lot-V89-NB (le noir et blanc), v97 (la jauge à 270), v90 (le panneau centré), v133 (C-057 : Primesautier en tête), v155 (C-168 : la
 * dalle attrapée ne saute pas), v158 (C-175 : la teinte une fois par image).
 *  · le toucher d'un des quatre tons ouvre (ou referme) le panneau, posé par-dessus le plateau du bas : « ← Retour » (il referme), le rond noir et blanc,
 *    les 24 palettes (4 rangées de 6, Primesautier d'abord), le nom de la palette, la jauge de teinte ;
 *  · une palette touchée devient celle du Studio (la Toile de l'accueil la prend, le magasin la garde) ;
 *  · la jauge : la dalle suit le doigt (la teinte posée une fois par image), puis glisse sur son élan (× 0,92 par image) ; le magasin garde la teinte à
 *    la fin du mouvement ;
 *  · le noir et blanc allumé, la même jauge dose le noir et blanc (son dégradé va du ton franc au fond) au lieu de la teinte ;
 *  · sur un monde de Ma Parole ! non acquis, le panneau ouvert est un mur flou (2,4 px), rien ne s'y touche.
 */
import type { Facade } from '../../moteur/facade.ts';
import type { Magasin } from '../../etat/magasin.ts';
import { horloge } from '../../animation/horloge.ts';
import { el, surToucher } from '../commun.ts';
import { TOUR_TEINTE } from '../../metier/pelote-couleurs.ts';

const TXT = {
  retour: '← Retour',
  retourAria: 'Revenir au menu',
  nb: 'Noir et blanc',
} as const;

/** l'élan de la jauge (le prototype, `coast`) : la vitesse perd 8 % par image ; en dessous de 0,0006 par image elle s'arrête */
const ELAN = { garde: 0.92, seuil: 0.0006 } as const;
/** le noir et blanc par défaut (v89, `promi_nb_j` absent) */
const NB_DEFAUT = 0.3;

export interface Panneau {
  el: HTMLElement;
  /** les commandes du panneau, que le glissé de monde ne prend pas (le prototype : `_skip`, `.st3-p,.st3-spec`) */
  horsGlisse(t: Element): boolean;
  /** le panneau suit l'état (la palette, la teinte, le noir et blanc) */
  poser(): void;
  /** ouvert, ou refermé (le toucher d'un ton) */
  basculer(): void;
  /** le panneau est-il ouvert */
  ouvert(): boolean;
}

export function monterPanneau(
  sh: HTMLElement,
  facade: Facade,
  magasin: Magasin,
  nommer: (e: HTMLElement, n: string) => void,
): Panneau {
  const pl = el('div', { id: 'stpPals' });
  const retour = el('button', { type: 'button', class: 'stp-retour', 'aria-label': TXT.retourAria });
  retour.textContent = TXT.retour;
  const nb = el('button', { type: 'button', class: 'stp-nb', 'aria-label': TXT.nb });
  const grille = el('div', { class: 'st3-pals' });
  const pn = el('div', { class: 'st3-pn', id: 'st3pn' });
  const spec = el('div', { class: 'st3-spec', id: 'st3spec' });
  const pouce = el('div', { class: 'st3-thumb', id: 'st3thumb' });
  spec.appendChild(pouce);
  pl.append(retour, nb, grille, pn, spec);

  // les 24 palettes du moteur : Primesautier d'abord (v133, C-057), l'ordre des autres inchangé
  const pals = facade.palettes();
  const cles = Object.keys(pals);
  const i0 = cles.indexOf('primesautier');
  if (i0 > 0) {
    cles.splice(i0, 1);
    cles.unshift('primesautier');
  }
  const POS: ReadonlyArray<readonly [number, number]> = [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ];
  const boutons = cles.map((k) => {
    const b = el('button', { type: 'button', class: 'st3-p', 'data-p': k, 'aria-label': pals[k]?.name ?? k });
    const orbe = el('span', { class: 'st3-orb' });
    (pals[k]?.cols ?? []).slice(0, 4).forEach((c, i) => {
      const q = el('span', { class: 'st3-q' });
      const p = POS[i]!;
      q.style.left = `${String(p[0] * 50)}%`;
      q.style.top = `${String(p[1] * 50)}%`;
      q.style.background = `rgb(${c
        .slice(0, 3)
        .map((v) => String(v | 0))
        .join(',')})`;
      orbe.appendChild(q);
    });
    b.appendChild(orbe);
    grille.appendChild(b);
    surToucher(b, () => {
      choisir(k);
    });
    return b;
  });

  // ── l'état ──
  const etatNB = (): { on: boolean; j: number } => {
    const a = magasin.etat().autres;
    const j = parseFloat(a['promi_nb_j'] ?? '');
    return { on: a['promi_nb'] === '1', j: Number.isFinite(j) ? Math.max(0, Math.min(1, j)) : NB_DEFAUT };
  };
  /** la palette et la teinte que le moteur porte (le geste de couleur les change à chaque image, le magasin au lever) */
  let teinte = facade.teinteCourante();

  function choisir(k: string): void {
    facade.choisirPalette(k, teinte);
    magasin.choisirPalette(k, teinte);
    poser();
  }

  function poser(): void {
    const k = facade.paletteCourante();
    for (const b of boutons) b.classList.toggle('on', b.dataset['p'] === k);
    nommer(pn, pals[k]?.name ?? '');
    const n = etatNB();
    spec.classList.toggle('nb', n.on);
    nb.setAttribute('aria-pressed', String(n.on));
    if (!tient && rf == null) {
      teinte = facade.teinteCourante();
      p = n.on ? n.j : Math.max(0, Math.min(1, teinte / TOUR_TEINTE));
    }
    poserPouce();
  }
  function poserPouce(): void {
    const l = `${String(p * 100)}%`;
    if (pouce.style.left !== l) pouce.style.left = l;
  }

  // ── la jauge ──
  let p = 0;
  let v = 0;
  let ecart = 0;
  let tient = false;
  let rf: number | null = null;
  let img: number | null = null;
  function appliquer(): void {
    poserPouce();
    if (etatNB().on) {
      facade.noirBlanc(true, p);
      return;
    }
    // la teinte suit, une fois par image (v158, C-175 : le doigt donne jusqu'à 120 mouvements par seconde, Safari ne les regroupe pas)
    pouce.style.setProperty('--hc', `hsl(${String(Math.round(p * TOUR_TEINTE))},72%,54%)`);
    if (img != null) return;
    img = horloge().image(() => {
      img = null;
      teinte = p * TOUR_TEINTE;
      facade.teinter(teinte);
    });
  }
  function garder(): void {
    const n = etatNB();
    if (n.on) magasin.choisirNoirBlanc(true, p);
    else magasin.choisirPalette(facade.paletteCourante(), p * TOUR_TEINTE);
  }
  function glisse(): void {
    rf = null;
    if (tient) return;
    p += v;
    v *= ELAN.garde;
    if (p < 0) {
      p = 0;
      v = 0;
    }
    if (p > 1) {
      p = 1;
      v = 0;
    }
    appliquer();
    if (Math.abs(v) > ELAN.seuil) rf = horloge().image(glisse);
    else garder();
  }
  const tX = (cx: number): number => {
    const r = spec.getBoundingClientRect();
    return Math.max(0, Math.min(1, (cx - r.left) / Math.max(1, r.width)));
  };
  spec.addEventListener('pointerdown', (ev) => {
    if (sh.classList.contains('stp-verrou')) return;
    tient = true;
    if (rf != null) horloge().annuleImage(rf);
    rf = null;
    try {
      spec.setPointerCapture(ev.pointerId);
    } catch {
      /* rien */
    }
    const t0 = tX(ev.clientX);
    // v155 (C-168) : la dalle attrapée dans sa zone (56 × 56) ne saute pas sous le doigt — on garde l'écart
    ecart = ev.target instanceof Node && pouce.contains(ev.target) ? t0 - p : 0;
    p = Math.max(0, Math.min(1, t0 - ecart));
    v = 0;
    appliquer();
  });
  spec.addEventListener('pointermove', (ev) => {
    if (!tient) return;
    const t = Math.max(0, Math.min(1, tX(ev.clientX) - ecart));
    // le noir et blanc ne glisse pas sur son élan (le prototype, lot-V89-NB : il suit le doigt, et c'est tout)
    v = etatNB().on ? 0 : v * 0.5 + (t - p) * 0.5;
    p = t;
    appliquer();
  });
  const lacher = (): void => {
    if (!tient) return;
    tient = false;
    if (Math.abs(v) > ELAN.seuil) rf = horloge().image(glisse);
    else garder();
  };
  spec.addEventListener('pointerup', lacher);
  spec.addEventListener('pointercancel', lacher);

  // ── « ← Retour » et le noir et blanc ──
  surToucher(retour, () => {
    sh.classList.remove('stp-pals');
  });
  surToucher(nb, () => {
    const n = etatNB();
    const on = !n.on;
    facade.noirBlanc(on, n.j);
    magasin.choisirNoirBlanc(on, n.j);
    poser();
  });

  return {
    el: pl,
    horsGlisse: (t) => !!t.closest('.st3-p, .st3-spec'),
    poser,
    basculer() {
      sh.classList.toggle('stp-pals');
      if (sh.classList.contains('stp-pals')) poser();
    },
    ouvert: () => sh.classList.contains('stp-pals'),
  };
}
