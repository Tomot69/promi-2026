/**
 * LA PELOTE DE L'AURA (lot 6 ; le prototype : la sphère de lot-AURA-PELOTE) — ce qui la PEINT et la fait VIVRE ; le moteur (le velours, ses îles,
 * son semis, son peintre) est la cinquième pièce reprise, derrière sa façade (`src/moteur/pelote.ts`) ; ses couleurs se DÉCIDENT dans
 * `src/metier/pelote-couleurs.ts`, sa rotation dans `src/metier/derive.ts`. Ce module tient :
 *  · les préparations (l'atlas des poils, le semis du palier, les îles — une par parole tenue, dans l'ordre où elles sont apparues — et la cession
 *    de teinte du chantier 59 en sombre, le recalage de clarté d'Ingénu), gardées tant que rien ne change ;
 *  · la préparation d'une ouverture, par tranches de quelques millisecondes AVANT que l'Aura ne glisse (R1 : aucun travail de Pelote Aura fermée, ni
 *    pendant une animation ; aucune image longue) : les dalles des îles, le ton neuf, l'atlas, les îles, l'état des poils, la première image ;
 *  · la boucle (l'horloge unique) : la dérive de l'axe (C-302), l'élan qui s'ajoute à la rotation lente, la respiration (Q364 → A : la lumière du
 *    velours, 10 s, 0,6 s après l'affichage, au temps réel ; immobile au milieu du cycle sous « Réduire les animations »), le roulis du calque ;
 *  · le régulateur de densité (110 000 → 90 000 → 75 000 poils : il VISE pendant qu'on regarde, et n'applique qu'en quittant l'écran — Q186, Q237).
 * Les gestes (prise, élan, creux, traces) vivent dans `gestes.ts` et écrivent dans l'état publié ici (`etat`).
 */
import type { Facade } from '../../moteur/facade.ts';
import type { MondeDalle, Parole } from '../../donnees/schema.ts';
import {
  avecEpaisseur,
  chargerPelote,
  type MoteurPelote,
  type OptionsPelote,
  type SemisPelote,
} from '../../moteur/pelote.ts';
import { deplacerEtat, grille, poserEtatNu, tranchesEtat } from '../../moteur/pelote-etat.ts';
import { demanderAvance, type AvancePelote } from '../../moteur/pelote-avance.ts';
import { horloge } from '../../animation/horloge.ts';
import { noterRendu, noterTravail } from '../../animation/releve.ts';
import { AUTO, borne, creerDerive, type Derive, type PasDerive } from '../../metier/derive.ts';
import type { AccesPelote, Empreinte, Trace, Vec } from './gestes.ts';
// Ingénu : la rampe de chaque nature (Q297, v18–v19 : `RAMPE` de lot-V18), tirée des jetons — la même que les cartes de l'Index
import { RAMPE_INGENU as RAMPE } from '../index/carte.ts';
import {
  CREME,
  cederIles,
  cessionIle,
  corps,
  etatCouleursInitial,
  fondIleIngenu,
  fondSphere,
  hauteurIngenu,
  lisibiliteIle,
  nouvelleOuverture,
  solEffectif,
  texteBouton,
  type ContexteCouleurs,
  type EtatCouleurs,
  type Lab,
  type RGB,
  type StockageCouleurs,
} from '../../metier/pelote-couleurs.ts';

/**
 * la boule : sa boîte, la part du rayon. Le prototype : 296 × 296 à (47 ; 105,532), la silhouette (poils compris) 242 pt de diamètre.
 * ⚑ ÉCART VOULU AU PROTOTYPE (demande 3, Tom, 4 déc. 2026 : « dans aura mets la pelote 1,5 mm plus gros de diamètre ») : la silhouette fait
 * 242 + 9 = 251 pt (1,5 mm sur l'iPhone 16e : 460 points par pouce, densité 3) — toute la boîte à l'échelle 251/242 (le moteur met poils et état
 * à la même échelle), le même centre (195 ; 253,532). Son test : aura-risques.spec « demande 3 ».
 */
const BO_PROTO = { x: 47, y: 105.532, d: 296 } as const;
export const SILHOUETTE = { proto: 242, plus: 9 } as const;
const BO_D = (BO_PROTO.d * (SILHOUETTE.proto + SILHOUETTE.plus)) / SILHOUETTE.proto;
export const BO = {
  x: BO_PROTO.x + (BO_PROTO.d - BO_D) / 2,
  y: BO_PROTO.y + (BO_PROTO.d - BO_D) / 2,
  d: BO_D,
} as const;
export const R_BOULE = 0.392;
/** les réglages du peintre, repris de la planche (`page`, `ecranAura`) */
const FROISSE = (() => {
  const D = [
    [0.62, 0.31, 0.72],
    [-0.47, 0.83, -0.3],
    [0.18, -0.55, 0.81],
    [-0.79, -0.37, 0.49],
    [0.34, 0.88, 0.33],
    [0.71, -0.62, -0.33],
  ];
  const Kk = [9.7, 13.1, 17.9, 23.3, 29.1, 37.7];
  const A = [0.0059, 0.0041, 0.0029, 0.0019, 0.0012, 0.0007];
  const PH = [0.4, 1.9, 2.7, 0.9, 1.4, 2.2];
  return D.map((d, i) => [A[i]!, d[0]! * Kk[i]!, d[1]! * Kk[i]!, d[2]! * Kk[i]!, PH[i]!]);
})();
const ENV = [1.0, 0.0, 1.31, 0.77, -1.05, 0.4, -0.83, 1.49, 0.61, 1.9];
const KN = 0.55;
const KDENS = [4.7, 5.3, 4.1, 0.6, 1.9, 1.1, 6.7, 5.9, 7.3, 2.4, 0.7, 1.5];
/** les paliers du régulateur (densité ×1 : v123 et v124 — la densité 3 n'est pas portée, Q378) */
export const PALIERS = [110000, 90000, 75000] as const;
/** l'échelle des îles, celle de la planche */
const PXR = 620 * 0.438;
const MAG = 2.2;
/** la peau, en clair : la crème du corps, à 0,78 (Q210, 23 sept.) */
const PEAU_T = 0.78;
/** l'élan s'éteint en τ ; le budget d'une image (le régulateur) ; le creux du doigt (v139) : il revient en τ 0,60, ce qui file par-dessus le comble
 *  (amorti, jamais retranché), il se retire quand il est invisible ; 160 traces au plus */
const G = {
  TANG: 0.32,
  TAU: 0.55,
  BUDGET: 16.7,
  ENF_TAU: 0.6,
  RETOUR_TAU: 0.6,
  COMBLE: 0.42,
  COMBLE_K: 0.08,
  EMP_FIN: 0.0004,
  TRACES: 160,
} as const;
/** une tranche de la préparation : ce qu'elle prend au plus à une image (ms) — avant que l'Aura ne glisse, rien ne bouge ; Aura ouverte, la Pelote tourne */
const TRANCHE_MS = { avant: 12, ouverte: 5 } as const;
/** C-359 : le côté du canevas de la Pelote nette du partage (px) — la borne décidée */
export const PART_COTE = 2048;
/** la densité du moteur (`DENS` de pelote-moteur.js : 2 px par pt) */
const DENSITE = 2;
/** la respiration (v117, Q364 → A) : 0 → 0,55, 4 s qui monte, 6 s qui redescend, 0,6 s après l'affichage */
export const SOUFFLE = { MAX: 0.55, MONTE: 4, DESCEND: 6, DEPART: 0.6 } as const;

export interface HotePelote {
  facade: Facade;
  cv: HTMLCanvasElement;
  rot: HTMLElement;
  /** l'écran (sa couleur de fond se lit sur lui) */
  ecran: HTMLElement;
  clair(): boolean;
  /** l'Aura est à l'écran (ouverte, rien par-dessus la Pelote) */
  visible(): boolean;
  /** le stockage de l'appareil (les clés de la Pelote : `promi_pelote_*`) */
  stockage: StockageCouleurs;
  /** le hasard (Math.random : le prototype tire au hasard à chaque ouverture) */
  hasard: () => number;
  /** après une image peinte, toutes les trente : l'écran repose sa colonne */
  apresImage?: () => void;
  /** un autre écran PAR-DESSUS la Pelote (une fiche, une personne) : on ne peint pas dessous */
  couvert?: () => boolean;
  /** les tenues dans l'ordre des îles, lues dans l'état (la préparation les lit avant l'ouverture) */
  tenues(): Parole[];
  /** rien ne s'anime, aucun doigt, l'accueil seul à l'écran : la Pelote de la prochaine ouverture peut se préparer (C-350) */
  repos(): boolean;
}

/** l'état vivant de la vue, que les gestes lisent et écrivent */
export interface VuePelote {
  lac: number;
  tan: number;
  vlac: number;
  vtan: number;
  om: number;
  lacAv: number;
  tau: number;
  rampe: { vl: number; vt: number; t: number; d: number } | null;
}

