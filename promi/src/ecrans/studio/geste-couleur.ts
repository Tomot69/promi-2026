/**
 * LE GESTE DE COULEUR AU DOIGT, SUR LA TOILE DU STUDIO (lot 7a, étape 2 ; SPEC-GESTE §6.4 ; défaut 1 de Tom, 16 déc. 2026) — le prototype :
 * lot-V7-STUDIO-COULEUR (Q125, v35, v126 C-010).
 *  · un APPUI MAINTENU de 480 ms sur la Toile (ni un plateau, ni un panneau, ni le X), sans avoir glissé de plus de 12 pt, arme le geste ;
 *  · armé : l'horizontale tourne la TEINTE (la largeur de l'appareil = un tour), la verticale change de PALETTE (48 pt = une palette, la liste est circulaire) — calculées
 *    depuis l'ORIGINE du geste, jamais en cumulant : on revient exactement d'où l'on vient (Q125) ;
 *  · armé, le glissé de monde ne prend plus rien ; au doigt, `touchmove` est annulé (sans quoi, la Toile du Studio portant `touch-action: pan-y`, le
 *    navigateur reprend un geste parti à la verticale — v126, C-010) ;
 *  · le magasin garde la palette et la teinte au lever.
 * L'invite « reste appuyé pour changer de couleur » paraît tant que le geste est armé, 22 pt sous l'invite de glissé — le prototype la pose à cette cote
 * relevée sur l'invite de glissé : celle-ci faite (cachée), la cote tombe au-dessus de l'appareil, l'invite n'est pas vue. Même chose ici.
 */
import type { Facade } from '../../moteur/facade.ts';
import type { Magasin } from '../../etat/magasin.ts';
import { horloge } from '../../animation/horloge.ts';
import { el } from '../commun.ts';
import { largeurEcran } from '../../design/taille.ts';

/** les constantes du prototype (jamais une mesure, §8) */
export const GESTE_COULEUR = {
  /** ms — l'appui long de l'app */
  maintien: 480,
  /** pt par palette */
  pasPalette: 48,
  /** pt — au-delà, avant l'armement, c'est le glissé de monde */
  jeu: 12,
} as const;
const MOT = 'reste appuyé pour changer de couleur';
/** ce qui n'est pas la Toile (le prototype : `surLaToile`) */
const HORS = '.closeb, #stpHaut, #stpBas, #stpPals, #stpTons, #stpLab, #stpVue, #stpDots, #stLock, #stLockBuy';

export interface GesteCouleur {
  arme(): boolean;
}

export function monterGesteCouleur(
  sh: HTMLElement,
  cadre: HTMLElement,
  inv: HTMLElement,
  facade: Facade,
  magasin: Magasin,
  apres: () => void,
): GesteCouleur {
  const mot = el('div', { id: 'stpInvC' });
  mot.textContent = MOT;
  cadre.appendChild(mot);

  let sur = false;
  let arme = false;
  let x0 = 0;
  let y0 = 0;
  let teinte0 = 0;
  let pal0 = 0;
  let cles: string[] = [];
  let minu: number | null = null;
  let img: number | null = null;
  let dernier: { x: number; y: number } | null = null;

  const echelle = (): number => {
    const r = sh.getBoundingClientRect();
    return r.width / Math.max(1, sh.offsetWidth) || 1;
  };
  function invite(on: boolean): void {
    // la cote du prototype : 22 pt sous l'invite de glissé ; celle-ci cachée, au-dessus de l'appareil (hors de la vue)
    const vue = getComputedStyle(inv).display !== 'none';
    mot.style.top = vue ? `${String(inv.offsetTop + 22)}px` : '-40px';
    mot.classList.toggle('on', on);
  }
  function armer(): void {
    if (!sur) return;
    arme = true;
    teinte0 = facade.teinteCourante() || 0;
    cles = Object.keys(facade.palettes());
    pal0 = Math.max(0, cles.indexOf(facade.paletteCourante()));
    invite(true);
  }
  function suivre(x: number, y: number): void {
    dernier = { x, y };
    if (img != null) return;
    // une fois par image (v158, C-175)
    img = horloge().image(() => {
      img = null;
      if (!arme || !dernier) return;
      const k = echelle();
      const dx = (dernier.x - x0) / k;
      const dy = (dernier.y - y0) / k;
      // la course d'un tour de teinte : la largeur de l'appareil (390 pt sur l'iPhone de Tom)
      const h = (((teinte0 + dx * (360 / largeurEcran())) % 360) + 360) % 360;
      let pal = facade.paletteCourante();
      if (cles.length) {
        const n = cles.length;
        // v35 : circulaire — toute palette est à 12 pas au plus, dans un sens ou dans l'autre
        pal = cles[(((pal0 + Math.round(dy / GESTE_COULEUR.pasPalette)) % n) + n) % n] ?? pal;
      }
      facade.choisirPalette(pal, h);
      apres();
    });
  }
  function fin(): void {
    if (minu != null) horloge().annuleMinuteur(minu);
    minu = null;
    if (arme) {
      invite(false);
      magasin.choisirPalette(facade.paletteCourante(), facade.teinteCourante());
    }
    sur = false;
    arme = false;
    dernier = null;
  }

  sh.addEventListener(
    'pointerdown',
    (ev) => {
      const t = ev.target instanceof Element ? ev.target : null;
      if (!t || t.closest(HORS) || sh.classList.contains('stp-verrou')) return;
      sur = true;
      arme = false;
      x0 = ev.clientX;
      y0 = ev.clientY;
      if (minu != null) horloge().annuleMinuteur(minu);
      minu = horloge().minuteur(() => {
        minu = null;
        // il faut être RESTÉ appuyé : un doigt qui a déjà glissé a fait autre chose
        if (sur && !arme) armer();
      }, GESTE_COULEUR.maintien);
    },
    true,
  );
  sh.addEventListener(
    'pointermove',
    (ev) => {
      if (!sur) return;
      if (!arme) {
        const k = echelle();
        if (Math.abs(ev.clientX - x0) / k > GESTE_COULEUR.jeu || Math.abs(ev.clientY - y0) / k > GESTE_COULEUR.jeu) {
          if (minu != null) horloge().annuleMinuteur(minu);
          minu = null;
          sur = false;
        }
        return;
      }
      suivre(ev.clientX, ev.clientY);
    },
    true,
  );
  let tactile = false;
  sh.addEventListener(
    'touchstart',
    () => {
      tactile = true;
    },
    { capture: true, passive: true },
  );
  sh.addEventListener(
    'touchmove',
    (ev) => {
      if (!arme || !ev.touches.length) return;
      if (ev.cancelable) ev.preventDefault();
      const q = ev.touches[0]!;
      suivre(q.clientX, q.clientY);
    },
    { capture: true, passive: false },
  );
  for (const t of ['touchend', 'touchcancel'] as const)
    sh.addEventListener(
      t,
      (ev) => {
        if (ev.touches.length) return;
        fin();
        tactile = false;
      },
      { capture: true, passive: true },
    );
  for (const t of ['pointerup', 'pointercancel'] as const)
    sh.addEventListener(
      t,
      (ev) => {
        // au doigt, c'est `touchend` qui finit le geste (un `pointercancel` arrive quand le navigateur croit à un défilement)
        if (tactile && ev.type === 'pointercancel') return;
        if (tactile && ev.pointerType === 'touch') return;
        fin();
      },
      true,
    );

  return { arme: () => arme };
}
