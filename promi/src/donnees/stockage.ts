/**
 * LE STOCKAGE SUR L'APPAREIL. Une écriture atomique, au moment du geste (C-226 : une parole plantée est écrite AVANT toute animation).
 * Une seule clé, un seul écrivain : le magasin (src/etat/magasin.ts).
 */
export interface Stockage {
  lire(): string | null;
  ecrire(texte: string): void;
  effacer(): void;
}

export const CLE_ETAT = 'promi.etat.v1';
/**
 * LE BAC À SABLE (lot 9, 13 déc. 2026) : la construction `npm run ios:bac` garde son état sous cette clé, jamais sous `CLE_ETAT` — Tom y voit
 * l'app d'un tout premier lancement (l'onboarding) sans que son état soit lu ni écrit ; la construction ordinaire, réinstallée, le retrouve intact.
 */
export const CLE_BAC = 'promi.bac.etat.v1';

export function stockageLocal(cle: string = CLE_ETAT, ls: Storage = localStorage): Stockage {
  return {
    lire: () => ls.getItem(cle),
    ecrire: (t) => {
      ls.setItem(cle, t);
    },
    effacer: () => {
      ls.removeItem(cle);
    },
  };
}

/** Pour les tests : un stockage en mémoire. */
export function stockageMemoire(initial: string | null = null): Stockage & { contenu(): string | null } {
  let c = initial;
  return {
    lire: () => c,
    ecrire: (t) => {
      c = t;
    },
    effacer: () => {
      c = null;
    },
    contenu: () => c,
  };
}
