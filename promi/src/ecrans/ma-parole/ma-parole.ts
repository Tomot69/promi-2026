/**
 * LOT 8, ÉTAPE 3 — L'ÉCRAN « MA PAROLE ! » (le prototype : lot-CERCLE-TOILE, `bati()` l. 34137, ses règles l. 33484–33660 et les lots qui les
 * recouvrent ; relevé au rendu, deux thèmes : planche-lot8-reglages/mp-proto-*.json). Dans l'ordre du prototype : l'encart et son X ; la Toile de
 * vente (22 / 116, 346 × 188, rayon 28, son canevas de 346 × 206) ; « Ma Parole ! » (« Parole » au lilas, le « ! » à l'encre) ; « Retourne ta
 * Toile » ; les trois arguments ; le prix ; « Essayer 14 jours › » ; « Bon, allez d'accord — 39 € / an » ; la ligne légale. Sans la Toile
 * (`mp-sans`), tout remonte aux cotes du prototype (`pc-sans`).
 * Ce que l'écran affiche du prix vient d'UN fichier (src/metier/ma-parole.ts) : aucun nombre ici.
 *
 * ⚑ ÉCART NOMMÉ (repris.json, « _ecarts-comportement » → « achat-ma-parole ») : EN V1 L'ACHAT NE DÉBLOQUE RIEN — les achats sont le lot 7b, C-090
 * (le prix et le modèle) n'est pas tranché. Le toucher sur l'un des deux boutons fait ce que le prototype fait AVANT le paiement : le bouton
 * s'enfonce (le principal, 4 pt), puis « Avant d'acheter » (le panneau du compte, sa variante d'achat, C-170, C-190) paraît en flaques par-dessus
 * l'écran ; « Plus tard » ou un toucher dehors y renonce, « Acheter sans compte » et les comptes le referment — et rien n'est acheté, aucun état de
 * membre n'existe : l'écran reste ouvert, tel qu'il était. Le lot 7b n'aura qu'à brancher `acheter()`.
 */
import './ma-parole.css';
import type { Navigation } from '../../navigation/navigation.ts';
import { relever } from '../../animation/releve.ts';
import type { PorteCompte } from '../compte/compte.ts';
import { PRIX_AFFICHE as PRIX } from '../../metier/ma-parole.ts';
import { el, surToucher } from '../commun.ts';
import { encart, glissiere } from '../liste/ecran-liste.ts';

const TXT = {
  titre: 'Ma Parole\u00a0!',
  h1: 'Ma ',
  h2: 'Parole',
  h3: ' !',
  sub: 'Retourne ta Toile',
  args: [
    ['L’autre moitié de ta Toile', 'ce que tes proches tiennent envers toi'],
    ['Chaque parole se peaufine', 'récurrence, rappel, importance, mémoire'],
    ['Ta Toile change de matière', 'Douze mondes de plus, les couleurs du dessin'],
  ],
  go: '›',
  legal: 'Sans engagement · résiliable à tout moment',
} as const;

export interface MaParole {
  ouvrir(): void;
  fermer(): void;
  ouvert(): boolean;
}

