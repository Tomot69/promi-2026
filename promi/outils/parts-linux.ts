/**
 * LA CI SÉPARÉE (chef de chantier, 18 déc. 2026) — tout tournait sur macOS (5 machines à la fois au plus chez GitHub : une passe de 1 h 30 à 2 h).
 * Ce qui ne compare AUCUNE IMAGE passe sous Linux (machines nombreuses) ; seules les parts WebKit au pixel restent sur macOS (le rendu des polices
 * de Linux dessine autrement : 3b, 25 nov.). Une seule liste, lue par la configuration (PROMI_PART=mac : ces tests y sont ignorés) et par la CI.
 *   node outils/parts-linux.ts --fichiers   les fichiers entiers (chemins)
 *   node outils/parts-linux.ts --titres     l'expression des tests pris dans les fichiers mêlés (le socle) et d'« enchaîner »
 * Un fichier n'entre ici que s'il ne lit aucun pixel (ni capture, ni getImageData, ni comparaison au prototype) — vérifié à la main au lot 8c.
 */
// (la première passe sous Linux, CI de 4e53117 : six fichiers de gestes au doigt rouges sous Linux, verts sur macOS — rendus à macOS :
// cercle-mot, cercle-peaufiner, creation, fiche-membres, fiche-peaufiner-juges, pelote-places)
export const FICHIERS_LINUX = [
  'cercle-recents.spec.ts',
  'chauffe.spec.ts',
  'presentation.spec.ts',
  'socle.spec.ts',
  'tailles.spec.ts',
  'entrees.spec.ts',
  'page-plus-2c.spec.ts',
  'cercle-depliee.spec.ts',
  'aura-aide-tot.spec.ts',
  'demarrage.spec.ts',
  'lot8-gestes.spec.ts',
  'cercle-disques.spec.ts',
  'langage.spec.ts',
  'fiche-noms.spec.ts',
  'listes-a3.spec.ts',
  'cercle-ligne.spec.ts',
  'aura-avance.spec.ts',
  'peaufiner-tiroir.spec.ts',
];
export const TITRES_LINUX = [
  'volume : l’exception de l’Aura est bornée',
  'volume : aucun halo, ombre floue ni dégradé dans les sources',
  'les jetons font autorité',
  'aucune graisse hors des cinq faces embarquées',
  'jamais de kaki : la source du moteur repris',
  "l'inventaire des fonctions de l'accueil",
];
const echappe = (t: string): string => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const TITRES_RE = TITRES_LINUX.map(echappe).join('|');
if (process.argv[1]?.endsWith('parts-linux.ts')) {
  if (process.argv.includes('--fichiers')) console.log(FICHIERS_LINUX.map((f) => 'tests/rendu/' + f).join(' '));
  if (process.argv.includes('--titres')) console.log(TITRES_RE);
}
