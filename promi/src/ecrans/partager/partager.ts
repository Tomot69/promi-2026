/**
 * L'ÉCRAN PARTAGER (lot 6c ; le prototype : `#shareScreen` refondu — lot-PARTAGE-PLEIN, la feuille, lot-V15, v117, v137, v141, v164b) — l'image entière,
 * coins pleins, la plus grande possible entre le titre et les boutons (Tom, 18 sept. et 30 nov. 2026) ; sous elle la ligne « Ma Toile · Story », qui monte
 * et découvre ses réglages ; « Inviter », « Partager ». L'image du partage est l'aperçu, peint à 3840 (Q114) : elle se prépare au repos (jamais pendant une
 * animation, jamais sous un doigt), et la feuille du téléphone ne s'ouvre que dans le geste.
 */
import { estClair, surMode } from '../../etat/mode.ts';
import { calerPhase } from '../../animation/phase.ts';
import './partager.css';
import type { Facade } from '../../moteur/facade.ts';
import type { Magasin } from '../../etat/magasin.ts';
import type { Navigation } from '../../navigation/navigation.ts';
import type { Parole } from '../../donnees/schema.ts';
import type { Dessin } from '../page-plus/dessin.ts';
import { dessinPose } from '../page-plus/dessin.ts';
import { dessinsCercles } from '../../metier/cercle.ts';
import {
  boiteApercu,
  cadrer,
  FORMATS,
  placePelote,
  taille,
  type Boite,
  type CleFormat,
  type Folio,
  type Sujet,
} from '../../metier/partage.ts';
import { el, surToucher } from '../commun.ts';
import { encart, glissiere } from '../liste/ecran-liste.ts';
import { toast } from '../feuilles/feuilles.ts';
import { horloge } from '../../animation/horloge.ts';
import { mouvementPlie, reduit } from '../../animation/plie.ts';
import { chargerTrace } from '../../animation/trace/trace.ts';
import { noterTravail, relever } from '../../animation/releve.ts';
import { partagerImage, partagerTexte } from '../../natif/partage.ts';
import { TEXTES_PARTAGER as TXT } from '../../textes/partager.ts';
import { oublierTampons, peindreImage, placeMaPelote, type DemandeImage } from './image.ts';
import { PART_COTE } from '../aura/pelote.ts';
import { encoderPng, encodages } from './encodeur.ts';
import { brancherTourner, type IlesPartage } from './tourner.ts';

export interface Partager {
  ouvrir(arg?: string | number): void;
  /** l'invitation (le même chemin que le bouton « Inviter » de Partager) */
  inviter(): void;
  fermer(): void;
  ouvert(): boolean;
  /** le juge : l'image du partage, telle qu'elle partira ; et où en est sa préparation */
  image(): HTMLCanvasElement;
  etat(): {
    sujet: Sujet;
    format: CleFormat;
    pret: boolean;
    panneau: boolean;
    prepares: number;
    folio: Folio | null;
    vue: VuePelote | null;
  };
}
interface VuePelote {
  lac: number;
  tan: number;
}
export interface HotePartager {
  /** l'image de la Pelote (null : pas encore prête) ; la préparer, puis rappeler */
  pelote():
    | ({
        image(v: VuePelote, dans: HTMLCanvasElement | null): HTMLCanvasElement | null;
        preparerImage(pret: () => void): void;
        imageNette(v: VuePelote, pret: (c: HTMLCanvasElement | null, poils: number) => void): () => void;
        rendreNette(v: VuePelote): HTMLCanvasElement | null;
        vue: VuePelote;
      } & IlesPartage)
    | null;
}
/** la ligne : fermée, son haut à 158 du bas ; ouverte, à 120 du haut */
const LIGNE = { bas: 158, haut: 120 } as const;
/** l'appui qui prend la Pelote dans le Folio (v15), et ce qu'un doigt bouge avant d'être un glissé */
const APPUI = 420;
const JEU = 10;
/** le calme avant de préparer l'image du partage */
const CALME = 500;

