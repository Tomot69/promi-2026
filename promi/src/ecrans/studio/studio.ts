/**
 * LE STUDIO (lot 7a, étape 1 ; SPEC-ECRANS §12 ; le prototype : `buildStudio`, lot-STUDIO-PLATEAUX, lot-V10-STUDIO, lot-STUDIO-ENTREE-V21,
 * lot-V163B-STUDIO-LIBRE) — la Toile du monde en plein écran, VIVANTE (l'aperçu du moteur : une dalle arrive, repart, en boucle), et deux plateaux :
 *  · en haut, « Le Studio » et son X ;
 *  · au centre, sur la Toile nue, le nom du monde (Gilbert 46), puis « en » et le nom de la palette ;
 *  · en bas, le panneau : les quatre tons de la palette, « clair » / « sombre » et ses deux disques, « avec texte » / « sans texte » et les siens,
 *    et « ‹ glisse pour changer de monde › » — l'invite meurt au premier toucher dans le Studio ; les barrettes des vingt mondes prennent sa ligne.
 * UN GLISSÉ HORIZONTAL N'IMPORTE OÙ (le X excepté, comme dans le prototype : son `_skip` ne vise que les commandes de l'ancien rail) change de
 * monde : dès 34 pt d'horizontale franche pendant le geste, ou 30 pt au lever. Un monde de Ma Parole ! non acquis se montre flou, ses tons flous,
 * « Adopte ce design pour 4 € / 6 € » posé dessus (son action : lot 7b) ; la Toile de l'accueil ne le prend pas.
 * L'APERÇU NE DESSINE QUE QUAND ON LE VOIT : arrêté à la fermeture, quand l'onglet se cache, ou quand une autre couche le couvre (lu au doigt, une
 * image sur vingt) ; il repart au retour.
 * Le panneau des 24 palettes et la jauge de teinte (au toucher d'un ton, `palettes.ts`), le geste de couleur (l'appui maintenu sur la Toile,
 * `geste-couleur.ts`) : le défaut 1 de Tom (16 déc. 2026). Pas encore (étape 3) : le confort de Ramage, la mémoire bornée des aperçus.
 */
import { estClair } from '../../etat/mode.ts';
import './studio.css';
import type { Facade } from '../../moteur/facade.ts';
import { MONDES_ORDRE } from '../../moteur/facade.ts';
import type { Magasin } from '../../etat/magasin.ts';
import type { Navigation } from '../../navigation/navigation.ts';
import { prixDesign } from '../../metier/achats.ts';
import { horloge } from '../../animation/horloge.ts';
import { chargerTrace } from '../../animation/trace/trace.ts';
import { noterMouvement, noterPremierePlume } from '../../animation/releve.ts';
import { el, surToucher } from '../commun.ts';
import { ajusterAuX, glissiere } from '../liste/ecran-liste.ts';
import { hauteurEcran, largeurContenu, largeurEcran } from '../../design/taille.ts';
import { monterPanneau } from './palettes.ts';
import { monterGesteCouleur } from './geste-couleur.ts';

const TXT = {
  titre: 'Le Studio',
  fermer: 'Fermer',
  fermerGlyphe: 'X',
  en: 'en',
  premium: ' ✦',
  clair: 'clair',
  sombre: 'sombre',
  avecTexte: 'avec texte',
  sansTexte: 'sans texte',
  invite: 'glisse pour changer de monde',
  palettes: 'Les palettes',
  adopte: (prix: number) => 'Adopte ce design pour ' + String(prix) + '\u00a0€',
  fleche: '›',
  flecheG: '‹',
  ecranSombre: 'Écran sombre',
  ecranClair: 'Écran clair',
  avecTexteAria: 'Avec texte sur les dalles',
  sansTexteAria: 'Sans texte sur les dalles',
} as const;

