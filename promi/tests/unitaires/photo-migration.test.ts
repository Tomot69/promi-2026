/**
 * LA MIGRATION 4 → 5 (la photo du profil, Tom 17 déc. 2026) — EN AJOUT SEULEMENT : sur un état à l'ancien schéma, rien d'autre que le numéro de version
 * ne change. Sur le Mac, l'état réel de Tom (exporté de son iPhone le 17 déc., avant l'installation de C-390 : 6 paroles, 2 Cercles, empreinte
 * 22807b8ba6589e08) — le texte relu après migration, sa version remise à 4, est le texte d'origine AU CARACTÈRE PRÈS ; sur la CI (sans etats/), un état
 * v4 de six paroles et deux Cercles, fabriqué ici.
 */
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { migrer } from '../../src/donnees/migrations/index.ts';
import { migrer4vers5 } from '../../src/donnees/migrations/005-photo.ts';

const RACINE = join(import.meta.dirname, '..', '..', '..');
const TOM = join(RACINE, 'etats', 'app-iphone-2026-12-17-avant-mode', 'promi.etat.v1.etat-v4.txt');
const empreinte = (t: string): string => createHash('sha256').update(t).digest('hex').slice(0, 16);

function etatV4(): string {
  const paroles = Array.from({ length: 6 }, (_, i) => ({
    id: 100 + i,
    title: `parole ${String(i)}`,
    status: 'encours',
  }));
  return JSON.stringify({
    schema: 4,
    paroles,
    effacees: [],
    cercles: { n1: 'Famille', n2: 'Marseille' },
    membres: { n1: ['Rachel'], n2: [] },
    dallesCercles: {},
    placesCercles: {},
    infosCercles: {},
    personnes: [],
    fil: [],
    filReactions: {},
    partageMasque: {},
    reglages: { theme: 'clair', labels: true, tri: 'inspi', humeur: 'cobalt', notifOn: false },
    studio: { monde: 'encre', palette: 'signal', teinte: 0, acquis: {} },
    utilisateur: { prenom: 'Tom', graine: 936256980 },
    compteurs: { nid: 107, fid: 1 },
    autres: { promi_onb: '1' },
  });
}

describe('la migration 4 → 5 : la photo du profil, en ajout seulement', () => {
  it('sonde : une migration qui réécrirait un champ est prise', () => {
    const t = etatV4();
    const fautive = (e: { schema: number } & Record<string, unknown>) => ({ ...migrer4vers5(e), paroles: [] });
    const m = fautive(JSON.parse(t) as { schema: number } & Record<string, unknown>);
    expect(JSON.stringify({ ...m, schema: 4 })).not.toBe(t);
  });
  for (const [nom, source] of [
    [
      'l’état de Tom exporté de son iPhone (le Mac seulement)',
      existsSync(TOM) ? readFileSync(TOM, 'utf8').trim() : null,
    ],
    ['un état v4 de six paroles et deux Cercles', etatV4()],
  ] as const)
    it(`${nom} : 6 paroles, 2 Cercles, intacts au caractère près ; aucune photo posée`, () => {
      if (source == null) return;
      const avant = JSON.parse(source) as { schema: number; paroles: unknown[]; cercles: Record<string, string> };
      expect(avant.schema).toBe(4);
      expect(avant.paroles).toHaveLength(6);
      expect(Object.keys(avant.cercles)).toHaveLength(2);
      const apres = migrer(avant);
      expect(apres.schema).toBe(5);
      expect(apres.paroles).toHaveLength(6);
      expect(Object.keys(apres.cercles)).toHaveLength(2);
      expect(apres.utilisateur.photo).toBeUndefined();
      const relu = JSON.stringify({ ...apres, schema: 4 });
      expect(empreinte(relu)).toBe(empreinte(source));
      if (source !== etatV4()) expect(empreinte(source)).toBe('22807b8ba6589e08');
    });
});
