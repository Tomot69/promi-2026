/**
 * LA MIGRATION 3 → 4 (C-345) : la dernière action d'un Cercle (`infosCercles[k].derAct`, ms — son nom, ses membres, sa description, ses mots, ses pièces
 * jointes) ; le prototype la gardait dans une clé de l'appareil (`promi_cercle_act` : { k: [signature, ms] }, lot-V181B-RECENTS), tenue telle quelle dans
 * `autres` jusqu'ici : elle passe à sa place, la clé part. Rien d'autre ne change (une clé illisible reste dans `autres`).
 */
type Brut = Record<string, unknown>;

/** les heures sorties de la clé (0 : jamais d'action connue) ; `autres` sans elle */
export function rangerActionsCercles(autres0: Readonly<Record<string, string>>): {
  actes: Record<string, number>;
  autres: Record<string, string>;
} {
  const autres = { ...autres0 };
  const actes: Record<string, number> = {};
  const brut = autres['promi_cercle_act'];
  if (brut != null)
    try {
      for (const [k, v] of Object.entries(JSON.parse(brut) as Record<string, unknown>)) {
        const t = Array.isArray(v) ? +(v as unknown[])[1]! : NaN;
        if (Number.isFinite(t) && t > 0) actes[k] = t;
      }
      delete autres['promi_cercle_act'];
    } catch {
      /* illisible : gardée telle quelle */
    }
  return { actes, autres };
}

export function migrer3vers4(e: { schema: number } & Brut): { schema: number } & Brut {
  const { actes, autres } = rangerActionsCercles((e['autres'] as Record<string, string> | undefined) ?? {});
  const infos = { ...((e['infosCercles'] as Record<string, Brut> | undefined) ?? {}) };
  for (const [k, t] of Object.entries(actes)) infos[k] = { ...(infos[k] ?? {}), derAct: t };
  return { ...e, schema: 4, infosCercles: infos, autres };
}
