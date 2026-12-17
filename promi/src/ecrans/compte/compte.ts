/**
 * « GARDER TA TOILE » — LE PANNEAU DU COMPTE (le prototype : `compte(hote, apres, o)` de lot-ONB-V20, v148 C-141 §10.1). UN SEUL CODE pour ses
 * deux chemins (Tom, 17 déc. 2026 : « relie-le sans le redessiner, et sans deuxième chemin vers la même chose ») :
 *  · la fin de l'onboarding (son hôte : `#onbV`) ;
 *  · la porte `compte` — la rangée « Garder ta Toile » des Réglages, le « oui » du bandeau de l'accueil (le prototype : `_onbCompte()`, son hôte
 *    `#accRappelCompte`, posé par-dessus l'appareil, un voile à 0,5 dessous).
 * Le panneau naît en flaques à sa place (l'image de la Toile le couvre, puis s'ouvre) ; un choix (Apple, Google, « Plus tard ») est noté et il repart
 * en flaques (la Toile le recouvre, 500 ms).
 */
import './compte.css';
import { passageFlaques, masqueFlaques } from '../../animation/flaques/passage.ts';
import { horloge } from '../../animation/horloge.ts';
import { REF_L, REF_H } from '../../design/taille.ts';
import type { Magasin } from '../../etat/magasin.ts';
import type { Facade } from '../../moteur/facade.ts';
import type { Navigation } from '../../navigation/navigation.ts';
import { el, surToucher } from '../commun.ts';
import { TEXTES_ONBOARDING as T } from '../../textes/onboarding.ts';

/** le logo d'Apple du bouton « Continuer avec Apple » (le prototype, `compte`) */
const POMME =
  'M16.36 12.9c-.02-2.2 1.8-3.26 1.88-3.31-1.02-1.5-2.62-1.7-3.19-1.72-1.36-.14-2.65.8-3.34.8-.68 0-1.75-.78-2.88-.76-1.48.02-2.85.86-3.61 2.19-1.54 2.67-.4 6.62 1.1 8.79.73 1.06 1.6 2.25 2.74 2.21 1.1-.04 1.52-.71 2.85-.71 1.33 0 1.7.71 2.87.69 1.18-.02 1.93-1.08 2.66-2.14.84-1.23 1.18-2.42 1.2-2.48-.03-.01-2.3-.88-2.32-3.49zM14.2 6.4c.6-.73 1.01-1.75.9-2.76-.87.03-1.92.58-2.54 1.31-.56.64-1.05 1.67-.92 2.66.97.07 1.96-.49 2.56-1.21z';