export function monterMaParole(
  dv: HTMLElement,
  nav: Navigation,
  compte: PorteCompte,
  o: { toileVente?: { sur(cv: HTMLCanvasElement, hote: HTMLElement): boolean; arreter(): void } },
): MaParole {
  const page = el('div', { id: 'maParoleScreen', class: 'ecran-liste ecran-maparole', role: 'dialog' });
  page.hidden = true;
  const { plateau, croix, poserEncart } = encart(TXT.titre);
  const toile = el('div', { class: 'mp-toile', 'aria-hidden': 'true' });
  const cv = el('canvas');
  toile.appendChild(cv);

  const h = el('div', { class: 'mp-h', role: 'heading', 'aria-level': '1' });
  for (const [c, t] of [
    ['mp-h1', TXT.h1],
    ['mp-h2', TXT.h2],
    ['mp-h3', TXT.h3],
  ] as const) {
    const s = el('span', { class: c });
    s.textContent = t;
    h.appendChild(s);
  }
  const sub = el('div', { class: 'mp-sub' });
  sub.textContent = TXT.sub;
  const args = TXT.args.map(([b, i], k) => {
    const d = el('div', { class: `mp-arg mp-a${String(k + 1)}` });
    const bb = el('b');
    bb.textContent = b;
    const ii = el('i');
    ii.textContent = i;
    d.append(bb, ii);
    return d;
  });
  const prix = el('div', { class: 'mp-prix' });
  const pb = el('b');
  pb.textContent = PRIX.prix;
  const an = el('span', { class: 'mp-an' });
  an.textContent = PRIX.an;
  pb.appendChild(an);
  const pi = el('i');
  pi.textContent = PRIX.parMois;
  prix.append(pb, pi);
  const essai = el('button', { type: 'button', class: 'mp-essai', id: 'mpEssai' });
  const lb = el('span', { class: 'mp-lb' });
  lb.textContent = PRIX.essai;
  const go = el('span', { class: 'mp-go', 'aria-hidden': 'true' });
  go.textContent = TXT.go;
  essai.append(lb, go);
  const option = el('button', { type: 'button', class: 'mp-option', id: 'mpOption' });
  const ol = el('span');
  ol.textContent = PRIX.option;
  option.appendChild(ol);
  const legal = el('div', { class: 'mp-legal' });
  legal.textContent = TXT.legal;

  // C-398 (chef de chantier, 19 déc. 2026) : LA PAGE DÉFILE LÀ OÙ ELLE NE TIENT PAS — sous le plateau, à la manière de l'Index et des Réglages
  // (`overflow: hidden auto`, ni barre, le rebond natif, arrêt net au bord). Là où elle tient, rien ne défile : la page reste posée, au pixel.
  // `mp-fin` porte la hauteur de la zone sûre du bas sous la mention légale : défilée jusqu'au bout, elle passe au-dessus du trait d'accueil.
  const defile = el('div', { class: 'mp-defile', 'data-glisse': '' });
  const fin = el('div', { class: 'mp-fin', 'aria-hidden': 'true' });
  defile.append(toile, h, sub, ...args, prix, essai, option, legal, fin);
  page.append(plateau, defile);
  dv.appendChild(page);

  /**
   * C-398 (chef de chantier, 19 déc. 2026 ; ARCHITECTURE.md g undecies) : LA PAGE ÉLASTIQUE. `--mp-r` est ce qui manque de place : le bas de la page
   * aux cotes du prototype, moins la hauteur visible — borné entre 0 (la composition du prototype, au pixel) et 39 pt (le plancher, chef de
   * chantier, 19 déc. : la page tient sur les 393 × 852 et garde 4 pt de réserve sur le 16e). Les quatre plus grands intervalles entre les blocs
   * le partagent au prorata (ma-parole.css), sauf « Essayer » → « Bon, allez d'accord », qui ne descend jamais sous 13 pt (l'air entre deux
   * arguments, 12,9, reste le plus petit intervalle de la page) : au-delà, sa part revient aux trois autres, toujours au prorata. L'ancrage ne
   * bouge jamais ; le défilement reste là où même le plancher ne tient pas. La page sans Toile (`mp-sans`) tient partout : elle ne change pas.
   */
  const elastique = (): void => {
    for (const v of ['--mp-r', '--mp-c1', '--mp-c2', '--mp-c3']) page.style.setProperty(v, '0px');
    if (page.classList.contains('mp-sans')) return;
    const r = Math.max(0, Math.min(39, fin.offsetTop + fin.offsetHeight - defile.clientHeight));
    const d3 = Math.min(r * 0.16085, 18 - 13);
    const k = (r - d3) / 0.83915;
    const c1 = k * 0.30383;
    const c2 = c1 + k * 0.28506;
    const c3 = c2 + d3;
    page.style.setProperty('--mp-c1', `${c1.toFixed(2)}px`);
    page.style.setProperty('--mp-c2', `${c2.toFixed(2)}px`);
    page.style.setProperty('--mp-c3', `${c3.toFixed(2)}px`);
    page.style.setProperty('--mp-r', `${r.toFixed(2)}px`);
  };
  window.addEventListener('resize', () => {
    if (!page.hidden) elastique();
  });
  const G = glissiere(page, dv, false, () => {
    const avec = !!o.toileVente?.sur(cv, toile);
    page.classList.toggle('mp-sans', !avec);
    elastique();
    poserEncart();
    // le bouton principal se pose (le prototype : `pc-pose`, 520 ms)
    essai.classList.remove('mp-pose');
    essai.getBoundingClientRect(); // une mise en page entre les deux : l'animation repart
    essai.classList.add('mp-pose');
  });
  void document.fonts.ready.then(() => {
    if (!page.hidden) poserEncart();
  });

  // ÉCART NOMMÉ « achat-ma-parole » : « Avant d'acheter », puis rien n'est acheté (le lot 7b branchera ici)
  let enCours = false;
  const acheter = (): void => {
    if (enCours) return;
    enCours = true;
    compte.avantAcheter(() => {
      enCours = false;
    });
  };
  surToucher(essai, acheter);
  surToucher(option, acheter);

  const fermer = (): void => {
    G.fermer();
    o.toileVente?.arreter();
    relever('Ma Parole ! : fermeture', 800);
  };
  // R3 : les images de l'ouverture et de la fermeture, relevées sur l'iPhone (comme Partager)
  const ouvrir = (): void => {
    defile.scrollTop = 0;
    G.ouvrir();
    relever('Ma Parole ! : ouverture', 800);
  };
  surToucher(croix, fermer);
  nav.poser('offre', ouvrir);
  return { ouvrir, fermer, ouvert: G.ouvert };
}
