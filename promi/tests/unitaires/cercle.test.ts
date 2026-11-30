/**
 * LOT 5 — LA FICHE D'UN CERCLE (src/metier/cercle.ts) : ce qu'elle dit, au caractère près (les formes du prototype, `renderDetail`, `_ficheNuee`).
 */
import { describe, expect, it } from 'vitest';
import type { Parole } from '../../src/donnees/schema.ts';
import { migrer, MIGRATIONS } from '../../src/donnees/migrations/index.ts';
import {
  baseCercle,
  ligneAvec,
  ligneEtatCercle,
  motDuFil,
  parolesDuCercle,
  prenomsSurLaLigne,
} from '../../src/metier/cercle.ts';

const P = (o: Partial<Parole>): Parole => ({ id: 1, title: 't', who: 'moi', status: 'encours', ...o }) as Parole;

describe('la fiche d’un Cercle', () => {
  it('ses paroles : celles du Cercle, jamais un gardé de côté, dans l’ordre', () => {
    const L = [
      P({ id: 1, nuee: 'n1' }),
      P({ id: 2, nuee: 'n2' }),
      P({ id: 3, nuee: 'n1', draft: true }),
      P({ id: 4, nuee: 'n1' }),
    ];
    expect(parolesDuCercle(L, 'n1').map((q) => q.id)).toEqual([1, 4]);
  });
  it('§9 : la base du trait, max(176, 460 − 86 n), « Planter » compris', () => {
    expect([0, 1, 2, 3, 9].map(baseCercle)).toEqual([374, 288, 202, 176, 176]);
  });
  it('« Avec … » (C-341) : les prénoms qui tiennent, « +N » seulement s’il en reste, N leur nombre exact ; « Avec toi seulement »', () => {
    const jusqua =
      (n: number) =>
      (t: string): boolean =>
        t.length <= n;
    const tout = jusqua(1000);
    expect(ligneAvec([], tout)).toBe('Avec toi seulement');
    expect(ligneAvec(['Moi'], tout)).toBe('Avec toi seulement');
    expect(ligneAvec(['Rachel'], tout)).toBe('Avec Rachel');
    expect(ligneAvec(['Rachel', 'Marion'], tout)).toBe('Avec Rachel, Marion');
    const L = ['Rachel', 'Moi', 'Adrien', 'Léa', 'Nico'];
    expect(ligneAvec(L, tout)).toBe('Avec Rachel, Adrien, Léa, Nico');
    // un seul caché dont le prénom tient à la place de « +1 » : il est là (« , Nico » = 6 caractères, « , +1 » = 4)
    expect(ligneAvec(L, jusqua('Avec Rachel, Adrien, Léa, Nico'.length - 1))).toBe('Avec Rachel, Adrien, Léa, +1');
    expect(ligneAvec(L, jusqua('Avec Rachel, Adrien, +2'.length))).toBe('Avec Rachel, Adrien, +2');
    expect(prenomsSurLaLigne(['Bruno-Stanislas', 'Léa'], ' · ', '', jusqua(12))).toBe('Bruno-. · +1');
  });
  it('la ligne d’état : « 5 Promi · 2 tenus », « 1 Promi », « encore aucune parole » (Q213)', () => {
    expect(ligneEtatCercle([])).toBe('encore aucune parole');
    expect(ligneEtatCercle([P({})])).toBe('1 Promi');
    expect(ligneEtatCercle([P({}), P({ status: 'tenu' })])).toBe('2 Promi · 1 tenu');
    expect(ligneEtatCercle([P({ status: 'tenu' }), P({ status: 'tenu' }), P({})])).toBe('3 Promi · 2 tenus');
  });
  it('le mot d’une ligne du fil : l’état d’un Promi, la nature d’un Chiche', () => {
    expect(motDuFil(P({}))).toBe('en cours');
    expect(motDuFil(P({ status: 'tenu' }))).toBe('TENU');
    expect(motDuFil(P({ chiche: true }))).toBe('CHICHE LANCÉ');
    expect(motDuFil(P({ chiche: true, status: 'tenu' }))).toBe('CHICHE RELEVÉ');
    expect(motDuFil(P({ chiche: true, suite: { chicheEtat: 'releve' } }))).toBe('CHICHE RELEVÉ');
  });
  it('le schéma v3 : un état v2 reçoit sa table des réglages des Cercles, vide ; rien d’autre ne change', () => {
    const v2 = { schema: 2, paroles: [{ id: 1, title: 'a' }], cercles: { n1: 'Marseille' } };
    const e = migrer(v2, MIGRATIONS, 3) as unknown as Record<string, unknown>;
    expect(e).toEqual({ ...v2, schema: 3, infosCercles: {}, autres: {} });
    // les mots des Cercles, gardés dans la clé de l'appareil du prototype, passent à leur place ; la clé part, le reste demeure
    const mot = { t: 'On commence lundi ?', d: '2026-11-20T10:00:00.000Z', by: 'Rachel', vu: true };
    const v2b = { ...v2, autres: { promi_cercle_mots: JSON.stringify({ n1: [mot], n2: [] }), promi_onb: '1' } };
    const e2 = migrer(v2b, MIGRATIONS, 3) as unknown as Record<string, unknown>;
    expect(e2['infosCercles']).toEqual({ n1: { mots: [mot] } });
    expect(e2['autres']).toEqual({ promi_onb: '1' });
  });
  it('le schéma v4 : la dernière action d’un Cercle passe de la clé de l’appareil à sa place (C-345) ; rien d’autre ne change', () => {
    const v3 = {
      schema: 3,
      cercles: { n1: 'Marseille' },
      infosCercles: { n1: { note: 'a' } },
      autres: { promi_cercle_act: JSON.stringify({ n1: ['sig', 1_800_000_000_000], n2: ['sig', 0] }), promi_onb: '1' },
    };
    const e = migrer(v3, MIGRATIONS, 4) as unknown as Record<string, unknown>;
    expect(e).toEqual({
      schema: 4,
      cercles: { n1: 'Marseille' },
      infosCercles: { n1: { note: 'a', derAct: 1_800_000_000_000 } },
      autres: { promi_onb: '1' },
    });
    const illisible = { ...v3, infosCercles: {}, autres: { promi_cercle_act: '{' } };
    expect((migrer(illisible, MIGRATIONS, 4) as unknown as Record<string, unknown>)['autres']).toEqual(
      illisible.autres,
    );
  });
});