export function monterPartager(facade: Facade, magasin: Magasin, nav: Navigation, hote: HotePartager): Partager {
  const dv = facade.appareil();
  const h = horloge();
  const clair = (): boolean => estClair();
  const sh = el('div', { id: 'shareScreen', class: 'ecran-liste ecran-partager', role: 'dialog' });
  sh.hidden = true;
  const { plateau, titre, croix, poserEncart } = encart(TXT.titre, true);
  const zone = el('div', { id: 'shWrap', class: 'sh-image', role: 'img', 'aria-label': TXT.apercu });
  const cv = el('canvas', { id: 'shCanvas' });
  const aide = el('div', { class: 'sh-aide' });
  zone.append(cv, aide);
  const ligne = el('div', { id: 'shcPeaufiner', class: 'sh-ligne', role: 'button', 'aria-expanded': 'false' });
  const mot = el('span', { class: 'shp-t' });
  const chev = el('i', { class: 'shp-c', 'aria-hidden': 'true' });
  chev.textContent = TXT.chevron;
  ligne.append(mot, chev);
  const panneau = el('div', { id: 'shcPile', class: 'sh-panneau', 'data-glisse': '', 'data-defile': '1' });
  panneau.hidden = true;
  const bInviter = el('button', { id: 'shInviteBtn', type: 'button', class: 'sh-bouton' });
  bInviter.textContent = TXT.inviter;
  const bPartager = el('button', { id: 'shShareBtn', type: 'button', class: 'sh-bouton plein' });
  bPartager.textContent = TXT.partager;
  sh.append(zone, panneau, ligne, bInviter, bPartager, plateau);
  dv.appendChild(sh);

  // ── CE QU'ON PARTAGE ──
  const S = {
    sujet: 'toile' as Sujet,
    format: 'story' as CleFormat,
    /**
     * le fond de Mon Folio et de Ma Pelote (la rangée FOND) — ⚑ Tom, 16 déc. (« le mode ne se propage pas ») : `null` = LE MODE DE L'APP, lu à chaque
     * rendu (`estClair`), jamais copié ; un choix touché dans la rangée vaut pour cette visite de Partager (rendu à la fermeture). Écart nommé : le
     * prototype gardait un fond à lui, sombre par défaut (`_sealDark = true`), qui ne suivait pas le mode.
     */
    fondClair: null as boolean | null,
    texte: true,
    qr: false,
    pelote: null as { r: number; c: number } | null,
    place: { r: 1, c: 0 },
    zoom: { zoom: 1, fx: 0, fy: 0 },
    tenue: null as { x: number; y: number } | null,
    /** C-359 : Ma Pelote zoomée et déplacée (1 = la taille par défaut ; le centre décalé, en fraction du petit côté) */
    zp: { z: 1, x: 0, y: 0 },
  };
  /** le partage d'une fiche (C-097, v117) : une parole, ou un Cercle */
  let fiche: { id?: number; cercle?: string } | null = null;
  let panneauOuvert = false;
  let boite: Boite = boiteApercu('story', false);
  const ecranL = (): number => sh.offsetWidth || dv.offsetWidth || 390;
  const ecranH = (): number => sh.offsetHeight || dv.offsetHeight || 844;
  /**
   * C-416 (chef de chantier, 19 déc. 2026 — ÉCART NOMMÉ « barres-trait-accueil », repris.json) : le bas de l'écran posé par le prototype se tient au-dessus du trait
   * d'accueil — les boutons, la ligne et le panneau remontent de la zone (`--zone-bas`, partager.css) ; l'image se cale sur la hauteur qui reste, le
   * rythme du prototype gardé. La zone se lit sur la cote RENDUE d'« Inviter » (24 pt du bas, plus elle) : 0 dans Safari et au banc.
   */
  const zoneBas = (): number => Math.max(0, (parseFloat(getComputedStyle(bInviter).bottom) || 24) - 24);
  const utileH = (): number => ecranH() - zoneBas();
  const placeDe = (o: boolean): Boite => boiteApercu(S.format, o, ecranL(), utileH());
  let folio: Folio | null = null;

  const plantees = (): Parole[] => magasin.etat().paroles.filter((p) => !p.draft && !p.suite?.['req']);
  const masques = (): Record<string, true> => magasin.etat().partageMasque as Record<string, true>;
  const sujet = (): Sujet => (fiche ? 'folio' : S.sujet);
  const mention = (): boolean => magasin.etat().autres['promi_dessin_mention'] !== '0';
  const montree = (d: Dessin | null | undefined): Dessin | null => (d && dessinPose(d) && !d.masque ? d : null);
  const dessinDe = (p: Parole): Dessin | null => montree(p.suite?.['dessin'] as Dessin | undefined);
  function paroles(): Parole[] {
    const L = plantees();
    if (fiche?.id != null) return L.filter((p) => p.id === fiche!.id);
    if (fiche?.cercle) return L.filter((p) => p.nuee === fiche!.cercle);
    const m = masques();
    return L.filter((p) => !m[String(p.id)]);
  }
  function dessinSeul(): DemandeImage['dessin'] {
    if (!fiche) return null;
    if (fiche.cercle) {
      const d = montree(dessinsCercles(magasin.etat().autres)[fiche.cercle] as Dessin | undefined);
      return d ? { d, nature: TXT.natures.nuee, mention: mention() } : null;
    }
    const p = plantees().find((q) => q.id === fiche!.id);
    const d = p ? dessinDe(p) : null;
    return p && d ? { d, nature: p.chiche ? TXT.natures.chiche : TXT.natures.promi, mention: mention() } : null;
  }
  function demande(W: number, H: number, k: number, pour: DemandeImage['pour']): DemandeImage {
    return {
      pour,
      geste: pour === 'apercu' && ptrs.size > 0,
      sujet: sujet(),
      W,
      H,
      k,
      clair: clair(),
      fondClair: S.fondClair ?? estClair(),
      texte: S.texte,
      qr: S.qr,
      paroles: paroles(),
      masques: masques(),
      zoom: S.zoom,
      pelote: fiche ? null : S.pelote,
      tenue: S.tenue,
      dessin: dessinSeul(),
      imagePelote: sourcePelote,
      zp: S.zp,
      poils: poilsPoses(),
      vide: TXT.vide,
    };
  }
  /**
   * LA PELOTE MONTRÉE (C-354) : sa vue — celle de l'Aura quand l'écran s'ouvre, puis celle que le doigt lui donne — et son image, une seule : l'aperçu
   * et le partage la posent tous deux (ce qui part est exactement ce qu'on voit)
   */
  let vueP: VuePelote | null = null;
  let srcP: HTMLCanvasElement | null = null;
  let srcOk = false;
  /**
   * C-359 — LA PELOTE NETTE : l'image de l'Aura (592 px) étirée ne se lit plus agrandie ; au repos, sous la vue du moment, la Pelote est redessinée
   * à 2 048 px (`imageNette`, par tranches) et remplace l'image d'un coup, à la même place et à la même taille — rien ne saute
   */
  let nette: { c: HTMLCanvasElement; cle: string; poils: number } | null = null;
  /** C-359 : les bornes du zoom (de la taille par défaut), comme demandées ; le retour amorti aux butées (s) */
  const ZOOM = { min: 0.6, max: 2.5, retour: 0.28, marge: 1.08 } as const;
  /** le pincement en cours (deux doigts : leur écart, leur milieu, le zoom et le centre au départ) ; le retour amorti en cours */
  let pince: {
    d: number;
    m: { x: number; y: number };
    z: number;
    c: { x: number; y: number };
    deplace?: boolean;
  } | null = null;
  let retour: number | null = null;
  let annuleNette: (() => void) | null = null;
  let attenteN: number | null = null;
  /** la part du côté du canevas de la Pelote que ses poils occupent, lue une fois sur l'image (la même à toute taille) */
  let poils = 0;
  /** la part des poils de l'image posée : la nette, ou celle de l'Aura (chacune lue sur elle-même — ses poils font toujours le même diamètre) */
  const poilsPoses = (): number => (nette && nette.cle === cleVue() ? nette.poils : poils) || 0.8;
  const cleVue = (): string => (vueP ? `${vueP.lac.toFixed(4)}|${vueP.tan.toFixed(4)}` : '');
  function mesurerPoils(c: HTMLCanvasElement): number {
    const g = c.getContext('2d');
    if (!g || !c.width) return 0;
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width,
      x1 = -1,
      y0 = c.height,
      y1 = -1;
    for (let y = 0; y < c.height; y++)
      for (let x = 0; x < c.width; x++)
        if (d[(y * c.width + x) * 4 + 3]! > 8) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
    return x1 < 0 ? 0 : Math.max(x1 - x0 + 1, y1 - y0 + 1) / c.width;
  }
  /** la Pelote nette se demande au repos (aucun doigt, aucun élan, aucun pincement qui revient) */
  function demanderNette(): void {
    if (sujet() !== 'pelote' || !vueP || nette?.cle === cleVue()) return;
    if (attenteN != null) h.annuleMinuteur(attenteN);
    attenteN = h.minuteur(() => {
      attenteN = null;
      const P = hote.pelote();
      if (!P || !vueP || ptrs.size || retour != null || sh.hidden) return;
      const cle = cleVue();
      annuleNette?.();
      annuleNette = P.imageNette({ ...vueP }, (c, pl) => {
        annuleNette = null;
        if (!c || !pl || cle !== cleVue()) return;
        nette = { c, cle, poils: pl };
        apercu();
      });
    }, 250);
  }
  /** le zoom le plus fort qui reste net : un pixel dessiné au moins par pixel affiché (la borne de 2 048 px) — JAMAIS dépassé, même en tirant */
  const zNet = (): number => {
    const d0 = placeMaPelote({ W: boite.w, H: boite.h, k: 1, zp: { z: 1, x: 0, y: 0 } }).d * dpr();
    return (PART_COTE * poilsPoses()) / d0;
  };
  /** la butée haute au repos : sous le zoom net d'une marge, pour que l'élastique au-delà reste net (C-359 suite, défaut 2) */
  const zMax = (): number => Math.min(ZOOM.max, zNet() / ZOOM.marge);
  function sourcePelote(): HTMLCanvasElement | null {
    if (nette && nette.cle === cleVue()) return nette.c;
    // C-359 suite (défaut 2) : l'état net construit, la vue a tourné — la carte la repeint, nette, tout de suite
    if (nette && vueP) {
      const c = hote.pelote()?.rendreNette({ ...vueP });
      if (c) {
        nette = { c, cle: cleVue(), poils: nette.poils };
        return c;
      }
    }
    if (srcOk) return srcP;
    const P = hote.pelote();
    if (!P) return null;
    vueP ??= { lac: P.vue.lac, tan: P.vue.tan };
    const c = P.image(vueP, srcP);
    if (c) {
      srcP = c;
      srcOk = true;
      if (!poils) poils = mesurerPoils(c);
    }
    return c;
  }
  const dpr = (): number => Math.min(3, window.devicePixelRatio || 1);
  /**
   * ce que l'image de « Ma Toile » montre : les graines et la vue du moteur (14 déc. 2026, Tom : « l'image partagée est l'aperçu au moment du
   * partage ») — l'aperçu peint pendant que la Toile frémit (ouvert juste après un retour sur l'accueil) n'était plus l'image préparée au repos
   */
  const sigToile = (): string => {
    // Ma Pelote : l'aperçu peint avant que sa source soit prête la montrait absente (le fichier, préparé plus tard, l'avait — 15 déc. 2026)
    if (sujet() === 'pelote') return sourcePelote() ? 'pelote' : 'pelote absente';
    if (sujet() !== 'toile') return '';
    // la Toile qui frémit ne déplace pas ses graines (c'est son peintre qui bouge) : un aperçu peint pendant ce temps n'est jamais l'image du repos
    if (facade.bouge()) return 'bouge';
    const L = facade.lecture();
    const r = (x: number): string => (Math.round(x * 2) / 2).toString();
    return `${r(L.vue.s * 100)}|${r(L.vue.ox)}|${r(L.vue.oy)}|${L.graines.map((g) => `${r(g.x)},${r(g.y)},${r(g.w * 100)}`).join(';')}`;
  };
  let sigApercu = '';
  function apercu(c: HTMLCanvasElement = cv): void {
    if (c === cv) sigApercu = sigToile();
    const k = dpr();
    folio = peindreImage(c, demande(Math.round(boite.w * k), Math.round(boite.h * k), k, 'apercu'), facade, dessinDe);
    perimer();
    demanderNette();
  }
  function image(): HTMLCanvasElement {
    const { W, H } = taille(S.format);
    const c = (grand ??= document.createElement('canvas'));
    peindreImage(c, demande(W, H, W / placeDe(false).w, 'partage'), facade, dessinDe);
    return c;
  }
  let grand: HTMLCanvasElement | null = null;

  // ── L'IMAGE DU PARTAGE SE PRÉPARE AU REPOS ──
  let pret: string | null = null;
  let jeton = 0;
  let prepares = 0;
  let doigts = 0;
  let tDoigt = 0;
  const bouge = (): boolean =>
    doigts > 0 ||
    h.maintenant() - tDoigt < CALME ||
    !h.libre() ||
    sh.getAnimations({ subtree: true }).some((a) => a.effect?.getTiming().iterations !== Infinity);
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const)
    sh.addEventListener(
      t,
      (e) => {
        tDoigt = h.maintenant();
        // (un toucher neuf repart de zéro : un lever perdu ne laisse pas l'image en attente pour toujours)
        if (t === 'pointerdown') doigts = e.isPrimary ? 1 : doigts + 1;
        else if (t !== 'pointermove') doigts = Math.max(0, doigts - 1);
      },
      { capture: true, passive: true },
    );
  /** l'image a changé : celle qui était prête ne vaut plus */
  function perimer(): void {
    pret = null;
    const j = ++jeton;
    const essai = (): void => {
      if (j !== jeton || sh.hidden) return;
      // (la Toile qui bouge encore est une animation comme une autre : on attend qu'elle se pose)
      if (bouge() || facade.bouge()) {
        h.minuteur(essai, 250);
        return;
      }
      // la Toile a bougé depuis que l'aperçu a été peint : l'aperçu se refait d'abord, en douceur (C-271 : l'ancien se replie sur le neuf),
      // puis l'image se prépare — jamais une image partagée qui n'est pas l'aperçu
      if (sigToile() !== sigApercu) {
        changer();
        return;
      }
      prepares++;
      // risque 7 du lot 6c : l'encodage hors du fil (encodeur.ts) ; repli au même rendu. R3 : le travail sur le fil, noté à part (un relevé d'images
      // l'aurait laissé écraser par le suivant — vécu sur l'iPhone, 2 déc.)
      const t0 = performance.now();
      const im = image();
      const t1 = performance.now();
      encoderPng(im, (b) => {
        if (!b || j !== jeton) return;
        const r = new FileReader();
        r.onload = () => {
          if (j === jeton && typeof r.result === 'string') pret = r.result.split(',')[1] ?? null;
        };
        r.readAsDataURL(b);
      });
      noterTravail('Partager : image préparée', performance.now() - t0, [t1 - t0, performance.now() - t1]);
    };
    h.minuteur(essai, CALME);
  }

  // ── L'IMAGE CHANGE : la neuve se découvre de gauche à droite sur l'ancienne (C-271), sa boîte va en douceur à sa place ──
  let copie: HTMLCanvasElement | null = null;
  let arrete: (() => void) | null = null;
  function poser(b: Boite): void {
    boite = b;
    zone.style.left = `${String(b.x)}px`;
    zone.style.top = `${String(b.y)}px`;
    zone.style.width = `${String(b.w)}px`;
    zone.style.height = `${String(b.h)}px`;
  }
  function changer(): void {
    arrete?.();
    copie?.remove();
    const de = boite;
    const vers = placeDe(panneauOuvert);
    copie = el('canvas', { class: 'sh-avant', 'aria-hidden': 'true' });
    copie.width = cv.width;
    copie.height = cv.height;
    copie.getContext('2d')?.drawImage(cv, 0, 0);
    const c = copie;
    zone.insertBefore(c, cv.nextSibling);
    boite = vers;
    apercu();
    arrete = mouvementPlie(
      (e) => {
        poser({
          x: de.x + (vers.x - de.x) * e,
          y: de.y + (vers.y - de.y) * e,
          w: de.w + (vers.w - de.w) * e,
          h: de.h + (vers.h - de.h) * e,
        });
        c.style.clipPath = `inset(0 0 0 ${(e * 100).toFixed(2)}%)`;
      },
      () => {
        c.remove();
        if (copie === c) copie = null;
        poser(vers);
      },
    );
  }

  // ── LA LIGNE ET SES RÉGLAGES ──
  const motLigne = (): string =>
    panneauOuvert ? TXT.peaufiner : `${TXT.sujets[sujet()]} · ${FORMATS.find((f) => f[0] === S.format)![1]}`;
  // le mot se détrace, puis le neuf se trace ; deux touchers rapprochés : il finit, puis passe au dernier voulu (jamais une ligne vide)
  let enTransition = false;
  function direLigne(): void {
    if (enTransition) return;
    const ancien = mot.textContent;
    const neuf = motLigne();
    if (neuf === ancien) return;
    if (reduit() || !ancien) {
      mot.textContent = neuf;
      return;
    }
    const t = chargerTrace();
    enTransition = true;
    const fin = (): void => {
      if (!enTransition) return;
      enTransition = false;
      direLigne();
    };
    t.trace(mot, null, {
      inverse: true,
      surFin: () => {
        mot.textContent = motLigne();
        t.trace(mot, null, { surFin: fin });
      },
    });
  }
  let pPanneau = 0;
  let arretePanneau: (() => void) | null = null;
  function ouvrirPanneau(o: boolean): void {
    if (o === panneauOuvert) return;
    panneauOuvert = o;
    ligne.setAttribute('aria-expanded', String(o));
    if (o) {
      batirPanneau();
      panneau.hidden = false;
      panneau.scrollTop = 0;
    }
    direLigne();
    arretePanneau?.();
    const p0 = pPanneau;
    const p1 = o ? 1 : 0;
    const de = boite;
    const vers = placeDe(o);
    const monte = LIGNE.haut - (utileH() - LIGNE.bas);
    relever(`Partager : réglages ${o ? 'ouverts' : 'fermés'}`, 460);
    arretePanneau = mouvementPlie(
      (e) => {
        pPanneau = p0 + (p1 - p0) * e;
        ligne.style.transform = `translateY(${(pPanneau * monte).toFixed(2)}px)`;
        chev.style.transform = `rotate(${(-90 * pPanneau).toFixed(1)}deg)`;
        panneau.style.clipPath = `inset(${((1 - pPanneau) * 100).toFixed(2)}% 0 0 0 round 30px)`;
        poser({
          x: de.x + (vers.x - de.x) * e,
          y: de.y + (vers.y - de.y) * e,
          w: de.w + (vers.w - de.w) * e,
          h: de.h + (vers.h - de.h) * e,
        });
      },
      () => {
        poser(vers);
        if (o) panneau.style.clipPath = '';
        else panneau.hidden = true;
        apercu();
      },
    );
  }
  /** une rangée : son libellé, ses pastilles (`on` : choisie) */
  function rangee(cle: string, lab: string, cls: string): { r: HTMLElement; p: HTMLElement } {
    const r = el('div', { class: 'sh-reg', 'data-reg': cle });
    const l = el('div', { class: 'l' });
    l.textContent = lab;
    const p = el('div', { class: `sh-pastilles ${cls}` });
    r.append(l, p);
    return { r, p };
  }
  function pastille(mots: string | readonly [string, string], on: boolean, f: (b: HTMLElement) => void): HTMLElement {
    const b = el('button', { type: 'button', class: `sh-p${on ? ' on' : ''}`, 'aria-pressed': String(on) });
    if (typeof mots === 'string') b.textContent = mots;
    else {
      b.classList.add('deux');
      const t = el('b');
      t.textContent = mots[0];
      const s = el('em');
      s.textContent = mots[1];
      b.append(t, s);
    }
    surToucher(b, () => {
      f(b);
    });
    return b;
  }
  const mettre = (b: HTMLElement, on: boolean): void => {
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  };
  const un = (p: HTMLElement, b: HTMLElement): void => {
    for (const x of p.children) mettre(x as HTMLElement, x === b);
  };
  /** un choix parmi plusieurs */
  function choix<T>(
    p: HTMLElement,
    L: ReadonlyArray<readonly [T, string | readonly [string, string]]>,
    v: T,
    f: (x: T) => void,
  ): void {
    for (const [x, m] of L)
      p.appendChild(
        pastille(m, x === v, (b) => {
          if (b.classList.contains('on')) return;
          un(p, b);
          f(x);
        }),
      );
  }
  /** les rangées qui ne valent que pour un sujet : elles se plient et se déplient (C-348) */
  function rangeesDuSujet(anime: boolean): void {
    for (const [cle, oui] of [
      ['image', sujet() === 'folio'],
      ['fond', sujet() !== 'toile'],
    ] as const) {
      const r = panneau.querySelector<HTMLElement>(`[data-reg="${cle}"]`);
      if (!r || (r.dataset['montre'] === '1') === oui) continue;
      r.dataset['montre'] = oui ? '1' : '0';
      const de = r.hidden ? 0 : r.offsetHeight;
      r.hidden = false;
      r.style.height = '';
      const plein = r.offsetHeight;
      const fin = (): void => {
        r.hidden = !oui;
        r.style.height = r.style.overflow = r.style.paddingTop = '';
      };
      if (!anime || reduit()) {
        fin();
        continue;
      }
      r.style.overflow = 'hidden';
      mouvementPlie((e) => {
        r.style.height = `${(de + ((oui ? plein : 0) - de) * e).toFixed(2)}px`;
      }, fin);
    }
  }
  function batirPanneau(): void {
    panneau.replaceChildren();
    const e = magasin.etat();
    if (!fiche) {
      const a = rangee('sujet', TXT.rangees.sujet, 'sujets');
      choix(a.p, Object.entries(TXT.sujets) as Array<[Sujet, string]>, S.sujet, (x) => {
        S.sujet = x;
        S.zoom = { zoom: 1, fx: 0, fy: 0 };
        rangeesDuSujet(true);
        dire(x === 'toile');
        if (x === 'pelote') avecPelote(changer);
        else changer();
      });
      const im = rangee('image', TXT.rangees.image, 'petites');
      im.p.appendChild(
        pastille(TXT.pelote, !!S.pelote, (b) => {
          S.pelote = S.pelote ? null : { ...S.place };
          mettre(b, !!S.pelote);
          if (S.pelote) avecPelote(changer);
          else changer();
        }),
      );
      const q = rangee('promi', TXT.rangees.promi, 'petites');
      const m = masques();
      for (const p of plantees())
        q.p.appendChild(
          pastille(p.title || '', !m[String(p.id)], (b) => {
            const on = !b.classList.contains('on');
            mettre(b, on);
            magasin.masquerAuPartage(p.id, !on);
            changer();
          }),
        );
      panneau.append(a.r, im.r, q.r);
    }
    const f = rangee('format', TXT.rangees.format, 'formats');
    choix(
      f.p,
      FORMATS.map(([k, n, r]) => [k, [n, r]] as const),
      S.format,
      (x) => {
        S.format = x;
        changer();
      },
    );
    const fd = rangee('fond', TXT.rangees.fond, 'petites');
    choix(fd.p, [[false, TXT.fonds[0]] as const, [true, TXT.fonds[1]] as const], S.fondClair ?? estClair(), (x) => {
      S.fondClair = x;
      changer();
    });
    const qr = rangee('qr', TXT.rangees.qr, 'petites');
    qr.p.appendChild(
      pastille(TXT.qr, S.qr, (b) => {
        S.qr = !S.qr;
        mettre(b, S.qr);
        changer();
      }),
    );
    const t = rangee('texte', TXT.rangees.texte, 'petites');
    choix(t.p, [[true, TXT.textes[0]] as const, [false, TXT.textes[1]] as const], S.texte, (x) => {
      S.texte = x;
      changer();
    });
    const mt = rangee('mention', TXT.rangees.mention, 'petites');
    choix(
      mt.p,
      [[true, TXT.mentions[0]] as const, [false, TXT.mentions[1]] as const],
      e.autres['promi_dessin_mention'] !== '0',
      (x) => {
        magasin.mentionDessin(x);
        changer();
      },
    );
    panneau.append(f.r, fd.r, qr.r, t.r, mt.r);
    for (const c of ['image', 'fond']) {
      const r = panneau.querySelector<HTMLElement>(`[data-reg="${c}"]`);
      if (r) r.dataset['montre'] = '1';
    }
    rangeesDuSujet(false);
  }
  /** la Pelote prête (elle se prépare avant de paraître : jamais une image vide) */
  function avecPelote(f: () => void): void {
    const P = hote.pelote();
    if (!P) f();
    else
      P.preparerImage(() => {
        srcOk = false;
        // C-359 suite (défaut 2, Tom : « nette directe ») : Ma Pelote ne paraît que nette — l'état à 2 048 px se construit d'abord (par tranches)
        if (sujet() !== 'pelote') {
          f();
          return;
        }
        vueP ??= { lac: P.vue.lac, tan: P.vue.tan };
        const cle = cleVue();
        annuleNette?.();
        annuleNette = P.imageNette({ ...vueP }, (c, pl) => {
          annuleNette = null;
          if (c && pl && cle === cleVue()) {
            nette = { c, cle, poils: pl };
            poils = pl;
          }
          f();
        });
      });
  }

  // ── « pince pour zoomer · glisse pour placer » : elle se trace quand on choisit Ma Toile, et se détrace au premier toucher de l'image ──
  let aidee = false;
  function dire(oui: boolean): void {
    if (oui === aidee) return;
    aidee = oui;
    const t = reduit() ? null : chargerTrace();
    if (oui) {
      aide.textContent = TXT.aide;
      aide.classList.add('la');
      t?.trace(aide, null);
      return;
    }
    const fin = (): void => {
      if (aidee) return;
      aide.classList.remove('la');
      aide.textContent = '';
    };
    if (t) t.trace(aide, null, { inverse: true, surFin: fin });
    else fin();
  }

  // ── LES GESTES DE L'IMAGE : Ma Toile se pince et se place ; dans le Folio, un appui prend la Pelote ──
  const ptrs = new Map<number, { x: number; y: number }>();
  let base: { dist: number; x: number; y: number; z: typeof S.zoom } | null = null;
  let m: number | null = null;
  let image1: number | null = null;
  let boug = false;
  const local = (e: { clientX: number; clientY: number }): { x: number; y: number } => {
    const r = zone.getBoundingClientRect();
    const k = r.width / boite.w || 1;
    return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
  };
  const milieu = (): { x: number; y: number; d: number } => {
    const L = [...ptrs.values()];
    const a = L[0]!;
    const b = L[1] ?? a;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
  };
  const partir = (): void => {
    if (!ptrs.size) {
      base = null;
      return;
    }
    const c = milieu();
    base = { dist: c.d, x: c.x, y: c.y, z: { ...S.zoom } };
  };
  const repeindre = (): void => {
    image1 ??= h.image(() => {
      image1 = null;
      apercu();
    });
  };
  // ── C-359 : MA PELOTE AU PINCEMENT, COMME PHOTOS — deux doigts : pincer zoome autour du point entre eux, glisser déplace ; au-delà d'une butée le geste
  // résiste (élastique), lâché il y revient en douceur ; un doigt seul ne zoome jamais, deux doigts ne tournent jamais ──
  const minS = (): number => Math.min(boite.w, boite.h);
  /** au-delà d'une butée, le tiers du dépassement */
  const elastique = (v: number, a: number, b: number): number =>
    v < a ? a - (a - v) / 3 : v > b ? b + (v - b) / 3 : v;
  const borneZp = (z: { z: number; x: number; y: number }): { z: number; x: number; y: number } => {
    const m = minS();
    const zz = Math.min(zMax(), Math.max(ZOOM.min, z.z));
    return {
      z: zz,
      x: Math.min(boite.w / 2 / m, Math.max(-boite.w / 2 / m, z.x)),
      y: Math.min(boite.h / 2 / m, Math.max(-boite.h / 2 / m, z.y)),
    };
  };
  function pincer(): void {
    if (ptrs.size < 2) return;
    tourner.arreter();
    if (retour != null) h.annuleImage(retour);
    retour = null;
    const c = milieu();
    const P = placeMaPelote({ W: boite.w, H: boite.h, k: 1, zp: S.zp });
    pince = { d: c.d || 1, m: { x: c.x, y: c.y }, z: S.zp.z, c: { x: P.cx, y: P.cy } };
    relever('Partager : la Pelote pincée', 1500);
  }
  function suivrePince(): void {
    if (!pince || ptrs.size < 2) return;
    const c = milieu();
    // en haut, l'élastique tend vers le zoom net sans jamais l'atteindre (la même résistance au départ : le tiers) — net à chaque image
    const v = Math.log((pince.z * c.d) / pince.d);
    const hb = Math.log(zMax());
    const L = Math.log(zNet());
    const z = Math.exp(
      v > hb && L > hb
        ? hb + (L - hb) * (1 - Math.exp(-(v - hb) / (3 * (L - hb))))
        : elastique(v, Math.log(ZOOM.min), hb),
    );
    const r = z / pince.z;
    // le relevé de l'iPhone distingue le déplacement à deux doigts du pincement : les doigts ont glissé de plus de 12 pt sans changer d'écart
    if (!pince.deplace && Math.hypot(c.x - pince.m.x, c.y - pince.m.y) > 12 && Math.abs(c.d / pince.d - 1) < 0.08) {
      pince.deplace = true;
      relever('Partager : la Pelote déplacée', 1500);
    }
    const m = minS();
    const x = (c.x + (pince.c.x - pince.m.x) * r - boite.w / 2) / m;
    const y = (c.y + (pince.c.y - pince.m.y) * r - boite.h / 2) / m;
    S.zp = {
      z,
      x: elastique(x, -boite.w / 2 / m, boite.w / 2 / m),
      y: elastique(y, -boite.h / 2 / m, boite.h / 2 / m),
    };
    repeindre();
  }
  /** les doigts levés (ou repris par iOS) : la Pelote revient dans ses butées en douceur, puis se redessine nette */
  function lacherPince(): void {
    pince = null;
    const de = { ...S.zp };
    const vers = borneZp(de);
    if (vers.z === de.z && vers.x === de.x && vers.y === de.y) {
      repeindre();
      return;
    }
    const t0 = h.maintenant();
    const pas = (): void => {
      const u = Math.min(1, (h.maintenant() - t0) / (ZOOM.retour * 1000));
      const q = 1 - (1 - u) ** 3;
      S.zp = { z: de.z + (vers.z - de.z) * q, x: de.x + (vers.x - de.x) * q, y: de.y + (vers.y - de.y) * q };
      apercu();
      retour = u < 1 ? h.image(pas) : null;
    };
    retour = h.image(pas);
  }
  // Ma Pelote se tourne au doigt (C-354) : sur la boule seulement ; l'image du partage se refait une fois tout arrêté
  const tourner = brancherTourner(zone, {
    actif: () => sujet() === 'pelote',
    local,
    rayon: () => placeMaPelote({ W: boite.w, H: boite.h, k: 1, zp: S.zp }).d / poilsPoses(),
    centre: () => {
      const P = placeMaPelote({ W: boite.w, H: boite.h, k: 1, zp: S.zp });
      return { x: P.cx, y: P.cy };
    },
    vue: () => vueP,
    tourne: () => {
      srcOk = false;
      apercu();
    },
    debut: () => {
      relever('Partager : la Pelote tournée', 1500);
    },
    // C-370 : les îles se placent aussi ici ; une île posée refait l'aperçu (l'image nette, faite avec les anciennes places, est oubliée)
    iles: () => hote.pelote(),
    pose: () => {
      nette = null;
      srcOk = false;
      apercu();
    },
  });
  /** C-359 suite (défaut 1, Tom, 4 déc. : « c'est bloqué une fois qu'on a déplacé ou zoomé ») — l'état des doigts remis à zéro */
  function oublierDoigts(): void {
    ptrs.clear();
    base = null;
    pince = null;
    boug = false;
    doigts = 0;
  }
  zone.addEventListener('pointerdown', (e) => {
    dire(false);
    // le premier doigt d'un toucher neuf : rien de ce qui précède ne compte (un doigt dont le lever s'est perdu restait « posé » pour toujours,
    // et chaque doigt seul devenait un pincement — la rotation bloquée, même après avoir fermé et rouvert)
    if (e.isPrimary) {
      if (pince) lacherPince();
      oublierDoigts();
    }
    ptrs.set(e.pointerId, local(e));
    try {
      zone.setPointerCapture(e.pointerId);
    } catch {
      /* un doigt synthétique */
    }
    if (sujet() === 'toile') partir();
    else if (sujet() === 'pelote') pincer();
    else if (folio?.bloc && S.pelote) {
      const p = local(e);
      const b = folio.bloc;
      if (p.x < b.x || p.x > b.x + b.w || p.y < b.y || p.y > b.y + b.h) return;
      m = h.minuteur(() => {
        m = null;
        S.tenue = p;
        repeindre();
      }, APPUI);
    }
  });
  zone.addEventListener('pointermove', (e) => {
    const av = ptrs.get(e.pointerId);
    if (!av) return;
    const p = local(e);
    if (m != null && Math.hypot(p.x - av.x, p.y - av.y) > JEU) {
      h.annuleMinuteur(m);
      m = null;
    }
    if (S.tenue && folio) {
      S.tenue = p;
      S.pelote = S.place = placePelote(folio, p.x, p.y);
      repeindre();
      return;
    }
    if (pince) {
      ptrs.set(e.pointerId, p);
      suivrePince();
      return;
    }
    if (sujet() !== 'toile' || !base) return;
    boug = true;
    ptrs.set(e.pointerId, p);
    const c = milieu();
    const { W, H } = taille(S.format);
    const t = facade.tailleToile();
    S.zoom = cadrer(
      {
        zoom: ptrs.size > 1 && base.dist ? base.z.zoom * (c.d / base.dist) : base.z.zoom,
        fx: base.z.fx + (c.x - base.x) / boite.w,
        fy: base.z.fy + (c.y - base.y) / boite.h,
      },
      W,
      H,
      t.l,
      t.h,
    );
    repeindre();
  });
  const lever = (e: PointerEvent): void => {
    if (!ptrs.delete(e.pointerId)) return;
    if (m != null) h.annuleMinuteur(m);
    m = null;
    if (S.tenue) {
      S.tenue = null;
      repeindre();
    }
    partir();
    if (pince && ptrs.size < 2) {
      lacherPince();
      // deux doigts devenus un : celui qui reste reprend la rotation
      const [r] = [...ptrs.entries()];
      if (r && sujet() === 'pelote') tourner.reprendre(r[0], r[1]);
    }
    // le geste fini, la Toile se rend à son échelle (nette)
    if (!ptrs.size && sujet() === 'toile' && boug) repeindre();
    if (!ptrs.size) boug = false;
  };
  zone.addEventListener('pointerup', lever);
  zone.addEventListener('pointercancel', lever);
  zone.addEventListener('lostpointercapture', lever);

  // ── LES BOUTONS ──
  surToucher(ligne, () => {
    ouvrirPanneau(!panneauOuvert);
  });
  // « Inviter » : le bouton de Partager et la rangée des Réglages (le prototype : `#setInvite` clique `#shInviteBtn`) — un seul chemin
  function inviter(): void {
    partagerTexte(TXT.invitation, () => {
      toast(dv, TXT.invitationPrete);
    });
  }
  surToucher(bInviter, inviter);
  // la feuille ne s'ouvre qu'ici, dans le geste : l'image prête (au repos), sinon peinte à l'instant
  surToucher(bPartager, () => {
    relever('Partager : la feuille', 400);
    // pas d'image prête (la Toile bouge) : l'aperçu et l'image se rendent au même instant
    if (pret == null && sigToile() !== sigApercu) changer();
    partagerImage(pret ?? image().toDataURL('image/png').split(',')[1]!);
  });

  const G = glissiere(sh, dv, false, () => {
    poserEncart();
    apercu();
  });
  function paraitre(): void {
    sh.hidden = false;
    poser(placeDe(false));
    sh.hidden = true;
    enTransition = false;
    mot.textContent = motLigne();
    G.ouvrir();
    caler();
    relever('Partager : ouverture', 800);
  }
  /** le R de PARTAGER clignote AVEC le I de PROMI (la phase recopiée sur la sienne) */
  function caler(): void {
    const de = (s: string): Animation | undefined =>
      document
        .querySelector(s)
        ?.getAnimations()
        .find((a) => (a as CSSAnimation).animationName === 'promiBlink');
    const I = de('.acc-mm i');
    const R = de('#shareScreen .ti-x');
    calerPhase(R, I);
  }
  function ouvrir(arg?: string | number): void {
    if (G.ouvert()) return;
    fiche = typeof arg === 'number' ? { id: arg } : arg?.startsWith('cercle:') ? { cercle: arg.slice(7) } : null;
    if (arg === 'pelote') S.sujet = 'pelote';
    panneauOuvert = false;
    pPanneau = 0;
    panneau.hidden = true;
    ligne.style.transform = chev.style.transform = '';
    S.zoom = { zoom: 1, fx: 0, fy: 0 };
    S.zp = { z: 1, x: 0, y: 0 };
    S.tenue = null;
    oublierDoigts();
    titre.style.opacity = '';
    if (sujet() === 'pelote' || (sujet() === 'folio' && !fiche && S.pelote)) avecPelote(paraitre);
    else paraitre();
  }
  function fermer(): void {
    S.fondClair = null;
    jeton++;
    pret = null;
    tourner.arreter();
    const P0 = hote.pelote();
    if (P0?.acces.ou === 'partager') P0.acces.placer(false);
    vueP = null;
    srcOk = false;
    // l'image nette rend sa mémoire ; une demande en cours s'annule
    annuleNette?.();
    annuleNette = null;
    if (attenteN != null) h.annuleMinuteur(attenteN);
    attenteN = null;
    if (nette) nette.c.width = nette.c.height = 0;
    nette = null;
    oublierDoigts();
    if (retour != null) h.annuleImage(retour);
    retour = null;
    dire(false);
    G.fermer();
    fiche = null;
    // l'image à 3840 rend sa mémoire
    if (grand) grand.width = grand.height = 0;
    grand = null;
    oublierTampons();
  }
  surToucher(croix, fermer);
  nav.poser('partager', ouvrir);
  // ── LE MODE CHANGE À CHAUD (Tom, 16 déc. : une seule source du mode) — ce qui dépend du mode est jeté : la Toile rendue (`oublierTampons`), l'image
  // du partage (refaite au besoin, au repos : `perimer`), la Pelote nette et celle de l'Aura (leurs couleurs suivent le mode) ; le CADRAGE de la
  // Pelote (zoom, place, rotation : `S.zp`, `vueP`) est gardé. L'aperçu se refait en douceur (`changer` : l'ancien se replie sur le neuf, C-271) ;
  // la rangée FOND dit le fond du moment. Un partage déjà parti au système est une image figée (`toDataURL`) : il ne change pas.
  surMode(() => {
    if (sh.hidden) return;
    oublierTampons();
    grand = null;
    annuleNette?.();
    annuleNette = null;
    nette = null;
    srcOk = false;
    if (S.fondClair == null) {
      const p = panneau.querySelector<HTMLElement>('[data-reg="fond"] .petites');
      const b = p?.children[estClair() ? 1 : 0] as HTMLElement | undefined;
      if (p && b) un(p, b);
    }
    changer();
  });
  return {
    inviter,
    ouvrir,
    fermer,
    ouvert: G.ouvert,
    image,
    etat: () => ({
      sujet: sujet(),
      format: S.format,
      pret: pret != null,
      panneau: panneauOuvert,
      prepares,
      encodages: { ...encodages },
      folio,
      vue: vueP && { ...vueP },
      zp: { ...S.zp },
      zMax: zMax(),
      nette: !!nette && nette.cle === cleVue(),
      poils,
      /** les doigts que l'aperçu croit posés (C-359 suite : zéro au repos) */
      doigts: ptrs.size,
    }),
  };
}
