/**
 * LE RELEVÉ D'UNE ANIMATION (R3 : ce que le banc ne voit pas se voit sur l'iPhone de Tom) — pendant une animation nommée, la durée de chaque image est
 * notée ; à sa fin, le compte (images, pire, p95, celles au-delà de 33 ms) s'ajoute aux deux cents derniers (Tom, 13 déc. : vingt ne gardaient pas les à-coups de Chantourné, C-369). Rien ne tourne hors de l'animation. Le Mac le
 * lit dans le stockage de l'app (`sh outils/releve-iphone.sh`).
 */
import { horloge } from './horloge.ts';

export interface Releve {
  nom: string;
  quand: string;
  /** ce qui a précédé la première image (la préparation), en ms */
  attente: number;
  images: number;
  pire: number;
  p95: number;
  lentes: number;
  /** l'instant de la pire image, en ms depuis le début du relevé */
  pireA?: number;
  /** le détail (R3) : par exemple les étapes de plus de 8 ms d'une préparation */
  detail?: string;
}

/** les deux cents derniers, dans le stockage du téléphone (hors de l'état de l'app : aucun écran ne le montre, rien ne s'y resynchronise) */
const CLE = 'promi_releve';
function noter(r: Releve): void {
  try {
    const L = JSON.parse(localStorage.getItem(CLE) ?? '[]') as Releve[];
    localStorage.setItem(CLE, JSON.stringify(L.concat([r]).slice(-200)));
  } catch {
    /* stockage refusé : rien */
  }
}

/**
 * LE JOURNAL DES ÉTAPES (C-336 : « le relevé note chaque étape franchie ») — une création se suit pas à pas sur l'iPhone : la page + ouverte, la saisie,
 * la première lettre, la validation, le trait, la plantation. Jamais un mot de la personne : des noms d'étapes, des nombres. Les soixante dernières.
 */
const CLE_ETAPES = 'promi_etapes';
export function noterEtape(nom: string): void {
  try {
    const L = JSON.parse(localStorage.getItem(CLE_ETAPES) ?? '[]') as string[];
    localStorage.setItem(
      CLE_ETAPES,
      JSON.stringify(L.concat([`${new Date().toISOString().slice(11, 23)} ${nom}`]).slice(-60)),
    );
  } catch {
    /* stockage refusé : rien */
  }
}

/** le rendu de la Pelote (C-338 : « le relevé doit dire WebGL 2 ») : noté à sa première image, et s'il change */
const CLE_RENDU = 'promi_rendu';
let renduNote = '';
export function noterRendu(r: string): void {
  if (r === renduNote) return;
  renduNote = r;
  try {
    localStorage.setItem(CLE_RENDU, `${r} ${new Date().toISOString()}`);
  } catch {
    /* stockage refusé : rien */
  }
}

/** un travail au repos (la Pelote préparée d'avance, C-350) : sa durée totale, ses tranches, la plus longue — rien ne s'anime pendant lui (R1) */
export function noterTravail(nom: string, attente: number, tranches: readonly number[], detail?: string): void {
  const s = tranches.slice().sort((a, b) => a - b);
  const r1 = (x: number): number => Math.round(x * 10) / 10;
  noter({
    nom,
    quand: new Date().toISOString(),
    attente: r1(attente),
    images: s.length,
    pire: r1(s[s.length - 1] ?? 0),
    p95: r1(s[Math.floor(s.length * 0.95)] ?? 0),
    lentes: s.filter((d) => d > 33.4).length,
    ...(detail ? { detail } : {}),
  });
}

/**
 * UN MOUVEMENT DE L'APERÇU DU STUDIO (C-369, R3) : les durées de ses images pendant 1,2 s, le plus long temps de l'image de l'aperçu et de la
 * préparation d'avance, et les six premières images lentes (`[instant, durée, image, préparation]`, en ms).
 */