/** les noms des vingt mondes (le `WL` du prototype) */
export const NOMS_MONDES: Readonly<Record<string, string>> = {
  pixel: 'Buvard',
  braille: 'Braille',
  sillons: 'Houle',
  gravure: 'Taille-douce',
  mosaique: 'Tesselle',
  encre: 'Pochade',
  terrazzo: 'Éclisse',
  touffe: 'Touffe',
  esquille: 'Esquille',
  halin: 'Halin',
  brouillamini: 'Brouillamini',
  chamade: 'Chamade',
  volubilis: 'Volubilis',
  guingois: 'Guingois',
  chantourne: 'Chantourné',
  mascaret: 'Mascaret',
  ramage: 'Ramage',
  bobinette: 'Bobinette',
  ritournelle: 'Ritournelle',
  madrure: 'Madrure',
};

/** le glissé de monde (le prototype, `buildStudio`) : pendant le geste, 34 pt d'horizontale franche (1,3 × la verticale) ; au lever, 30 pt */
export const GLISSE = { pendant: 34, franc: 1.3, lever: 30 } as const;
/** une image sur vingt, l'aperçu regarde s'il est couvert ; couvert, il réessaie toutes les 500 ms */
const COUVERT_TOUS = 20;
const COUVERT_REESSAI = 500;

export interface Studio {
  ouvrir(): void;
  fermer(): void;
  ouvert(): boolean;
  /** pour les juges : le monde affiché, s'il est verrouillé, et l'aperçu (vit-il, combien d'images il a dessinées) */
  etat(): { monde: string; verrou: boolean; vit: boolean; images: number };
  /** pour les juges : passer au monde suivant (+1) ou précédent (−1), comme un glissé */
  glisser(sens: 1 | -1): void;
  /** pour les juges (C-378) : les noms des mondes déjà préparés, sur combien, et si l'un se prépare encore */
  nomsPrepares(): { faits: number; total: number; enCours: boolean };
}

