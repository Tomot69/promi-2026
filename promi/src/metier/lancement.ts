/**
 * LA DÉRIVE DU LANCEMENT (chef de chantier, 3 déc. 2026) — les relevés de l'iPhone (`promi_releve`) comparés à la référence (`tests/references/
 * lancement-iphone.json`) : pour chaque mesure, la médiane des lancements relevés ne s'écarte pas de celle de la référence de plus de la dérive permise.
 */
export interface ReferenceLancement {
  derive_max_ms: number;
  mesures: Record<string, number[]>;
}
export interface Ecart {
  nom: string;
  reference: number;
  releve: number | null;
  derive: number | null;
  tenu: boolean;
}
const mediane = (L: readonly number[]): number => {
  const s = [...L].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};
/** `releves` : les entrées du relevé de l'iPhone ({ nom, attente }) ; une mesure absente du relevé n'est pas tenue (non vue) */
export function comparerLancement(
  ref: ReferenceLancement,
  releves: ReadonlyArray<{ nom: string; attente: number }>,
): Ecart[] {
  return Object.entries(ref.mesures).map(([nom, L]) => {
    const r = releves.filter((x) => x.nom === nom).map((x) => x.attente);
    const reference = mediane(L);
    if (!r.length) return { nom, reference, releve: null, derive: null, tenu: false };
    const releve = mediane(r);
    const derive = releve - reference;
    return { nom, reference, releve, derive, tenu: derive <= ref.derive_max_ms };
  });
}
