/**
 * C-370 — les poils proches d'une île déplacée, trouvés par la grille (latitude × longitude), sont EXACTEMENT ceux d'un parcours de tous les poils :
 * des directions au hasard sur la boule, des centres partout (pôles compris), des seuils du moteur (0,93) à l'étendue d'une dalle (0,99).
 */
import { describe, expect, it } from 'vitest';
import { poilsPres } from '../../src/moteur/pelote-etat.ts';

function hasard(g: number): () => number {
  let s = g >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
}
function semis(n: number, r: () => number): Record<string, unknown> {
  const P = new Float64Array(n * 3);
  for (let i = 0; i < n; i++) {
    const z = 2 * r() - 1;
    const t = 2 * Math.PI * r();
    const q = Math.sqrt(1 - z * z);
    P.set([q * Math.cos(t), z, q * Math.sin(t)], i * 3);
  }
  return { n, P };
}
describe('les poils proches d’une île (C-370)', () => {
  it('la grille rend les mêmes poils que le parcours entier, dans l’ordre du semis', () => {
    const r = hasard(7);
    const S = semis(40000, r);
    const P = S['P'] as Float64Array;
    const centres: number[][] = [
      [0, 1, 0],
      [0, -1, 0],
      [1, 0, 0],
      [-1, 0, 0],
      [0, 0.999, 0.0447],
    ];
    for (let k = 0; k < 40; k++) {
      const z = 2 * r() - 1;
      const t = 2 * Math.PI * r();
      const q = Math.sqrt(1 - z * z);
      centres.push([q * Math.cos(t), z, q * Math.sin(t)]);
    }
    for (const seuil of [0.93, 0.96, 0.99])
      for (let k = 0; k + 1 < centres.length; k++) {
        const C = [centres[k]!, centres[k + 1]!];
        const attendu: number[] = [];
        for (let i = 0; i < 40000; i++)
          if (C.some((c) => P[i * 3]! * c[0]! + P[i * 3 + 1]! * c[1]! + P[i * 3 + 2]! * c[2]! >= seuil))
            attendu.push(i);
        expect([...poilsPres(S, C, seuil)]).toEqual(attendu);
      }
  });
});
