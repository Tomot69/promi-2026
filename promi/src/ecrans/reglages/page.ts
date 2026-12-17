/**
 * LA PAGE D'UNE RANGÉE DES RÉGLAGES (le prototype : `page()` de lot-V16 — `.screen.s-set.fond.v16-page` : l'encart et son X, un corps qui défile,
 * `.v16-corps`, 40 / 140 dans le `.screen` qui déborde l'appareil de 16, soit 24 / 124 ici). Un seul composant pour toutes ces pages : Soutenir
 * (lot 8), puis les Notifications, la Vie privée, le légal, À propos. Elle monte du bas par-dessus les Réglages (la glissière des écrans) ; son X la
 * redescend et rend les Réglages, d'où l'on vient (C-193).
 */
import './page.css';
import { el, surToucher } from '../commun.ts';
import { encart, glissiere } from '../liste/ecran-liste.ts';
import { relever } from '../../animation/releve.ts';

export interface PageReglages {
  page: HTMLElement;
  corps: HTMLElement;
  ouvrir: () => void;
  fermer: () => void;
  ouvert: () => boolean;
}

export function monterPage(
  dv: HTMLElement,
  o: {
    id: string;
    titre: string;
    classe?: string;
    /** le titre en PromiLate capitales, comme les autres encarts (le prototype : `#privScreen`, `#aboutScreen`, `#legalScreen`, l. 37806 et
     *  40176) — sinon en Gilbert, sans capitales (Soutenir, les Notifications) */
    marque?: boolean;
    avant?: () => void;
    apres?: () => void;
  },
): PageReglages {
  const page = el('div', { id: o.id, class: `ecran-liste v16-page${o.classe ? ' ' + o.classe : ''}`, role: 'dialog' });
  page.hidden = true;
  const { plateau, titre, croix, poserEncart } = encart(o.titre);
  // le titre d'une page des Réglages (le prototype, `.v16-page h2.scr-t`) : Gilbert, gras, sans capitales — donc sans capitale composée
  if (!o.marque) {
    titre.classList.add('v16-titre');
    titre.textContent = o.titre;
    titre.removeAttribute('aria-label');
  }
  const corps = el('div', { class: 'v16-corps' });
  corps.setAttribute('data-glisse', '1');
  page.append(plateau, corps);
  dv.appendChild(page);
  const G = glissiere(page, dv, false, () => {
    corps.scrollTop = 0;
    o.avant?.();
    poserEncart();
  });
  void document.fonts.ready.then(() => {
    if (!page.hidden) poserEncart();
  });
  // R3 : les images de l'ouverture et de la fermeture, relevées sur l'iPhone (comme Partager)
  const fermer = (): void => {
    G.fermer();
    o.apres?.();
    relever(`${o.titre} : fermeture`, 800);
  };
  const ouvrir = (): void => {
    G.ouvrir();
    relever(`${o.titre} : ouverture`, 800);
  };
  surToucher(croix, fermer);
  return { page, corps, ouvrir, fermer, ouvert: G.ouvert };
}
