/** Les pièces reprises (le moteur, le tracé, les flaques) sont des copies OCTET POUR OCTET du prototype : on ne les corrige jamais ici. */
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const SRC = join(import.meta.dirname, '..', '..', 'src');
const RACINE = join(import.meta.dirname, '..', '..', '..');
const man = JSON.parse(readFileSync(join(SRC, 'repris.json'), 'utf8')) as Record<
  string,
  { source: string; sha256: string; ecart?: { decision: string; sha256: string; remplacements: [string, string][] } }
>;
const sha = (f: string): string => createHash('sha256').update(readFileSync(f)).digest('hex');

describe('les pièces reprises du prototype', () => {
  for (const [copie, { source, sha256, ecart }] of Object.entries(man)) {
    it(`${copie} = ${source}, octet pour octet${ecart ? ' (écart nommé)' : ''}`, () => {
      if (existsSync(join(RACINE, source))) expect(sha(join(RACINE, source))).toBe(sha256);
      if (!ecart) {
        expect(sha(join(SRC, copie))).toBe(sha256);
        return;
      }
      // UN ÉCART NOMMÉ (une décision de Tom) : la copie a son empreinte propre, et défaire ses remplacements, eux seuls, rend la pièce d'origine
      expect(sha(join(SRC, copie)), ecart.decision).toBe(ecart.sha256);
      let t = readFileSync(join(SRC, copie), 'utf8');
      for (const [neuf, ancien] of ecart.remplacements) {
        expect(t.split(neuf).length, `le remplacement « ${neuf.slice(0, 40)}… » une seule fois`).toBe(2);
        t = t.replace(neuf, ancien);
      }
      expect(createHash('sha256').update(t).digest('hex'), 'défait, la pièce d’origine').toBe(sha256);
    });
  }
});
