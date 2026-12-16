/**
 * LES PEINTRES DE L'IMAGE PARTAGÉE (lot 6c ; le prototype : `shareToile`, `sharePlanche`, `peintPelote`, `marque`, `_shPreviewQR`) — la même image, à la
 * taille de l'aperçu comme à celle du partage : un rectangle PLEIN, sans coin transparent ni arrondi, le contenu jusqu'aux quatre bords (Tom, 30 nov. 2026 ;
 * le prototype arrondissait « Ma Toile » et laissait la dernière rangée de « Mon Folio » à demi transparente), aux couleurs exactes (le grain du Folio,
 * qui les changeait, n'est pas repris : C-204).
 */
import type { Facade } from '../../moteur/facade.ts';
import type { Parole } from '../../donnees/schema.ts';
import type { Dessin } from '../page-plus/dessin.ts';
import { dessinEntier } from '../page-plus/dessin.ts';
import { palette } from '../../design/jetons.ts';
import { cadrer, composerFolio, QR, type Folio, type Sujet } from '../../metier/partage.ts';

export interface DemandeImage {
  sujet: Sujet;
  /** l'image, en pixels ; `k` : pixels par point de l'aperçu */
  W: number;
  H: number;
  k: number;
  /** le thème de l'app, et le fond choisi pour « Mon Folio » et « Ma Pelote » */
  clair: boolean;
  fondClair: boolean;
  texte: boolean;
  qr: boolean;
  /** les paroles montrées ; les masquées (Ma Toile) */
  paroles: readonly Parole[];
  masques: Readonly<Record<string, true>>;
  zoom: { zoom: number; fx: number; fy: number };
  pour: 'apercu' | 'partage';
  /** un doigt place ou pince la Toile */
  geste: boolean;
  /** la place de la Pelote dans le Folio ; où le doigt la tient (en points de l'aperçu) */
  pelote: { r: number; c: number } | null;
  tenue?: { x: number; y: number } | null;
  /** un dessin partagé seul (C-068) : le dessin, la nature, la mention */
  dessin: { d: Dessin; nature: string; mention: boolean } | null;
  imagePelote: () => HTMLCanvasElement | null;
  /** C-359 : Ma Pelote zoomée et déplacée — `z` le zoom (1 = la taille par défaut), `x`, `y` le centre décalé, en fraction du petit côté */
  zp: { z: number; x: number; y: number };
  /** la part du côté du canevas de la Pelote que ses poils occupent (le diamètre de la Pelote, pointes comprises) */
  poils: number;
  /** le mot du Folio vide */
  vide: string;
}

const FONTS = {
  texte: 'Atkinson,system-ui,sans-serif',
  titre: 'Gilbert,system-ui',
  marque: 'PromiLate,Gilbert,system-ui',
};
/** la Toile entière, rendue pour l'aperçu et pour le partage ; pendant un geste, l'aperçu la pose à l'échelle du moment sans la rendre de nouveau */
const TAMPON: Record<'apercu' | 'partage', { cv: HTMLCanvasElement; ech: number } | null> = {
  apercu: null,
  partage: null,
};
/** le partage refermé : la grande Toile rend sa mémoire */
export function oublierTampons(): void {
  TAMPON.partage = TAMPON.apercu = null;
}

function toile(g: CanvasRenderingContext2D, o: DemandeImage, facade: Facade): void {
  const { l, h } = facade.tailleToile();
  const z = cadrer(o.zoom, o.W, o.H, l, h);
  const ech = Math.max(o.W / l, o.H / h) * z.zoom;
  let t = TAMPON[o.pour];
  if (!t || !o.geste) {
    t = { cv: t?.cv ?? document.createElement('canvas'), ech };
    TAMPON[o.pour] = t;
    facade.rendre(t.cv, ech, o.clair, true, { labels: o.texte, masques: o.masques });
  }
  const k = ech / t.ech;
  const tw = t.cv.width * k;
  const th = t.cv.height * k;
  // (le bord d'un canevas arrondi au pixel : jamais un bord vide)
  const x = Math.min(0, Math.max(o.W - tw, Math.round((o.W - tw) / 2 + z.fx * o.W)));
  const y = Math.min(0, Math.max(o.H - th, Math.round((o.H - th) / 2 + z.fy * o.H)));
  g.imageSmoothingEnabled = k !== 1;
  g.drawImage(t.cv, x, y, tw, th);
  g.imageSmoothingEnabled = true;
}

