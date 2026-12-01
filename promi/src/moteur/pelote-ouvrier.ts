/**
 * L'OUVRIER DE LA PELOTE (C-350) — hors du fil principal : le semis d'un palier (≈ 1 s de calcul) et l'état nu de ses poils, calculés par le moteur
 * lui-même (son texte, reçu de la page), gardés d'un lancement à l'autre dans l'appareil (IndexedDB) ; l'atlas des poils, que seule la page sait
 * dessiner (un canevas), lui est confié pour être gardé de même. Tout ce qui est gardé ici ne dépend QUE du moteur et du palier : la clé le dit
 * (l'empreinte du texte du moteur et des réglages) ; une clé neuve jette l'ancienne.
 */
import { etatNu, type EtatPoils } from './pelote-etat.ts';
import type { MoteurPelote, OptionsPelote, SemisPelote } from './pelote.ts';

export interface DemandeOuvrier {
  quoi: 'debut' | 'atlas' | 'garder';
  /** debut */
  source?: string;
  palier?: number;
  nuances?: readonly number[];
  /** les réglages du peintre sous une Pelote nue, et de quoi poser sa trame vide */
  options?: OptionsPelote;
  palette?: unknown;
  trame?: OptionsPelote;
  dpr?: number;
  /** atlas, garder : le rang de la taille */
  i?: number;
  atlas?: unknown[];
}
export interface ReponseOuvrier {
  /** 'vivant' : reçu (le calcul peut durer) */
  quoi: 'vivant' | 'base' | 'atlas' | 'raté';
  /** gardé d'un lancement précédent */
  garde?: boolean;
  semis?: SemisPelote;
  nu?: EtatPoils;
  i?: number;
  atlas?: unknown[] | null;
}

const moi = self as unknown as {
  onmessage: ((e: MessageEvent<DemandeOuvrier>) => void) | null;
  postMessage(m: ReponseOuvrier, t?: Transferable[]): void;
  importScripts(u: string): void;
  window?: unknown;
};
const NOM = 'promi-pelote';

function base(): Promise<IDBDatabase | null> {
  return new Promise((ok) => {
    try {
      const r = indexedDB.open(NOM, 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('p');
      };
      r.onsuccess = () => {
        ok(r.result);
      };
      r.onerror = r.onblocked = () => {
        ok(null);
      };
    } catch {
      ok(null);
    }
  });
}
const dire = (r: IDBRequest): Promise<unknown> =>
  new Promise((ok) => {
    r.onsuccess = () => {
      ok(r.result);
    };
    r.onerror = () => {
      ok(null);
    };
  });
/** l'empreinte d'un texte (FNV-1a) */
function empreinte(s: string): string {
  let x = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return x.toString(36);
}

let db: IDBDatabase | null = null;
let cle = '';
/** la base ouverte et sa clé posée : les demandes d'atlas, arrivées dans la foulée, l'attendent */
let pose: Promise<void> = Promise.resolve();
const magasin = (mode: IDBTransactionMode): IDBObjectStore | null => {
  try {
    return db ? db.transaction('p', mode).objectStore('p') : null;
  } catch {
    return null;
  }
};
const lire = async (k: string): Promise<unknown> => {
  const m = magasin('readonly');
  return m ? await dire(m.get(k)) : null;
};
function garder(k: string, v: unknown): void {
  try {
    magasin('readwrite')?.put(v, k);
  } catch {
    /* l'appareil est plein : rien n'est gardé */
  }
}
/** les morceaux binaires d'un objet : transférés, jamais recopiés */
function tampons(...o: object[]): Transferable[] {
  const t = new Set<ArrayBuffer>();
  for (const x of o)
    for (const v of Object.values(x)) if (ArrayBuffer.isView(v) && v.buffer instanceof ArrayBuffer) t.add(v.buffer);
  return [...t];
}

async function debut(d: DemandeOuvrier): Promise<void> {
  moi.postMessage({ quoi: 'vivant' });
  const moteur = empreinte(d.source ?? '');
  cle = `${moteur}|${String(d.palier)}|${empreinte(JSON.stringify([d.nuances, d.options, d.dpr]))}`;
  pose = base().then((b) => {
    db = b;
  });
  await pose;
  const deja = (await lire(`base|${cle}`)) as { semis: SemisPelote; nu: EtatPoils } | null | undefined;
  if (deja?.semis && deja.nu) {
    moi.postMessage({ quoi: 'base', garde: true, ...deja }, tampons(deja.semis, deja.nu));
    return;
  }
  // un autre moteur, d'autres réglages : ce qu'ils avaient laissé s'en va
  const m = magasin('readwrite');
  if (m) {
    const K = ((await dire(m.getAllKeys())) ?? []) as string[];
    const e = magasin('readwrite');
    for (const k of K) if (!k.includes(moteur)) e?.delete(k);
  }
  // (le moteur écrit sur `window` : l'ouvrier n'en a pas)
  moi.window = self;
  Object.defineProperty(self, 'devicePixelRatio', { value: d.dpr, configurable: true });
  moi.importScripts(URL.createObjectURL(new Blob([d.source ?? ''], { type: 'text/javascript' })));
  const M = (self as unknown as Record<string, MoteurPelote>)['Pelote' + 'Moteur']!;
  const brut = M.semisPavage(d.palier!, 77, 0.0, d.nuances!, 4, false, 0);
  const vides = M.batIles(0, d.palette, { ...d.trame, dalle: () => null });
  const nu = etatNu(M, brut, d.options!, vides);
  const semis: SemisPelote = {};
  for (const k of Object.keys(brut)) if (!k.startsWith('__')) semis[k] = brut[k];
  garder(`base|${cle}`, { semis, nu });
  moi.postMessage({ quoi: 'base', garde: false, semis, nu }, tampons(semis, nu));
}

moi.onmessage = (ev) => {
  const d = ev.data;
  void (async () => {
    try {
      if (d.quoi === 'debut') await debut(d);
      else if (d.quoi === 'garder') garder(`atlas|${cle}|${String(d.i)}`, d.atlas);
      else {
        await pose;
        const a = (await lire(`atlas|${cle}|${String(d.i)}`)) as unknown[] | null | undefined;
        moi.postMessage({ quoi: 'atlas', i: d.i!, atlas: a ?? null });
      }
    } catch {
      moi.postMessage({ quoi: 'raté' });
    }
  })();
};
