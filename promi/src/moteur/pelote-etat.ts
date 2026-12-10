/**
 * L'ÉTAT DES POILS DE LA PELOTE, PAR TRANCHES (R1 : aucun bloc sur le fil principal).
 *
 * Le moteur calcule l'état de ses poils (place, normale, sens, île) d'un seul bloc la première fois qu'il peint un semis (`S.__st`, sa clé
 * `S.__stCle`) : ≈ 0,7 s de processeur à 110 000 poils sur ce Mac. Chaque poil se calcule sans regarder les autres : ICI, on fait peindre au
 * moteur — son propre code, `peint` avec `seulementEtat` — des sous-semis de quelques milliers de poils, puis on réunit les morceaux, plaque par
 * plaque (dans une plaque, les poils gardent l'ordre du semis). Le résultat est celui du moteur, octet pour octet (tests/rendu/aura-etat.spec.ts).
 *
 * Ce qui ne dépend pas des îles est gardé (`base`) : une ouverture suivante ne recalcule que les poils proches d'une île (le seuil du moteur : 0,93).
 */
import type { IlesPelote, MoteurPelote, OptionsPelote, SemisPelote } from './pelote.ts';

/** l'état compacté du moteur (`S.__st`) */
export interface EtatPoils {
  Q: Float32Array;
  ci: Int16Array;
  bd: Uint8Array;
  pd: Float32Array;
  pst: Int32Array;
  np: number;
  n: number;
  po: Uint8Array;
  ew: Uint8Array;
}
interface Ile {
  m?: ArrayLike<number> | null;
  c?: number[];
}
/** un poil plus loin du centre d'une île n'est pas à elle (le moteur : `dp9 < 0.93`) */
const PRES = 0.93;
/** C-370 : les plages de poils qu'une île déplacée renvoie à la carte graphique, au plus (le moteur : 600) */
const PLAGES = 240;
/** une tranche : quelques milliers de poils (≈ 10 ms sur l'iPhone) */
const TRANCHE = 2600;

const bases = new WeakMap<SemisPelote, EtatPoils>();

/** un semis qui ne porte que ces poils (dans cet ordre), sans rien de ce que le moteur a gardé du grand */
function sousSemis(S: SemisPelote, de: number, a: number, choix?: Int32Array): SemisPelote {
  const P = S['P'] as Float64Array;
  const B = S['bord'] as Uint8Array;
  const s: SemisPelote = {};
  for (const k of Object.keys(S)) if (!k.startsWith('__')) s[k] = S[k];
  if (!choix) {
    s['P'] = P.subarray(de * 3, a * 3);
    s['bord'] = B.subarray(de, a);
  } else {
    const p = new Float64Array((a - de) * 3);
    const b = new Uint8Array(a - de);
    for (let j = de; j < a; j++) {
      const i = choix[j]!;
      p.set(P.subarray(i * 3, i * 3 + 3), (j - de) * 3);
      b[j - de] = B[i]!;
    }
    s['P'] = p;
    s['bord'] = b;
  }
  s['n'] = a - de;
  return s;
}

/** l'état d'un sous-semis, par le moteur ; son canevas n'est jamais touché (`seulementEtat`) */
function calculer(M: MoteurPelote, o: OptionsPelote, s: SemisPelote): EtatPoils {
  // les couleurs ne servent pas ici : la table des marches (230 teintes) n'est pas bâtie à chaque tranche
  const T = o['trame'] as IlesPelote & { col?: unknown[]; dl?: Int8Array };
  const trame = { ...T, col: (T.col ?? []).slice(0, 2), dl: new Int8Array(2) };
  M.peint({} as HTMLCanvasElement, { ...o, semis: s, trame, emp: null, seulementEtat: true, empGL: true });
  return s['__st'] as EtatPoils;
}

