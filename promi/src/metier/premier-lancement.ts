/**
 * LE VERROU DU PREMIER LANCEMENT (C-073, E0 ; lot 9) — l'onboarding ne paraît qu'au tout premier lancement : la clé du prototype `promi_onb`
 * absente, ET aucune donnée — ni parole (les gardés de côté comptent), ni Cercle, ni événement du Fil, ni prénom.
 * Plus strict que le prototype, qui ne lisait que `promi_onb` puis vidait la Toile (`obResetData`) : ici un état qui porte quelque chose n'est
 * JAMAIS rejoué ni touché, même s'il a perdu sa clé (un export ancien, une migration). Une fonction pure : elle lit, elle n'écrit rien.
 */
import type { Etat } from '../donnees/schema.ts';

export function premierLancement(e: Readonly<Etat>): boolean {
  if (e.autres['promi_onb'] === '1') return false;
  return !e.paroles.length && !Object.keys(e.cercles).length && !e.fil.length && !e.utilisateur.prenom;
}