function dessin(g: CanvasRenderingContext2D, o: DemandeImage): void {
  const { d, nature, mention } = o.dessin!;
  const cv = dessinEntier(d, Math.max(1, Math.round(o.W / 390)));
  const n = parseInt(d.fond.slice(1), 16);
  const lum = 0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
  g.fillStyle = d.fond;
  g.fillRect(0, 0, o.W, o.H);
  const k = Math.min(o.W / cv.width, o.H / cv.height);
  g.drawImage(cv, (o.W - cv.width * k) / 2, (o.H - cv.height * k) / 2, cv.width * k, cv.height * k);
  const mg = o.W * 0.066;
  const fs = o.W * 0.092;
  g.fillStyle = lum > 140 ? palette.brun09 : palette.creme95;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.font = `400 ${String(fs)}px ${FONTS.marque}`;
  g.fillText('Promi', mg, o.H - mg);
  if (!mention) return;
  g.font = `700 ${String(o.W * 0.04)}px ${FONTS.titre}`;
  g.letterSpacing = `${String(o.W * 0.004)}px`;
  g.fillText(nature.toUpperCase(), mg, o.H - mg - fs * 0.98);
  g.letterSpacing = '0px';
}

/** la composition du Folio, à la taille de l'aperçu (recomposée à celle du partage, elle couperait autrement ses titres) */
export function folioDe(g: CanvasRenderingContext2D, o: DemandeImage): Folio {
  return composerFolio({
    paroles: o.paroles,
    W: o.W / o.k,
    H: o.H / o.k,
    sansTexte: !o.texte,
    pelote: o.pelote,
    mesure: (t, taille) => {
      g.font = `500 ${String(taille)}px ${FONTS.texte}`;
      return g.measureText(t).width;
    },
  });
}
function folio(
  g: CanvasRenderingContext2D,
  o: DemandeImage,
  facade: Facade,
  dessinDe: (p: Parole) => Dessin | null,
): Folio | null {
  const W = o.W / o.k;
  const H = o.H / o.k;
  // ⚑ DÉFAUT 3 (Tom, 16 déc. 2026 : « dans les trois […] en sombre comme en clair c'est les tons de l'app ») — ÉCART VOULU ET NOMMÉ au prototype
  // (#E8D3B0 / #201502) : le fond de l'app, #EAD9B9 en clair, #050302 en sombre (les jetons, C-204)
  g.fillStyle = o.fondClair ? palette.creme902 : palette.seiche10;
  g.fillRect(0, 0, o.W, o.H);
  g.setTransform(o.k, 0, 0, o.k, 0, 0);
  const encre = o.fondClair ? palette.brun09 : palette.creme952;
  g.fillStyle = encre;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  if (!o.paroles.length) {
    g.globalAlpha = 0.5;
    g.font = `500 ${String(Math.round(W * 0.042))}px ${FONTS.texte}`;
    g.fillText(o.vide, W / 2, H / 2);
    g.globalAlpha = 1;
    return null;
  }
  const F = folioDe(g, o);
  for (const c of F.cases) {
    const p = o.paroles.find((q) => q.id === c.id)!;
    const d = dessinDe(p);
    if (d) {
      const cv = dessinEntier(d, 2);
      const k = Math.min(F.cw / cv.width, F.cw / cv.height);
      g.drawImage(cv, c.x + (F.cw - cv.width * k) / 2, c.y + (F.cw - cv.height * k) / 2, cv.width * k, cv.height * k);
    } else facade.poserDalle(g, c.id, c.x, c.y, F.cw, F.cw, {}, true);
    if (!o.texte) continue;
    g.fillStyle = encre;
    g.globalAlpha = 0.82;
    g.font = `500 ${String(F.lab)}px ${FONTS.texte}`;
    c.lignes.forEach((t, i) => {
      g.fillText(t, c.x + F.cw / 2, c.y + F.cw + F.SOUS + i * F.LH);
    });
    g.globalAlpha = 1;
  }
  if (F.bloc) {
    const src = o.imagePelote();
    if (src?.width) {
      if (o.tenue) {
        const d = F.bloc.d * 1.06;
        g.drawImage(src, o.tenue.x - d / 2, o.tenue.y - d / 2, d, d);
      } else
        g.drawImage(
          src,
          F.bloc.x + (F.bloc.w - F.bloc.d) / 2,
          F.bloc.y + (F.bloc.h - F.bloc.d) / 2,
          F.bloc.d,
          F.bloc.d,
        );
    }
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  return F;
}

/** C-359 (Tom, 2 déc. 2026 : « fais la plus grosse de base ya la place en laissant espaces au bord ») — par défaut, la Pelote, pointes comprises,
 *  remplit le petit côté de l'image moins la marge du mot « Promi » (MARQUE.x), de chaque côté */
export function placeMaPelote(o: Pick<DemandeImage, 'W' | 'H' | 'k' | 'zp'>): { cx: number; cy: number; d: number } {
  const m = Math.min(o.W, o.H);
  return { cx: o.W / 2 + o.zp.x * m, cy: o.H / 2 + o.zp.y * m, d: (m - 2 * MARQUE.x * o.k) * o.zp.z };
}
function pelote(g: CanvasRenderingContext2D, o: DemandeImage): void {
  // ⚑ DÉFAUT 3 (Tom, 16 déc. 2026) — ÉCART VOULU ET NOMMÉ au prototype (#F7F0DE / #100D0B) : le fond de l'app, #EAD9B9 en clair, #050302 en sombre
  g.fillStyle = o.fondClair ? palette.creme902 : palette.seiche10;
  g.fillRect(0, 0, o.W, o.H);
  const src = o.imagePelote();
  if (!src?.width) return;
  const P = placeMaPelote(o);
  // le canevas de la boule : ses poils en occupent `poils` ; il se pose pour que ses poils fassent le diamètre voulu
  const c = P.d / (o.poils || 1);
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, P.cx - c / 2, P.cy - c / 2, c, c);
}

