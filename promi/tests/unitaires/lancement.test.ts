/** la dérive du lancement : la référence de l'iPhone (3 déc. 2026), 200 ms au plus — le comparateur, et sa sonde (une dérive de 201 ms est prise) */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { comparerLancement, type ReferenceLancement } from '../../src/metier/lancement.ts';

const ref = JSON.parse(
  readFileSync(join(import.meta.dirname, '..', 'references', 'lancement-iphone.json'), 'utf8'),
) as ReferenceLancement;
const releves = (d: number): Array<{ nom: string; attente: number }> =>
  Object.entries(ref.mesures).flatMap(([nom, L]) => L.map((a) => ({ nom, attente: a + d })));

describe('la dérive du lancement (référence de l’iPhone, 3 déc. 2026)', () => {
  it('la dérive permise est 200 ms, écrite en dur', () => {
    expect(ref.derive_max_ms).toBe(200);
  });
  it('les relevés de référence eux-mêmes : tenus', () => {
    expect(comparerLancement(ref, releves(0)).every((e) => e.tenu)).toBe(true);
  });
  it('200 ms de plus : tenu ; 201 ms : pris (la sonde)', () => {
    expect(comparerLancement(ref, releves(200)).every((e) => e.tenu)).toBe(true);
    expect(comparerLancement(ref, releves(201)).some((e) => !e.tenu)).toBe(true);
  });
  it('une mesure absente du relevé n’est pas tenue (non vue)', () => {
    expect(comparerLancement(ref, []).every((e) => !e.tenu && e.releve === null)).toBe(true);
  });
});
