/**
 * LE FRANÇAIS SANS FAUTE (demande 2 du chef, 3 déc. 2026) — l'inventaire des textes affichés par l'app, relu et figé dans
 * `tests/references/textes.json`. Un texte ajouté ou modifié fait rougir ce test jusqu'à ce qu'il soit relu (orthographe, accords, négations,
 * majuscules, ponctuation française : espace insécable avant ; : ! ?, guillemets « » à espaces insécables, apostrophe ’), puis figé de nouveau :
 * node outils/textes.ts --figer. Chaque lot passe par lui (npm run verifier, la CI).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ecarts, inventaire } from '../../outils/textes.ts';

const REF = JSON.parse(readFileSync(new URL('../references/textes.json', import.meta.url), 'utf8')) as Record<
  string,
  string[]
>;

describe('les textes affichés sont ceux qui ont été relus', () => {
  it('aucun texte neuf ni modifié depuis la dernière relecture', () => {
    const e = ecarts(REF, inventaire());
    expect(e.neufs, 'textes neufs ou modifiés, à relire avant de figer (node outils/textes.ts --figer)').toEqual([]);
    expect(e.partis, 'textes disparus de l’app (figer de nouveau après relecture)').toEqual([]);
  });
  it('sonde : un texte ajouté, ou une seule lettre changée, est pris', () => {
    const inv = inventaire();
    const f = Object.keys(inv)[0]!;
    const ajout = { ...inv, [f]: [...inv[f]!, 'Un texte jamais relu'] };
    expect(ecarts(REF, ajout).neufs).toContain(f + ' › Un texte jamais relu');
    const g = 'src/ecrans/fiche/fiche.ts';
    const modif = { ...inv, [g]: inv[g]!.map((t) => (t === 'Supprimer ce Promi ?' ? 'Suprimer ce Promi ?' : t)) };
    const e = ecarts(REF, modif);
    expect(e.neufs).toContain(g + ' › Suprimer ce Promi ?');
    expect(e.partis).toContain(g + ' › Supprimer ce Promi ?');
  });
  it('l’inventaire n’est pas vide, et il voit les textes de chaque écran porté', () => {
    const tous = Object.values(inventaire()).flat();
    expect(tous.length).toBeGreaterThan(300);
    for (const t of ['Supprimer ce Promi ?', 'Rien ne bouge encore.', 'Ce que tu as tenu', 'Je promets', 'Mon Folio'])
      expect(tous.some((x) => x.trim() === t)).toBe(true);
  });
});