export interface Pelote {
  /**
   * C-384 (Tom, 15 déc. 2026) : la chauffe de la carte graphique (`chauffeGL`, la même : programmes, atlas) faite TOUT DE SUITE, au démarrage, avant la
   * première image de l'app — au premier lancement d'une version seulement (main.ts) ; le moteur n'est pas modifié, seul le moment de l'appel change.
   * Rend sa durée (ms), ou -1 si rien n'a été fait (déjà peinte, ou pas de carte graphique).
   */
  chauffer(): number;
  /** les tenues dans l'ordre des îles, et leur nombre */
  donner(T: readonly Parole[]): void;
  /** une ouverture : un ton neuf, les préparations par tranches, la première image peinte, puis `pret` (l'Aura glisse) et la boucle ; un doigt posé
   *  avant l'annule (il a la main) */
  ouvrir(pret: () => void): void;
  /** la prochaine ouverture se prépare au repos (C-350, R1 : jamais pendant une animation ni une plantation) ; ce qui est déjà prêt le reste */
  avancer(): void;
  /**
   * l'image de la Pelote, peinte à l'instant et recopiée (R12 : le canevas de la carte graphique se vide une fois montré) ; null : pas prête. `v` : sous cette
   * vue (l'aperçu de Partager la tourne, C-354) — la vue de l'Aura n'en est pas changée ; `dans` : le canevas de la copie, réemployé
   */
  image(v?: { lac: number; tan: number }, dans?: HTMLCanvasElement | null): HTMLCanvasElement | null;
  /**
   * C-359 — LA PELOTE NETTE POUR LE PARTAGE : dessinée à `PART_COTE` px de côté (la borne de 2 048), sous la vue `v`, sur un état des poils À PART
   * (une copie du semis : l'état de l'Aura n'est pas touché), calculé par tranches de quelques millisecondes ; le moteur n'est pas modifié (son
   * réglage de taille, `css`, existe). `pret(c)` : le canevas, ou null (pas de carte graphique : l'aperçu garde l'image de l'Aura). Rend l'annulation.
   */
  imageNette(v: { lac: number; tan: number }, pret: (c: HTMLCanvasElement | null, poils: number) => void): () => void;
  /**
   * C-359 suite (défaut 2, Tom, 4 déc. : « nette directe ») — l'état à 2 048 px une fois construit (`imageNette`), la Pelote repeinte sous la vue `v`
   * par la carte graphique seule, tout de suite (aucun calcul des poils) : le canevas même de la carte (il garde son image), ou null si l'état n'est
   * pas (ou plus) construit pour cette Pelote.
   */
  rendreNette(v: { lac: number; tan: number }): HTMLCanvasElement | null;
  /** l'image partagée (lot 6c) : la Pelote prête, sans ouvrir l'Aura, puis `pret` */
  preparerImage(pret: () => void): void;
  /** le juge : où en est la préparation d'avance */
  avance(): { prete: boolean; garde: boolean | null; ouvrier: string; etape: number; debuts: number };
  /** on revient de l'aide : la Pelote est encore prête, la même (rien à préparer) — faux si quelque chose a changé */
  reprendre(): boolean;
  /** la boucle s'arrête, une préparation en cours s'annule ; la vise du régulateur s'applique (jamais sous les yeux) */
  fermer(): void;
  /** quelque chose a changé hors de l'écran (la palette, le monde, le thème) : les dalles gardées ne valent plus — rien n'est calculé ici (R1) */
  invalider(): void;
  /** l'Aura ouverte, les tenues ont changé : les îles neuves se préparent par tranches, puis paraissent d'un coup d'un seul tenant */
  refaire(): void;
  /** les couleurs décidées pour cette ouverture */
  couleurs(): { sol: RGB; corps: RGB | null; bouton: { rgb: RGB; idx: number } };
  vue: VuePelote;
  /** l'état vivant que les gestes lisent et écrivent (gestes.ts) */
  acces: AccesPelote;
  /** le juge : figer la rotation, poser une vue, forcer le souffle, poser les tirages de couleur du prototype, peindre maintenant */
  fige(b: boolean): void;
  poserTirages(e: Partial<EtatCouleurs>): void;
  /** le juge : la Pelote sans ses îles (une trame vide — leur matière respire, M1), et les îles bâties (leur nombre, la dernière) */
  sansIles(b: boolean): void;
  iles(): { n: number; peintes: number; derniere: number[] | null };
  /** le juge (C-370) : le centre de chaque île vu à l'écran (x à droite, y en bas, en rayons de la boule depuis son centre ; z > 0 : devant), et
   *  les places gardées */
  ilesEcran(): Array<{ k: number; x: number; y: number; z: number; c: number[] }>;
  places(): Record<string, number[]>;
  /** C-370 : l'île `k` posée en `o` (un point de l'objet) TOUT DE SUITE — Partager, où la boucle de l'Aura ne tourne pas */
  poserIle(k: number, o: Vec): void;
  /** le juge (C-370) : la durée des derniers déplacements (ms) */
  deplacements(): number[];
  /** le juge : les traces (posées et en attente), chacune avec sa largeur, son intensité et ses deux bouts dans l'objet */
  traces(): Array<{ a: number[]; b: number[]; L: number; w: number; f: number }>;
  poserVue(lac: number, tan: number): void;
  /** le juge (C-363) : le sens où les poils du bord se couchent (v141), posé même la Pelote figée — `null` : figée, ils ne se couchent pas (le défaut) */
  poserTour(t: number[] | null | undefined): void;
  souffleU(u: number | null): void;
  peindre(): boolean;
  /** le juge : l'empreinte de l'état des poils (R1 : celui des tranches, ou refait d'un bloc par le moteur) */
  empreinteEtat(refait: boolean): string;
  /** le juge : la rotation avance de `dt` secondes (R4 : le temps, jamais le compte d'images) */
  tourner(dt: number): void;
  etat(): {
    pret: boolean;
    peints: number;
    palier: number;
    vise: number;
    gl: boolean;
    roll: number;
    erreur: string | null;
    souffle: number;
    ouverture: unknown;
  };
}

type Ile = { m?: ArrayLike<number>; c?: number[]; r?: number; e1?: number[]; e2?: number[] };
type Iles = { iles: Ile[]; col?: (number[] | null)[]; derniere?: number[]; cle?: string };

