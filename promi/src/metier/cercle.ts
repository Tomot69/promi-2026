/**
 * LA FICHE D'UN CERCLE (lot 5, SPEC-ECRANS §7) — ce qu'elle DIT, sans rien peindre : ses paroles (dans l'ordre où elles sont gardées), la hauteur
 * de son trait (§9), la ligne « Avec … » (cadres 58 et 60), la ligne d'état (Q213), le mot de chaque ligne du fil (« CHICHE LANCÉ », « TENU » :
 * `promi-nuee-toile.html`, cadre 10). Le prototype : `renderDetail` (l'en-tête d'une Nuée), `_ficheNuee` (lot-S1B-geo). Les formes sont celles du
 * prototype, au caractère près ; les tests les portent en dur (tests/unitaires/cercle.test.ts).
 */
import type { Parole } from '../donnees/schema.ts';
import { champ } from './fiche.ts';

/** les dessins des Cercles (C-042 : la clé du prototype, `promi_dessins_cercle` — un objet { clé du Cercle : dessin }), lus dans les clés gardées */
export function dessinsCercles(autres: Readonly<Record<string, string>>): Record<string, unknown> {
  try {
    const L = JSON.parse(autres['promi_dessins_cercle'] ?? '{}') as Record<string, unknown> | null;
    return L && typeof L === 'object' ? L : {};
  } catch {
    return {};
  }
}

/** les paroles d'un Cercle — jamais un gardé de côté — dans l'ordre où elles sont gardées (le fil les montre ainsi) */
export function parolesDuCercle(paroles: readonly Parole[], cle: string): Parole[] {
  return paroles.filter((q) => !q.draft && q.nuee === cle);
}

/**
 * §9 · la base du trait d'un Cercle : `max(176, 460 − 86 n)`, n = les lignes du fil, « Planter dans le Cercle » comprise (Q213) ; amplitude 40,
 * le trait entier (personne ne vient à la rencontre d'un Cercle).
 */
export function baseCercle(nParoles: number, corps = 68): number {
  return Math.max(176, Math.min(460 - 86 * (nParoles + 1), HAUT_MOT - 31 - 213 - corps));
}
/**
 * C-351 (Tom, 1er déc. 2026 : « je vois pas de quoi mettre un commentaire dans un cercle, c'est primordial […] ça remonte le trait pour liberer de
 * l'espace ») — « Un mot… » est sur TOUT Cercle, même vide (écart voulu au prototype, v146, Q511) : le trait remonte du strict nécessaire pour que ce
 * qui précède le fil (il commence 213 pt sous la base, puis le nom et la ligne d'état — `corps` —, 31 plus bas) finisse au-dessus du bloc collé (622).
 */
export const HAUT_MOT = 622;
export const AMP_CERCLE = 40;

/**
 * C-341 (Tom, 30 nov. 2026 : « quand il y a la place sur la ligne tu mets pas encore + x tu les mets ») — autant de prénoms entiers que la ligne peut
 * en contenir ; « +N » seulement s'il en reste, N = leur nombre exact (moi n'y est pas compté : je ne suis pas un membre caché). Écart voulu au
 * prototype : deux prénoms au plus (trois dans MEMBRES), puis « +N » moi compris, même quand tout tenait. `tient` dit si un texte entre sur la ligne ;
 * un prénom trop long pour elle à lui seul est abrégé comme partout (C-128 : six lettres et « . »).
 */
export function prenomsSurLaLigne(
  membres: readonly string[],
  sep: string,
  avant: string,
  tient: (texte: string) => boolean,
): string {
  const L = membres.map((n) => n.trim()).filter((n) => n && !/^(moi|toi)$/i.test(n));
  const texte = (noms: readonly string[]): string => {
    const reste = L.length - noms.length;
    return avant + noms.join(sep) + (reste > 0 ? `${sep}+${String(reste)}` : '');
  };
  for (let n = L.length; n > 0; n--) {
    const t = texte(L.slice(0, n));
    if (tient(t)) return t;
  }
  const un = Array.from(L[0] ?? '');
  return texte([un.length > 6 ? un.slice(0, 6).join('') + '.' : un.join('')]);
}

/** « Avec Rachel, Adrien, Léa » ; « Avec toi seulement » sans autre membre */
export function ligneAvec(membres: readonly string[], tient: (texte: string) => boolean): string {
  if (!membres.some((n) => n.trim() && !/^(moi|toi)$/i.test(n.trim()))) return 'Avec toi seulement';
  return prenomsSurLaLigne(membres, ', ', 'Avec ', tient);
}

/** « 5 Promi · 2 tenus » ; « encore aucune parole » (Q213) — en capitales par la feuille de style */
export function ligneEtatCercle(liste: readonly Parole[]): string {
  if (!liste.length) return 'encore aucune parole';
  const t = liste.filter((q) => q.status === 'tenu').length;
  return String(liste.length) + ' Promi' + (t ? ' · ' + String(t) + ' tenu' + (t > 1 ? 's' : '') : '');
}

/** le mot d'une ligne du fil : l'état d'un Promi (« en cours », « TENU ») ; la nature d'un Chiche (« CHICHE LANCÉ », « CHICHE RELEVÉ ») */
export function motDuFil(p: Parole): string {
  const tenu = p.status === 'tenu';
  if (p.chiche) return champ(p, 'chicheEtat') === 'releve' || tenu ? 'CHICHE RELEVÉ' : 'CHICHE LANCÉ';
  return tenu ? 'TENU' : 'en cours';
}
