/**
 * L'IMAGE PARTAGÉE (lot 6c ; le prototype : `SHARE_FMT`, `sharePlanche`, `image()` de lot-PARTAGE-PLEIN, `_shPreviewQR`) — ses formats, la place de son
 * aperçu, la composition de « Mon Folio » (une case par parole, son titre coupé aux mots sur deux lignes, les titres longs regroupés, le bloc 2 × 2 de la
 * Pelote) et le QR. Des nombres seuls : les peintres sont dans `ecrans/partager/image.ts`.
 */
export type Sujet = 'toile' | 'folio' | 'pelote';
export type CleFormat = 'storyfull' | 'story' | 'square' | 'wide' | 'edito';
/** clé, nom, rapport affiché, rapport */
export const FORMATS: ReadonlyArray<readonly [CleFormat, string, string, number]> = [
  ['storyfull', 'Plein écran', '9:19.5 · immersif', 1290 / 2796],
  ['story', 'Story', '9:16', 9 / 16],
  ['square', 'Post carré', '1:1', 1],
  ['wide', 'Paysage', '16:9', 16 / 9],
  ['edito', 'Édito', '4:5', 4 / 5],
];
export const rapport = (f: CleFormat): number => FORMATS.find((x) => x[0] === f)![3];

/** Q114 (Tom) : le grand côté de l'image partagée fait 3840 — c'est aussi la borne : jamais plus */
export const GRAND_COTE = 3840;
export function taille(f: CleFormat): { W: number; H: number } {
  const a = rapport(f);
  return a <= 1 ? { W: Math.round(GRAND_COTE * a), H: GRAND_COTE } : { W: GRAND_COTE, H: Math.round(GRAND_COTE / a) };
}

export interface Boite {
  x: number;
  y: number;
  w: number;
  h: number;
}
/**
 * l'aperçu (Tom, 18 sept. et 30 nov. 2026 : entier, coins pleins, le plus grand possible entre le titre et les boutons) : la bande de 112 à 170 du bas ; le
 * panneau ouvert, il recule, calé à 92 du bas (90 % de la largeur au plus). L, H : l'écran
 */
export function boiteApercu(f: CleFormat, ouvert: boolean, L = 390, H = 844): Boite {
  const a = rapport(f);
  const bas = H - (ouvert ? 92 : 170);
  const max = bas - (ouvert ? 192 : 112);
  let w = ouvert ? Math.round(L * 0.9) : L;
  let h = w / a;
  if (h > max) {
    h = max;
    w = h * a;
  }
  w = Math.round(w);
  h = Math.round(h);
  return { x: Math.round((L - w) / 2), y: ouvert ? bas - h : Math.round(112 + (max - h) / 2), w, h };
}

/** le QR de « https://promi.app » (`qrGen`, niveau L, 21 × 21), engendré une fois */
export const QR: readonly string[] = (
  '111111100011001111111|100000100100001000001|101110101111101011101|101110100011001011101|101110100010001011101|100000100100001000001|' +
  '111111101010101111111|000000001101100000000|111011111011011000100|011101000011101110001|101001101010110010111|110100010100000010010|' +
  '001101100100010101000|000000001111110110011|111111101011101010111|100000101110000110000|101110101011010001001|101110100001110011000|' +
  '101110101111100010101|100000101100100010010|111111101101000011011'
).split('|');