/** les morceaux réunis : plaque par plaque, dans l'ordre des tranches */
function reunir(L: EtatPoils[]): EtatPoils {
  const m0 = L[0]!;
  const np = m0.np;
  const n = L.reduce((s, e) => s + e.n, 0);
  const r: EtatPoils = {
    Q: new Float32Array(n * 10),
    ci: new Int16Array(n),
    bd: new Uint8Array(n),
    pd: m0.pd,
    pst: new Int32Array(np + 1),
    np,
    n,
    po: new Uint8Array(n),
    ew: new Uint8Array(n),
  };
  let d = 0;
  for (let p = 0; p < np; p++) {
    r.pst[p] = d;
    for (const e of L) {
      const a = e.pst[p]!;
      const b = e.pst[p + 1]!;
      if (b === a) continue;
      r.Q.set(e.Q.subarray(a * 10, b * 10), d * 10);
      for (const k of ['ci', 'bd', 'po', 'ew'] as const) r[k].set(e[k].subarray(a, b), d);
      d += b - a;
    }
  }
  r.pst[np] = d;
  return r;
}

const copie = (e: EtatPoils): EtatPoils => ({
  ...e,
  Q: e.Q.slice(),
  ci: e.ci.slice(),
  po: e.po.slice(),
  ew: e.ew.slice(),
});

/** l'état des poils d'une Pelote nue, d'un bloc (l'ouvrier, hors du fil principal) : les mêmes tranches, la même réunion */
export function etatNu(M: MoteurPelote, S: SemisPelote, o: OptionsPelote, vides: IlesPelote): EtatPoils {
  const n = S['n'] as number;
  const L: EtatPoils[] = [];
  for (let de = 0; de < n; de += TRANCHE)
    L.push(calculer(M, { ...o, trame: vides }, sousSemis(S, de, Math.min(n, de + TRANCHE))));
  return reunir(L);
}
/** un état nu déjà calculé (l'ouvrier, un lancement précédent) : les tranches ne calculent plus que les poils proches d'une île */
export function poserEtatNu(S: SemisPelote, e: EtatPoils): void {
  bases.set(S, e);
}

/**
 * Les tranches à exécuter, une à une, pour que le semis `S` porte l'état de ses poils sous les îles de `o.trame` (`vides` : les mêmes réglages, sans
 * île). La dernière le pose (`S.__st`, `S.__stCle`) : le moteur, en peignant, n'a plus rien à calculer. Des caresses inscrites (`o.traces`) : tout
 * est calculé d'un jeu de tranches, sans la base.
 */
export function tranchesEtat(M: MoteurPelote, S: SemisPelote, o: OptionsPelote, vides: IlesPelote): Array<() => void> {
  const n = S['n'] as number;
  const P = S['P'] as Float64Array;
  const A0: Array<() => void> = [];
  /** R3 (lot 6e) : chaque tranche porte son nom (le relevé de l'iPhone dit laquelle prend le temps) */
  const A = {
    push(f: () => void, nom = 'état'): void {
      Object.defineProperty(f, 'name', { value: nom });
      A0.push(f);
    },
  };
  const caresses = ((o['traces'] as unknown[] | undefined) ?? []).length > 0;
  const entieres = (opt: OptionsPelote, fin: (e: EtatPoils) => void): void => {
    const L: EtatPoils[] = [];
    for (let de = 0; de < n; de += TRANCHE)
      A.push(() => {
        L.push(calculer(M, opt, sousSemis(S, de, Math.min(n, de + TRANCHE))));
      }, 'état : base');
    A.push(() => {
      fin(reunir(L));
    }, 'état : base réunie');
  };
  const poser = (e: EtatPoils): void => {
    // la clé, telle que le moteur l'écrit : lue sur un semis d'un seul poil
    const un = sousSemis(S, 0, 1);
    calculer(M, o, un);
    S['__st'] = e;
    S['__stCle'] = un['__stCle'];
  };
  if (caresses) {
    entieres(o, poser);
    return A0;
  }
  if (!bases.has(S))
    entieres({ ...o, trame: vides }, (e) => {
      bases.set(S, e);
    });
  // les poils proches d'une île, et eux seuls
  const C = ((o['trame'] as { iles?: Ile[] } | undefined)?.iles ?? []).filter((I) => I.m && I.c).map((I) => I.c!);
  let choix: Int32Array = new Int32Array(0);
  const L: EtatPoils[] = [];
  A.push(() => {
    const t = new Int32Array(n);
    let k = 0;
    for (let i = 0; i < n; i++) {
      const x = P[i * 3]!;
      const y = P[i * 3 + 1]!;
      const z = P[i * 3 + 2]!;
      for (const c of C)
        if (x * c[0]! + y * c[1]! + z * c[2]! >= PRES) {
          t[k++] = i;
          break;
        }
    }
    choix = t.subarray(0, k);
  }, 'état : choix');
  const nbMax = Math.ceil(n / TRANCHE);
  for (let q = 0; q < nbMax; q++)
    A.push(() => {
      const de = q * TRANCHE;
      if (de < choix.length) L.push(calculer(M, o, sousSemis(S, de, Math.min(choix.length, de + TRANCHE), choix)));
    }, 'état : îles');
  A.push(() => {
    const r = copie(bases.get(S)!);
    if (L.length) fondre(r, reunir(L));
    poser(r);
  }, 'état : réunie');
  return A0;
}