export function noterMouvement(
  monde: string,
  k: number,
  dts: readonly number[],
  im: number,
  prep: number,
  lentes: ReadonlyArray<readonly [number, number, number, number]>,
): void {
  const r = (x: number): string => String(Math.round(x));
  const l = lentes.map(([a, d, i, p]) => `${r(a)} ms : ${r(d)} (image ${r(i)}, prép. ${r(p)})`).join(' ; ');
  noterTravail(
    `Studio ${monde} · mouvement ${String(k)}`,
    0,
    dts,
    `image de l'aperçu ≤ ${r(im)} ms, préparation ≤ ${r(prep)} ms${l ? ' ; ' + l : ''}`,
  );
}

/** C-371 (R3) — au Studio, le délai entre l'arrivée sur Ramage (ou l'ouverture du Studio sur lui) et le départ de sa première plume */
export function noterPremierePlume(ms: number): void {
  noterLancement('Studio ramage : première plume', ms);
}

/** le lancement (R3, lot 6e) : le temps de la vue web jusqu'à la première image de l'app, puis la première image animée de la Toile */
export function noterLancement(nom: string, ms: number): void {
  noter({ nom, quand: new Date().toISOString(), attente: Math.round(ms), images: 0, pire: 0, p95: 0, lentes: 0 });
}

let courant = 0;
/** relève les images pendant `ms` ; un relevé neuf remplace celui en cours */
export function relever(nom: string, ms: number, attente = 0): void {
  const j = ++courant;
  const L: number[] = [];
  let avant = -1;
  /** l'instant (ms depuis le début du relevé) où finit la pire image : il dit à quelle étape elle tombe */
  let pireA = 0;
  let pireD = 0;
  const debut = horloge().maintenant();
  const im = (t: number): void => {
    if (j !== courant) return;
    if (avant >= 0) {
      L.push(t - avant);
      if (t - avant > pireD) {
        pireD = t - avant;
        pireA = horloge().maintenant() - debut;
      }
    }
    avant = t;
    if (horloge().maintenant() - debut < ms) {
      horloge().image(im);
      return;
    }
    const s = L.slice().sort((a, b) => a - b);
    const r1 = (x: number): number => Math.round(x * 10) / 10;
    noter({
      nom,
      quand: new Date().toISOString(),
      attente: r1(attente),
      images: L.length,
      pire: r1(s[s.length - 1] ?? 0),
      p95: r1(s[Math.floor(s.length * 0.95)] ?? 0),
      lentes: L.filter((d) => d > 33.4).length,
      pireA: Math.round(pireA),
    });
  };
  horloge().image(im);
}

/**
 * C-384 : relève les images TANT QUE `actif()` (10 min au plus), indépendamment des autres relevés (aucun ne le remplace) — l'onboarding du premier
 * lancement, de sa première image à sa fin. Une image où la page était cachée (l'app en arrière-plan) n'est pas comptée.
 */
export function releverPendant(nom: string, actif: () => boolean, attente = 0): void {
  const L: number[] = [];
  let avant = -1;
  let pireA = 0;
  let pireD = 0;
  const debut = horloge().maintenant();
  const im = (t: number): void => {
    if (avant >= 0 && !document.hidden) {
      L.push(t - avant);
      if (t - avant > pireD) {
        pireD = t - avant;
        pireA = horloge().maintenant() - debut;
      }
    }
    avant = document.hidden ? -1 : t;
    if (actif() && horloge().maintenant() - debut < 600_000) {
      horloge().image(im);
      return;
    }
    const s = L.slice().sort((a, b) => a - b);
    const r1 = (x: number): number => Math.round(x * 10) / 10;
    noter({
      nom,
      quand: new Date().toISOString(),
      attente: r1(attente),
      images: L.length,
      pire: r1(s[s.length - 1] ?? 0),
      p95: r1(s[Math.floor(s.length * 0.95)] ?? 0),
      lentes: L.filter((d) => d > 33.4).length,
      pireA: Math.round(pireA),
    });
  };
  horloge().image(im);
}
