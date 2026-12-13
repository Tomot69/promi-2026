/** le relevé de l'iPhone garde ses DEUX CENTS dernières entrées (Tom, 13 déc. 2026 : vingt ne gardaient pas les à-coups de Chantourné, C-369) */
import { describe, expect, it } from 'vitest';

const memoire = new Map<string, string>();
(globalThis as unknown as { localStorage: Pick<Storage, 'getItem' | 'setItem'> }).localStorage = {
  getItem: (k) => memoire.get(k) ?? null,
  setItem: (k, v) => void memoire.set(k, v),
};

describe('le relevé (promi_releve)', () => {
  it('250 entrées notées : les 200 dernières restent, dans l’ordre (le nombre écrit en dur)', async () => {
    const { noterLancement } = await import('../../src/animation/releve.ts');
    for (let i = 0; i < 250; i++) noterLancement(`n${String(i)}`, i);
    const L = JSON.parse(memoire.get('promi_releve') ?? '[]') as Array<{ nom: string }>;
    expect(L.length).toBe(200);
    expect(L[0]!.nom).toBe('n50');
    expect(L.at(-1)!.nom).toBe('n249');
  });
});