/** les poils recalculés `e` reportés dans l'état `r` : les deux listes rangent une plaque dans l'ordre du semis, on avance dans `r` jusqu'au même poil */
function fondre(r: EtatPoils, e: EtatPoils): void {
  for (let p = 0; p < e.np; p++) {
    let b = r.pst[p]!;
    for (let s = e.pst[p]!; s < e.pst[p + 1]!; s++) {
      const q = s * 10;
      while (r.Q[b * 10] !== e.Q[q] || r.Q[b * 10 + 1] !== e.Q[q + 1] || r.Q[b * 10 + 2] !== e.Q[q + 2]) b++;
      r.Q.set(e.Q.subarray(q, q + 10), b * 10);
      r.ci[b] = e.ci[s]!;
      r.po[b] = e.po[s]!;
      r.ew[b] = e.ew[s]!;
      b++;
    }
  }
}

/** C-370 : les poils rangés par zone de la boule (latitude × longitude), une fois par semis — une île ne parcourt que les zones qu'elle couvre */
const NLA = 48;
const NLO = 96;
const grilles = new WeakMap<SemisPelote, { deb: Int32Array; idx: Int32Array }>();
export function grille(S: SemisPelote): { deb: Int32Array; idx: Int32Array } {
  const g0 = grilles.get(S);
  if (g0) return g0;
  const n = S['n'] as number;
  const P = S['P'] as Float64Array;
  const cel = new Int32Array(n);
  const deb = new Int32Array(NLA * NLO + 1);
  for (let i = 0; i < n; i++) {
    const la = Math.asin(Math.max(-1, Math.min(1, P[i * 3 + 1]!)));
    const lo = Math.atan2(P[i * 3 + 2]!, P[i * 3]!);
    const bi = Math.min(NLA - 1, Math.max(0, Math.floor(((la + Math.PI / 2) / Math.PI) * NLA)));
    const bj = Math.min(NLO - 1, Math.max(0, Math.floor(((lo + Math.PI) / (2 * Math.PI)) * NLO)));
    cel[i] = bi * NLO + bj;
    deb[cel[i]! + 1]!++;
  }
  for (let c = 0; c < NLA * NLO; c++) deb[c + 1]! += deb[c]!;
  const pos = deb.slice(0, NLA * NLO);
  const idx = new Int32Array(n);
  for (let i = 0; i < n; i++) idx[pos[cel[i]!]!++] = i;
  const g = { deb, idx };
  grilles.set(S, g);
  return g;
}

