/**
 * LE RELEVÉ D'UNE ANIMATION (R3 : ce que le banc ne voit pas se voit sur l'iPhone de Tom) — pendant une animation nommée, la durée de chaque image est
 * notée ; à sa fin, le compte (images, pire, p95, celles au-delà de 33 ms) s'ajoute aux vingt derniers. Rien ne tourne hors de l'animation. Le Mac le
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
}

/** les vingt derniers, dans le stockage du téléphone (hors de l'état de l'app : aucun écran ne le montre, rien ne s'y resynchronise) */
const CLE = 'promi_releve';
function noter(r: Releve): void {
  try {
    const L = JSON.parse(localStorage.getItem(CLE) ?? '[]') as Releve[];
    localStorage.setItem(CLE, JSON.stringify(L.concat([r]).slice(-20)));
  } catch {
    /* stockage refusé : rien */
  }
}

let courant = 0;
/** relève les images pendant `ms` ; un relevé neuf remplace celui en cours */
export function relever(nom: string, ms: number, attente = 0): void {
  const j = ++courant;
  const L: number[] = [];
  let avant = -1;
  const debut = horloge().maintenant();
  const im = (t: number): void => {
    if (j !== courant) return;
    if (avant >= 0) L.push(t - avant);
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
    });
  };
  horloge().image(im);
}
