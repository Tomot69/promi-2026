/**
 * LE GUIDE DE FIN DE PARCOURS (lot 9, étape 3 ; le prototype : `lot-V141-GUIDE`, v141 → v204) — des flaques.
 *
 * Une seule fois, à la fin d'un premier parcours complet (la parole plantée, « Garder ta Toile » passé), au calme : l'accueil est flouté à l'avance
 * (4,8 pt) ; des flaques de ce flou naissent et couvrent l'écran (1,4 s) ; la phrase du Studio se trace ; une zone nette s'ouvre en flaques sur
 * l'icône du Studio, une flèche orange la désigne. Toucher ailleurs redit la phrase (C-277 : le Studio est OBLIGATOIRE) ; toucher le Studio l'ouvre
 * par-dessus le guide ; refermé (avec ou sans choix), la zone du Studio se referme, celle du + s'ouvre (le fond flouté refait si la Toile a changé,
 * C-166). Le + touché : le menu des natures s'ouvre par-dessus ; au retour, la clôture — « Étoffe ta Toile, et partage-la ! » sur Partager
 * (facultatif, v165–v166) ; puis « Le reste s'explore à ton rythme ! » avec trois zones nettes (l'Aura, l'Index, le Fil) ; un toucher ou 3 s, et
 * l'eau se retire (1,2 s). Le verrou (`promi_guide`) : « studio » tant qu'il n'a pas été vu (il reprend au lancement suivant), « 1 » ensuite.
 *
 * Le moteur des flaques (sa scène du guide, ses entourages, sa flèche) est le module repris ; le temps est celui de l'horloge unique ; les états
 * de l'app (un écran ouvert, un doigt posé) se demandent à leur propriétaire (`EnvGuide`), jamais à un point sondé (C-172, §7).
 */
import './guide.css';
import { horloge } from '../../animation/horloge.ts';
import { chargerFlaques } from '../../animation/flaques/flaques.ts';
import { chargerTrace, type ControleTrace } from '../../animation/trace/trace.ts';
import { calerPhase } from '../../animation/phase.ts';
import { PLIE } from '../../animation/plie.ts';
import { noterEtape } from '../../animation/releve.ts';
import { chevron, TRAIT_K, ORANGE_DEPART } from '../page-plus/trait.ts';
import { palette } from '../../design/jetons.ts';
import { REF_L, REF_H } from '../../design/taille.ts';
import { ajuste } from '../../metier/pelote-couleurs.ts';
import { TEXTES_GUIDE as T, CLES_GUIDE } from '../../textes/guide.ts';
import type { Facade } from '../../moteur/facade.ts';
import type { Magasin } from '../../etat/magasin.ts';
import type { Navigation } from '../../navigation/navigation.ts';

type Quoi = 'studio' | 'plus' | 'partage' | 'reste';
type Boite = [number, number, number, number];

/** ce que l'app dit au guide de son état — jamais deviné à l'écran */
export interface EnvGuide {
  /** l'écran ouvert par-dessus l'accueil ('' : aucun) — l'onboarding, une fiche, la page +, l'Index, le Fil, l'Aura, Partager, le Studio… */
  ecran(): string;
  /** les doigts posés à l'instant */
  doigts(): number;
  /** le menu des trois natures du + */
  menuOuvert(): boolean;
  ouvrirMenu(): void;
  /** le Studio : ouvert (il a la main), sorti (sa glissade de fermeture finie) */
  studioOuvert(): boolean;
  studioSorti(): boolean;
  /** la page + est à l'écran (montée, ou en train de monter) */
  pagePlusVue(): boolean;
  /** Partager est à l'écran */
  partagerVu(): boolean;
}

export interface Guide {
  /** la fin d'un premier parcours (ou « Revoir la présentation ») : le guide attend le calme */
  attend(rejeu?: boolean): void;
  actif(): boolean;
  etat(): {
    etat: string;
    attente: boolean;
    vu: string;
    couv: number;
    net: number;
    entier: boolean;
    trou: Trou | null;
    /** ce que montre la Toile maintenant, et ce que montre le fond flouté (C-166 : les deux se rejoignent) */
    sig: string;
    flouSig: string;
  };
}

interface Trou {
  x: number;
  y: number;
  w: number;
  h: number;
  b: Boite;
}
interface Zone {
  forme(x: number, y: number, t: number): number;
}
interface Entourage {
  boite: Boite;
  zone: Zone;
}
interface SceneGuide {
  couvre(u: number): void;
  net(u: number): void;
  peint(): void;
  cible(b: Boite, marge: number, graine: number, o: Record<string, unknown>): Entourage;
  ent: unknown;
  fl: unknown;
  flou: unknown;
  fleche(f: unknown): void;
  sansCible(): void;
  respire?(t: number): void;
  zones(L: unknown[]): void;
  tire(b: boolean): void;
  R: { creux: unknown[]; nx: number; ny: number };
}
interface FlaquesGuide {
  Scene(cv: HTMLCanvasElement, o: Record<string, unknown>): SceneGuide;
  floute(c: HTMLCanvasElement, sigma: number): HTMLCanvasElement;
  avecAir?(b: Boite, air: unknown): Boite;
  GUIDE: Record<string, number | undefined>;
}
type Ctl = ControleTrace & { part?: Promise<unknown>; fini?: boolean };

const CLE = 'promi_guide';
const RETOUR = 450;
const FERME_R = 240;
const OUVRE_R = 400;
const COUVRE_C = 400;
/** la zone nette de la clôture s'ouvre en 360 ms (v169b) : la durée de ce qui se déplie, une seule source (C-348) */
const OUVRE_C = PLIE.duree;
const ATT_CALME = 150;
/** la palette de base (Ingénu), dans son ordre : bleu, rose, lilas, crème dalle (C-221 : S·T·U·D·I·O = bleu, rose, lilas, rose, bleu, rose) */
const PAL = [palette.bleu45, palette.framboise54, palette.mauve77, palette.creme922] as const;

