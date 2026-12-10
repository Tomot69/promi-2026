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
 * Pas encore (lot 7a, étape 2) : le panneau des 24 palettes et la jauge de teinte qui s'ouvrent au toucher des tons, le geste de couleur (appui
 * maintenu) ; (étape 3) le confort de Ramage, la mémoire bornée des aperçus.
 */
import './studio.css';
import type { Facade } from '../../moteur/facade.ts';
import { MONDES_ORDRE } from '../../moteur/facade.ts';
import type { Magasin } from '../../etat/magasin.ts';
import type { Navigation } from '../../navigation/navigation.ts';
import { prixDesign } from '../../metier/achats.ts';
import { horloge } from '../../animation/horloge.ts';
import { chargerTrace } from '../../animation/trace/trace.ts';
import { chargerFlaques } from '../../animation/flaques/flaques.ts';
import { el, surToucher } from '../commun.ts';
import { ajusterAuX, glissiere } from '../liste/ecran-liste.ts';
import { hauteurEcran, largeurContenu, largeurEcran } from '../../design/taille.ts';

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
}

export function monterStudio(facade: Facade, magasin: Magasin, nav: Navigation): Studio {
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
    // lot 7a, étape 2 : le toucher d'un ton ouvrira les 24 palettes et la jauge de teinte ; d'ici là, il ne fait rien (exception nommée,
    // socle-2.spec : « aucun bouton sans action »)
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

  const voile = el('canvas', { id: 'stBgAvant', 'aria-hidden': 'true' });
  cadre.append(cv, voile, haut, nom, bas, tons, lab, vue, dots, inv, lock);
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
    const clair = e.reglages.theme === 'clair';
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
    ramageOublie();
  }

  // ── RAMAGE SANS SAUT (C-368 ; Tom, 10 déc. : « que Ramage se déclenche direct, fluide, comme tous les autres designs du Studio ») ──
  // Sous Ramage, une plume qui arrive redessine le plumage d'une image à l'autre (v127, C-009 : le film de la pousse est retiré avec son
  // disque ; 27 % des pixels changent d'un coup). Au Studio, ce changement passe EN FLAQUES (§2 bis, C-271 : rien n'apparaît d'une image
  // à l'autre) : l'image d'avant, recopiée 1:1 quand le plumage est posé, reste posée sur l'aperçu et se troue en flaques jusqu'à découvrir
  // la nouvelle. Là où rien n'a changé, l'image d'avant EST la nouvelle : seule la plume qui arrive paraît en flaques. Rien ne se recopie
  // pendant que l'aperçu bouge ; « Réduire les animations » : d'un coup, comme avant.
  const RAM_DUREE = 1100;
  const copie = document.createElement('canvas');
  // pendant les flaques, l'aperçu de l'image d'avant (une plume qui arrive pendant qu'une autre paraît repart de ce qu'on voyait)
  const prec = document.createElement('canvas');
  let copieOk = false;
  let copieDans = 0;
  let bougeAv = false;
  let fl: { masque: HTMLCanvasElement; sc: { couvre(u: number): void; peint(): void }; t0: number } | null = null;
  function ramageOublie(): void {
    fl = null;
    copieOk = false;
    // l'aperçu de Ramage est posé dès sa première image (repaintWorld) : on le garde tout de suite, la première plume part ~90 ms après
    copieDans = 0;
    bougeAv = false;
    voile.style.visibility = 'hidden';
  }
  function ramagePeint(): void {
    if (!fl) return;
    const u = Math.min(1, (horloge().maintenant() - fl.t0) / RAM_DUREE);
    if (u >= 1) {
      // fini : l'aperçu est ce qu'on voit, il devient l'image d'avant de la plume suivante
      fl = null;
      voile.style.visibility = 'hidden';
      const gc = copie.getContext('2d')!;
      gc.clearRect(0, 0, copie.width, copie.height);
      gc.drawImage(cv, 0, 0);
      copieOk = true;
      return;
    }
    fl.sc.couvre(u);
    fl.sc.peint();
    const g = voile.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, voile.width, voile.height);
    g.drawImage(copie, 0, 0);
    g.globalCompositeOperation = 'destination-out';
    g.drawImage(fl.masque, 0, 0, voile.width, voile.height);
    g.globalCompositeOperation = 'source-over';
    voile.dataset['u'] = u.toFixed(3);
  }
  function suitRamage(): void {
    if (monde() !== 'ramage') {
      if (fl || copieOk) ramageOublie();
      return;
    }
    const bouge = facade.ramageBouge();
    if (bouge && !bougeAv && fl && prec.width === cv.width && voile.width === cv.width) {
      // une plume arrive pendant les flaques de la précédente : ce qu'on voyait (l'aperçu d'avant et le voile) devient l'image d'avant
      const gc = copie.getContext('2d')!;
      gc.clearRect(0, 0, copie.width, copie.height);
      gc.drawImage(prec, 0, 0);
      gc.drawImage(voile, 0, 0);
      copieOk = true;
      fl = null;
    }
    if (bouge && !bougeAv && copieOk && !fl && copie.width === cv.width && copie.height === cv.height && !reduitMvt()) {
      // l'aperçu vient de peindre le plumage neuf : l'ancien le couvre dans la même image, puis se troue en flaques
      if (voile.width !== cv.width || voile.height !== cv.height) {
        voile.width = cv.width;
        voile.height = cv.height;
      }
      const l = cv.offsetWidth || largeurEcran();
      const h = cv.offsetHeight || hauteurEcran();
      const masque = document.createElement('canvas');
      const F = chargerFlaques() as unknown as {
        Scene: new (c: HTMLCanvasElement, o: Record<string, unknown>) => { couvre(u: number): void; peint(): void };
      };
      const sc = new F.Scene(masque, {
        l,
        h,
        densite: Math.max(1, Math.min(2, cv.width / l)),
        aplat: '#000',
        graine: (Date.now() & 0xffffff) | 1,
      });
      fl = { masque, sc, t0: horloge().maintenant() };
      copieOk = false;
      voile.style.visibility = 'visible';
      ramagePeint();
    } else if (fl) ramagePeint();
    if (fl) {
      if (prec.width !== cv.width || prec.height !== cv.height) {
        prec.width = cv.width;
        prec.height = cv.height;
      }
      const gp = prec.getContext('2d')!;
      gp.clearRect(0, 0, prec.width, prec.height);
      gp.drawImage(cv, 0, 0);
    } else if (!bouge) {
      // le plumage est posé : on garde ce qu'on voit (une fois, quelques images après)
      if (copieDans > 0) copieDans--;
      else if (!copieOk && cv.width && cv.height) {
        if (copie.width !== cv.width || copie.height !== cv.height) {
          copie.width = cv.width;
          copie.height = cv.height;
        }
        const gc = copie.getContext('2d')!;
        gc.clearRect(0, 0, copie.width, copie.height);
        gc.drawImage(cv, 0, 0);
        copieOk = true;
      }
    }
    bougeAv = bouge;
    voile.dataset['pret'] = copieOk ? '1' : '0';
  }
  function reduitMvt(): boolean {
    try {
      return matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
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
    if (facade.apercuImage(cv)) images++;
    suitRamage();
    // ce qui se prépare d'avance, dans le temps qui reste à l'image (le `prepare` du prototype) : sans lui, Ramage reste figé
    if (n > 2) facade.apercuPreparer(cv, tDeb);
    horloge().image(pas);
  }
  function animer(): void {
    if (vit || !G.ouvert() || document.hidden) return;
    vit = true;
    n = 0;
    facade.apercuReprendre(cv);
    horloge().image(pas);
  }
  function semer(): void {
    facade.apercuSemer(cv, monde(), largeurEcran(), hauteurEcran());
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
    premierNom = '';
    const m = monde();
    // un monde de Ma Parole ! non acquis se montre, mais la Toile de l'accueil ne le prend pas
    if (!verrou(m)) magasin.choisirMonde(m);
    ramageOublie();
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
      if (t?.closest('.closeb')) {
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
    if (action === 'choisirTheme' || action === 'choisirTexte' || action === 'choisirPalette' || action === 'importer')
      poser();
  });

  const G = glissiere(sh, dv, false, () => {
    // le monde affiché : celui de la Toile ; son nom porte « ✦ » s'il est de Ma Parole ! (le prototype, `buildStudio`)
    const cur = facade.mondeCourant().m;
    const i = ordre.indexOf(cur);
    idx = i < 0 ? 0 : i;
    premierNom = (NOMS_MONDES[monde()] ?? monde()) + (MONDES_ORDRE[monde()] ? TXT.premium : '');
    poser();
    ajusterAuX(haut, titre, croix, croixG, false);
    // on sème UNE fois par ouverture (semer compose une autre Toile), puis l'aperçu vit
    semer();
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
    animer();
  }
  function fermer(): void {
    if (!G.ouvert()) return;
    if (reessai != null) horloge().annuleMinuteur(reessai);
    reessai = null;
    arreter();
    sh.classList.remove('show');
    G.fermer();
  }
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
  };
}