/** C-370 : les poils du semis dont la direction tombe à moins de `acos(seuil)` d'un des centres, dans l'ordre du semis (par la grille) */
export function poilsPres(S: SemisPelote, centres: ReadonlyArray<readonly number[]>, seuil: number): Int32Array {
  const P = S['P'] as Float64Array;
  const G = grille(S);
  const vus = new Set<number>();
  const L0: number[] = [];
  const a = Math.acos(Math.min(1, seuil));
  for (const c of centres) {
    const la = Math.asin(Math.max(-1, Math.min(1, c[1]!)));
    const lo = Math.atan2(c[2]!, c[0]!);
    const i0 = Math.max(0, Math.floor(((la - a + Math.PI / 2) / Math.PI) * NLA));
    const i1 = Math.min(NLA - 1, Math.floor(((la + a + Math.PI / 2) / Math.PI) * NLA));
    const ca = Math.cos(Math.abs(la) + a);
    // près d'un pôle, toutes les longitudes ; sinon, l'écart de longitude que l'angle couvre à cette latitude
    const dl = ca <= 0.05 ? Math.PI : Math.min(Math.PI, Math.asin(Math.min(1, Math.sin(a) / ca)) + 1e-6);
    const j0 = Math.floor(((lo - dl + Math.PI) / (2 * Math.PI)) * NLO);
    const j1 = Math.floor(((lo + dl + Math.PI) / (2 * Math.PI)) * NLO);
    for (let bi = i0; bi <= i1; bi++)
      for (let bj = j0; bj <= (dl >= Math.PI ? j0 + NLO - 1 : j1); bj++) {
        const cel = bi * NLO + (((bj % NLO) + NLO) % NLO);
        for (let q = G.deb[cel]!; q < G.deb[cel + 1]!; q++) {
          const i = G.idx[q]!;
          if (vus.has(i)) continue;
          if (P[i * 3]! * c[0]! + P[i * 3 + 1]! * c[1]! + P[i * 3 + 2]! * c[2]! >= seuil) {
            vus.add(i);
            L0.push(i);
          }
        }
      }
  }
  return Int32Array.from(L0).sort();
}

/**
 * C-370 — UNE ÎLE DÉPLACÉE AU DOIGT : l'état posé (`S.__st`) ne change que pour les poils proches de ses places `centres` (l'ancienne et la nouvelle) ;
 * le moteur les recalcule sous la trame neuve (`o.trame`, l'île à sa nouvelle place), d'un seul appel, et ils sont reportés SUR PLACE (rien n'est
 * recopié) ; `seuil` (au moins celui du moteur, 0,93) : le cosinus au-delà duquel aucun poil ne peut tomber dans l'image de la dalle de l'île ; l'état déclare les plages de poils changées (`__sal`, comme une caresse, v141) : seules elles repartent à la carte graphique. Faux si
 * l'état n'est pas posé.
 */
export function deplacerEtat(
  M: MoteurPelote,
  S: SemisPelote,
  o: OptionsPelote,
  centres: ReadonlyArray<readonly number[]>,
  seuil = PRES,
): boolean {
  const st = S['__st'] as (EtatPoils & { __v?: number; __sal?: number[][] | null; __salV?: number }) | undefined;
  if (!st) return false;
  const t = poilsPres(S, centres, seuil);
  const k = t.length;
  const s = sousSemis(S, 0, Math.max(1, k), k ? t : undefined);
  const e = calculer(M, o, s);
  const L: number[] = [];
  if (k) {
    for (let p = 0; p < e.np; p++) {
      let b = st.pst[p]!;
      for (let j = e.pst[p]!; j < e.pst[p + 1]!; j++) {
        const q = j * 10;
        while (st.Q[b * 10] !== e.Q[q] || st.Q[b * 10 + 1] !== e.Q[q + 1] || st.Q[b * 10 + 2] !== e.Q[q + 2]) b++;
        st.Q.set(e.Q.subarray(q, q + 10), b * 10);
        st.ci[b] = e.ci[j]!;
        st.po[b] = e.po[j]!;
        st.ew[b] = e.ew[j]!;
        L.push(b);
        b++;
      }
    }
  }
  L.sort((a, b) => a - b);
  // les plages : deux plages séparées de moins de `ecart` poils n'en font qu'une (renvoyer des poils inchangés ne coûte presque rien) ; l'écart
  // double tant qu'il y en a plus que le moteur n'en envoie par morceaux (600 : au-delà, il renvoie tout)
  let sal: number[][] = [];
  for (let ecart = 1; ; ecart *= 2) {
    sal = [];
    for (const b of L) {
      const d = sal[sal.length - 1];
      if (d && b - d[1]! <= ecart) d[1] = b;
      else sal.push([b, b]);
    }
    if (sal.length <= PLAGES) break;
  }
  st.__v = (st.__v ?? 0) + 1;
  st.__sal = sal;
  st.__salV = st.__v;
  S['__stCle'] = s['__stCle'];
  return true;
}
