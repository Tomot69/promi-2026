import { describe, expect, it } from 'vitest';
import {
  GRILLE_SOUTIEN,
  PALIERS_SUGGERES,
  RANGEE_SOUTIEN,
  arrondirSoutien,
  devisSoutien,
  lireMontant,
  prixDesign,
  produitDesign,
} from '../../src/metier/achats.ts';

describe('Soutenir : la grille des produits (L0 §5)', () => {
  it('tous les 5 € de 5 à 200, tous les 25 € de 200 à 500, tous les 50 € de 500 à 1 000 — 62 produits', () => {
    expect(GRILLE_SOUTIEN.slice(0, 3)).toEqual([5, 10, 15]);
    expect(GRILLE_SOUTIEN).toContain(195);
    expect(GRILLE_SOUTIEN).toContain(225);
    expect(GRILLE_SOUTIEN).not.toContain(205);
    expect(GRILLE_SOUTIEN).toContain(550);
    expect(GRILLE_SOUTIEN).not.toContain(525);
    expect(GRILLE_SOUTIEN.at(-1)).toBe(1000);
    expect(GRILLE_SOUTIEN.length).toBe(40 + 12 + 10);
  });
  it('la rangée et les paliers suggérés (v214, 400 € gardé) sont des produits', () => {
    for (const m of [...RANGEE_SOUTIEN, ...PALIERS_SUGGERES]) expect(GRILLE_SOUTIEN).toContain(m);
    expect(PALIERS_SUGGERES).toContain(400);
  });
  it('un montant tapé est arrondi au produit le plus proche (égalité : le plus haut ; bornes 5 et 1 000)', () => {
    expect(arrondirSoutien(42)).toBe(40);
    expect(arrondirSoutien(43)).toBe(45);
    expect(arrondirSoutien(212.5)).toBe(225);
    expect(arrondirSoutien(212)).toBe(200);
    expect(arrondirSoutien(1)).toBe(5);
    expect(arrondirSoutien(5000)).toBe(1000);
    expect(arrondirSoutien(Number.NaN)).toBe(5);
  });
  it('le devis dit le montant payé AVANT la confirmation', () => {
    expect(devisSoutien(42)).toEqual({ tape: 42, paye: 40, produit: 'fr.autier.promi.soutien.40', arrondi: true });
    expect(devisSoutien(50).arrondi).toBe(false);
  });
  it('« Autre montant » aux limites : vide, 0, 3, 7, 204, 999, 1 000, 1 001, 99 999, texte collé, virgule — jamais une erreur, jamais au-delà de 1 000 €', () => {
    const paye = (s: string): number | null => {
      const v = lireMontant(s);
      return v == null ? null : devisSoutien(v).paye;
    };
    expect(paye('')).toBeNull();
    expect(paye('0')).toBeNull();
    expect(paye('000')).toBeNull();
    expect(paye('abc')).toBeNull();
    expect(paye('3')).toBe(5);
    expect(paye('7')).toBe(5);
    expect(paye('204')).toBe(200);
    expect(paye('999')).toBe(1000);
    expect(paye('1000')).toBe(1000);
    expect(paye('1001')).toBe(1000);
    expect(paye('99999')).toBe(1000);
    expect(paye('42 €')).toBe(40);
    expect(paye(' 1 000 € ')).toBe(1000);
    expect(paye('12,5')).toBe(15);
    expect(paye('12,4')).toBe(10);
    expect(paye('12.5')).toBe(15);
    expect(paye('0,5')).toBe(5);
    expect(lireMontant('12,5')).toBe(12.5);
    expect(lireMontant('9999999999')).toBe(999999);
  });
  it('les designs : 4 € Houle, Taille-douce, Éclisse ; 6 € les autres (C-216)', () => {
    expect(prixDesign('sillons')).toBe(4);
    expect(prixDesign('mascaret')).toBe(6);
    expect(produitDesign('ramage')).toBe('fr.autier.promi.design.ramage');
    expect(() => produitDesign('encre')).toThrow();
  });
});