export function monterPelote(h: HotePelote): Pelote {
  // le moteur se charge à la première ouverture (R1) : rien de la Pelote n'existe avant
  let moteur: MoteurPelote | null = null;
  const M = (): MoteurPelote => (moteur ??= chargerPelote());
  const { facade, cv, rot } = h;
  let T: Parole[] = [];
  const etatC: EtatCouleurs = etatCouleursInitial();
  let ouverture: unknown = null;
  const PEL = {
    palier: lireEntier('promi_pelote_palier', 0, 0, PALIERS.length - 1),
    vise: 0,
    ms: [] as number[],
    skip: 0,
    pret: false,
    peints: 0,
    fige: false,
    souffleT: null as number | null,
    souffleForce: null as number | null,
    gl: false,
    erreur: null as string | null,
    cede: 0,
  };
  PEL.vise = PEL.palier;
  const vue: VuePelote = { lac: 2.9, tan: G.TANG, vlac: 0, vtan: 0, om: AUTO, lacAv: 2.9, tau: G.TAU, rampe: null };
  const DRV: Derive = creerDerive(h.hasard);
  let DRW: PasDerive | { tan: number; lac: number; roll: number } = { tan: 0, lac: AUTO, roll: 0 };
  let roll = 0;
  // ── LES GESTES : l'empreinte, les traces (v21 : la Pelote redevient lisse à chaque ouverture) ──
  let TRACES: Trace[] = [];
  let TVER = 0;
  const AC: AccesPelote = {
    vue,
    emp: null,
    prise: false,
    file: [],
    poser(t) {
      const av = TRACES;
      TRACES = TRACES.concat([t]).slice(-G.TRACES);
      TVER++;
      retouche(av, TRACES);
    },
    relisser() {
      const av = TRACES;
      TRACES = [];
      AC.file = [];
      TVER++;
      retouche(av, TRACES);
    },
    roulis: () => roll,
    arreterRoulis: () => {
      /* le calque ne tourne plus seul depuis v210 (C-302) : la boucle le pose à chaque image */
    },
    placement: false,
    ou: null,
    ileSous: (o) => ileSous(o),
    placer(on, ou = 'aura') {
      if (AC.placement === on) return;
      AC.placement = on;
      AC.ou = on ? ou : null;
      vue.vlac = 0;
      vue.vtan = 0;
      vue.rampe = null;
      if (on) {
        // la grille des poils (≈ 20 ms une fois par semis) se prend à l'appui, pas au premier glissé
        grille(semis());
        PLC.ms = [];
        PLC.im = [];
        return;
      }
      ecrirePlaces();
      // R3 : sur l'iPhone, ce que coûte chaque déplacement et les images du glissé (`sh outils/releve-iphone.sh`)
      if (PLC.ms.length)
        noterTravail(
          'Pelote : îles déplacées',
          0,
          PLC.im,
          `déplacements ${PLC.ms.map((x) => String(Math.round(x))).join(' ')}`,
        );
    },
    deplacer(k, o) {
      PLC.cible = { k, c: o };
    },
  };
  let raf: number | null = null;
  let tp = 0;

  // ── C-370 (Tom, 10 déc. 2026) : LES ÎLES SE DÉPLACENT AU DOIGT — leur place gardée, parole par parole (le moteur la lit : `opt.places`) ──
  const CLE_PLACES = 'promi_pelote_places';
  const lirePlaces = (): Record<string, number[]> => {
    try {
      const v = JSON.parse(h.stockage.lire(CLE_PLACES) ?? 'null') as unknown;
      return v && typeof v === 'object' ? (v as Record<string, number[]>) : {};
    } catch {
      return {};
    }
  };
  const PLACES = lirePlaces();
  const PLC = { cible: null as { k: number; c: Vec } | null, sale: false, ms: [] as number[], im: [] as number[] };
  const placesDe = (): Array<number[] | null> => T.map((p) => PLACES[String(p.id)] ?? null);
  const placesCle = (): string =>
    placesDe()
      .map((c) => (c ? c.map((x) => x.toFixed(4)).join(',') : '-'))
      .join(';');
  function ecrirePlaces(): void {
    if (!PLC.sale) return;
    PLC.sale = false;
    h.stockage.ecrire(CLE_PLACES, JSON.stringify(PLACES));
  }
  /** l'île sous un point de l'objet (le centre le plus proche, dans son rayon), ou -1 */
  function ileSous(o: Vec): number {
    const L = ILES?.iles ?? [];
    let best = -1;
    let bd = -2;
    for (let k = 0; k < L.length && k < T.length; k++) {
      const I = L[k]!;
      if (!I.m || !I.c) continue;
      const d = o[0] * I.c[0]! + o[1] * I.c[1]! + o[2] * I.c[2]!;
      if (d >= Math.cos((I.r ?? 0.215) * 1.05) && d > bd) {
        bd = d;
        best = k;
      }
    }
    return best;
  }
  /** l'île `k` posée en `c` : sa place (la première fois, celles de toutes : une île déplacée ne fait plus bouger les autres), ses axes, l'état
   *  des seuls poils proches de l'ancienne et de la nouvelle place (le moteur, `deplacerEtat`) */
  function deplacerIle(k: number, c: Vec): void {
    const I = ILES?.iles[k];
    const p = T[k];
    if (!ILES || !I?.c || !p) return;
    if (!T.some((q) => PLACES[String(q.id)]))
      ILES.iles.forEach((J, j) => {
        const q = T[j];
        if (J.c && q) PLACES[String(q.id)] = J.c.slice(0, 3);
      });
    const av = I.c.slice(0, 3);
    I.c = c.slice(0, 3);
    const hx = Math.abs(c[1]) > 0.9 ? 1 : 0;
    const hy = hx ? 0 : 1;
    let ax = c[1] * 0 - c[2] * hy;
    let ay = c[2] * hx - c[0] * 0;
    let az = c[0] * hy - c[1] * hx;
    const am = Math.hypot(ax, ay, az) || 1;
    ax /= am;
    ay /= am;
    az /= am;
    I.e1 = [ax, ay, az];
    I.e2 = [c[1] * az - c[2] * ay, c[2] * ax - c[0] * az, c[0] * ay - c[1] * ax];
    PLACES[String(p.id)] = I.c;
    PLC.sale = true;
    cleI = cleIles();
    ILES.cle = `aura|${cleI}`;
    // aucun poil hors de l'image de la dalle de l'île (le moteur : la place du poil sur cette image, `tx9`, `ty9`) ne peut lui appartenir — on ne
    // recalcule que ceux-là (au plus le seuil du moteur, 0,93)
    const J = I as Ile & { mw?: number; mh?: number; sx?: number; sy?: number; kk?: number };
    let seuil = 0.93;
    if (J.mw && J.mh && J.kk && J.sx != null && J.sy != null) {
      const rho = (Math.hypot(Math.max(J.sx, J.mw - J.sx), Math.max(J.sy, J.mh - J.sy)) / J.kk) * 1.02;
      if (rho < 1) seuil = Math.max(0.93, Math.sqrt(1 - rho * rho));
    }
    if (!deplacerEtat(M(), semis(), opts(ILES), [av, I.c], seuil)) invalideSemis();
  }

  function lireEntier(cle: string, d: number, min: number, max: number): number {
    try {
      const v = JSON.parse(h.stockage.lire(cle) ?? 'null') as unknown;
      return typeof v === 'number' ? Math.max(min, Math.min(max, v | 0)) : d;
    } catch {
      return d;
    }
  }
  const reduit = (): boolean => {
    try {
      return matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  };

  // ── LES COULEURS : ce que l'écran sait au moment de décider ──
  /**
   * la couleur de la page, lue sur l'écran — C-357 : un fond TRANSPARENT (« rgba(0, 0, 0, 0) ») n'est pas une page noire. Lu comme du noir, il
   * faisait choisir le poil, le corps et la couleur du bouton comme sur la page sombre, en clair (vu sur la CI : le juge « aspect B » retire tous les
   * fonds, la Pelote peint une image de plus, le bouton passait du lilas au rose). Transparent : la page du thème.
   */
  const rgbDe = (s: string): RGB | null => {
    const m = /(\d+(?:\.\d+)?)[, ]+(\d+(?:\.\d+)?)[, ]+(\d+(?:\.\d+)?)(?:[, /]+(\d*\.?\d+))?/.exec(s);
    if (!m || (m[4] != null && +m[4] === 0)) return null;
    return [Math.round(+m[1]!), Math.round(+m[2]!), Math.round(+m[3]!)];
  };
  const cleMonde = (p: Parole): string => {
    const m = (p.monde ?? {}) as Partial<MondeDalle>;
    return `${String(p.id)}|${String(m.m)}/${String(m.p)}/${String(m.h)}`;
  };
  /** une dalle par Promi et par monde, rendue une fois (§4) */
  const DALLES = new Map<string, HTMLCanvasElement & { __dalleInfo?: { lab?: number[]; plein?: number } }>();
  const dalleDe = (p: Parole): (HTMLCanvasElement & { __dalleInfo?: { lab?: number[]; plein?: number } }) | null => {
    const k = cleMonde(p);
    const c = DALLES.get(k);
    if (c) return c;
    const d = facade.dalleIle(p.id, p.monde);
    if (d) DALLES.set(k, d);
    return d;
  };
  function ctx(): ContexteCouleurs {
    const iles: (Lab | null)[] = [];
    for (const p of T.slice(0, 40)) {
      const L = dalleDe(p)?.__dalleInfo?.lab;
      iles.push(L && L.length >= 3 ? [L[0]!, L[1]!, L[2]!] : null);
    }
    return {
      palette: facade.tonsPelote().map((c) => [c[0]!, c[1]!, c[2]!] as RGB),
      ingenu: facade.mondeCourant().p === 'signal',
      clair: h.clair(),
      page: rgbDe(getComputedStyle(h.ecran).backgroundColor),
      iles,
      rampe: (b) => M().rampeVelours([b[0], b[1], b[2]]),
    };
  }

  // ── LES PRÉPARATIONS ──
  /** ce que l'ouvrier garde d'un lancement à l'autre (C-350) : demandé une fois, au premier repos */
  let OUV: AvancePelote | null = null;
  let garde: boolean | null = null;
  const TRAME = { pxr: PXR, mag: MAG } as const;
  const demander = (): AvancePelote =>
    (OUV ??= demanderAvance({
      palier: PALIERS[PEL.palier]!,
      nuances: KDENS,
      // les réglages dont dépend l'état nu des poils (tests/rendu/aura-avance.spec : octet pour octet celui de la page)
      options: {
        css: BO.d,
        R: R_BOULE,
        tailles: atlasTailles(),
        atlas: [],
        relief: FROISSE,
        env: ENV,
        kn: KN,
        lac: 2.9,
        tan: G.TANG,
        pal: facade.tonsPelote(),
        libre: false,
        fond: 'transparent',
        velours: 0,
        velours2: 1,
        traces: [],
        peigneAxial: 1,
        tracesIncr: 1,
      },
      palette: facade.tonsPelote(),
      trame: { ...TRAME, palette: facade.paletteCourante() },
      tailles: atlasTailles().length,
      dpr: window.devicePixelRatio || 1,
    }));
  /** vrai : l'ouvrier n'a pas encore répondu */
  function prendreBase(): boolean {
    const N = PALIERS[PEL.palier]!;
    const b = OUV?.base() ?? null;
    attendOuvrier = false;
    if (b === 'attend') return (attendOuvrier = true);
    if (b && !SEMC.has(N) && (b.semis['n'] as number) === N) {
      garde = b.garde;
      SEMC.set(N, b.semis);
      poserEtatNu(b.semis, b.nu);
    }
    return false;
  }
  /** l'atlas, une taille à la fois : gardée, ou dessinée (et gardée) ; vrai : il en reste */
  const AT: unknown[][] = [];
  let attendOuvrier = false;
  function prendreAtlas(): boolean {
    attendOuvrier = false;
    if (ATL) return false;
    const t = atlasTailles();
    const i = AT.length;
    const a = OUV ? OUV.atlas(i) : null;
    if (a === 'attend') return (attendOuvrier = true);
    if (a) AT.push(a);
    else {
      AT.push(atlasUne(t[i]!));
      OUV?.garderAtlas(i, AT[i]!);
    }
    if (AT.length < t.length) return true;
    ATL = { a: AT.flat(), t };
    return false;
  }
  let ATL: { a: unknown; t: number[] } | null = null;
  const atlasTailles = (): number[] => {
    const k = (BO.d / 620) * 1.6;
    return [2.5 * k, 4.4 * k, 5.7 * k, 7.3 * k];
  };
  /** l'atlas d'une taille de poil (les tampons s'ajoutent dans l'ordre des tailles : les réunir rend l'atlas du moteur) */
  const atlasUne = (t: number): unknown[] =>
    M().atlasAlpha(M().GRAIN_POIL, [t], M().ORI, M().NIVA, 0.15, 0.78, true, M().NVAR) as unknown[];
  const atlas = (): { a: unknown; t: number[] } => {
    if (ATL) return ATL;
    const t = atlasTailles();
    return (ATL = { a: t.flatMap((x) => atlasUne(x)), t });
  };
  const SEMC = new Map<number, SemisPelote>();
  const semis = (): SemisPelote => {
    const N = PALIERS[PEL.palier]!;
    let s = SEMC.get(N);
    if (!s) {
      s = M().semisPavage(N, 77, 0.0, KDENS, 4, false, 0);
      SEMC.set(N, s);
    }
    return s;
  };
  const invalideSemis = (): void => {
    for (const s of SEMC.values()) s['__stCle'] = null;
  };
  /** une caresse se RETOUCHE, elle ne refait pas tout le cache (les points proches des arcs qui entrent ou sortent) ; les semis des autres
   *  paliers sont invalidés : ils se referont entiers s'ils resservent, jamais avec des caresses périmées */
  function retouche(av: Trace[], nv: Trace[]): void {
    const S = semis();
    for (const s of SEMC.values()) if (s !== S) s['__stCle'] = null;
    if (!S['__st']) return;
    M().retoucheTraces(S['__st'], av, nv);
  }
  /** les segments en attente, inscrits EN UNE FOIS juste après une image (v144, C-113), au plus toutes les 66 ms ; si l'image qui suit dépasse
   *  20 ms, la cadence s'espace (jusqu'à 300 ms) */
  let fileT = 0;
  let fileCad = 66;
  let fileVu = false;
  let fileP = false;
  function videFile(ts: number, force: boolean, dtReel: number): void {
    if (fileVu) {
      fileCad = dtReel * 1000 > 20 ? Math.min(300, fileCad * 1.6) : Math.max(66, fileCad * 0.92);
      fileVu = false;
    }
    if (!AC.file.length) return;
    if (!force && ts - fileT < fileCad) return;
    const av = TRACES;
    TRACES = TRACES.concat(AC.file).slice(-G.TRACES);
    AC.file = [];
    TVER++;
    fileT = ts;
    fileVu = true;
    retouche(av, TRACES);
  }
  /** l'empreinte : posée, elle s'enfonce (q(t) = 1 − 1/(1 + t/0,60)², p = q^1,5) ; lâchée, elle revient, comblée par ce qui file par-dessus */
  function majEmp(dt: number): void {
    const E: Empreinte | null = AC.emp;
    if (!E) return;
    const now = horloge().maintenant();
    if (E.tr === 0) {
      const u = 1 + Math.max(0, (now - E.t0) / 1000) / G.ENF_TAU;
      E.q = 1 - 1 / (u * u);
      E.p = Math.pow(E.q, 1.5);
      return;
    }
    const q = E.qRel * Math.exp(-Math.max(0, now - E.tr) / 1000 / G.RETOUR_TAU);
    E.q = q;
    E.comble += G.COMBLE * vue.om * dt;
    E.p = Math.pow(q, 1.5) * Math.exp(-E.comble / G.COMBLE_K);
    if (E.p < G.EMP_FIN) AC.emp = null;
  }
  const empPour = (E: Empreinte): Record<string, unknown> => ({
    c: E.c,
    ax: E.ax,
    a: E.a,
    el: E.el,
    dmax: E.dmax,
    p: E.p,
    biais: 0.14,
    rho: 0.085,
    ub: 0.35,
    B: 0.32,
    U: 0.5,
  });
  /** les îles qui cèdent leur teinte (chantier 59), par clé de dalle, et leur rang */
  const CEDE: Record<string, number> = {};
  const LISIBLES = new Map<string, HTMLCanvasElement>();
  /** sous Ingénu, une dalle par hauteur de rampe (elle ne dépend pas du ton tiré : gardée d'une ouverture à l'autre) */
  const HAUTEURS = new Map<string, { c: HTMLCanvasElement; lab: Lab } | null>();
  /** le rendu d'une hauteur ; `unSeul` : après un rendu neuf, on s'arrête (la tranche suivante reprend) */
  class Suite extends Error {}
  function dalleLisible(p: Parole, unSeul = false): HTMLCanvasElement | null {
    const src = dalleDe(p);
    if (!src) return null;
    const C = ctx();
    // v18 · Q297 : sous Ingénu (la palette de SA plantation), la clarté recalée sur la rampe de sa nature — jamais une autre couleur
    if ((((p.monde ?? {}) as Partial<MondeDalle>).p ?? 'signal') === 'signal') {
      const F = fondIleIngenu(C, etatC, h.hasard);
      const ki = `${cleMonde(p)}|ingenu|${[F[0] | 0, F[1] | 0, F[2] | 0].join(',')}`;
      const deja = LISIBLES.get(ki);
      if (deja) return deja;
      const nat = p.chiche
        ? 'chiche'
        : p.nuee && (p as unknown as { kind?: string }).kind === 'nuee'
          ? 'nuee'
          : 'promi';
      const de = (haut: number): string => `${cleMonde(p)}|${nat}|${String(haut)}`;
      const best = hauteurIngenu(C.clair, F, (haut) => {
        const k = de(haut);
        if (!HAUTEURS.has(k)) {
          const r = facade.dalleIle(p.id, p.monde, { rampe: { cols: RAMPE[nat], haut } });
          const L = r?.__dalleInfo?.lab;
          HAUTEURS.set(k, r && L ? { c: r, lab: [L[0]!, L[1]!, L[2]!] } : null);
          if (unSeul) throw new Suite();
        }
        return HAUTEURS.get(k)?.lab ?? null;
      });
      const c = best ? HAUTEURS.get(de(best.h))?.c : null;
      if (!c) return src;
      LISIBLES.set(ki, c);
      return c;
    }
    const F = fondSphere(C, etatC);
    const rang = CEDE[cleMonde(p)] ?? 0;
    const cle = `${cleMonde(p)}|${[F[0] | 0, F[1] | 0, F[2] | 0].join(',')}|${String(rang)}`;
    const deja = LISIBLES.get(cle);
    if (deja) return deja;
    const info = src.__dalleInfo;
    if (!rang || !info?.lab || !((info.plein ?? 0) > 0)) {
      LISIBLES.set(cle, src);
      return src;
    }
    const ch = cessionIle(C.palette, F, rang);
    if (!ch || 'sansPalette' in ch) {
      LISIBLES.set(cle, src);
      return src;
    }
    const out = facade.dalleIle(p.id, p.monde, { decale: { a: ch.a, b: ch.b } }) ?? src;
    LISIBLES.set(cle, out);
    return out;
  }
  let ILES: Iles | null = null;
  let cleI = '';
  const poseIles = (): Iles =>
    M().batIles(T.length, facade.tonsPelote(), {
      pxr: PXR,
      mag: MAG,
      palette: facade.paletteCourante(),
      places: placesDe(),
      // la vraie dalle du Promi, calée sur l'emprise que la planche taillait à son île (sa forme vient du moteur, sa taille de l'île)
      dalle: (k: number, _I: unknown, g: number) => {
        const p = T[k];
        const s = p ? dalleLisible(p) : null;
        if (!s || !p) return null;
        const cote = Math.max(s.width, s.height);
        return { cv: s, sx: s.width / 2, sy: s.height / 2, kk: cote / (g / (PXR / MAG)), monde: p.monde };
      },
    }) as unknown as Iles;
  function cleIles(): string {
    const F = fondSphere(ctx(), etatC);
    return `${T.map(cleMonde).join(',')}|${[F[0] | 0, F[1] | 0, F[2] | 0].join(',')}|${placesCle()}`;
  }
  function batirIles(): { r: Iles; cle: string } {
    const C = ctx();
    const cle = cleIles();
    const F = fondSphere(C, etatC);
    if (ILES && cleI === cle) return { r: ILES, cle };
    let r = poseIles();
    cederIles(
      T.map(cleMonde),
      C.clair,
      CEDE,
      () => r.iles.slice(0, T.length).map((I) => (I.m ? (lisibiliteIle(I.m, r.col ?? [], F)?.dE ?? null) : null)),
      () => {
        r = poseIles();
      },
    );
    r.cle = `aura|${cle}`;
    return { r, cle };
  }
  function iles(): Iles {
    const b = batirIles();
    cleI = b.cle;
    return (ILES = b.r);
  }
  /** combien d'îles la boule porte (le moteur en pose jusqu'à ne plus avoir de place) */
  const nbIles = (): number =>
    (M().batIles(T.length, facade.tonsPelote(), { pxr: PXR, mag: MAG, dalle: () => null }) as unknown as Iles).iles
      .length;

  /** la vue imposée le temps d'une image (C-354) */
  let VUE: { lac: number; tan: number } | null = null;
  let sansIles = false;
  let VIDES: Iles | null = null;
  const ilesVides = (): Iles => {
    if (!VIDES) {
      VIDES = M().batIles(0, facade.tonsPelote(), {
        pxr: PXR,
        mag: MAG,
        palette: facade.paletteCourante(),
        dalle: () => null,
      }) as unknown as Iles;
      VIDES.cle = 'aura|vide';
    }
    return VIDES;
  };

  // ── LA RESPIRATION ──
  function souffle(): number {
    if (PEL.souffleForce != null) return SOUFFLE.MAX * PEL.souffleForce;
    if (reduit()) return SOUFFLE.MAX * 0.5;
    const t = PEL.souffleT;
    if (t == null || t <= 0) return 0;
    const c = SOUFFLE.MONTE + SOUFFLE.DESCEND;
    const u = t % c;
    const s =
      u < SOUFFLE.MONTE
        ? (1 - Math.cos((Math.PI * u) / SOUFFLE.MONTE)) / 2
        : (1 + Math.cos((Math.PI * (u - SOUFFLE.MONTE)) / SOUFFLE.DESCEND)) / 2;
    return SOUFFLE.MAX * s;
  }
  /** le sens où la Pelote tourne : il couche les poils du bord (v141) */
  let tourJuge: number[] | null | undefined;
  function tour(): number[] | null {
    if (tourJuge !== undefined) return tourJuge;
    if (PEL.fige) return null;
    const wl = (AC.prise ? 0 : DRW.lac) + vue.vlac;
    const wt = (AC.prise ? 0 : DRW.tan) + vue.vtan;
    const w = Math.sqrt(wl * wl + wt * wt);
    if (w < 1e-4) return null;
    const s = Math.min(1, w / 1.2);
    const A = 0.18 + 0.72 * s;
    return [(A * wl) / w, (-A * wt) / w];
  }
  function opts(trame: Iles | null = ILES): OptionsPelote {
    const A = atlas();
    const C = ctx();
    return {
      css: BO.d,
      R: R_BOULE,
      sol: solEffectif(C, etatC),
      tailles: A.t,
      atlas: A.a,
      semis: semis(),
      relief: FROISSE,
      env: ENV,
      kn: KN,
      lac: VUE?.lac ?? vue.lac,
      tan: VUE?.tan ?? vue.tan,
      pal: facade.tonsPelote(),
      trame: sansIles ? ilesVides() : trame,
      libre: false,
      fond: 'transparent',
      velours: souffle(),
      doux: false,
      contre: 0,
      duvet: 0,
      grade: 0,
      velours2: 1,
      dresse: 0,
      pousse: Math.min(1, T.length / 34),
      traces: TRACES,
      peigneAxial: 1,
      tracesIncr: 1,
      emp: AC.emp && AC.emp.p >= G.EMP_FIN ? empPour(AC.emp) : null,
      peauVers: C.clair ? [CREME[0], CREME[1], CREME[2], PEAU_T] : null,
      corps: corps(C, etatC, h.hasard),
      tour: tour(),
    };
  }
  function peintUne(): boolean {
    try {
      const o = opts();
      // C-338 (chef de chantier, 29 nov. 2026) : le secours au processeur ne s'active QUE si WebGL 2 est absent (le moteur le dit : pas de carte, ou
      // perdue sans retour) ; la carte là, une image manquée laisse celle d'avant. Le relevé dit lequel peint
      PEL.gl = !!M().peintGL(cv, o);
      const absent = !PEL.gl && !M().glDispo();
      if (absent) M().peint(cv, o);
      if (PEL.gl || absent) noterRendu(PEL.gl ? 'WebGL 2' : 'secours au processeur (WebGL 2 absent)');
      PEL.peints++;
      return true;
    } catch (e) {
      PEL.erreur = String((e as Error)?.stack ?? e);
      PEL.pret = false;
      return false;
    }
  }

  // ── LE RÉGULATEUR DE DENSITÉ : il vise pendant qu'on regarde, il applique en quittant (jamais sous les yeux) ──
  const mediane = (L: number[]): number => {
    const s = L.slice().sort((a, b) => a - b);
    return s[s.length >> 1] ?? 0;
  };
  function densite(ms: number, statique: boolean): void {
    if (statique) {
      PEL.skip = 4;
      return;
    }
    if (PEL.skip > 0) {
      PEL.skip--;
      return;
    }
    // le contact a son coût : on ne décide que sur des images ordinaires
    if (AC.emp) return;
    PEL.ms.push(ms);
    if (PEL.ms.length > 90) PEL.ms.shift();
    if (PEL.ms.length < 45) return;
    const med = mediane(PEL.ms.slice(-45));
    const N = PALIERS[PEL.palier]!;
    let v: number;
    if (med > G.BUDGET) {
      for (v = PEL.palier; v < PALIERS.length - 1 && (med * PALIERS[v]!) / N > G.BUDGET; v++);
    } else if (PEL.ms.length >= 90 && PEL.palier > 0) {
      v = (mediane(PEL.ms.slice(-90)) * PALIERS[PEL.palier - 1]!) / N < 15 ? PEL.palier - 1 : PEL.palier;
    } else if (PEL.ms.length >= 90) v = PEL.palier;
    else return;
    if (v === PEL.vise) return;
    if (v > PEL.palier) PEL.cede++;
    PEL.vise = v;
  }
  function applique(): boolean {
    if (PEL.vise === PEL.palier) return false;
    PEL.palier = PEL.vise;
    PEL.ms = [];
    PEL.skip = 4;
    h.stockage.ecrire('promi_pelote_palier', JSON.stringify(PEL.palier));
    return true;
  }

  // ── LA BOUCLE ──
  let rCle = '';
  function boucle(ts: number): void {
    if (!h.visible()) {
      raf = null;
      tp = 0;
      return;
    }
    raf = horloge().image(boucle);
    const dtR = tp ? (ts - tp) / 1000 : 1 / 60;
    const dt = Math.min(0.1, dtR);
    tp = ts;
    if (AC.placement && AC.prise && PLC.im.length < 600) PLC.im.push(dtR * 1000);
    if (AC.prise) {
      vue.om = Math.abs(vue.lac - vue.lacAv) / Math.max(dt, 0.001);
      vue.vlac = 0;
      vue.vtan = 0;
      DRW = { tan: 0, lac: 0, roll: 0 };
    } else avancer(dt);
    vue.lacAv = vue.lac;
    majEmp(dt);
    // les segments en attente : inscrits APRÈS l'image, dans leur propre tâche (le calcul tient entre deux images)
    if (AC.file.length && !fileP) {
      fileP = true;
      const force = !AC.prise;
      horloge().minuteur(() => {
        fileP = false;
        videFile(ts, force, dtR);
      }, 0);
    } else if (!AC.file.length) videFile(ts, false, dtR);
    if (!PEL.pret || h.couvert?.()) return;
    if (PLC.cible) {
      const t1 = horloge().maintenant();
      deplacerIle(PLC.cible.k, PLC.cible.c);
      PLC.cible = null;
      PLC.ms = PLC.ms.concat([horloge().maintenant() - t1]).slice(-60);
    }
    const calme =
      !AC.prise &&
      !AC.emp &&
      !AC.file.length &&
      !vue.vlac &&
      !vue.vtan &&
      (PEL.fige || (!DRW.lac && !DRW.tan && !DRW.roll));
    const S = semis();
    const cle = [
      S['__stCle'],
      TVER,
      PEL.palier,
      h.clair() ? 1 : 0,
      cv.width,
      vue.lac.toFixed(4),
      vue.tan.toFixed(4),
    ].join('|');
    if (calme && rCle === cle && PEL.peints > 0) return;
    // le souffle n'avance que quand on la voit — au temps réel ; la borne de 0,5 s ne sert qu'après une pause
    PEL.souffleT = (PEL.souffleT == null ? -SOUFFLE.DEPART : PEL.souffleT) + Math.min(0.5, dtR);
    const av = S['__stCle'];
    const t0 = horloge().maintenant();
    if (!peintUne()) return;
    let ms = horloge().maintenant() - t0;
    // sous la carte graphique, le temps passé en JavaScript ne dit rien : le régulateur juge l'IMAGE
    if (PEL.gl) ms = Math.max(ms, dtR * 1000 - 8);
    if (PEL.peints % 30 === 0) h.apresImage?.();
    densite(ms, S['__stCle'] !== av);
    rCle = [S['__stCle'], TVER, PEL.palier, h.clair() ? 1 : 0, cv.width, vue.lac.toFixed(4), vue.tan.toFixed(4)].join(
      '|',
    );
  }

  /** la rotation lente et l'élan, hors du doigt : ils S'ADDITIONNENT (pas d'instant de reprise, donc pas de saccade) */
  function avancer(dt: number): void {
    const k = Math.exp(-dt / vue.tau);
    vue.vlac *= k;
    vue.vtan *= k;
    if (Math.abs(vue.vlac) < 0.0008) vue.vlac = 0;
    if (Math.abs(vue.vtan) < 0.0008) vue.vtan = 0;
    if (!vue.vlac && !vue.vtan) vue.tau = G.TAU;
    if (vue.rampe) {
      vue.rampe.t += dt;
      const u = Math.min(1, vue.rampe.t / vue.rampe.d);
      const e = u * u * (3 - 2 * u);
      vue.vlac = vue.rampe.vl * e;
      vue.vtan = vue.rampe.vt * e;
      if (u >= 1) vue.rampe = null;
    }
    DRW = PEL.fige || AC.placement || reduit() ? { tan: 0, lac: 0, roll: 0 } : DRV.pas(dt, vue.tan);
    if (!PEL.fige) {
      vue.lac += (DRW.lac + vue.vlac) * dt;
      vue.tan = borne(vue.tan + (DRW.tan + vue.vtan) * dt);
      roll += ((DRW.roll * 180) / Math.PI) * dt;
      rot.style.transform = `rotate(${String(roll % 360)}deg)`;
    }
    vue.om = Math.sqrt(
      (DRW.lac + vue.vlac) * (DRW.lac + vue.vlac) + (DRW.tan + vue.vtan) * (DRW.tan + vue.vtan) + DRW.roll * DRW.roll,
    );
  }

  // ── LA PRÉPARATION PAR TRANCHES (R1) : rien Aura fermée ; avant que l'Aura ne glisse, une tranche de quelques millisecondes par image ──
  let jeton = 0;
  let quitte: (() => void) | null = null;
  function annuler(): void {
    jeton++;
    quitte?.();
    quitte = null;
  }
  /** les étapes, l'une après l'autre ; une étape qui rend vrai recommence ; elles peuvent en ajouter */
  function derouler(E: Array<() => unknown>, ms: number, de = 0): void {
    const j = ++jeton;
    let i = de;
    const suite = (): void => {
      const t0 = horloge().maintenant();
      do {
        if (j !== jeton) return;
        let encore = false;
        try {
          encore = !!E[i]!();
        } catch (e) {
          if (e instanceof Suite) encore = true;
          else PEL.erreur = String((e as Error)?.stack ?? e);
        }
        if (!encore) i++;
        // l'ouvrier n'a pas encore répondu : on rend la main (sa réponse n'arrive qu'entre deux tâches)
        else if (attendOuvrier && (E[i] === prendreBase || E[i] === prendreAtlas)) break;
      } while (i < E.length && horloge().maintenant() - t0 < ms);
      if (i < E.length)
        horloge().image(() => {
          horloge().minuteur(suite, 0);
        });
    };
    suite();
  }
  /** les dalles des îles telles qu'elles se liront (une par étape), les îles, l'état des poils sous elles — posés ensemble, à la fin */
  function etapesIles(E: Array<() => unknown>): Array<() => unknown> {
    let k = 0;
    let n = -1;
    return [
      () => {
        if (n < 0) n = Math.min(T.length, nbIles());
        const p = k < n ? T[k] : undefined;
        if (!p) return false;
        dalleLisible(p, true);
        k++;
        return true;
      },
      () => {
        const b = batirIles();
        const L: Array<() => unknown> = tranchesEtat(M(), semis(), opts(b.r), ilesVides());
        const fin = L.pop()!;
        const ici = E.findIndex((e) => e === suivant);
        E.splice(ici, 0, ...L, () => {
          fin();
          ILES = b.r;
          cleI = b.cle;
        });
      },
    ];
  }
  /** le repère où les tranches de l'état s'insèrent */
  const suivant = (): void => {
    /* rien : un repère */
  };
  /** la première image de la carte graphique (ses programmes, l'atlas) sur quelques poils : l'envoi des autres ne vient qu'après */
  function chauffeGL(): void {
    const S = semis();
    M().peintGL(cv, {
      ...opts(ilesVides()),
      semis: {
        ...S,
        P: (S['P'] as Float64Array).subarray(0, 3),
        bord: (S['bord'] as Uint8Array).subarray(0, 1),
        n: 1,
        __st: null,
        __stCle: null,
      },
    });
  }
  /**
   * les étapes d'une ouverture : jusqu'à la première image peinte (`avance` : au repos, rien n'est écrit tant qu'on n'a pas ouvert), puis `pret`
   */
  function etapesOuverture(pret: () => void, depot: StockageCouleurs = h.stockage): Array<() => unknown> {
    debuts++;
    const E: Array<() => unknown> = [];
    let k = 0;
    E.push(
      () => {
        M();
        applique();
        PEL.pret = false;
        T = h.tenues();
        // v21 : à chaque ouverture, la Pelote redevient lisse
        AC.relisser();
        AC.emp = null;
      },
      prendreAtlas,
      prendreBase,
      () => {
        semis();
      },
      // les dalles des îles (leurs couleurs : le tirage du ton les lit), une par étape
      () => {
        const p = k < 40 ? T[k++] : undefined;
        if (!p) return false;
        dalleDe(p);
        return true;
      },
      () => {
        // un ton neuf à chaque ouverture (Tom) ; le poil a changé : le semis (sa clé de cache) et les îles (leur sol) se refont
        ouverture = nouvelleOuverture(ctx(), etatC, h.hasard, depot, Date.now());
        invalideSemis();
        ILES = null;
      },
      ...etapesIles(E),
      suivant,
      () => {
        if (!PEL.peints) chauffeGL();
      },
      () => {
        PEL.pret = true;
        PEL.souffleT = -SOUFFLE.DEPART;
        peintUne();
        clePrete = cleAvance();
      },
      pret,
    );
    // R3 (lot 6e) : chaque étape nommée, pour le relevé de l'iPhone (les tranches de l'état, insérées ensuite, n'ont pas de nom : « état »)
    const L = [
      'moteur',
      'atlas',
      'base',
      'semis',
      'dalles',
      'ton',
      'îles : dalles',
      'îles : bâtir',
      'repère',
      'chauffe GL',
      'première image',
      'prête',
    ];
    E.forEach((f, i) => NOMS_ETAPES.set(f, L[i] ?? '?'));
    return E;
  }
  function partir(pret: () => void): void {
    quitte?.();
    quitte = null;
    pret();
    if (raf == null) {
      tp = 0;
      raf = horloge().image(boucle);
    }
  }

  /** C-359 : l'image nette du partage, et son jeton (une demande neuve annule la précédente) */
  let NETTE: { cle: string; c: HTMLCanvasElement; poils: number } | null = null;
  /** l'état à 2 048 px, gardé vivant : sa base (la Pelote, sans la vue), ses options, le canevas que le moteur peint, la part de ses poils */
  let NETTE_VIVE: { base: string; o: OptionsPelote; cv: HTMLCanvasElement; poils: number } | null = null;
  const baseNette = (): string => [cleAvance(), TRACES.length].join('|');
  /** la Pelote nette sous la vue `v`, par la carte seule (rien d'autre n'est recalculé) */
  function rendreVive(v: { lac: number; tan: number }): HTMLCanvasElement | null {
    if (!NETTE_VIVE || NETTE_VIVE.base !== baseNette() || !PEL.gl) return null;
    const o = { ...NETTE_VIVE.o, lac: v.lac, tan: v.tan };
    if (!M().peintGL(NETTE_VIVE.cv, o)) return null;
    return (NETTE_VIVE.cv as HTMLCanvasElement & { __glc?: HTMLCanvasElement }).__glc ?? null;
  }
  let jetonN = 0;
  /** le nom de chaque étape d'une ouverture (le relevé de l'iPhone : quelle étape a pris le temps) */
  const NOMS_ETAPES = new WeakMap<() => unknown, string>();
  // ── LA PRÉPARATION D'AVANCE (C-350) : au repos seulement, par tranches de quelques millisecondes ; un doigt, une animation, un autre écran : elle attend ──
  let AVANCE: { cle: string; ecrits: Map<string, string> } | null = null;
  let jetonA = 0;
  let enCours = false;
  /** la préparation en cours : ses étapes, où elle en est, ce qu'elle écrira — un toucher la REPREND là où elle en est, il ne la recommence pas */
  let COURS: { E: Array<() => unknown>; i: number; cle: string; ecrits: Map<string, string> } | null = null;
  /** tout ce dont la première image dépend : elle change, la préparation ne vaut plus */
  const cleAvance = (): string =>
    JSON.stringify([
      // C-370 : chaque parole avec sa place (une île déplacée change la Pelote : la nette et celle préparée d'avance se refont)
      h.tenues().map((p) => `${cleMonde(p)}@${PLACES[String(p.id)]?.join(',') ?? ''}`),
      facade.tonsPelote(),
      facade.mondeCourant(),
      h.clair(),
      getComputedStyle(h.ecran).backgroundColor,
      PEL.palier,
      PEL.vise,
      window.devicePixelRatio,
    ]);
  /** combien de préparations ont commencé (le juge : un toucher en reprend une, il n'en commence pas une autre) */
  let debuts = 0;
  /** la préparation d'avance est en marche (pas sous les bancs pilotés : l'ouvrier n'y est jamais demandé) */
  let avanceVoulue = false;
  /** la première image est prête pour cet état-là */
  let clePrete = '';
  function tampon(): { ecrits: Map<string, string>; depot: StockageCouleurs } {
    const ecrits = new Map<string, string>();
    return {
      ecrits,
      depot: {
        lire: (k) => ecrits.get(k) ?? h.stockage.lire(k),
        ecrire: (k, v) => {
          ecrits.set(k, v);
        },
      },
    };
  }
  const arreterAvance = (): void => {
    jetonA++;
    enCours = false;
    COURS = null;
  };
  function avancerOuverture(): void {
    if (enCours || raf != null || quitte) return;
    let cle = cleAvance();
    if (AVANCE?.cle === cle && PEL.pret) return;
    enCours = true;
    const j = ++jetonA;
    const { ecrits, depot } = tampon();
    // (les étapes s'insèrent elles-mêmes dans cette liste : c'est la sienne)
    let E: Array<() => unknown> = [];
    const fin = (): void => {
      enCours = false;
      COURS = null;
      noterTravail('Pelote : préparée au repos', horloge().maintenant() - debut, TR, ET.join(' '));
      AVANCE = cleAvance() === cle ? { cle, ecrits } : null;
    };
    const C = (COURS = { E, i: 0, cle, ecrits });
    let demande = false;
    let debut = 0;
    const TR: number[] = [];
    /** les étapes de plus de 8 ms, nommées (R3) */
    const ET: string[] = [];
    const suite = (): void => {
      if (j !== jetonA) return;
      if (!h.repos()) {
        horloge().minuteur(suite, 50);
        return;
      }
      if (!demande) {
        demande = true;
        debut = horloge().maintenant();
        cle = cleAvance();
        demander();
        // l'ouvrier d'abord : le semis et l'état nu ne se calculent jamais deux fois
        E = etapesOuverture(fin, depot);
        E.unshift(prendreBase);
        C.E = E;
        C.cle = cle;
      }
      const t0 = horloge().maintenant();
      let attend = false;
      while (C.i < E.length && horloge().maintenant() - t0 < TRANCHE_MS.ouverte) {
        let encore = false;
        const te = horloge().maintenant();
        try {
          encore = !!E[C.i]!();
        } catch (e) {
          if (e instanceof Suite) encore = true;
          else PEL.erreur = String((e as Error)?.stack ?? e);
        }
        const de = horloge().maintenant() - te;
        if (de > 8) ET.push(`${NOMS_ETAPES.get(E[C.i]!) ?? (E[C.i]!.name || 'état')}:${String(Math.round(de))}`);
        if (!encore) C.i++;
        else if (E[C.i] === prendreBase || E[C.i] === prendreAtlas) {
          attend = true;
          break;
        }
      }
      TR.push(horloge().maintenant() - t0);
      if (C.i < E.length) horloge().minuteur(suite, attend ? 8 : 0);
    };
    horloge().minuteur(suite, 0);
  }

  return {
    vue,
    acces: AC,
    chauffer() {
      if (PEL.peints) return -1;
      const t0 = performance.now();
      try {
        if (!M().glDispo()) return -1;
        applique();
        atlas();
        chauffeGL();
      } catch {
        return -1;
      }
      return performance.now() - t0;
    },
    donner(L) {
      if (!raf) T = L.slice();
    },
    ouvrir(pret) {
      // déjà en train de se préparer (la même porte touchée deux fois) : rien ne recommence
      if (quitte) return;
      const reprise = COURS && COURS.E.length && COURS.cle === cleAvance() ? COURS : null;
      arreterAvance();
      // C-350 : préparée d'avance, et rien n'a changé depuis : l'Aura part tout de suite
      if (AVANCE && PEL.pret && !applique() && AVANCE.cle === cleAvance()) {
        for (const [k, v] of AVANCE.ecrits) h.stockage.ecrire(k, v);
        AVANCE = null;
        PEL.souffleT = -SOUFFLE.DEPART;
        partir(pret);
        return;
      }
      AVANCE = null;
      // un doigt posé ailleurs pendant la préparation a la main : l'ouverture s'annule (la porte elle-même : elle attend déjà)
      const stop = (e: Event): void => {
        if (e.target instanceof Element && e.target.closest('#souffleBtn, #auraHelp .closeb')) return;
        annuler();
      };
      document.addEventListener('pointerdown', stop, true);
      quitte = () => {
        document.removeEventListener('pointerdown', stop, true);
      };
      // en train de se préparer : la suite, sans attendre le repos (le doigt la demande) ; sinon tout, l'ouvrier d'abord (jamais d'attente sur le fil)
      if (reprise) {
        const { E, ecrits } = reprise;
        E[E.length - 1] = () => {
          for (const [k, v] of ecrits) h.stockage.ecrire(k, v);
          partir(pret);
        };
        derouler(E, TRANCHE_MS.avant, reprise.i);
        return;
      }
      if (avanceVoulue) demander();
      derouler(
        etapesOuverture(() => {
          partir(pret);
        }),
        TRANCHE_MS.avant,
      );
    },
    avancer() {
      avanceVoulue = true;
      avancerOuverture();
    },
    image(v, dans) {
      VUE = v ?? null;
      const ok = PEL.pret && peintUne();
      VUE = null;
      rCle = '';
      if (!ok) return null;
      const c = dans ?? document.createElement('canvas');
      const gl = (cv as HTMLCanvasElement & { __glc?: HTMLCanvasElement }).__glc;
      const src = PEL.gl && gl ? gl : cv;
      if (c.width !== src.width || c.height !== src.height) {
        c.width = src.width;
        c.height = src.height;
      }
      const g = c.getContext('2d');
      g?.clearRect(0, 0, c.width, c.height);
      g?.drawImage(src, 0, 0);
      return c;
    },
    imageNette(v, pret) {
      const j = ++jetonN;
      if (!PEL.pret || !PEL.gl) {
        pret(null, 0);
        return () => {};
      }
      const cle = [cleAvance(), v.lac.toFixed(4), v.tan.toFixed(4), TRACES.length].join('|');
      if (NETTE?.cle === cle) {
        pret(NETTE.c, NETTE.poils);
        return () => {};
      }
      // l'état déjà construit : la carte seule repeint sous cette vue, tout de suite
      const vive = rendreVive(v);
      if (vive && NETTE_VIVE) {
        NETTE = { cle, c: vive, poils: NETTE_VIVE.poils };
        pret(vive, NETTE_VIVE.poils);
        return () => {};
      }
      const S0 = semis();
      const S2: SemisPelote = { ...S0 };
      delete S2['__st'];
      delete S2['__stCle'];
      // la même Pelote, plus dense : le moteur garde sa taille (`css`), sa densité monte (son réglage `dens`), l'atlas des poils suit (la même échelle)
      const k = PART_COTE / (BO.d * DENSITE);
      const t0 = atlasTailles();
      const t = t0.map((x) => x * k);
      // l'épaisseur d'un poil a un plancher de 0,82 px (GRAIN_POIL) : agrandi, il garde l'épaisseur qu'il a dans l'Aura, × k — par le réglage
      // d'épaisseur que le moteur porte déjà, posé (par sa façade) le temps de dessiner chaque taille
      const ep = (e: number): number => Math.max(0.82, e * 0.118);
      const atl: unknown[] = t0.flatMap((e0, i) => avecEpaisseur((ep(e0) * k) / ep(e0 * k), () => atlasUne(t[i]!)));
      const o2: OptionsPelote = {
        ...opts(ILES),
        dens: DENSITE * k,
        tailles: t,
        atlas: atl,
        semis: S2,
        lac: v.lac,
        tan: v.tan,
        emp: null,
      };
      const E: Array<() => unknown> = [...tranchesEtat(M(), S2, o2, ilesVides())];
      E.push(() => {
        // un canevas hors de la page, dans sa propre boîte : le moteur n'y retire aucun canevas de l'Aura
        const boite = document.createElement('div');
        const cvG = document.createElement('canvas');
        boite.appendChild(cvG);
        // deux fois : le tout premier rendu d'un état neuf diffère d'un pixel des suivants (relevé) — on mesure sur un rendu posé
        const ok = M().peintGL(cvG, o2) && M().peintGL(cvG, o2);
        const glc = (cvG as HTMLCanvasElement & { __glc?: HTMLCanvasElement }).__glc;
        if (!ok || !glc) {
          pret(null, 0);
          return;
        }
        // une copie le temps de mesurer la part des poils (rendue ensuite : la mémoire reste bornée au canevas de la carte)
        const c = document.createElement('canvas');
        c.width = glc.width;
        c.height = glc.height;
        c.getContext('2d', { willReadFrequently: true })?.drawImage(glc, 0, 0);
        FIN = { c, x0: c.width, x1: -1, y0: c.height, y1: -1, y: 0 };
        VIVE = { cv: cvG, glc };
      });
      // la part du canevas que ses poils occupent, lue sur CETTE image (ses pointes ne sont pas celles de l'image de l'Aura), par bandes de 256 rangées
      let FIN: { c: HTMLCanvasElement; x0: number; x1: number; y0: number; y1: number; y: number } | null = null;
      let VIVE: { cv: HTMLCanvasElement; glc: HTMLCanvasElement } | null = null;
      for (let b = 0; b < PART_COTE; b += 256)
        E.push(() => {
          if (!FIN) return;
          const { c } = FIN;
          const n = Math.min(256, c.height - FIN.y);
          if (n <= 0) return;
          const d = c.getContext('2d', { willReadFrequently: true })!.getImageData(0, FIN.y, c.width, n).data;
          for (let y = 0; y < n; y++)
            for (let x = 0; x < c.width; x++)
              if (d[(y * c.width + x) * 4 + 3]! > 8) {
                if (x < FIN.x0) FIN.x0 = x;
                if (x > FIN.x1) FIN.x1 = x;
                if (FIN.y + y < FIN.y0) FIN.y0 = FIN.y + y;
                if (FIN.y + y > FIN.y1) FIN.y1 = FIN.y + y;
              }
          FIN.y += n;
        });
      E.push(() => {
        if (!FIN) return;
        const poils = FIN.x1 < 0 ? 0 : Math.max(FIN.x1 - FIN.x0 + 1, FIN.y1 - FIN.y0 + 1) / FIN.c.width;
        FIN.c.width = FIN.c.height = 0;
        if (!VIVE) return;
        NETTE_VIVE = { base: baseNette(), o: o2, cv: VIVE.cv, poils };
        // (la carte a pu repeindre pour l'Aura pendant la mesure : on repeint sous cette vue)
        const c = rendreVive(v) ?? VIVE.glc;
        NETTE = { cle, c, poils };
        pret(c, poils);
      });
      let i = 0;
      const suite = (): void => {
        if (j !== jetonN) return;
        const t0 = horloge().maintenant();
        while (i < E.length && horloge().maintenant() - t0 < TRANCHE_MS.ouverte) {
          try {
            E[i]!();
          } catch (e) {
            PEL.erreur = String((e as Error)?.stack ?? e);
            pret(null, 0);
            return;
          }
          i++;
        }
        if (i < E.length) horloge().minuteur(suite, 0);
      };
      horloge().minuteur(suite, 0);
      return () => {
        if (j === jetonN) jetonN++;
      };
    },
    rendreNette(v) {
      const c = rendreVive(v);
      if (c && NETTE_VIVE)
        NETTE = {
          cle: [cleAvance(), v.lac.toFixed(4), v.tan.toFixed(4), TRACES.length].join('|'),
          c,
          poils: NETTE_VIVE.poils,
        };
      return c;
    },
    preparerImage(pret) {
      if (PEL.pret && clePrete === cleAvance()) {
        pret();
        return;
      }
      if (raf != null || quitte) return;
      arreterAvance();
      const { ecrits, depot } = tampon();
      derouler(
        etapesOuverture(() => {
          AVANCE = { cle: cleAvance(), ecrits };
          pret();
        }, depot),
        TRANCHE_MS.avant,
      );
    },
    avance: () => ({
      prete: !!AVANCE && PEL.pret && AVANCE.cle === cleAvance(),
      garde,
      etape: COURS?.i ?? 0,
      debuts,
      ouvrier: OUV ? (typeof OUV.base() === 'string' ? 'attend' : OUV.base() ? 'prêt' : 'absent') : 'pas demandé',
    }),
    reprendre() {
      const L = h.tenues();
      if (!PEL.pret || raf != null || L.length !== T.length || L.some((p, i) => cleMonde(p) !== cleMonde(T[i]!)))
        return false;
      annuler();
      peintUne();
      tp = 0;
      raf = horloge().image(boucle);
      return true;
    },
    ilesEcran() {
      const cl = Math.cos(vue.lac);
      const sl = Math.sin(vue.lac);
      const ct = Math.cos(vue.tan);
      const st = Math.sin(vue.tan);
      const th = (roll * Math.PI) / 180;
      return (ILES?.iles ?? []).slice(0, T.length).flatMap((I, k) => {
        if (!I.c) return [];
        const [a, b, c] = I.c as [number, number, number];
        const v0 = a * cl + c * sl;
        const zp = -a * sl + c * cl;
        const v1 = b * ct - zp * st;
        const v2 = b * st + zp * ct;
        return [
          {
            k,
            x: v0 * Math.cos(th) - v1 * Math.sin(th),
            y: v0 * Math.sin(th) + v1 * Math.cos(th),
            z: v2,
            c: I.c.slice(0, 3),
          },
        ];
      });
    },
    places: () => ({ ...PLACES }),
    poserIle(k, o) {
      const t1 = horloge().maintenant();
      deplacerIle(k, o);
      PLC.ms = PLC.ms.concat([horloge().maintenant() - t1]).slice(-60);
    },
    deplacements: () => PLC.ms.slice(),
    fermer() {
      annuler();
      AC.placer(false);
      if (raf != null) horloge().annuleImage(raf);
      raf = null;
      tp = 0;
      if (applique()) invalideSemis();
    },
    invalider() {
      arreterAvance();
      AVANCE = null;
      PEL.pret = false;
      invalideSemis();
      ILES = null;
      DALLES.clear();
      LISIBLES.clear();
      HAUTEURS.clear();
      VIDES = null;
    },
    refaire() {
      T = h.tenues();
      let k = 0;
      const E: Array<() => unknown> = [];
      E.push(
        () => {
          const p = k < 40 ? T[k++] : undefined;
          if (!p) return false;
          dalleDe(p);
          return true;
        },
        ...etapesIles(E),
        suivant,
        () => {
          rCle = '';
        },
      );
      derouler(E, TRANCHE_MS.ouverte);
    },
    couleurs() {
      const C = ctx();
      return { sol: solEffectif(C, etatC), corps: corps(C, etatC, h.hasard), bouton: texteBouton(C, etatC, h.hasard) };
    },
    fige(b) {
      PEL.fige = b;
    },
    poserTirages(x) {
      Object.assign(etatC, x);
      invalideSemis();
      ILES = null;
      PEL.pret = false;
      atlas();
      semis();
      iles();
      PEL.pret = true;
      h.apresImage?.();
    },
    sansIles(b) {
      sansIles = b;
      invalideSemis();
    },
    traces: () =>
      TRACES.concat(AC.file).map((t) => {
        const c = Math.cos(t.L);
        const s = Math.sin(t.L);
        return { a: t.a, b: [0, 1, 2].map((i) => t.a[i]! * c + t.d[i]! * s), L: t.L, w: t.w, f: t.f };
      }),
    iles: () => ({
      n: T.length,
      peintes: ILES ? ILES.iles.filter((I) => !!I.m).length : 0,
      derniere: ILES?.derniere ? ILES.derniere.slice() : null,
    }),
    poserTour(t) {
      tourJuge = t;
    },
    poserVue(l, t) {
      vue.lac = +l;
      vue.tan = borne(+t);
      vue.lacAv = vue.lac;
      vue.vlac = 0;
      vue.vtan = 0;
    },
    souffleU(u) {
      PEL.souffleForce = u;
    },
    peindre: () => peintUne(),
    empreinteEtat(refait) {
      const S = semis();
      if (refait) {
        invalideSemis();
        peintUne();
      }
      const st = S['__st'] as Record<string, ArrayLike<number> | number>;
      let x = 0x811c9dc5;
      for (const k of Object.keys(st)
        .filter((q) => !q.startsWith('__'))
        .sort()) {
        const v = st[k]!;
        const u =
          typeof v === 'number'
            ? new Uint8Array(new Float64Array([v]).buffer)
            : new Uint8Array((v as Uint8Array).buffer, (v as Uint8Array).byteOffset, (v as Uint8Array).byteLength);
        for (const b of u) x = Math.imul(x ^ b, 0x01000193) >>> 0;
      }
      return `${String(S['__stCle'])} ${String(Number(st['n']))} ${String(x)}`;
    },
    tourner(dt) {
      avancer(dt);
    },
    etat: () => ({
      pret: PEL.pret,
      peints: PEL.peints,
      palier: PALIERS[PEL.palier]!,
      vise: PALIERS[PEL.vise]!,
      gl: PEL.gl,
      roll,
      erreur: PEL.erreur,
      souffle: souffle(),
      ouverture,
    }),
  };
}