export function monterStudio(
  facade: Facade,
  magasin: Magasin,
  nav: Navigation,
  repos: () => boolean = () => false,
): Studio {
  const dv = facade.appareil();
  const ordre = Object.keys(MONDES_ORDRE);
  const sh = el('div', { id: 'studioScreen', class: 'ecran-liste ecran-studio', role: 'dialog' });
  sh.hidden = true;
  const cadre = el('div', { id: 'stpCadre' });
  const cv = el('canvas', { id: 'stBg', class: 'st-bg' });

  // le plateau du haut : « Le Studio » et le X
  const haut = el('div', { id: 'stpHaut', class: 'enh' });
  const titre = el('div', { class: 'stp-t scr-ti enh-t' });
  titre.textContent = TXT.titre;
  const croix = el('div', { class: 'closeb', role: 'button', 'aria-label': TXT.fermer, 'data-close': '' });
  const croixG = el('span', { class: 'cb-mot' });
  croixG.textContent = TXT.fermerGlyphe;
  croix.appendChild(croixG);
  haut.append(titre, croix);

  // le nom du monde, sur la Toile
  const nom = el('div', { id: 'stpNom' });
  const nomM = el('span', { class: 'stp-m' });
  const nomEn = el('span', { class: 'stp-en' });
  nomEn.textContent = TXT.en;
  const nomP = el('span', { class: 'stp-p' });
  nom.append(nomM, nomEn, nomP);

  // le plateau du bas et ses rangées
  const bas = el('div', { id: 'stpBas' });
  const tons = el('div', { id: 'stpTons' });
  const tonsD: HTMLElement[] = [];
  for (let i = 0; i < 4; i++) {
    // le toucher d'un ton ouvre (ou referme) le panneau des palettes (le prototype, `poseTons` : `stp-pals`) — lu sur l'écran (plus bas) : sur un monde
    // de Ma Parole ! non acquis, le ton est un mur flou, sans geste à lui
    const t = el('div', { class: 'stp-ton', role: 'button', 'aria-label': TXT.palettes });
    tonsD.push(t);
    tons.appendChild(t);
  }
  const lab = el('div', { id: 'stpLab' });
  const labTheme = el('div', { class: 'stp-l' });
  const labTexte = el('div', { class: 'stp-l' });
  lab.append(labTheme, el('div', { class: 'stp-lsep' }), labTexte);
  const vue = el('div', { id: 'stpVue' });
  const disque = (cls: string, aria: string, barres: boolean): HTMLElement => {
    const d = el('div', { class: `stp-d ${cls}`, role: 'button', 'aria-label': aria });
    if (barres) for (const g of ['stp-g1', 'stp-g2', 'stp-g3']) d.appendChild(el('div', { class: `stp-bar ${g}` }));
    return d;
  };
  const dSombre = disque('stp-sombre', TXT.ecranSombre, false);
  const dClair = disque('stp-clair', TXT.ecranClair, false);
  const dAvec = disque('stp-avec', TXT.avecTexteAria, true);
  const dSans = disque('stp-sans', TXT.sansTexteAria, false);
  vue.append(
    dSombre,
    el('div', { class: 'stp-in' }),
    dClair,
    el('div', { class: 'stp-sep' }),
    dAvec,
    el('div', { class: 'stp-in' }),
    dSans,
  );
  const dots = el('div', { id: 'stpDots' });
  const barrettes = ordre.map((m) => {
    const d = el('div', { class: 'stp-dot', 'data-w': m });
    // le prototype : `onclick` — le clic suffit (une barrette se touche, sa zone de 10 × 4 ne passe pas pour un bouton)
    d.addEventListener('click', () => {
      montrer(ordre.indexOf(m));
    });
    dots.appendChild(d);
    return d;
  });
  const inv = el('div', { id: 'stpInv' });
  const ig = el('i');
  ig.textContent = TXT.flecheG;
  const id = el('i');
  id.textContent = TXT.fleche;
  inv.append(ig, document.createTextNode(TXT.invite), id);

  // l'adoption (lot 7b) : posée sur la Toile, au-dessus du plateau
  const lock = el('div', { id: 'stLock', class: 'st-lock' });
  const buy = el('button', { type: 'button', id: 'stLockBuy', class: 'st-lock-buy' });
  const buyTx = el('span', { id: 'stBuyTx', class: 'st-buy-tx' });
  const buyArr = el('span', { class: 'st-buy-arr' });
  buyArr.textContent = TXT.fleche;
  buy.append(buyTx, buyArr);
  lock.appendChild(buy);

  // le panneau des palettes, par-dessus le plateau du bas ; le geste de couleur, sur la Toile
  const panneau = monterPanneau(sh, facade, magasin, nommer);
  cadre.append(cv, haut, nom, bas, tons, lab, vue, dots, inv, lock, panneau.el);
  const geste = monterGesteCouleur(sh, cadre, inv, facade, magasin, () => {
    poserNom();
    poserTons();
    panneau.poser();
  });
  sh.appendChild(cadre);
  dv.appendChild(sh);

  /** le monde affiché (son rang dans l'ordre du Studio) ; le premier nom porte « ✦ » s'il est de Ma Parole ! (le prototype : au bâti seulement) */
  let idx = 0;
  let premierNom = '';
  const verrou = (m: string): boolean => !!MONDES_ORDRE[m] && !magasin.etat().studio.acquis[m];
  const monde = (): string => ordre[idx] ?? 'encre';

  /**
   * C-279, C-271 — LE NOM QUI CHANGE SE DÉTRACE, PUIS LE NOUVEAU SE TRACE (le prototype : les noms de monde et de palette, v203) ; jamais d'un coup
   * sous les yeux (CI de 9d3af84, « changements secs » : « Pochade » → « Ramage »). Studio fermé, ou rien d'écrit encore : posé tel quel. Un glissé
   * rapide sur plusieurs mondes ne lance pas plusieurs tracés l'un sur l'autre : le dernier nom demandé l'emporte, une fois le tracé en cours fini.
   */
  const enCours = new WeakSet<HTMLElement>();
  const cibles = new WeakMap<HTMLElement, string>();
  const depuis = new WeakMap<HTMLElement, number>();
  function nommer(e: HTMLElement, n: string): void {
    cibles.set(e, n);
    // un tracé qui ne rend jamais la main (coupé sans rappel) ne bloque pas le nom : au-delà de 3 s, il est oublié
    if (enCours.has(e) && performance.now() - (depuis.get(e) ?? 0) < 3000) return;
    enCours.delete(e);
    const avant = e.textContent ?? '';
    if (avant === n) return;
    let reduit = false;
    try {
      reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      reduit = false;
    }
    if (!G.ouvert() || !avant || reduit) {
      e.textContent = n;
      return;
    }
    enCours.add(e);
    depuis.set(e, performance.now());
    const t = chargerTrace();
    t.trace(e, null, {
      inverse: true,
      surFin: () => {
        e.textContent = cibles.get(e) ?? n;
        t.trace(e, null, {
          surFin: () => {
            enCours.delete(e);
            const c = cibles.get(e) ?? n;
            if (e.textContent !== c) nommer(e, c);
          },
        });
      },
    });
  }
  function poserNom(): void {
    const m = monde();
    nommer(nomM, premierNom || NOMS_MONDES[m] || m);
    const k = facade.paletteCourante();
    nommer(nomP, facade.palettes()[k]?.name ?? '');
  }
  function poserTons(): void {
    const k = facade.paletteCourante();
    const cols = facade.palettes()[k]?.cols ?? [];
    tonsD.forEach((t, i) => {
      const c = cols[i];
      t.style.background = c
        ? `rgb(${c
            .slice(0, 3)
            .map((v) => String(v | 0))
            .join(', ')})`
        : '';
    });
  }
  function poserVue(): void {
    const e = magasin.etat();
    const clair = estClair();
    const mots = !!e.reglages.labels;
    for (const [d, on] of [
      [dSombre, !clair],
      [dClair, clair],
      [dAvec, mots],
      [dSans, !mots],
    ] as const) {
      d.classList.toggle('on', on);
      d.setAttribute('aria-pressed', String(on));
    }
    const t = clair ? TXT.clair : TXT.sombre;
    if (labTheme.textContent !== t) labTheme.textContent = t;
    const x = mots ? TXT.avecTexte : TXT.sansTexte;
    if (labTexte.textContent !== x) labTexte.textContent = x;
  }
  function poserDots(): void {
    barrettes.forEach((b, i) => b.classList.toggle('on', i === idx));
    // l'écart se CALCULE sur le nombre de barrettes (v74 : jamais une mesure) — 13 au plus, la rangée tient dans l'encart à la marge des tons
    const n = barrettes.length;
    const larg = largeurContenu() - 2 * 22;
    const pts = 10 * Math.max(0, n - 1) + 18;
    const gap = n > 1 ? Math.min(13, (larg - pts) / (n - 1)) : 0;
    dots.style.gap = `${Math.max(2, gap).toFixed(2)}px`;
  }
  function poserInv(): void {
    sh.classList.toggle('stp-inv', magasin.etat().autres['promi_studio_glisse'] !== '1');
  }
  function poserVerrou(): void {
    const m = monde();
    const v = verrou(m);
    sh.classList.toggle('stp-verrou', v);
    // sur un monde de Ma Parole !, les tons sont un mur flou : ils ne se touchent pas (et ne se disent pas des commandes)
    for (const t of tonsD)
      if (v) t.removeAttribute('role');
      else t.setAttribute('role', 'button');
    sh.dataset['stpMonde'] = m;
    if (v) {
      const t = TXT.adopte(prixDesign(m));
      if (buyTx.textContent !== t) buyTx.textContent = t;
    }
  }
  function poser(): void {
    poserNom();
    poserTons();
    poserVue();
    poserDots();
    poserInv();
    poserVerrou();
    panneau.poser();
  }

  // ── L'APERÇU VIVANT ──
  let vit = false;
  let images = 0;
  let n = 0;
  let reessai: number | null = null;
  function couvert(): boolean {
    const r = cv.getBoundingClientRect();
    if (!r.width) return true;
    const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height * 0.45);
    return !(e && sh.contains(e));
  }
  function arreter(): void {
    vit = false;
    facade.apercuArreter(cv);
  }
  function pas(): void {
    if (!vit) return;
    if (!G.ouvert() || document.hidden) {
      arreter();
      return;
    }
    if (n++ % COUVERT_TOUS === 0 && couvert()) {
      arreter();
      if (reessai != null) horloge().annuleMinuteur(reessai);
      reessai = horloge().minuteur(function encore(): void {
        reessai = null;
        if (!G.ouvert()) return;
        if (!couvert()) animer();
        else reessai = horloge().minuteur(encore, COUVERT_REESSAI);
      }, COUVERT_REESSAI);
      return;
    }
    const tDeb = performance.now();
    imgDt = tDeb - imgPrec;
    imgPrec = tDeb;
    if (facade.apercuImage(cv)) images++;
    const tIm = performance.now();
    // ce qui se prépare d'avance, dans le temps qui reste à l'image (le `prepare` du prototype) : sans lui, Ramage reste figé
    if (n > 2) facade.apercuPreparer(cv, tDeb);
    suivreMouvement(tDeb, tIm - tDeb, performance.now() - tIm);
    // C-371 (R3) : le délai de la première plume de Ramage, sur l'iPhone
    if (ramageDepuis != null && facade.apercuPousse()) {
      noterPremierePlume(performance.now() - ramageDepuis);
      ramageDepuis = null;
    }
    horloge().image(pas);
  }
  // ── LE RELEVÉ DES MOUVEMENTS DE L'APERÇU (C-369, R3 : « Chantourné, au bout du deuxième mouvement et les suivants, le début saccade ») ──
  // À chaque mouvement neuf du cycle de l'aperçu, 1,2 s d'images : leur durée, et pour chacune le temps de l'image de l'aperçu et celui de ce qui se
  // prépare d'avance. Lu sur le Mac par `sh outils/releve-iphone.sh`. Rien n'est dessiné, rien ne change à l'écran.
  let mvMarque: string | null = null;
  let ramageDepuis: number | null = null;
  let mvK = 0;
  let mv: {
    t0: number;
    dernier: number;
    dts: number[];
    im: number;
    prep: number;
    lentes: Array<[number, number, number, number]>;
  } | null = null;
  function suivreMouvement(t: number, msIm: number, msPrep: number): void {
    const m = facade.apercuCycle(cv);
    if (mv) {
      const dt = t - mv.dernier;
      mv.dts.push(dt);
      mv.dernier = t;
      mv.im = Math.max(mv.im, msIm);
      mv.prep = Math.max(mv.prep, msPrep);
      if (dt > 33.4 && mv.lentes.length < 6) mv.lentes.push([t - mv.t0, dt, msIm, msPrep]);
      if (t - mv.t0 > 1200) {
        noterMouvement(monde(), mvK, mv.dts, mv.im, mv.prep, mv.lentes);
        mv = null;
      }
    }
    if (m !== mvMarque) {
      if (mvMarque !== null && m !== null) {
        mvK++;
        mv = { t0: t, dernier: t, dts: [], im: 0, prep: 0, lentes: [] };
      }
      mvMarque = m;
    }
  }
  function animer(): void {
    if (vit || !G.ouvert() || document.hidden) return;
    vit = true;
    n = 0;
    facade.apercuReprendre(cv);
    horloge().image(pas);
  }
  function semer(m: string): void {
    facade.apercuSemer(cv, m, largeurEcran(), hauteurEcran());
  }

  // ── C-371 (Tom, 11 déc. : « ça ne se lance pas encore tout de suite, encore une bonne latence ») — LA PREMIÈRE PLUME DE RAMAGE, PRÉPARÉE AU REPOS ──
  // Son plumage puis le film de sa pousse demandent ≈ 5 s (banc) ; préparés à l'ouverture du Studio, ils n'étaient pas prêts quand on arrivait sur
  // Ramage (le Studio de Tom s'ouvre sur Buvard, son voisin). L'accueil au repos (le même repos que la Pelote, R1), la famille de l'aperçu de Ramage se
  // compose — des graines, aucun peintre : rien du monde de la Toile n'est peint — et sa première plume s'y prépare (le code de l'aperçu ouvert sur un
  // autre monde). L'ouverture garde cette composition ; le reste se sème comme à chaque ouverture.
  let rameePrete = false;
  let avance: number | null = null;
  function preparerAuRepos(): void {
    avance = null;
    if (G.ouvert() || rameePrete) return;
    avance = horloge().minuteur(preparerAuRepos, 120);
    if (!repos()) return;
    if (facade.apercuPreparerRamage(cv, largeurEcran(), hauteurEcran(), 6)) rameePrete = true;
  }
  function relancerAuRepos(): void {
    if (avance == null) avance = horloge().minuteur(preparerAuRepos, 120);
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) animer();
  });
  // v162 (C-175) : un doigt posé sur le Studio — sous Ramage, Mascaret, Chantourné, Guingois, rien ne se prépare ; tout reprend 400 ms après le lever
  for (const t of ['touchstart', 'pointerdown'])
    sh.addEventListener(
      t,
      () => {
        facade.apercuDoigt(true);
      },
      { capture: true, passive: true },
    );
  for (const t of ['touchend', 'touchcancel', 'pointerup', 'pointercancel'])
    sh.addEventListener(
      t,
      () => {
        facade.apercuDoigt(false);
      },
      { capture: true, passive: true },
    );

  // ── CHANGER DE MONDE (le `setW` du prototype) ──
  function montrer(i: number): void {
    idx = (i + ordre.length) % ordre.length;
    mvK = 0;
    mv = null;
    premierNom = '';
    const m = monde();
    ramageDepuis = m === 'ramage' ? performance.now() : null;
    // un monde de Ma Parole ! non acquis se montre, mais la Toile de l'accueil ne le prend pas
    if (!verrou(m)) magasin.choisirMonde(m);
    facade.apercuMonde(cv, m);
    poser();
  }

  // le glissé, n'importe où sauf sur le X (en capture : un disque, un ton ne l'arrêtent pas)
  let g: { x: number; y: number; id: number } | null = null;
  let tire = false;
  sh.addEventListener(
    'pointerdown',
    (ev) => {
      const t = ev.target instanceof Element ? ev.target : null;
      // ni le X, ni une palette, ni la jauge (le prototype : `_skip`)
      if (t?.closest('.closeb') || (t && panneau.horsGlisse(t))) {
        g = null;
        return;
      }
      g = { x: ev.clientX, y: ev.clientY, id: ev.pointerId };
      tire = false;
    },
    true,
  );
  sh.addEventListener(
    'pointermove',
    (ev) => {
      if (!g || tire || g.id !== ev.pointerId) return;
      // le geste de couleur armé garde la main (le prototype : il envoie `pointercancel` au glissé)
      if (geste.arme()) {
        g = null;
        return;
      }
      const dx = ev.clientX - g.x;
      const dy = ev.clientY - g.y;
      if (Math.abs(dx) > GLISSE.pendant && Math.abs(dx) > Math.abs(dy) * GLISSE.franc) {
        tire = true;
        montrer(idx + (dx > 0 ? -1 : 1));
      }
    },
    true,
  );
  sh.addEventListener(
    'pointerup',
    (ev) => {
      if (g && !tire && g.id === ev.pointerId) {
        const dx = ev.clientX - g.x;
        const dy = ev.clientY - g.y;
        if (Math.abs(dx) >= GLISSE.lever && Math.abs(dx) >= Math.abs(dy)) montrer(idx + (dx > 0 ? -1 : 1));
      }
      g = null;
      tire = false;
      // l'invite meurt au premier toucher dans le Studio (le prototype : `inviteFaite`, au lever de tout doigt sur l'écran)
      magasin.studioInviteFaite();
      poserInv();
    },
    true,
  );
  sh.addEventListener(
    'pointercancel',
    () => {
      g = null;
      tire = false;
    },
    true,
  );

  surToucher(croix, () => {
    fermer();
  });
  surToucher(sh, (ev) => {
    const t = ev.target instanceof Element ? ev.target.closest('.stp-ton') : null;
    if (t && !sh.classList.contains('stp-verrou')) panneau.basculer();
  });
  surToucher(dSombre, () => {
    magasin.choisirTheme('sombre');
  });
  surToucher(dClair, () => {
    magasin.choisirTheme('clair');
  });
  surToucher(dAvec, () => {
    magasin.choisirTexte(true);
  });
  surToucher(dSans, () => {
    magasin.choisirTexte(false);
  });

  magasin.abonner((_e, action) => {
    if (sh.hidden) return;
    // le thème change : les cellules vides de l'aperçu prennent les gris du thème (le prototype : `setTheme` → `Toile.reGrayStudio`)
    if (action === 'choisirTheme') facade.apercuRegriser(cv);
    if (
      action === 'choisirTheme' ||
      action === 'choisirTexte' ||
      action === 'choisirPalette' ||
      action === 'choisirNoirBlanc' ||
      action === 'importer'
    )
      poser();
  });

  const G = glissiere(sh, dv, false, () => {
    // le monde affiché : celui de la Toile ; son nom porte « ✦ » s'il est de Ma Parole ! (le prototype, `buildStudio`)
    const cur = facade.mondeCourant().m;
    const i = ordre.indexOf(cur);
    idx = i < 0 ? 0 : i;
    premierNom = (NOMS_MONDES[monde()] ?? monde()) + (MONDES_ORDRE[monde()] ? TXT.premium : '');
    ramageDepuis = monde() === 'ramage' ? performance.now() : null;
    poser();
    ajusterAuX(haut, titre, croix, croixG, false);
    // on sème UNE fois par ouverture (semer compose une autre Toile), puis l'aperçu vit (C-371 : la famille de Ramage préparée au repos est gardée)
    semer(monde());
    rameePrete = false;
  });
  void document.fonts.ready.then(() => {
    if (!sh.hidden) ajusterAuX(haut, titre, croix, croixG, false);
  });

  function ouvrir(): void {
    if (G.ouvert()) return;
    G.ouvrir();
    // le moteur ne peint plus la Toile de l'accueil tant que le Studio porte `.show` (promi-moteur.js, `frame`) : elle est dessous
    sh.classList.add('show');
    // C-356 : le titre s'ajuste au X une fois l'écran posé (avant, ses mesures sont nulles) — à 390 il tient, rien ne bouge
    ajusterAuX(haut, titre, croix, croixG, false);
    horloge().image(() => {
      ajusterAuX(haut, titre, croix, croixG, false);
    });
    facade.apercuFilm(true);
    animer();
    if (prepNoms == null) prepNoms = horloge().minuteur(preparerNom, PREP_NOMS_DEBUT);
  }

  // ── LES NOMS DES MONDES PRÉPARÉS D'AVANCE (le prototype : v203, C-272, C-273, `lot-V199-MOI` → `noms()`) ──
  // Au glissement d'un monde à l'autre, son nom se détrace puis le nouveau se trace ; leurs lettres n'étaient calculées qu'à ce moment (la minuterie
  // `tour` du tracé : des images de 40 à 170 ms au banc à l'arrivée sur un monde, C-368). Le Studio ouvert, chaque nom est préparé à SA place (une copie
  // cachée du nom, mêmes cotes : `.stp-nom-prep` porte les règles de `#stpNom`), les voisins d'abord, un par un, jamais sous un doigt ni pendant un tracé. ⚠ Écart au prototype : il
  // préparait aussi sur l'accueil au repos (le Studio fermé y restait posé hors de l'écran) ; ici le Studio fermé est masqué, son nom n'a pas de cotes.
  // ⚠ Écart de cadence au prototype (160 ms, et l'accueil au repos) : ici tout se prépare Studio ouvert, pendant que l'aperçu dessine — un nom toutes les
  // 400 ms, pas avant 1,2 s d’ouverture (l’ouverture elle-même reste tranquille), jamais juste après une image lente de l'aperçu (sans cela il perdait jusqu'à un cinquième de ses images,
  // et sur la CI le juge de l'aperçu vivant rougissait)
  const PREP_NOMS_MS = 400;
  const PREP_NOMS_DEBUT = 1200;
  let imgPrec = 0;
  let imgDt = 0;
  let prepNoms: number | null = null;
  let prepEnCours = false;
  let doigtsStudio = 0;
  let placeNom = '';
  const nomsFaits = new Set<string>();
  for (const t of ['touchstart', 'pointerdown'])
    sh.addEventListener(
      t,
      () => {
        doigtsStudio = 1;
      },
      { capture: true, passive: true },
    );
  for (const t of ['touchend', 'touchcancel', 'pointerup', 'pointercancel'])
    sh.addEventListener(
      t,
      () => {
        doigtsStudio = 0;
      },
      { capture: true, passive: true },
    );
  function preparerNom(): void {
    prepNoms = null;
    if (!G.ouvert()) return;
    prepNoms = horloge().minuteur(preparerNom, PREP_NOMS_MS);
    if (prepEnCours || document.hidden || doigtsStudio || imgDt > 20) return;
    try {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    } catch {
      /* rien */
    }
    const T = chargerTrace();
    if (T.actif()) return;
    // jamais pendant que le Studio glisse (à l'ouverture) : la clé d'une lettre porte sa place dans le pixel — préparée en mouvement, elle ne resservirait pas
    const r = nom.getBoundingClientRect();
    const place = `${String(r.left)},${String(r.top)},${String(r.width)}`;
    if (place !== placeNom) {
      placeNom = place;
      return;
    }
    const noms = ordre.map((m) => NOMS_MONDES[m] ?? m);
    const i0 = idx;
    let suivant: string | null = null;
    for (let d = 1; d < noms.length && !suivant; d++)
      for (const j of [i0 + d, i0 - d]) {
        const n = noms[((j % noms.length) + noms.length) % noms.length]!;
        if (!nomsFaits.has(n)) {
          suivant = n;
          break;
        }
      }
    if (!suivant) return;
    nomsFaits.add(suivant);
    prepEnCours = true;
    const cl = nom.cloneNode(true) as HTMLElement;
    cl.removeAttribute('id');
    cl.className = 'stp-nom-prep';
    cl.setAttribute('aria-hidden', 'true');
    cl.style.setProperty('visibility', 'hidden', 'important');
    cl.style.setProperty('pointer-events', 'none', 'important');
    const cm = cl.querySelector<HTMLElement>('.stp-m');
    if (!cm) {
      prepEnCours = false;
      return;
    }
    cm.textContent = suivant;
    nom.after(cl);
    const fin = (): void => {
      cl.remove();
      prepEnCours = false;
    };
    try {
      T.trace(cm, null, { preparer: true }).fin.then(fin, fin);
    } catch {
      fin();
    }
  }
  function fermer(): void {
    if (!G.ouvert()) return;
    if (reessai != null) horloge().annuleMinuteur(reessai);
    reessai = null;
    if (prepNoms != null) horloge().annuleMinuteur(prepNoms);
    prepNoms = null;
    arreter();
    facade.apercuFilm(false);
    relancerAuRepos();
    sh.classList.remove('show');
    G.fermer();
  }
  relancerAuRepos();
  nav.poser('studio', () => {
    ouvrir();
  });
  return {
    ouvrir,
    fermer,
    ouvert: G.ouvert,
    etat: () => ({ monde: monde(), verrou: verrou(monde()), vit, images }),
    glisser(sens) {
      montrer(idx + sens);
    },
    nomsPrepares: () => ({ faits: nomsFaits.size, total: ordre.length - 1, enCours: prepEnCours }),
  };
}