/**
 * le mot-marque, en bas à gauche : PromiLate 17 × 1,15 (C-355, Tom, 1er déc. 2026 : « mets le un poil plus gros et en noir sauf derniere lettre si mode clair
 * et vice versa »), le même coin — 12 pt du bord, le bas de son encre où elle était (le milieu du mot de 17 à 18,5 du bas) ; son encre est celle du mode de
 * l'image (le thème pour Ma Toile, le fond choisi pour Mon Folio et Ma Pelote) ; le « i » au bleu de Promi
 */
export const MARQUE = { x: 12, y: 18.5, de: 17, taille: 17 * 1.15 } as const;
/** l'encre du mot-marque (C-204 : les jetons du mode, exacts) */
export const encreMarque = (o: Pick<DemandeImage, 'sujet' | 'clair' | 'fondClair'>): string =>
  (o.sujet === 'toile' ? o.clair : o.fondClair) ? palette.brun09 : palette.creme95;
function marque(g: CanvasRenderingContext2D, o: DemandeImage): void {
  const police = (t: number): string => `400 ${String(t * o.k)}px ${FONTS.marque}`;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.font = police(MARQUE.de);
  const bas = g.measureText('Promi').actualBoundingBoxDescent;
  g.font = police(MARQUE.taille);
  const x = MARQUE.x * o.k;
  const y = o.H - MARQUE.y * o.k + bas - g.measureText('Promi').actualBoundingBoxDescent;
  g.fillStyle = encreMarque(o);
  g.fillText('Prom', x, y);
  g.fillStyle = palette.bleu45;
  g.fillText('i', x + g.measureText('Prom').width, y);
}
function qr(g: CanvasRenderingContext2D, o: DemandeImage): void {
  const u = Math.max(1, Math.round(o.W * 0.0042));
  const s = u * QR.length;
  const pad = Math.round(o.W * 0.045);
  const x = o.W - s - pad;
  const y = o.H - s - pad;
  g.fillStyle = palette.creme95;
  g.fillRect(x - u * 2, y - u * 2, s + u * 4, s + u * 4);
  g.fillStyle = palette.qrEncre;
  QR.forEach((l, j) => {
    for (let i = 0; i < l.length; i++) if (l.charAt(i) === '1') g.fillRect(x + i * u, y + j * u, u, u);
  });
}

/** peint l'image dans `cv` (opaque : aucun pixel transparent, quel que soit le sujet) */
export function peindreImage(
  cv: HTMLCanvasElement,
  o: DemandeImage,
  facade: Facade,
  dessinDe: (p: Parole) => Dessin | null,
): Folio | null {
  if (cv.width !== o.W || cv.height !== o.H) {
    cv.width = o.W;
    cv.height = o.H;
  }
  const g = cv.getContext('2d', { alpha: false });
  if (!g) return null;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.imageSmoothingQuality = 'low';
  if (o.dessin) {
    dessin(g, o);
    return null;
  }
  let F: Folio | null = null;
  if (o.sujet === 'toile') toile(g, o, facade);
  else if (o.sujet === 'folio') F = folio(g, o, facade, dessinDe);
  else pelote(g, o);
  marque(g, o);
  if (o.qr) qr(g, o);
  return F;
}
