/**
 * C-336 (chef de chantier, 29 nov. 2026 : « la brique commune des champs doit le rendre impossible partout ») — UNE SEULE PORTE DU FOCUS : `ouvrirClavier`
 * (src/animation/trace/retour.ts). Un `.focus(` ailleurs dans les sources rouvre le défaut de l'iPhone (le `mousedown` d'après le lever du doigt retire
 * le focus). La sonde est dedans.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const SRC = join(import.meta.dirname, '..', '..', 'src');
const PORTE = 'animation/trace/retour.ts';
const sources = (d: string): string[] =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? e.name === 'repris'
        ? []
        : sources(join(d, e.name))
      : e.name.endsWith('.ts')
        ? [join(d, e.name)]
        : [],
  );
/** les lignes qui donnent le focus, hors commentaires */
const donne = (s: string): number[] =>
  s
    .split('\n')
    .map((l, i) => (/\.focus\s*\(/.test(l.replace(/\/\/.*$/, '').replace(/^\s*\*.*$/, '')) ? i + 1 : 0))
    .filter(Boolean);

describe('une seule porte du focus (C-336)', () => {
  it('aucune source ne donne le focus hors d’ouvrirClavier', () => {
    const fautes = sources(SRC).flatMap((f) => {
      const c = f.slice(SRC.length + 1);
      return c === PORTE ? [] : donne(readFileSync(f, 'utf8')).map((n) => `${c}:${String(n)}`);
    });
    expect(fautes).toEqual([]);
    expect(donne(readFileSync(join(SRC, PORTE), 'utf8'))).toHaveLength(1);
  });
  it('la sonde : un focus donné ailleurs rougit', () => {
    expect(donne('  saisie.focus({ preventScroll: true });')).toEqual([1]);
    expect(donne('  // saisie.focus()\n * x.focus()')).toEqual([]);
  });
});
