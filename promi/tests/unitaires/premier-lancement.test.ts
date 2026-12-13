/**
 * LOT 9 — LE VERROU DU PREMIER LANCEMENT (C-073) ET LE BAC À SABLE. Risques anticipés par le chef de chantier : « l'état de Tom effacé ou
 * l'onboarding rejoué sur son app pleine » ; « Tom doit voir l'onboarding alors que son app a ses paroles ».
 *  · un état vierge est un premier lancement ; tout export réel (etats/ de Tom, la référence v205, banc-etats/), migré, ne l'est JAMAIS ;
 *  · un état qui porte une seule donnée sans la clé `promi_onb` (un export ancien) ne l'est pas non plus — la sonde : la règle du prototype,
 *    qui ne lisait que `promi_onb`, y rejoue l'onboarding ;
 *  · le bac à sable écrit sous sa clé : la clé de Tom reste octet pour octet.
 */
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { premierLancement } from '../../src/metier/premier-lancement.ts';
import { etatVide, type Etat } from '../../src/donnees/schema.ts';
import { importer } from '../../src/donnees/migrations/prototype.ts';
import { CLE_BAC, CLE_ETAT, stockageLocal } from '../../src/donnees/stockage.ts';
import { creerMagasin } from '../../src/etat/magasin.ts';
import { readFileSync } from 'node:fs';

const RACINE = join(import.meta.dirname, '..', '..', '..');
const EXPORTS = [
  join(RACINE, 'etats'),
  join(RACINE, '..', '..', 'Promi-reference-v205', 'etat-de-tom'),
  join(RACINE, 'banc-etats'),
]
  .filter(existsSync)
  .flatMap((d) =>
    readdirSync(d)
      .filter((f) => f.endsWith('.json'))
      .map((f) => join(d, f)),
  );
/** la règle du prototype (`promi_onb` seule) : la sonde */
const duPrototype = (e: Readonly<Etat>): boolean => e.autres['promi_onb'] !== '1';

describe('le verrou du premier lancement (C-073)', () => {
  it('un état vierge est un premier lancement', () => {
    expect(premierLancement(etatVide())).toBe(true);
  });
  it('l’onboarding fait, rien d’autre : ce n’est plus un premier lancement', () => {
    expect(premierLancement({ ...etatVide(), autres: { promi_onb: '1' } })).toBe(false);
  });
  it(`aucun export réel n’est un premier lancement (${String(EXPORTS.length)} exports)`, () => {
    expect(EXPORTS.length).toBeGreaterThan(5);
    const rejoues = EXPORTS.filter((f) => {
      const e = importer(JSON.parse(readFileSync(f, 'utf8')));
      const plein = e.paroles.length || Object.keys(e.cercles).length || e.utilisateur.prenom;
      return plein && premierLancement(e);
    });
    expect(rejoues, 'des exports qui portent des données rejoueraient l’onboarding').toEqual([]);
  });
  const sansCle: Array<[string, Etat]> = [
    ['une parole', { ...etatVide(), paroles: [{ id: 1, title: 'x' } as Etat['paroles'][number]] }],
    ['un gardé de côté', { ...etatVide(), paroles: [{ id: 1, title: 'x', draft: true } as Etat['paroles'][number]] }],
    ['un Cercle', { ...etatVide(), cercles: { n1: 'Famille' } as Etat['cercles'] }],
    ['un événement du Fil', { ...etatVide(), fil: [{ id: 1 } as Etat['fil'][number]] }],
    ['un prénom', { ...etatVide(), utilisateur: { prenom: 'Tom', graine: null } }],
  ];
  for (const [nom, e] of sansCle)
    it(`${nom} sans la clé \`promi_onb\` : jamais rejoué (la règle du prototype, elle, le rejouerait)`, () => {
      expect(premierLancement(e)).toBe(false);
      expect(duPrototype(e), 'sonde : la règle du prototype prend ce cas').toBe(true);
    });
});

/** un stockage de l'appareil en mémoire (l'interface `Storage`) */
function appareil(init: Record<string, string>): Storage & { tout(): Record<string, string> } {
  const m = new Map(Object.entries(init));
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, String(v)),
    tout: () => Object.fromEntries(m),
  };
}

describe('le bac à sable (lot 9)', () => {
  it('sa clé n’est pas celle de Tom', () => {
    expect(CLE_BAC).not.toBe(CLE_ETAT);
  });
  it('un bac à sable part d’un tout premier lancement, et la clé de Tom reste octet pour octet', () => {
    const tom = JSON.stringify({
      ...etatVide(),
      autres: { promi_onb: '1' },
      utilisateur: { prenom: 'Tom', graine: 7 },
    });
    const ls = appareil({ [CLE_ETAT]: tom });
    const bac = creerMagasin(stockageLocal(CLE_BAC, ls));
    expect(premierLancement(bac.etat()), 'le bac voit un premier lancement').toBe(true);
    bac.choisirTheme('clair');
    bac.choisirMonde('touffe');
    expect(ls.tout()[CLE_ETAT], 'la clé de Tom').toBe(tom);
    expect(ls.tout()[CLE_BAC], 'le bac a écrit sous la sienne').toBeTruthy();
    // la sonde : un bac qui écrirait sous la clé ordinaire touche l'état de Tom
    creerMagasin(stockageLocal(CLE_ETAT, ls)).choisirTheme('clair');
    expect(ls.tout()[CLE_ETAT], 'sonde : écrire sous la clé ordinaire change l’état de Tom').not.toBe(tom);
  });
});
