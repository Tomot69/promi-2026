/** LOT 6c — L'IMAGE PARTAGÉE : ses formats, sa place, son cadrage, la composition de « Mon Folio » */
import { describe, expect, it } from 'vitest';
import { boiteApercu, cadrer, composerFolio, FORMATS, placePelote, QR, taille } from '../../src/metier/partage.ts';

const L = (n: number): Array<{ id: number; title: string }> =>
  Array.from({ length: n }, (_x, i) => ({ id: i + 1, title: i % 3 ? 'lire' : 'un titre bien plus long que sa case' }));
const compose = (
  n: number,
  W: number,
  H: number,
  pelote: { r: number; c: number } | null = null,
): ReturnType<typeof composerFolio> =>
  composerFolio({ paroles: L(n), W, H, sansTexte: false, pelote, mesure: (t, k) => t.length * k * 0.5 });

describe("l'image partagée", () => {
  it('le grand côté fait 3840 dans tous les formats, jamais plus (Q114)', () => {
    for (const [f] of FORMATS) expect(Math.max(taille(f).W, taille(f).H)).toBe(3840);
    expect(taille('story')).toEqual({ W: 2160, H: 3840 });
  });
  it('l’aperçu tient entre le titre et la ligne, le plus grand possible, à toutes les largeurs', () => {
    for (const [w, h] of [
      [320, 693],
      [390, 844],
      [430, 932],
    ] as const)
      for (const [f, , , a] of FORMATS) {
        const b = boiteApercu(f, false, w, h);
        expect(b.y).toBeGreaterThanOrEqual(112);
        expect(b.y + b.h).toBeLessThanOrEqual(h - 170);
        expect(b.w).toBeLessThanOrEqual(w);
        expect(b.w === w || b.h === h - 282, `${f} : touche un bord`).toBe(true);
        expect(Math.abs(b.w / b.h - a)).toBeLessThan(0.01);
      }
  });
  it('le cadrage ne laisse jamais un bord vide', () => {
    for (const z of [0.2, 1, 3, 9])
      for (const f of [-5, 0, 5]) {
        const c = cadrer({ zoom: z, fx: f, fy: f }, 2160, 3840);
        const e = Math.max(2160 / 390, 3840 / 844) * c.zoom;
        expect(c.zoom).toBeGreaterThanOrEqual(1);
        expect((390 * e) / 2 - Math.abs(c.fx) * 2160).toBeGreaterThanOrEqual(1080 - 1e-6);
        expect((844 * e) / 2 - Math.abs(c.fy) * 3840).toBeGreaterThanOrEqual(1920 - 1e-6);
      }
  });
  it('le Folio tient dans son cadre, dans tous les formats, de 1 à 40 paroles ; aucune case n’en touche une autre', () => {
    for (const n of [1, 2, 6, 7, 13, 25, 40])
      for (const [W, H] of [
        [316, 562],
        [390, 219],
        [390, 390],
      ] as const) {
        const F = compose(n, W, H);
        expect(F.cases.length).toBe(n);
        for (const c of F.cases) {
          expect(c.x).toBeGreaterThanOrEqual(0);
          expect(c.x + F.cw).toBeLessThanOrEqual(W + 0.01);
          expect(c.y).toBeGreaterThanOrEqual(0);
          const bas = c.y + F.cw + F.SOUS + (Math.max(1, c.lignes.length) - 1) * F.LH;
          if (n <= 25) expect(bas, `${String(n)} en ${String(W)} × ${String(H)}`).toBeLessThanOrEqual(H);
        }
        for (const [i, a] of F.cases.entries())
          for (const b of F.cases.slice(i + 1))
            expect(Math.abs(a.x - b.x) >= F.cw - 0.01 || Math.abs(a.y - b.y) >= F.cw - 0.01).toBe(true);
      }
  });
  it('une parole seule : au centre, 56 % de la largeur, à 44 % de la hauteur (C-097)', () => {
    const F = compose(1, 316, 562);
    expect(F.cw).toBeCloseTo(177, 0);
    expect(F.cases[0]!.x + F.cw / 2).toBeCloseTo(158, 3);
    expect(F.cases[0]!.y + F.cw / 2).toBeCloseTo(562 * 0.44, 3);
  });
  it('la Pelote prend deux cases sur deux ; on la pose où l’on veut, dans la grille', () => {
    const F = compose(10, 316, 562, { r: 1, c: 0 });
    expect(F.bloc).toMatchObject({ r: 1, c: 0 });
    for (const c of F.cases) {
      const dedans =
        c.x < F.bloc!.x + F.bloc!.w - 1 &&
        c.x + F.cw > F.bloc!.x + 1 &&
        c.y < F.bloc!.y + F.cw &&
        c.y + F.cw > F.bloc!.y + 1;
      expect(dedans).toBe(false);
    }
    expect(placePelote(F, 310, 20)).toEqual({ r: 0, c: 1 });
    expect(placePelote(F, 0, 2000).r).toBe(F.grille.maxR);
  });
  it('le QR : 21 × 21, ses trois repères', () => {
    expect(QR.length).toBe(21);
    for (const l of QR) expect(l.length).toBe(21);
    for (const [x, y] of [
      [0, 0],
      [14, 0],
      [0, 14],
    ] as const)
      expect(QR[y]!.slice(x, x + 7)).toBe('1111111');
  });
});