// ── MON FOLIO ──
export interface CaseFolio {
  id: number;
  x: number;
  y: number;
  lignes: string[];
}
export interface Folio {
  cw: number;
  cols: number;
  /** la taille d'un titre, son interligne, l'air sous la case */
  lab: number;
  LH: number;
  SOUS: number;
  cases: CaseFolio[];
  /** le bloc de la Pelote, et sa rangée, sa colonne */
  bloc: (Boite & { d: number; r: number; c: number }) | null;
  /** de quoi trouver la case sous un doigt */
  grille: { pad: number; gap: number; y0: number; yRow: number[]; hRow: number[]; maxR: number };
}
interface DemandeFolio {
  paroles: ReadonlyArray<{ id: number; title: string }>;
  W: number;
  H: number;
  sansTexte: boolean;
  /** la place de la Pelote (sa rangée, sa colonne), ou rien */
  pelote: { r: number; c: number } | null;
  /** la largeur d'un titre à une taille (Atkinson 500) */
  mesure: (t: string, taille: number) => number;
}
/** la planche tient dans son cadre : autant de colonnes que le prototype, et davantage quand ses rangées déborderaient (Paysage : il les coupait) */
export function composerFolio(o: DemandeFolio): Folio {
  const n = o.paroles.length;
  let cols = n <= 6 ? 2 : n <= 12 ? 3 : n <= 24 ? 4 : 5;
  for (;;) {
    const { tient, ...F } = composerEn(o, cols);
    if (tient || cols >= 12 || cols >= n) return F;
    cols++;
  }
}
function composerEn(o: DemandeFolio, cols0: number): Folio & { tient: boolean } {
  const { W, H, sansTexte } = o;
  const n = o.paroles.length;
  let cols = cols0;
  const pad = W * 0.075;
  const gap = W * 0.028;
  let cw = (W - pad * 2 - gap * (cols - 1)) / cols;
  // C-097 : une parole seule, sans la Pelote — une colonne, 56 % de la largeur, centrée, à 44 % de la hauteur
  const seul = n === 1 && !o.pelote;
  if (seul) {
    cols = 1;
    cw = W * 0.56;
  }
  const BAS = Math.max(W * 0.045 * 2 + W * 0.028, H * 0.055);
  let lab = 0;
  let LH = 0;
  let SOUS = 0;
  const cotes = (): void => {
    lab = Math.max(7, Math.round(cw * 0.115));
    LH = lab * 1.28;
    SOUS = lab * 1.5;
  };
  cotes();
  const l = (t: string): number => o.mesure(t, lab);
  const coupe = (t0: string): string[] => {
    const t = t0.trim();
    if (!t) return [];
    if (l(t) <= cw) return [t];
    const mots = t.split(/\s+/);
    let un = '';
    let i = 0;
    while (i < mots.length) {
      const e = un ? `${un} ${mots[i]!}` : mots[i]!;
      if (l(e) > cw && un) break;
      un = e;
      i++;
    }
    let reste = mots.slice(i).join(' ');
    if (!reste) return [un];
    if (l(reste) <= cw) return [un, reste];
    while (reste.length > 1 && l(reste + '…') > cw) reste = reste.slice(0, -1);
    return [un, reste.trimEnd() + '…'];
  };
  let I: Array<{ id: number; L: string[]; nl: number }> = [];
  const mesurer = (): void => {
    I = o.paroles.map((p) => {
      const L = sansTexte ? [] : coupe(p.title);
      return { id: p.id, L, nl: Math.max(1, L.length) };
    });
    // les titres d'une ligne d'abord, puis ceux de deux
    if (!sansTexte) I = [...I.filter((x) => x.nl <= 1), ...I.filter((x) => x.nl > 1)];
  };
  mesurer();
  const saute = new Set<number>();
  let pel: { r: number; c: number } | null = null;
  const maxR = Math.max(0, Math.ceil((n + 4) / cols) - 2);
  if (o.pelote && cols >= 2) {
    const c = Math.max(0, Math.min(cols - 2, o.pelote.c));
    const r = Math.min(Math.max(0, o.pelote.r), maxR);
    pel = { r, c };
    for (const k of [0, 1]) for (const q of [0, 1]) saute.add((r + k) * cols + c + q);
  }
  const place: number[] = [];
  let s = 0;
  let dernier = 0;
  for (let i = 0; i < I.length; i++) {
    while (saute.has(s)) s++;
    place.push(s);
    dernier = Math.max(dernier, s);
    s++;
  }
  for (const k of saute) dernier = Math.max(dernier, k);
  const rows = Math.floor(dernier / cols) + 1;
  let hRow: number[] = [];
  let yRow: number[] = [];
  let tot = 0;
  const rangees = (): void => {
    const nl = Array<number>(rows).fill(1);
    I.forEach((it, i) => {
      const r = Math.floor(place[i]! / cols);
      nl[r] = Math.max(nl[r]!, it.nl);
    });
    hRow = nl.map((k) => (sansTexte ? cw + lab * 0.6 : cw + SOUS + (k - 1) * LH + lab * 0.7));
    yRow = [];
    let a = 0;
    for (const h of hRow) {
      yRow.push(a);
      a += h + gap;
    }
    tot = a - gap;
  };
  rangees();
  const dispo = H - pad - BAS;
  for (let t = 0; t < 4 && tot > dispo; t++) {
    cw = Math.max(8, cw * Math.max(0.55, dispo / tot));
    cotes();
    mesurer();
    rangees();
  }
  const y0 = seul ? Math.max(pad, H * 0.44 - cw / 2) : Math.max(pad, (H - BAS - tot) / 2);
  const cases = I.map((it, i): CaseFolio => {
    const k = place[i]!;
    return {
      id: it.id,
      x: seul ? (W - cw) / 2 : pad + (k % cols) * (cw + gap),
      y: y0 + yRow[Math.floor(k / cols)]!,
      lignes: it.L,
    };
  });
  let bloc: Folio['bloc'] = null;
  if (pel) {
    const w = cw * 2 + gap;
    const h = (hRow[pel.r] ?? cw) + gap + (hRow[pel.r + 1] ?? hRow[pel.r] ?? cw);
    bloc = {
      x: pad + pel.c * (cw + gap),
      y: y0 + (yRow[pel.r] ?? 0),
      w,
      h,
      d: Math.round(Math.min(w, h) * 0.92),
      r: pel.r,
      c: pel.c,
    };
  }
  return {
    tient: tot <= dispo + 0.5,
    cw,
    cols,
    lab,
    LH,
    SOUS,
    cases,
    bloc,
    grille: { pad, gap, y0, yRow, hRow, maxR },
  };
}
/** la place de la Pelote sous un doigt (v15 : la rangée et la colonne les plus proches) */
export function placePelote(F: Folio, x: number, y: number): { r: number; c: number } {
  const G = F.grille;
  const pas = F.cw + G.gap;
  const c = Math.max(0, Math.min(F.cols - 2, Math.round((x - G.pad) / pas - 1)));
  let best = 0;
  let bd = Infinity;
  for (let r = 0; r <= G.maxR; r++) {
    const yt = G.y0 + (G.yRow[r] ?? G.yRow.at(-1)! + pas * (r - G.yRow.length + 1));
    const h = (G.hRow[r] ?? F.cw) + G.gap + (G.hRow[r + 1] ?? G.hRow[r] ?? F.cw);
    const d = Math.abs(yt + h / 2 - y);
    if (d < bd) {
      bd = d;
      best = r;
    }
  }
  return { r: best, c };
}

/** le cadrage de « Ma Toile » : le contenu va toujours jusqu'aux quatre bords (Tom, 30 nov. 2026) — jamais moins grand que l'image, jamais un bord vide */
export function cadrer(
  z: { zoom: number; fx: number; fy: number },
  W: number,
  H: number,
  Wt = 390,
  Ht = 844,
): { zoom: number; fx: number; fy: number } {
  const zoom = Math.max(1, Math.min(5, z.zoom));
  const ech = Math.max(W / Wt, H / Ht) * zoom;
  const mx = Math.max(0, (Wt * ech - W) / 2 / W);
  const my = Math.max(0, (Ht * ech - H) / 2 / H);
  return { zoom, fx: Math.max(-mx, Math.min(mx, z.fx)), fy: Math.max(-my, Math.min(my, z.fy)) };
}