function reduit(): boolean {
  try {
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function monterGuide(dv: HTMLElement, facade: Facade, magasin: Magasin, nav: Navigation, env: EnvGuide): Guide {
  const h = horloge();
  const F = chargerFlaques() as unknown as FlaquesGuide;
  const GD = F.GUIDE;
  const COUVRE = GD['COUVRE'] ?? 1400;
  const OUVRE = GD['OUVRE'] ?? 700;
  const FERME = GD['FERME'] ?? 700;
  const RETIRE = GD['RETIRE'] ?? 1200;
  const FLOU = GD['FLOU'] ?? 4.8;
  const W = (): number => dv.offsetWidth || REF_L;
  const H = (): number => dv.offsetHeight || REF_H;
  const k = (): number => dv.getBoundingClientRect().width / (dv.offsetWidth || 1) || 1;
  const $ = (i: string): HTMLElement | null => document.getElementById(i);
  const vu0 = (): string => magasin.etat().autres[CLE] ?? '';
  const noter = (v: string): void => {
    magasin.noterGuide(v);
  };

  // ── L'ÉTAT ──
  let etat: string | null = null;
  let attente: { rejeu: boolean } | null = null;
  let tAcc = 0;
  let trou: Trou | null = null;
  let tVu = 0;
  let vuStudio = false;
  let SC: SceneGuide | null = null;
  let jeu = 0;
  let uC = 0;
  let uN = 0;
  let vivAv: boolean | null = null;
  let traceCtl: Ctl | null = null;
  let tLibre = 0;
  let tDoigt = -Infinity;
  for (const n of ['pointerdown', 'pointerup', 'pointermove', 'wheel', 'keydown'] as const)
    document.addEventListener(
      n,
      () => {
        tDoigt = h.maintenant();
      },
      { capture: true, passive: true },
    );
  const FAIT: Partial<Record<Quoi, boolean>> = {};
  const saute = (q: Quoi): Quoi => (q === 'studio' && FAIT.studio ? 'plus' : q);
  h.intervalle(() => {
    if (env.studioOuvert()) FAIT.studio = true;
    if (env.pagePlusVue() || env.menuOuvert()) FAIT.plus = true;
  }, 120);

  /** l'accueil seul à l'écran (aucun écran par-dessus, pas l'onboarding) */
  const accueil = (): boolean => env.ecran() === '';
  /** le calme : la Toile ne tourne plus, aucun doigt, 250 ms depuis le dernier toucher */
  const calme = (): boolean => !facade.bouge() && !env.doigts() && h.maintenant() - tDoigt > 250;
  /** ce qui empêche le guide de partir (C-268) : un écran, le menu des natures, un doigt, la Toile qui bouge */
  const occupe = (): string => {
    const e = env.ecran();
    if (e) return e;
    if (env.menuOuvert()) return 'natures';
    if (env.doigts()) return 'doigt';
    if (facade.bouge()) return 'toile';
    return '';
  };

  // ── LES BOÎTES ──
  const boite = (e: Element): Boite => {
    const D = dv.getBoundingClientRect();
    const kk = k();
    const r = e.getBoundingClientRect();
    return [(r.left - D.left) / kk, (r.top - D.top) / kk, r.width / kk, r.height / kk];
  };
  /** ce qu'on VOIT d'une entrée de la barre : son icône et son mot */
  const vu = (cible: Element): Boite => {
    const D = dv.getBoundingClientRect();
    const kk = k();
    let x0 = 1e9;
    let x1 = -1e9;
    let y0 = 1e9;
    let y1 = -1e9;
    for (const e of cible.querySelectorAll('svg, .l, .acc-l')) {
      const q = e.getBoundingClientRect();
      if (q.width < 2) continue;
      x0 = Math.min(x0, (q.left - D.left) / kk);
      x1 = Math.max(x1, (q.right - D.left) / kk);
      y0 = Math.min(y0, (q.top - D.top) / kk);
      y1 = Math.max(y1, (q.bottom - D.top) / kk);
    }
    return x1 > x0 ? [x0, y0, x1 - x0, y1 - y0] : boite(cible);
  };
  const dans = (e: HTMLElement | null): { b: Boite; r: number; retrait: number } | null => {
    if (!e) return null;
    const b = boite(e);
    if (b[2] < 20) return null;
    return { b, r: Math.min(b[3] / 2, parseFloat(getComputedStyle(e).borderTopLeftRadius) || b[3] / 2), retrait: 5 };
  };
  const dansBarre = (): ReturnType<typeof dans> => dans($('accBarre'));
  const dansPlateau = (): ReturnType<typeof dans> => dans($('accPlat'));
  const avecAir = (b: Boite, air: unknown): Boite => (F.avecAir ? F.avecAir(b, air) : b);
  function cible(quoi: Quoi): { b: Boite; marge: number; o: Record<string, unknown> } | null {
    const st = $('studioBtn');
    const pl = $('createBtn');
    if (!st || !pl) return null;
    if (quoi === 'studio') {
      const b = vu(st);
      if (b[2] < 2) return null;
      const bb = avecAir(b, GD['AIR_STUDIO']);
      let pr = 10;
      // v147 (§10.2) : à droite, la marge s'arrête 0,8 pt avant l'icône de l'Aura
      const au = $('souffleBtn');
      if (au) {
        const va = vu(au);
        if (va[2] > 2) pr = Math.max(6, Math.min(10, va[0] - (bb[0] + bb[2]) - 0.8));
      }
      return { b: bb, marge: GD['MARGE_STUDIO'] ?? 5, o: { creux: 4, plafond: [10, 10, pr, 10], dans: dansBarre() } };
    }
    if (quoi === 'partage') {
      const sh = $('shareBtn');
      if (!sh) return null;
      const bs = vu(sh);
      if (bs[2] < 2) return null;
      // v165 (C-203) : à droite, elle s'arrête 0,8 pt avant l'icône des Réglages ; 5 pt en deçà du contour du plateau
      let pd = 10;
      const rg = $('settingsBtn');
      if (rg) {
        const v = vu(rg);
        if (v[2] > 2) pd = Math.max(4, Math.min(10, v[0] - (bs[0] + bs[2]) - 0.8));
      }
      return {
        b: bs,
        marge: GD['MARGE_PLUS'] ?? 5,
        o: { creux: 4, plafond: [10, 10, pd, 10], dans: dansPlateau(), marge0: 7, lobe: 2.3 },
      };
    }
    const p = boite(pl);
    if (p[2] < 8) return null;
    // v153 (Q553, C-163) : autour du +, la marge va de 4 à 10 pt
    return { b: p, marge: GD['MARGE_PLUS'] ?? 5, o: { creux: 4, rond: 1, dans: dansBarre(), marge0: 7, lobe: 2.3 } };
  }

  // ── L'ACCUEIL, FLOUTÉ À L'AVANCE : la Toile rendue par le moteur, le plateau et la barre repeints nœud par nœud à leurs styles calculés ──
  function accueilImage(): Promise<HTMLCanvasElement> {
    const Wd = W();
    const Hd = H();
    const c = document.createElement('canvas');
    c.width = Wd;
    c.height = Hd;
    const x = c.getContext('2d')!;
    const D = dv.getBoundingClientRect();
    const kk = k();
    const P: Promise<void>[] = [];
    const R = (e: Element): Boite => {
      const q = e.getBoundingClientRect();
      return [(q.left - D.left) / kk, (q.top - D.top) / kk, q.width / kk, q.height / kk];
    };
    const opaque = (col: string): boolean => {
      const m = /rgba?\(([^)]+)\)/.exec(col || '');
      if (!m) return false;
      const p = m[1]!.split(',');
      return p.length < 4 || parseFloat(p[3]!) > 0.02;
    };
    const rond = (X: number, Y: number, Wb: number, Hb: number, r0: number): void => {
      const r = Math.max(0, Math.min(r0, Wb / 2, Hb / 2));
      x.beginPath();
      x.moveTo(X + r, Y);
      x.arcTo(X + Wb, Y, X + Wb, Y + Hb, r);
      x.arcTo(X + Wb, Y + Hb, X, Y + Hb, r);
      x.arcTo(X, Y + Hb, X, Y, r);
      x.arcTo(X, Y, X + Wb, Y, r);
      x.closePath();
    };
    const rayon = (cs: CSSStyleDeclaration, Wb: number, Hb: number): number => {
      const v = cs.borderTopLeftRadius || '0';
      return v.includes('%') ? (parseFloat(v) / 100) * Math.min(Wb, Hb) : parseFloat(v) || 0;
    };
    const image = (src: string, b: Boite): void => {
      P.push(
        new Promise((ok) => {
          const im = new Image();
          im.onload = () => {
            try {
              x.drawImage(im, b[0], b[1], b[2], b[3]);
            } catch {
              /* rien */
            }
            ok();
          };
          im.onerror = () => {
            ok();
          };
          im.src = src;
        }),
      );
    };
    const caisse = (cs: CSSStyleDeclaration, b: Boite): void => {
      const r = rayon(cs, b[2], b[3]);
      const bw = parseFloat(cs.borderTopWidth) || 0;
      if (opaque(cs.backgroundColor)) {
        rond(b[0], b[1], b[2], b[3], r);
        x.fillStyle = cs.backgroundColor;
        x.fill();
      }
      if (bw > 0.2 && cs.borderTopStyle !== 'none' && opaque(cs.borderTopColor)) {
        rond(b[0] + bw / 2, b[1] + bw / 2, b[2] - bw, b[3] - bw, Math.max(0, r - bw / 2));
        x.lineWidth = bw;
        x.strokeStyle = cs.borderTopColor;
        x.stroke();
      }
    };
    const pseudo = (e: Element, quel: string, b: Boite): void => {
      const cs = getComputedStyle(e, quel);
      const ct = cs.content;
      if (!ct || ct === 'none' || ct === 'normal') return;
      const w = parseFloat(cs.width);
      const hh = parseFloat(cs.height);
      if (!(w > 0 && hh > 0)) return;
      let l = parseFloat(cs.left);
      let t = parseFloat(cs.top);
      if (isNaN(l)) l = (b[2] - w) / 2;
      if (isNaN(t)) t = (b[3] - hh) / 2;
      caisse(cs, [b[0] + l, b[1] + t, w, hh]);
    };
    const dessin = (svg: SVGElement): void => {
      const b = R(svg);
      if (b[2] < 1 || b[3] < 1) return;
      const s = svg.cloneNode(true) as SVGElement;
      const A = svg.querySelectorAll('*');
      const B2 = s.querySelectorAll('*');
      s.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      s.setAttribute('width', String(b[2]));
      s.setAttribute('height', String(b[3]));
      s.style.color = getComputedStyle(svg).color;
      for (let z = 0; z < A.length && z < B2.length; z++) {
        const qa = getComputedStyle(A[z]!);
        B2[z]!.setAttribute('stroke', qa.stroke);
        B2[z]!.setAttribute('fill', qa.fill);
        B2[z]!.setAttribute('stroke-width', qa.strokeWidth);
        B2[z]!.removeAttribute('style');
        B2[z]!.removeAttribute('class');
      }
      try {
        image('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(s)), b);
      } catch {
        /* rien */
      }
    };
    const texte = (n: Text, cs: CSSStyleDeclaration): void => {
      let t = n.nodeValue ?? '';
      if (!t.trim()) return;
      const rg = document.createRange();
      rg.selectNodeContents(n);
      const q = rg.getBoundingClientRect();
      if (q.width < 1) return;
      if (cs.textTransform === 'uppercase') t = t.toUpperCase();
      x.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      x.fillStyle = cs.color;
      x.textBaseline = 'middle';
      x.textAlign = 'center';
      x.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
      x.fillText(t.trim(), (q.left - D.left) / kk + q.width / kk / 2, (q.top - D.top) / kk + q.height / kk / 2);
    };
    const noeud = (e: Element): void => {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      const b = R(e);
      if (b[2] < 0.5 || b[3] < 0.5) return;
      if (e.namespaceURI === 'http://www.w3.org/2000/svg') {
        dessin(e as SVGElement);
        return;
      }
      caisse(cs, b);
      pseudo(e, '::before', b);
      pseudo(e, '::after', b);
      for (let ch = e.firstChild; ch; ch = ch.nextSibling) {
        if (ch.nodeType === 3) texte(ch as Text, cs);
        else if (ch.nodeType === 1) noeud(ch as Element);
      }
    };
    x.fillStyle = dv.classList.contains('light') ? palette.toileFondClair : palette.seiche10;
    x.fillRect(0, 0, Wd, Hd);
    // la Toile rendue par le moteur, vue de l'écran (C-166 : sous le Studio, le canevas de l'accueil n'est pas repeint)
    const tc = facade.toileCanevas();
    if (tc?.width) {
      const tb = R(tc);
      const rc = document.createElement('canvas');
      let src: HTMLCanvasElement = tc;
      try {
        if (facade.rendre(rc, tc.width / Math.max(1, tb[2]), dv.classList.contains('light'), true)) src = rc;
      } catch {
        /* le canevas tel qu'il est */
      }
      x.drawImage(src, tb[0], tb[1], tb[2], tb[3]);
    }
    for (const e of [$('accPlat'), $('accBarre'), $('accRappel')])
      if (e)
        try {
          noeud(e);
        } catch {
          /* rien */
        }
    return Promise.all(P).then(() => c);
  }

  // ── LA SCÈNE ──
  function retire(): void {
    jeu++;
    try {
      traceCtl?.stop();
    } catch {
      /* rien */
    }
    traceCtl = null;
    $('guide')?.remove();
    dv.classList.remove('guide-studio', 'guide-plus', 'guide-partage', 'guide-menu');
    trou = null;
    SC = null;
    uC = 0;
    uN = 0;
    if (vivAv !== null) {
      facade.vivantOff(vivAv);
      vivAv = null;
    }
  }
  const couv = (u: number): void => {
    uC = u;
    SC?.couvre(u);
    $('guide')?.setAttribute('data-couv', u.toFixed(3));
  };
  const net = (u: number): void => {
    uN = u;
    SC?.net(u);
    $('guide')?.setAttribute('data-net', u.toFixed(3));
  };
  function joue(ms: number, a: number, b: number, pose: (u: number) => void): Promise<boolean> {
    const id = jeu;
    return new Promise((ok) => {
      if (reduit() || ms <= 0) {
        pose(b);
        SC?.peint();
        ok(id === jeu);
        return;
      }
      const t0 = h.maintenant();
      const f = (): void => {
        if (id !== jeu || !SC) {
          ok(false);
          return;
        }
        const u = Math.min(1, (h.maintenant() - t0) / ms);
        pose(a + (b - a) * u);
        SC.peint();
        if (u < 1) h.image(f);
        else ok(true);
      };
      h.image(f);
    });
  }

  // ── LA PHRASE : les mots de Tom, tels quels ; ses mots-clés et ses noms de nature enveloppés, jamais changés ──
  const TL = (): ReturnType<typeof chargerTrace> | null => {
    try {
      return chargerTrace();
    } catch {
      return null;
    }
  };
  const colorer = (e: HTMLElement, c: string): HTMLElement => {
    e.style.color = c;
    e.style.webkitTextFillColor = c;
    return e;
  };
  const mk = (tag: string, cls: string, txt?: string): HTMLElement => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  };
  function phrase(quoi: Quoi): HTMLElement {
    const p = mk('div', '');
    p.id = 'guidePhrase';
    p.dataset['eng'] = 'guide-phrase';
    const t = T[quoi];
    const clairA = dv.classList.contains('light');
    if (quoi === 'reste') {
      // v166, v167 (C-203 §2, §3.1) : entièrement en PromiLate, une couleur — le cobalt, dans les deux thèmes ; le « À » composé
      const r = colorer(mk('i', 'gd-cle gd-reste'), palette.cobalt50);
      r.setAttribute('aria-label', t);
      for (const ch of t) {
        if (ch === 'à' || ch === 'À') {
          const a = mk('span', 'gd-agr', 'A');
          const acc = mk('span', 'gd-grave', '’');
          acc.setAttribute('aria-hidden', 'true');
          a.append(acc);
          r.append(a);
        } else r.append(ch);
      }
      p.append(r);
      return p;
    }
    const nats: Record<string, 'promi' | 'chiche' | 'cercle'> = { Promi: 'promi', Chiche: 'chiche', Cercle: 'cercle' };
    const mots = [...CLES_GUIDE[quoi], ...(quoi === 'plus' ? Object.keys(nats) : [])];
    const lettre = /[A-Za-zÀ-ÿ]/;
    let i = 0;
    let brut = '';
    const vide = (): void => {
      if (brut) p.append(brut);
      brut = '';
    };
    while (i < t.length) {
      const pris = mots.find(
        (w) => t.startsWith(w, i) && !lettre.test(t.charAt(i + w.length)) && !(i > 0 && lettre.test(t.charAt(i - 1))),
      );
      if (!pris) {
        brut += t.charAt(i);
        i++;
        continue;
      }
      vide();
      const n = nats[pris];
      if (n) {
        // v149 (C-124) en clair, v152 (C-162) en sombre : chaque nature dans sa couleur
        let col: string;
        if (clairA)
          col =
            n === 'promi'
              ? palette.cobalt50
              : `rgb(${ajuste(n === 'chiche' ? [255, 184, 210] : [201, 168, 245], [223, 202, 164], 5).join(', ')})`;
        else col = n === 'promi' ? palette.bleu45 : n === 'chiche' ? palette.framboise54 : palette.mauve77;
        const e = colorer(mk('i', 'gd-nat', pris), col);
        e.dataset['n'] = n;
        p.append(e);
      } else if (pris === 'monde' || pris === 'partage-la') {
        // v148 (C-145), v165 : lilas — #8363AA en clair, #C9A8F5 en sombre
        p.append(
          colorer(
            mk('i', `gd-cle gd-${pris === 'monde' ? 'monde' : 'partage'}`, pris),
            clairA ? palette.lilasGuideClair : palette.mauve77,
          ),
        );
      } else if (pris === 'Studio') {
        // v169 (C-204) : les six lettres aux couleurs EXACTES de la palette de base, dans les deux thèmes
        const e = mk('i', 'gd-cle gd-studio');
        for (let li = 0; li < pris.length; li++)
          e.append(colorer(mk('i', 'gd-l', pris.charAt(li)), PAL[li === 3 ? 1 : li % 4]!));
        p.append(e);
      } else {
        // v152 (C-162) : « commence », « Toile » — cobalt en clair (la règle), bleu clair en sombre
        const e = mk('i', 'gd-cle', pris);
        if (!clairA) colorer(e, palette.bleu45);
        p.append(e);
      }
      i += pris.length;
    }
    vide();
    return p;
  }
  function batiPhrase(g: HTMLElement, quoi: Quoi): HTMLElement {
    const p = phrase(quoi);
    for (const e of p.querySelectorAll<HTMLElement>('*')) e.dataset['eng'] = 'guide-phrase';
    g.appendChild(p);
    const hh = p.offsetHeight || 80;
    // v149 (C-145) : centre 252 pt (sur 844) ; v165 (C-203) : la phrase 2 au centre de l'écran (422)
    const c = ((quoi === 'reste' ? 422 : 252) * H()) / REF_H;
    p.style.top = `${String(Math.round(c - hh / 2))}px`;
    return p;
  }
  const PARTS: Array<{ fin: Promise<void>; ctl?: Ctl | null; acc?: number }> = [];
  let POSE_ATT = 0;
  const enTransition = (): boolean => !!((traceCtl && !traceCtl.fini) || PARTS.length || POSE_ATT);
  /** C-279, C-284 : la phrase qui part se détrace (son tracé, s'il n'a pas fini, finit d'abord plus vite) ; ses styles figés en ligne */
  function partPhrase(sec?: boolean): void {
    const av = $('guidePhrase');
    const tc = traceCtl;
    traceCtl = null;
    if (!av) return;
    const tl = TL();
    if (sec || !tl || reduit() || !av.getClientRects().length) {
      try {
        tc?.stop();
      } catch {
        /* rien */
      }
      av.remove();
      return;
    }
    if (tc?.fini)
      try {
        tc.stop();
      } catch {
        /* rien */
      }
    // ses styles figés AVANT de quitter #guidePhrase (les règles du guide le visent)
    const PROPS = [
      'font-family',
      'font-size',
      'font-weight',
      'font-style',
      'line-height',
      'letter-spacing',
      'color',
      '-webkit-text-fill-color',
      'text-transform',
      'text-align',
      'text-wrap',
      'white-space',
      'transform',
      'position',
      'top',
      'left',
      'width',
      'display',
    ];
    const fig = [av, ...av.querySelectorAll<HTMLElement>('*')].map((e) => {
      const c = getComputedStyle(e);
      return [e, PROPS.map((p) => [p, c.getPropertyValue(p)] as const)] as const;
    });
    const repose = (): void => {
      for (const [e, v] of fig) for (const [p, x] of v) if (x) e.style.setProperty(p, x, 'important');
    };
    repose();
    av.removeAttribute('id');
    av.classList.add('gd-part');
    let r!: () => void;
    const P: { fin: Promise<void>; ctl?: Ctl | null; acc?: number } = { fin: new Promise<void>((ok) => (r = ok)) };
    PARTS.push(P);
    let fait = false;
    const f = (): void => {
      if (fait) return;
      fait = true;
      av.remove();
      const i = PARTS.indexOf(P);
      if (i >= 0) PARTS.splice(i, 1);
      r();
    };
    const lance = (): void => {
      if (fait) return;
      repose();
      try {
        P.ctl = tl.trace(av, null, { inverse: true, depart: 'h', surFin: f });
        if (P.acc) P.ctl.accelere?.(P.acc);
      } catch {
        f();
      }
      h.minuteur(f, 3500);
    };
    if (tc && !tc.fini) {
      P.ctl = tc;
      tc.accelere?.(3);
      tc.fin.then(() => {
        P.ctl = null;
        lance();
      }, lance);
      h.minuteur(() => {
        if (!P.ctl || P.ctl === tc) lance();
      }, 3000);
    } else
      h.image(() => {
        h.image(lance);
      });
  }
  const accelere = (): void => {
    traceCtl?.accelere?.(3);
    for (const P of PARTS) {
      P.acc = 2;
      P.ctl?.accelere?.(P.ctl === traceCtl ? 3 : 2);
    }
  };
  function quandLibre(fn: () => void): void {
    const id = jeu;
    const t0 = h.maintenant();
    const f = (): void => {
      if (id !== jeu || !$('guide')) return;
      if (enTransition() && h.maintenant() - t0 < 4000) {
        h.image(f);
        return;
      }
      fn();
    };
    f();
  }
  const partisFinis = (): Promise<unknown> => Promise.all(PARTS.map((p) => p.fin));
  function posePhrase(g: HTMLElement, quoi: Quoi, pret?: HTMLElement | null): HTMLElement {
    const p = pret ? g.appendChild(pret) : batiPhrase(g, quoi);
    const tl = TL();
    if (!tl || reduit()) return p;
    const trace = (): void => {
      try {
        traceCtl = tl.trace(p, null, { depart: 'h' });
      } catch {
        traceCtl = null;
      }
    };
    if (PARTS.length) {
      // C-284 : l'ancienne phrase part d'abord
      POSE_ATT++;
      p.style.setProperty('visibility', 'hidden', 'important');
      const id0 = jeu;
      void partisFinis().then(() => {
        POSE_ATT = Math.max(0, POSE_ATT - 1);
        if (!p.isConnected || id0 !== jeu) return;
        p.style.removeProperty('visibility');
        trace();
      });
    } else trace();
    return p;
  }
  /** v148 (C-146), C-277 : toucher ailleurs à l'étape du Studio redit sa phrase (détracée, puis tracée) */
  let RAP = false;
  function rappel(quoi: Quoi): void {
    const g = $('guide');
    if (!g || etat !== quoi) return;
    g.dataset['rappels'] = String((+(g.dataset['rappels'] ?? 0) || 0) + 1);
    if (RAP) return;
    try {
      traceCtl?.stop();
    } catch {
      /* rien */
    }
    traceCtl = null;
    const av = $('guidePhrase');
    const id = jeu;
    const tl = TL();
    const neuf = (): void => {
      RAP = false;
      if (id !== jeu || etat !== quoi || !$('guide')) return;
      $('guidePhrase')?.remove();
      posePhrase(g, quoi);
    };
    if (!av || !tl || reduit()) {
      neuf();
      return;
    }
    RAP = true;
    try {
      tl.trace(av, null, { inverse: true, surFin: neuf });
    } catch {
      neuf();
    }
    h.minuteur(() => {
      if (RAP) neuf();
    }, 3000);
  }
  function deshabille(sec?: boolean): void {
    partPhrase(sec);
    $('guideCible')?.remove();
  }

  // ── LA FLÈCHE (C-205) : la goutte de la page + au repos, la pointe 1 pt dans la zone nette, qui clignote avec le I de PROMI ──
  function fleche(g: HTMLElement, quoi: Quoi, c: { b: Boite }, ent: Entourage): void {
    const cf = $('guideFleche') as HTMLCanvasElement | null;
    if (!SC) return;
    if (!cf || quoi === 'reste') {
      SC.fleche(null);
      g.removeAttribute('data-fleche');
      return;
    }
    const p = $('guidePhrase');
    const py = p ? (parseFloat(p.style.top) || 0) + (p.offsetHeight || 80) / 2 : (252 * H()) / REF_H;
    const px = W() / 2;
    const b = c.b;
    const cx = b[0] + b[2] / 2;
    const cy = b[1] + b[3] / 2;
    const dx = cx - px;
    const dy = cy - py;
    const L = Math.hypot(dx, dy) || 1;
    const ux = dx / L;
    const uy = dy / L;
    let s0 = 0;
    for (let s = 0; s < L; s += 0.5)
      if (ent.zone.forme(cx - ux * s, cy - uy * s, 0) > 0) {
        s0 = Math.max(0, s - 1);
        break;
      }
    const K = TRAIT_K;
    const ep = 10 * K;
    const kk = ep / 10;
    const tx = cx - ux * s0;
    const ty = cy - uy * s0;
    const ang = Math.atan2(uy, ux);
    const Wd = REF_L;
    const XQ = -(96.3 - 9 * kk);
    const XB = -ep * 0.15;
    const RL0 = Wd * 0.11 - ep * 0.15;
    const R0 = ep * 2.2 + (ep * 0.15 - ep * 2.2) * ((Wd * 0.03) / (Wd * 0.03 + RL0));
    const R1 = ep * 0.15;
    const lg = (u: number): number =>
      (R0 + (R1 - R0) * u) * Math.pow(Math.sin((Math.min(1, u / 0.28) * Math.PI) / 2), 0.5);
    // v168b : un seul arc, 4,7 à 4,9 pt sur l'encre, du même côté pour les trois
    const C2 = (4 * 6) / (96.3 * 96.3);
    const TH = Math.atan(C2 * -XQ);
    let PH = ang - TH * 0.4;
    let TA = ang + TH * 0.6;
    const yz = (xx: number): number => C2 * xx * (xx - XQ);
    // v168c (C-205) : la flèche du Studio tourne autour de sa pointe jusqu'à ce que sa queue soit 20 pt plus à droite
    if (quoi === 'studio') {
      const qx = (Dd: number): number => tx - Math.cos(TA + Dd) * 9 * kk + XQ * Math.cos(PH + Dd);
      const q0 = qx(0);
      let Dd = 0;
      const sD = qx(0.01) > q0 ? 1 : -1;
      while (Math.abs(Dd) < 0.5 && Math.abs(qx(Dd) - q0) < 20) Dd += sD * 0.002;
      PH += Dd;
      TA += Dd;
    }
    const ox = tx - Math.cos(TA) * 9 * kk;
    const oy = ty - Math.sin(TA) * 9 * kk;
    const X: number[] = [];
    const Y: number[] = [];
    const cP = Math.cos(PH);
    const sP = Math.sin(PH);
    for (const q of [
      [XQ - R0 / 2, -R0 / 2],
      [XQ - R0 / 2, R0 / 2],
      [XQ / 2, -R0 / 2 - (C2 * XQ * XQ) / 4],
      [XQ / 2, R0 / 2],
      [12 * kk, -14 * kk],
      [12 * kk, 14 * kk],
    ] as const) {
      X.push(ox + q[0] * cP - q[1] * sP);
      Y.push(oy + q[0] * sP + q[1] * cP);
    }
    const x0 = Math.min(...X);
    const x1 = Math.max(...X);
    const y0 = Math.min(...Y);
    const y1 = Math.max(...Y);
    SC.fleche({
      cv: cf,
      dens: 3,
      boite: [x0, y0, x1 - x0, y1 - y0],
      gr: ((Date.now() & 0xffff) | 1) * 3 + 7,
      dessine: (gc: CanvasRenderingContext2D) => {
        gc.save();
        gc.translate(ox, oy);
        gc.rotate(PH);
        gc.fillStyle = ORANGE_DEPART;
        const nG = 72;
        const hG: [number, number][] = [];
        const bG: [number, number][] = [];
        for (let iG = 0; iG <= nG; iG++) {
          const uG = iG / nG;
          const xG = XQ + (XB - XQ) * uG;
          const eG = lg(uG) / 2;
          const dG = yz(xG + 0.5) - yz(xG - 0.5);
          const LG = Math.sqrt(1 + dG * dG);
          hG.push([xG - (dG / LG) * eG, yz(xG) + eG / LG]);
          bG.push([xG + (dG / LG) * eG, yz(xG) - eG / LG]);
        }
        gc.beginPath();
        gc.moveTo(hG[0]![0], hG[0]![1]);
        for (let iG = 1; iG < hG.length; iG++) gc.lineTo(hG[iG]![0], hG[iG]![1]);
        for (let iG = bG.length - 1; iG >= 0; iG--) gc.lineTo(bG[iG]![0], bG[iG]![1]);
        gc.closePath();
        gc.fill();
        chevron(gc, yz, 0, ep, ORANGE_DEPART);
        gc.restore();
      },
    });
    // v167 : elle clignote avec le I de PROMI (sa phase recopiée) ; réduit : fixe
    cf.classList.add('clignote');
    const blink = (e: Element | null): Animation | undefined =>
      e?.getAnimations().find((a) => (a as CSSAnimation).animationName === 'promiBlink');
    calerPhase(blink(cf), blink(document.querySelector('#accPlat .acc-mm i')));
    g.dataset['fleche'] = JSON.stringify({
      pointe: [+tx.toFixed(1), +ty.toFixed(1)],
      angle: +((ang * 180) / Math.PI).toFixed(1),
      cible: [+cx.toFixed(1), +cy.toFixed(1)],
      boite: [+x0.toFixed(1), +y0.toFixed(1), +(x1 - x0).toFixed(1), +(y1 - y0).toFixed(1)],
    });
  }

  // ── L'HABILLAGE D'UNE ÉTAPE : la phrase, la zone nette (son entourage), le bouton invisible, la flèche ──
  let PRE: { quoi: Quoi; sc: SceneGuide; ent: Entourage } | null = null;
  function preCible(quoi: Quoi): void {
    PRE = null;
    const c = cible(quoi);
    if (!c || !SC) return;
    PRE = { quoi, sc: SC, ent: SC.cible(c.b, c.marge, (Date.now() & 0xffff) | 1, c.o) };
  }
  function habille(g: HTMLElement, quoi: Quoi, sec?: boolean): boolean {
    deshabille(sec);
    const c = cible(quoi);
    if (!c || !SC) return false;
    g.dataset['guide'] = quoi;
    dv.classList.remove('guide-studio', 'guide-plus', 'guide-partage');
    dv.classList.add(`guide-${quoi}`);
    posePhrase(g, quoi);
    const ent =
      PRE && PRE.quoi === quoi && PRE.sc === SC && SC.ent === PRE.ent
        ? PRE.ent
        : SC.cible(c.b, c.marge, (Date.now() & 0xffff) | 1, c.o);
    PRE = null;
    const eb = ent.boite;
    trou = { x: eb[0] + eb[2] / 2, y: eb[1] + eb[3] / 2, w: eb[2], h: eb[3], b: c.b };
    const bt = mk('div', '');
    bt.id = 'guideCible';
    bt.dataset['eng'] = 'guide-cible';
    bt.setAttribute('role', 'button');
    bt.tabIndex = 0;
    bt.setAttribute('aria-label', quoi === 'studio' ? T.ariaStudio : quoi === 'partage' ? T.ariaPartage : T.ariaPlus);
    Object.assign(bt.style, {
      position: 'absolute',
      left: `${eb[0].toFixed(1)}px`,
      top: `${eb[1].toFixed(1)}px`,
      width: `${eb[2].toFixed(1)}px`,
      height: `${eb[3].toFixed(1)}px`,
      borderRadius: `${(Math.min(eb[2], eb[3]) / 2).toFixed(1)}px`,
      margin: '0',
      padding: '0',
      background: 'transparent',
    });
    g.appendChild(bt);
    try {
      fleche(g, quoi, c, ent);
    } catch {
      /* rien */
    }
    return true;
  }
  function etape(quoi: Quoi, pose: boolean, ouvre?: number): Promise<boolean> {
    const g = $('guide');
    if (!g || !SC) return Promise.resolve(false);
    if (!habille(g, quoi)) {
      retire();
      etat = null;
      return Promise.resolve(false);
    }
    etat = quoi;
    net(0);
    if (pose) {
      net(1);
      SC.peint();
      respire(quoi);
      return Promise.resolve(true);
    }
    // v175b (C-203) : la zone et la flèche partent avec la plume (1,2 s au plus)
    const j0 = jeu;
    const tc = !reduit() && traceCtl?.part ? traceCtl : null;
    const attend = tc
      ? Promise.race([tc.part, new Promise((r) => h.minuteur(r, 1200))]).then(() => j0 === jeu)
      : Promise.resolve(true);
    return attend.then((ok0) => {
      if (!ok0 || !SC) return false;
      return joue(ouvre ?? OUVRE, 0, 1, net).then((ok) => {
        if (ok) respire(quoi);
        return ok;
      });
    });
  }
  /** v147 (§10.2) : la zone ouverte respire, très légèrement, une image sur deux */
  function respire(quoi: Quoi): void {
    if (reduit() || !SC?.respire) return;
    const id = jeu;
    const t0 = h.maintenant();
    let n = 0;
    const f = (): void => {
      if (id !== jeu || etat !== quoi || !SC || uN < 1) return;
      if (n++ % 2 === 0) {
        SC.respire!((h.maintenant() - t0) / 1000);
        SC.peint();
      }
      h.image(f);
    };
    h.image(f);
  }

  // ── LE TOUCHER ──
  function touche(cx: number, cy: number): void {
    const g = $('guide');
    if (!g || etat === 'part' || etat === 'prepare' || etat === 'couvre' || etat === 'vers-plus') return;
    // C-284 : pendant une transition, le toucher l'accélère, et UNE avance est gardée pour après
    if (enTransition() || etat === 'vers-reste') {
      accelere();
      if (!g.dataset['attend']) {
        g.dataset['attend'] = '1';
        quandLibre(() => {
          delete g.dataset['attend'];
          if (etat !== 'vers-reste') touche(cx, cy);
        });
      }
      return;
    }
    const D = dv.getBoundingClientRect();
    const q = k();
    const x = (cx - D.left) / q;
    const y = (cy - D.top) / q;
    if (etat === 'reste') {
      finCloture();
      return;
    }
    if (etat === 'vers-partage' || etat === 'au-partage') return;
    if (trou && Math.abs(x - trou.x) <= trou.w / 2 + 4 && Math.abs(y - trou.y) <= trou.h / 2 + 4) {
      if (etat === 'studio') versStudio();
      else if (etat === 'plus') versPlus();
      else if (etat === 'partage') versPartage();
      return;
    }
    if (etat === 'studio') {
      rappel('studio');
      return;
    }
    if (etat === 'au-studio') return;
    if (etat === 'plus') {
      versCloture();
      return;
    }
    if (etat === 'partage') {
      phraseReste(false);
      return;
    }
    finir();
  }

  // ── LES ÉTAPES ──
  let CACHE: { net: HTMLCanvasElement; flou: unknown; sig: string } | null = null;
  let SIG0: string | null = null;
  function montre(quoi0: Quoi, vite?: boolean): boolean {
    const quoi = saute(quoi0);
    if (quoi0 === 'studio' && quoi !== 'studio') noter('1');
    retire();
    const id = ++jeu;
    etat = 'prepare';
    const g = mk('div', '');
    g.id = 'guide';
    g.dataset['eng'] = 'guide';
    g.dataset['etape'] = quoi;
    dv.appendChild(g);
    const cv = document.createElement('canvas');
    cv.id = 'guideEau';
    cv.dataset['eng'] = 'guide-eau';
    cv.setAttribute('aria-hidden', 'true');
    g.appendChild(cv);
    // v167 : la flèche, sans data-eng — elle clignote, comme le I (exception nommée de A2)
    const cf = document.createElement('canvas');
    cf.id = 'guideFleche';
    cf.setAttribute('aria-hidden', 'true');
    cf.width = W() * 3;
    cf.height = H() * 3;
    g.appendChild(cf);
    // la Toile ne bouge pas sous l'image floutée
    vivAv = facade.vivantOff(true);
    g.addEventListener(
      'click',
      (e) => {
        e.stopPropagation();
        e.preventDefault();
        touche(e.clientX, e.clientY);
      },
      true,
    );
    // C-277 : pendant qu'elle paraît, le toucher sur la cible du Studio fait l'action tout de suite
    g.addEventListener(
      'pointerup',
      (e) => {
        if (!(etat === 'prepare' || etat === 'couvre') || g.dataset['etape'] !== 'studio') return;
        const c = cible('studio');
        if (!c) return;
        const D = dv.getBoundingClientRect();
        const q = k();
        const x = (e.clientX - D.left) / q;
        const y = (e.clientY - D.top) / q;
        const b = c.b;
        if (x < b[0] - 8 || x > b[0] + b[2] + 8 || y < b[1] - 8 || y > b[1] + b[3] + 8) return;
        FAIT.studio = true;
        if (etat === 'prepare' || !SC) {
          jeu++;
          retire();
          etat = null;
          attente = { rejeu: true };
          tAcc = 0;
          nav.ouvrir('studio');
          return;
        }
        jeu++;
        const u = uC;
        if (u < 1)
          void joue(Math.max(160, COUVRE_C * (1 - u)), u, 1, couv).then((ok) => {
            if (ok) $('guide')?.setAttribute('data-entier', '1');
          });
        versStudio();
      },
      true,
    );
    g.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if ((e.target as HTMLElement | null)?.id !== 'guideCible') return;
      e.preventDefault();
      if (etat === 'studio') versStudio();
      else if (etat === 'plus') versPlus();
      else if (etat === 'partage') versPartage();
    });
    g.dataset['pose'] = String(Math.round(h.maintenant()));
    const CA = vite && CACHE ? CACHE : null;
    CACHE = null;
    void (CA ? Promise.resolve(CA.net) : accueilImage()).then((net0) => {
      if (id !== jeu || !$('guide')) return;
      const t0 = h.maintenant();
      const flou = CA ? CA.flou : F.floute(net0, FLOU);
      g.dataset['flouMs'] = String(Math.round(h.maintenant() - t0));
      // C-383 (15 déc. 2026, « manque les flous ») : le relevé de l'iPhone dit le flou VRAIMENT appliqué — l'écart, le temps, la taille de l'image floutée
      noterEtape(
        `Guide : l'accueil flouté (σ ${String(FLOU)} pt${CA ? ', préparé' : ''}), ${g.dataset['flouMs']} ms, image ${String((flou as HTMLCanvasElement).width)} × ${String((flou as HTMLCanvasElement).height)}`,
      );
      cv.width = W() * 2;
      cv.height = H() * 2;
      SC = F.Scene(cv, {
        l: W(),
        h: H(),
        densite: 2,
        flou,
        graine: (Date.now() & 0xffffff) | 1,
        creux: GD['CREUX'] ?? 10,
        rayon: GD['RAYON'] ?? 150,
      });
      CACHE = { net: net0, flou, sig: sigToile() };
      SIG0 = CA ? CA.sig : sigToile();
      g.dataset['flouSig'] = SIG0;
      if (reduit()) {
        couv(1);
        SC.peint();
        g.dataset['entier'] = '1';
        void etape(quoi, true);
        return;
      }
      if (vite) {
        etat = 'couvre';
        montee(g, 0, quoi);
        return;
      }
      preCible(quoi);
      etat = 'couvre';
      g.dataset['depart'] = String(Math.round(h.maintenant()));
      void joue(COUVRE, 0, 1, couv).then((ok) => {
        if (!ok) return;
        g.dataset['entier'] = '1';
        const j2 = jeu;
        h.image(() => {
          if (j2 !== jeu || !$('guide')) return;
          void etape(quoi, false);
        });
      });
    });
    return true;
  }
  /** v169b (C-203) : l'eau monte (400 ms) et la zone s'ouvre (360 ms) dès 62 % de la montée — une seule boucle */
  function montee(g: HTMLElement, u0: number, quoi: Quoi): void {
    const id = jeu;
    const Tc = Math.max(120, COUVRE_C * (1 - u0));
    const tN = u0 >= 0.62 ? 0 : (Tc * (0.62 - u0)) / (1 - u0);
    const t0 = h.maintenant();
    let habil = false;
    let n = 0;
    const f = (): void => {
      if (id !== jeu || !SC || !$('guide')) return;
      const t = h.maintenant() - t0;
      couv(u0 + (1 - u0) * Math.min(1, t / Tc));
      if (t >= Tc) g.dataset['entier'] = '1';
      if (t >= tN) {
        if (!habil) {
          habil = true;
          if (!habille(g, quoi)) {
            retire();
            etat = null;
            return;
          }
          etat = quoi;
        }
        net(Math.min(1, (t - tN) / OUVRE_C));
      }
      SC.peint();
      if (++n === 2 && !habil) preCible(quoi);
      if (t < Tc || t < tN + OUVRE_C) h.image(f);
      else respire(quoi);
    };
    h.image(f);
  }
  /** du Studio au + : la zone du Studio se referme sur elle-même, puis celle du + s'ouvre (240 + 400 ms) — rien ne se déplace */
  function versLePlus(): boolean {
    const g = $('guide');
    if (!g || !SC) return false;
    if (etat === 'vers-plus') return true;
    g.dataset['etape'] = 'plus';
    etat = 'vers-plus';
    g.dataset['guide'] = 'vers-plus';
    dv.classList.remove('guide-studio');
    partPhrase();
    $('guideCible')?.remove();
    trou = null;
    void joue(FERME_R, uN, 0, net).then((ok) => {
      if (!ok || !SC) return;
      SC.sansCible();
      SC.peint();
      const j2 = jeu;
      const attendSorti = (): void => {
        if (j2 !== jeu || !$('guide') || !SC) return;
        if (!env.studioSorti()) {
          h.image(attendSorti);
          return;
        }
        h.image(() => {
          if (j2 !== jeu || !$('guide') || !SC) return;
          preCible('plus');
          h.image(() => {
            if (j2 !== jeu || !$('guide')) return;
            void etape('plus', false, OUVRE_R);
          });
        });
      };
      attendSorti();
    });
    return true;
  }
  function versStudio(): void {
    noter('1');
    const g = $('guide');
    deshabille();
    trou = null;
    etat = 'au-studio';
    tVu = h.maintenant();
    vuStudio = false;
    tAcc = 0;
    if (g) g.dataset['guide'] = 'au-studio';
    nav.ouvrir('studio');
    guette();
  }
  /** le Studio ouvert par-dessus le guide ; refermé, le fond flouté suit la Toile (C-166) et le + vient (C-172 : seulement le Studio sorti) */
  function guette(): void {
    const id = jeu;
    let ferme0 = false;
    const f = (): void => {
      if (id !== jeu || etat !== 'au-studio') return;
      const ouvert = env.studioOuvert();
      if (ouvert) {
        vuStudio = true;
        ferme0 = false;
      } else if (vuStudio && !ferme0) {
        ferme0 = true;
        $('guide')?.setAttribute('data-studio-quitte', String(Math.round(h.maintenant())));
        h.image(() => {
          h.image(() => {
            if (id === jeu) majFlou(true);
          });
        });
      }
      if (vuStudio && !ouvert && env.studioSorti()) {
        $('guide')?.setAttribute('data-studio-ferme', String(Math.round(h.maintenant())));
        tAcc = 0;
        if (!versLePlus()) {
          retire();
          etat = null;
        }
        return;
      }
      h.image(f);
    };
    h.image(f);
  }
  /** ce que montre le fond flouté : le monde, la palette, le thème, les graines et la vue */
  function sigToile(): string {
    try {
      const m = facade.mondeCourant() as unknown as { m?: string; p?: string; h?: number };
      const L = facade.lecture();
      let hh = 0;
      for (const g of L.graines) {
        if (g.kind === 'gray') continue;
        hh = (hh * 31 + ((g.x >> 2) * 977 + (g.y >> 2))) >>> 0;
      }
      return `${String(m.m)}|${String(m.p)}|${String(m.h)}|${dv.classList.contains('light') ? 'clair' : 'sombre'}|${String(L.graines.length)}|${String(hh)}|${L.vue.s.toFixed(2)},${String(L.vue.ox >> 2)},${String(L.vue.oy >> 2)}`;
    } catch {
      return '';
    }
  }
  let refait = false;
  let sigVu: string | null = null;
  let tSig = 0;
  /** C-166 : la Toile a changé (le Studio, une parole plantée) — le fond flouté refait, quand elle est posée (ou tout de suite : `tout`) */
  function majFlou(tout?: boolean): void {
    if (refait || !SC) return;
    const s = sigToile();
    if (!s || s === SIG0) return;
    const now = h.maintenant();
    if (s !== sigVu) {
      sigVu = s;
      tSig = now;
      if (!tout) return;
    }
    if (!tout && (now - tSig < 300 || env.doigts())) return;
    refait = true;
    const j0 = jeu;
    void accueilImage()
      .then((n0) => {
        refait = false;
        const g = $('guide');
        if (j0 !== jeu || !g || !SC) return;
        SC.flou = F.floute(n0, FLOU);
        SIG0 = s;
        g.dataset['flouSig'] = s;
        g.dataset['flouRefait'] = String((+(g.dataset['flouRefait'] ?? 0) || 0) + 1);
        SC.peint();
      })
      .catch(() => {
        refait = false;
      });
  }
  /** le + touché : le menu des natures s'ouvre par-dessus le flou ; au retour sur l'accueil, la clôture */
  let vidPlus = false;
  function versPlus(): void {
    attente = null;
    const g = $('guide');
    deshabille();
    trou = null;
    etat = 'part';
    if (g) {
      g.style.pointerEvents = 'none';
      g.dataset['guide'] = 'part';
    }
    dv.classList.add('guide-menu');
    env.ouvrirMenu();
    if (!SC) {
      retire();
      etat = null;
      return;
    }
    vidPlus = true;
    guetteRetour();
  }
  function revenu(): boolean {
    if (env.menuOuvert()) return false;
    if (env.pagePlusVue()) return false;
    return accueil();
  }
  function guetteRetour(): void {
    const f = (): void => {
      if (!(etat === 'part' && vidPlus)) return;
      if (revenu()) {
        cloture();
        return;
      }
      h.image(f);
    };
    h.image(f);
  }
  function cloture(): void {
    const g = $('guide');
    if (g && SC && etat === 'part' && vidPlus) {
      vidPlus = false;
      jeu++;
      passeVers('partage', 'plus');
      return;
    }
    vidPlus = false;
    dv.classList.remove('guide-menu');
  }
  /** v170d (C-203) : la suite du Studio au + — la zone se referme (240 ms), deux images, la suivante s'ouvre (400 ms) ; l'eau reste */
  function passeVers(quoi: Quoi, depuis: Quoi): boolean {
    const g = $('guide');
    if (!g || !SC) return false;
    dv.classList.remove('guide-menu');
    g.dataset['etape'] = quoi;
    etat = `vers-${quoi}`;
    g.style.pointerEvents = '';
    g.dataset['guide'] = `vers-${quoi}`;
    dv.classList.remove(`guide-${depuis}`);
    partPhrase();
    $('guideCible')?.remove();
    trou = null;
    const id = jeu;
    h.image(() => {
      h.image(() => {
        if (id === jeu) majFlou(true);
      });
    });
    void joue(FERME_R, uN, 0, net).then((ok) => {
      if (!ok || id !== jeu || !SC) return;
      SC.sansCible();
      SC.peint();
      h.image(() => {
        if (id !== jeu || !$('guide') || !SC) return;
        preCible(quoi);
        h.image(() => {
          if (id !== jeu || !$('guide')) return;
          void etape(quoi, false, OUVRE_R);
        });
      });
    });
    return true;
  }
  function versCloture(): void {
    if (!$('guide') || !SC) {
      montre('partage');
      return;
    }
    passeVers('partage', 'plus');
  }
  /** Partager touché : il s'ouvre par-dessus le guide ; refermé, la phrase 2 */
  let vuPartage = false;
  function versPartage(): void {
    const g = $('guide');
    deshabille();
    trou = null;
    etat = 'au-partage';
    vuPartage = false;
    if (g) g.dataset['guide'] = 'au-partage';
    nav.ouvrir('partager');
    const id = jeu;
    const t0 = h.maintenant();
    const f = (): void => {
      if (id !== jeu || etat !== 'au-partage') return;
      const a = accueil() && !env.partagerVu();
      if (!a) vuPartage = true;
      else if (vuPartage || h.maintenant() - t0 > 4000) {
        phraseReste(true);
        return;
      }
      h.image(f);
    };
    h.image(f);
  }
  /** v165, v166 (C-203) : « Le reste s'explore à ton rythme ! » au centre, trois zones nettes (l'Aura, l'Index, le Fil) ; un toucher ou 3 s */
  let tReste = 0;
  function phraseReste(retour: boolean): void {
    const g = $('guide');
    if (!g || !SC) {
      etat = null;
      return;
    }
    const id = jeu;
    const pose = (): void => {
      if (id !== jeu || !$('guide') || !SC) return;
      deshabille();
      dv.classList.remove('guide-plus', 'guide-partage');
      etat = 'reste';
      g.dataset['guide'] = 'reste';
      g.removeAttribute('data-fleche');
      SC.fleche(null);
      posePhrase(g, 'reste');
      tReste = h.maintenant();
      try {
        const Zs = zonesReste();
        if (Zs.length) {
          SC.zones(Zs);
          net(0);
          void joue(OUVRE, 0, 1, net).then((ok) => {
            if (ok) respire('reste');
          });
        }
      } catch {
        /* rien */
      }
      h.minuteur(() => {
        if (id === jeu && etat === 'reste' && h.maintenant() - tReste >= 2990) finCloture();
      }, 3000);
    };
    if (retour || uN <= 0) {
      net(0);
      SC.sansCible();
      SC.peint();
      $('guideCible')?.remove();
      trou = null;
      pose();
      return;
    }
    etat = 'vers-reste';
    partPhrase();
    $('guideCible')?.remove();
    trou = null;
    void joue(FERME, uN, 0, net).then((ok) => {
      if (!ok || !SC) return;
      SC.sansCible();
      SC.peint();
      pose();
    });
  }
  function zonesReste(): unknown[] {
    const B = (id: string): Boite | null => {
      const e = $(id);
      if (!e) return null;
      const b = id === 'createBtn' ? boite(e) : vu(e);
      return b[2] > 2 ? b : null;
    };
    const ord = ['studioBtn', 'souffleBtn', 'createBtn', 'indexBtn', 'filBtn'].map(B);
    const L: unknown[] = [];
    const gr = (Date.now() & 0xffff) | 1;
    const net2 = (j: number): boolean => j === 1 || j === 3 || j === 4;
    [1, 3, 4].forEach((i, n) => {
      const b = ord[i];
      if (!b) return;
      const pl = [10, 10, 10, 10];
      const ga = ord[i - 1];
      const dr = ord[i + 1];
      if (ga)
        pl[0] = Math.max(
          1,
          Math.min(10, net2(i - 1) ? (b[0] - (ga[0] + ga[2])) / 2 - 0.5 : b[0] - (ga[0] + ga[2]) - 0.8),
        );
      if (dr)
        pl[2] = Math.max(
          1,
          Math.min(10, net2(i + 1) ? (dr[0] - (b[0] + b[2])) / 2 - 0.5 : dr[0] - (b[0] + b[2]) - 0.8),
        );
      L.push({ b, gr: gr * (n + 2) + n * 131, o: { creux: 4, plafond: pl, dans: dansBarre(), marge0: 7, lobe: 2.3 } });
    });
    return L;
  }
  function finCloture(): void {
    const g = $('guide');
    noter('1');
    if (!g) {
      etat = null;
      return;
    }
    if (etat === 'part') return;
    etat = 'part';
    deshabille();
    g.dataset['guide'] = 'part';
    if (!SC || reduit()) {
      retire();
      etat = null;
      return;
    }
    const id = jeu;
    SC.tire(true);
    void joue(RETIRE, 1, 0, couv)
      .then(() => partisFinis())
      .then(() => {
        if (id === jeu) {
          retire();
          etat = null;
        }
      });
  }
  function finir(): void {
    attente = null;
    const g = $('guide');
    if (!g) {
      etat = null;
      return;
    }
    if (etat === 'part') return;
    etat = 'part';
    deshabille();
    dv.classList.remove('guide-studio', 'guide-plus', 'guide-partage');
    g.dataset['guide'] = 'part';
    if (!SC || reduit()) {
      retire();
      etat = null;
      return;
    }
    const id = jeu;
    void joue(FERME, uN, 0, net)
      .then((ok) => {
        if (!ok || !SC) return false;
        SC.sansCible();
        SC.tire(true);
        return joue(RETIRE, 1, 0, couv);
      })
      .then(() => partisFinis())
      .then(() => {
        if (id === jeu) {
          retire();
          etat = null;
        }
      });
  }

  // ── LES VEILLES ──
  h.intervalle(() => {
    const now = h.maintenant();
    if (attente) return;
    if (etat === 'partage' || etat === 'vers-partage') majFlou();
    if (etat === 'au-partage' || etat === 'vers-partage' || etat === 'vers-reste' || etat === 'part') return;
    if (etat === 'au-studio') {
      majFlou();
      if (!accueil()) {
        vuStudio = true;
        tAcc = 0;
      } else if (vuStudio || now - tVu > 6000) {
        if (calme()) {
          if (!tAcc) tAcc = now;
          if (now - tAcc >= RETOUR && !refait) {
            tAcc = 0;
            if (!versLePlus()) {
              retire();
              etat = null;
            }
          }
        } else tAcc = 0;
      }
    } else if (
      etat === 'studio' ||
      etat === 'plus' ||
      etat === 'vers-plus' ||
      etat === 'couvre' ||
      etat === 'partage' ||
      etat === 'reste'
    ) {
      if ((etat === 'plus' || etat === 'vers-plus') && vuStudio) majFlou();
      const glisse = etat === 'vers-plus' && !env.studioOuvert() && !env.studioSorti();
      if (!glisse && !accueil()) {
        retire();
        etat = null;
      }
    }
  }, 60);
  // C-268 : le guide part 150 ms après que tout est calme (aucun écran, ni menu, ni doigt, ni Toile qui bouge)
  h.intervalle(() => {
    if (!attente) return;
    const now = h.maintenant();
    if (!attente.rejeu && vu0() === '1') {
      attente = null;
      return;
    }
    if (occupe()) {
      tLibre = 0;
      return;
    }
    if (!tLibre) tLibre = now;
    if (now - Math.max(tLibre, tDoigt) >= ATT_CALME) {
      attente = null;
      tAcc = 0;
      tLibre = 0;
      noter('studio');
      montre('studio');
    }
  }, 30);

  return {
    attend(rejeu) {
      if (rejeu) FAIT.studio = FAIT.plus = FAIT.partage = false;
      attente = { rejeu: !!rejeu };
      tAcc = 0;
    },
    actif: () => !!attente || !!$('guide'),
    etat: () => ({
      etat: etat ?? '',
      attente: !!attente,
      vu: vu0(),
      couv: uC,
      net: uN,
      entier: !!$('guide')?.dataset['entier'],
      trou,
      sig: sigToile(),
      flouSig: $('guide')?.dataset['flouSig'] ?? '',
    }),
  };
}
