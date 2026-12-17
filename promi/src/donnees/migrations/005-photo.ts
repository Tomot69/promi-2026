/**
 * LA MIGRATION 4 → 5 (Tom, 17 déc. 2026) : la photo du profil survit au rechargement, comme le prénom (`utilisateur.photo`, FACULTATIVE — une image
 * déjà réduite, jamais l'original : src/metier/photo-profil.ts). Une migration en AJOUT seulement : aucun champ n'est écrit, aucun enregistrement
 * existant n'est touché ; seul le numéro de version monte. Un état sans photo reste sans photo.
 */
type Brut = Record<string, unknown>;

export function migrer4vers5(e: { schema: number } & Brut): { schema: number } & Brut {
  return { ...e, schema: 5 };
}
