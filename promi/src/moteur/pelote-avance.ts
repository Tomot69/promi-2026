/**
 * LA PELOTE PRÉPARÉE D'UN LANCEMENT À L'AUTRE (C-350) — la page parle à l'ouvrier : elle lui demande le semis, l'état nu des poils et l'atlas, qu'il
 * garde dans l'appareil. Un ouvrier absent, muet ou en panne : `null` partout — la page calcule elle-même, le même résultat (C-206).
 */
import Ouvrier from './pelote-ouvrier.ts?worker&inline';
import { sourcePelote, type OptionsPelote, type SemisPelote } from './pelote.ts';
import { horloge } from '../animation/horloge.ts';
import type { EtatPoils } from './pelote-etat.ts';
import type { DemandeOuvrier, ReponseOuvrier } from './pelote-ouvrier.ts';

export interface BaseGardee {
  semis: SemisPelote;
  nu: EtatPoils;
  /** d'un lancement précédent (sinon : calculée à ce lancement) */
  garde: boolean;
}
export interface AvancePelote {
  /** 'attend' tant que l'ouvrier n'a pas répondu ; null : il ne répondra pas */
  base(): BaseGardee | 'attend' | null;
  /** la taille `i` de l'atlas, si un lancement précédent l'a laissée */
  atlas(i: number): unknown[] | 'attend' | null;
  garderAtlas(i: number, a: unknown[]): void;
}

/** un ouvrier muet (pas même « vivant », dit dès qu'il reçoit la demande) : la page calcule elle-même (C-206) */
const MUET_MS = 6000;

export function demanderAvance({
  tailles,
  ...d
}: {
  palier: number;
  nuances: readonly number[];
  options: OptionsPelote;
  palette: unknown;
  trame: OptionsPelote;
  dpr: number;
  /** les tailles de l'atlas : toutes demandées d'emblée */
  tailles: number;
}): AvancePelote {
  let base: BaseGardee | 'attend' | null = 'attend';
  let mort = false;
  let vivant = false;
  const A = new Map<number, unknown[] | 'attend' | null>();
  let w: Worker | null = null;
  const perdre = (): void => {
    mort = true;
    if (base === 'attend') base = null;
    for (const [i, a] of A) if (a === 'attend') A.set(i, null);
  };
  const dire = (m: DemandeOuvrier): void => {
    try {
      w?.postMessage(m);
    } catch {
      perdre();
    }
  };
  try {
    w = new Ouvrier();
    w.onerror = perdre;
    w.onmessage = (ev: MessageEvent<ReponseOuvrier>) => {
      const r = ev.data;
      if (mort) return;
      vivant = true;
      if (r.quoi === 'vivant') return;
      if (r.quoi === 'base' && r.semis && r.nu) base = { semis: r.semis, nu: r.nu, garde: !!r.garde };
      else if (r.quoi === 'atlas') A.set(r.i!, r.atlas ?? null);
      else perdre();
    };
    dire({ quoi: 'debut', source: sourcePelote, ...d });
    for (let i = 0; i < tailles; i++) {
      A.set(i, 'attend');
      dire({ quoi: 'atlas', i });
    }
    horloge().minuteur(() => {
      if (!vivant) perdre();
    }, MUET_MS);
  } catch {
    perdre();
  }
  return {
    base: () => base,
    atlas(i) {
      const a = A.get(i);
      if (a !== undefined) return a;
      if (mort) return null;
      A.set(i, 'attend');
      dire({ quoi: 'atlas', i });
      return 'attend';
    },
    garderAtlas(i, a) {
      if (!mort) dire({ quoi: 'garder', i, atlas: a });
    },
  };
}
