/**
 * TOUTES TAILLES (lot T0, C-352) — LE TEST DES SOURCES : aucune nouvelle cote figée 342, 390 ou 844 (la largeur de contenu, la largeur et la
 * hauteur de l'écran de référence) hors de la BASE (`src/design/` : les jetons et les règles de taille ; les pièces reprises, telles quelles).
 * Compté dans le code seul (les commentaires retirés) : 85 au 3 déc. 2026, 73 après T0, 72 après C-416 (le « 844 − 760 » de mots.ts : la barre lue sur la page) — chaque écran repris en retire ; le plafond ne peut que baisser
 * (on l'abaisse ici à chaque reprise, jamais on ne le monte). ⚠ Le « 133 » annoncé le 2 déc. comptait aussi les commentaires.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SRC = fileURLToPath(new URL('../../src', import.meta.url));
const PLAFOND = 72;

function fichiers(d: string): string[] {
  return readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    return statSync(p).isDirectory() ? fichiers(p) : [p];
  });
}
/** le code sans ses commentaires (`/* … *\/`, et `// …` hors d'une adresse) */
export function sansCommentaires(s: string): string {
  return s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
}
export function compterCotes(s: string): number {
  return (sansCommentaires(s).match(/(^|[^0-9.])(342|390|844)(?![0-9])/g) ?? []).length;
}
function compte(): { total: number; par: Record<string, number> } {
  const par: Record<string, number> = {};
  let total = 0;
  for (const p of fichiers(SRC)) {
    const rel = p.slice(SRC.length + 1);
    if (!/\.(ts|css)$/.test(rel) || /(^|\/)repris\//.test(rel) || rel.startsWith('design/')) continue;
    const n = compterCotes(readFileSync(p, 'utf8'));
    if (n) {
      par[rel] = n;
      total += n;
    }
  }
  return { total, par };
}

describe('toutes tailles : les cotes figées de l’écran de référence', () => {
  it(`au plus ${String(PLAFOND)} hors de la base, et le compte ne monte jamais`, () => {
    const c = compte();
    expect(c.total, 'cotes 342, 390, 844 hors de src/design/ : ' + JSON.stringify(c.par)).toBeLessThanOrEqual(PLAFOND);
  });
  it('sonde : une cote ajoutée est comptée, un commentaire ne l’est pas', () => {
    expect(compterCotes('const W = 390;')).toBe(1);
    expect(compterCotes('a { width: 342px; height: 844px }')).toBe(2);
    expect(compterCotes('/* 390 × 844 */ // 342\nconst x = 3900, y = 0.390;')).toBe(0);
    expect(compte().total + compterCotes('const W = 390;')).toBeGreaterThan(PLAFOND);
  });
});