function reduit(): boolean {
  try {
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/** l'échelle rendue de l'appareil (C-207 : `getBoundingClientRect` contre `offsetWidth`, jamais `clientWidth`) */
export function echelleAppareil(dv: HTMLElement): number {
  return dv.getBoundingClientRect().width / (dv.offsetWidth || 1) || 1;
}

/** l'image de la Toile telle qu'elle est (le canevas du moteur, aux cotes de l'appareil) : la couverture d'un passage en flaques (v148, C-141) */
export function imageToile(dv: HTMLElement, facade: Facade): HTMLCanvasElement | null {
  const cv = facade.toileCanevas();
  if (!cv) return null;
  const W = dv.offsetWidth || REF_L;
  const Hd = dv.offsetHeight || REF_H;
  const s = echelleAppareil(dv);
  const dens = Math.max(2, Math.min(3, (window.devicePixelRatio || 1) * s));
  const im = document.createElement('canvas');
  im.width = Math.round(W * dens);
  im.height = Math.round(Hd * dens);
  const D = dv.getBoundingClientRect();
  const R = cv.getBoundingClientRect();
  im.getContext('2d')!.drawImage(
    cv,
    ((R.left - D.left) / s) * dens,
    ((R.top - D.top) / s) * dens,
    (R.width / s) * dens,
    (R.height / s) * dens,
  );
  return im;
}

/** la boîte d'un élément en pt de l'appareil, agrandie de `m` */
export function rectDe(dv: HTMLElement, e: HTMLElement, m: number): [number, number, number, number] {
  const s = echelleAppareil(dv);
  const D = dv.getBoundingClientRect();
  const r = e.getBoundingClientRect();
  return [(r.left - D.left) / s - m, (r.top - D.top) / s - m, r.width / s + 2 * m, r.height / s + 2 * m];
}

/** le choix fait dans le panneau : un compte demandé, « Plus tard » (null), ou — dans « Avant d'acheter » — renoncer (`renonce`) */
export type ChoixCompte = 'apple' | 'google' | null | 'renonce';

/**
 * Le panneau, posé dans `hote` ; `apres` vient une fois le panneau reparti (le choix déjà noté).
 * Ses textes sont ceux de « Garder ta Toile », ou ceux d'une variante du prototype (`textes`) : « Avant d'acheter » (v159, C-170 — `achat` : sous
 * « Acheter sans compte », un « Plus tard » qui RENONCE, et un toucher hors du panneau renonce aussi, C-190 ; rien n'est noté quand on renonce),
 * « Garder ton achat » (v157).
 */
export function panneauCompte(o: {
  dv: HTMLElement;
  facade: Facade;
  magasin: Magasin;
  hote: HTMLElement;
  apres: (k: ChoixCompte) => void;
  textes?: { lab: string; tx: string; tard: string };
  achat?: boolean;
}): void {
  const { dv, facade, magasin, hote } = o;
  const mk = (tag: string, cls: string, txt?: string): HTMLElement => {
    const e = document.createElement(tag);
    e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  };
  const p = mk('div', 'onbv-compte');
  p.dataset['onb'] = 'compte';
  const pil = (k: 'apple' | 'google', txt: string, pleine: boolean): HTMLElement => {
    const b = mk('div', pleine ? 'pil pleine' : 'pil');
    b.dataset['k'] = k;
    b.setAttribute('role', 'button');
    if (k === 'apple') {
      const ns = 'http://www.w3.org/2000/svg';
      const sv = document.createElementNS(ns, 'svg');
      sv.setAttribute('viewBox', '0 0 24 24');
      sv.setAttribute('fill', 'currentColor');
      sv.setAttribute('aria-hidden', 'true');
      const pa = document.createElementNS(ns, 'path');
      pa.setAttribute('d', POMME);
      sv.append(pa);
      b.append(sv);
    }
    b.append(txt);
    return b;
  };
  const tard = mk('div', 'tard', o.textes?.tard ?? T.tard);
  tard.dataset['onb'] = 'plus-tard';
  tard.setAttribute('role', 'button');
  // v163b (C-190) : « Avant d'acheter » a sa sortie qui n'achète pas (le même dessin, sous « Acheter sans compte »)
  const non = o.achat ? mk('div', 'tard tard-non', T.tard) : null;
  if (non) {
    non.dataset['onb'] = 'renonce';
    non.setAttribute('role', 'button');
  }
  const legal = mk('div', 'legal');
  legal.append(T.legalAvant, mk('u', '', T.conditions), T.legalEt, mk('u', '', T.politique), T.legalFin);
  p.append(
    mk('div', 'lab', o.textes?.lab ?? T.compteLab),
    mk('div', 'tx', o.textes?.tx ?? T.compteTx),
    pil('apple', T.apple, true),
    pil('google', T.google, false),
    tard,
    ...(non ? [non] : []),
    legal,
  );
  hote.append(p);
  const im = imageToile(dv, facade);
  if (im && !reduit())
    passageFlaques(hote, { mode: 'ouvre', devant: true, z: 30, rect: rectDe(dv, p, 4), image: im, duree: 800 });
  let clos = false;
  const ne = horloge().maintenant();
  const ferme = (k: ChoixCompte): void => {
    if (clos) return;
    clos = true;
    if (k !== 'renonce') magasin.noterCompte(k);
    const imP = imageToile(dv, facade);
    if (imP && !reduit())
      passageFlaques(hote, {
        mode: 'couvre',
        devant: true,
        z: 30,
        rect: rectDe(dv, p, 4),
        image: imP,
        duree: 500,
        fin: (c) => {
          p.remove();
          c.canevas.remove();
          o.apres(k);
        },
      });
    else {
      p.remove();
      o.apres(k);
    }
  };
  surToucher(tard, () => {
    ferme(null);
  });
  if (non)
    surToucher(non, () => {
      ferme('renonce');
    });
  // C-190 : un toucher hors de l'encart d'achat le ferme sans acheter (après 400 ms : le toucher qui l'a ouvert ne compte pas)
  if (o.achat)
    surToucher(hote, (ev) => {
      if (horloge().maintenant() - ne < 400 || p.contains(ev.target as Node)) return;
      ferme('renonce');
    });
  for (const b of p.querySelectorAll<HTMLElement>('.pil'))
    surToucher(b, () => {
      ferme(b.dataset['k'] === 'google' ? 'google' : 'apple');
    });
}

/**
 * LA PORTE `compte` (le prototype : `_onbCompte()` sans hôte) : l'hôte `#accRappelCompte` par-dessus l'appareil, son voile à 0,5 ; le panneau dedans.
 * ÉCART NOMMÉ : le voile paraît et part EN FLAQUES, comme la feuille de confirmation (C-130, C-271 : jamais d'un coup, jamais un fondu) ; le prototype
 * le posait d'un coup.
 */
/** « Avant d'acheter » (le prototype, l. 3205 ; v159, C-170, C-190) : le panneau du compte, dans sa variante d'achat */
export const TEXTES_AVANT_ACHAT = {
  lab: 'Avant d’acheter',
  tx: 'Sans compte, ton achat reste sur ce téléphone : si tu en changes ou supprimes l’app, il est perdu.',
  tard: 'Acheter sans compte',
} as const;

export interface PorteCompte {
  /** « Avant d'acheter », par-dessus l'écran courant ; `apres` reçoit le choix (`renonce` : rien n'est acheté) */
  avantAcheter(apres: (k: ChoixCompte) => void): void;
}

export function monterCompte(dv: HTMLElement, facade: Facade, magasin: Magasin, nav: Navigation): PorteCompte {
  let ouvert = false;
  const ouvrir = (achat?: (k: ChoixCompte) => void): void => {
    if (ouvert) return;
    ouvert = true;
    const h = el('div', { id: 'accRappelCompte' });
    dv.appendChild(h);
    if (!reduit()) masqueFlaques(h, { mode: 'ouvre', duree: 300 });
    panneauCompte({
      dv,
      facade,
      magasin,
      hote: h,
      ...(achat ? { textes: TEXTES_AVANT_ACHAT, achat: true } : {}),
      apres: (k) => {
        const fin = (): void => {
          h.remove();
          ouvert = false;
          achat?.(k);
        };
        if (reduit()) fin();
        else {
          h.style.pointerEvents = 'none';
          masqueFlaques(h, { mode: 'couvre', duree: 300, fin });
        }
      },
    });
  };
  nav.poser('compte', () => {
    ouvrir();
  });
  return {
    avantAcheter: (apres) => {
      ouvrir(apres);
    },
  };
}
