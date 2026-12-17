/**
 * LA NAVIGATION — la seule porte d'un écran à un autre. Un écran ne s'ouvre jamais lui-même : il le demande ici, et l'écran destinataire
 * s'y inscrit (`poser`) quand il est porté. Portés : la page + (lot 2a), la fiche (lot 3a), l'Index, le Fil, une personne (lot 4), l'Aura, son aide,
 * Partager (lot 6), le Studio (lot 7a), les Réglages, le compte, Soutenir et l'offre (lot 8), les pages des Réglages et la présentation rejouée
 * (lot 8b). Une destination sans porte (aucune aujourd'hui) : la demande est notée et rien ne s'ouvre. Le journal des demandes sert les tests
 * (toucher une dalle demande SA fiche).
 */
export type Destination =
  | 'fiche'
  | 'cercle'
  | 'personne'
  | 'pagePlus'
  | 'studio'
  | 'aura'
  | 'aideAura'
  | 'index'
  | 'fil'
  | 'partager'
  | 'reglages'
  | 'offre'
  | 'compte'
  // les portes des Réglages (lot 8) : Soutenir (étape 2), la présentation, les notifications, la vie privée, le légal, à propos — demandées
  // par leur rangée, ouvertes quand leur écran est porté
  | 'soutien'
  | 'presentation'
  | 'notifications'
  | 'viePrivee'
  | 'conditions'
  | 'politique'
  | 'aPropos';

export interface Demande {
  vers: Destination;
  arg?: string | number;
  t: number;
  /** une porte y a répondu (faux : l'écran n'est pas encore porté) */
  prise: boolean;
}

export interface Navigation {
  ouvrir(vers: Destination, arg?: string | number): void;
  poser(vers: Destination, ouvrir: (arg?: string | number) => void): void;
  journal(): readonly Demande[];
}

export function creerNavigation(maintenant: () => number): Navigation {
  const portes = new Map<Destination, (arg?: string | number) => void>();
  const notes: Demande[] = [];
  return {
    ouvrir(vers, arg) {
      const prise = portes.has(vers);
      notes.push(arg === undefined ? { vers, t: maintenant(), prise } : { vers, arg, t: maintenant(), prise });
      if (notes.length > 100) notes.shift();
      portes.get(vers)?.(arg);
    },
    poser(vers, ouvrir) {
      portes.set(vers, ouvrir);
    },
    journal: () => notes,
  };
}
