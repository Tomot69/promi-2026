/** LES CERCLES DU BANC — la fiche d'un Cercle des deux côtés, ses zones exceptées, la comparaison au pixel (cercle-gestes, cercle-nom) */
import { expect, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { images, ecart, masquerFiche, stockageCercles, type Zone, P_ } from './aides.ts';
import { poser } from './listes.ts';

/**
 * l'état des Cercles pour l'IDENTITÉ : « Marseille » n'a qu'un membre, Rachel — sa ligne y est la même des deux côtés (« Avec Rachel »). Au-delà,
 * C-341 (écart voulu, ECARTS_ADMIS de cercle-ligne.spec.ts) : l'app nomme tout ce qui tient, le prototype écrit « +N »
 */
export function stockageCerclesIdentite(): Record<string, string> {
  const ls = stockageCercles();
  const st = JSON.parse(ls['promi_state']!) as { NUEEMEM: Record<string, string[]> };
  st.NUEEMEM['n1'] = ['Rachel'];
  ls['promi_state'] = JSON.stringify(st);
  return ls;
}

const RES = join(import.meta.dirname, 'resultats', 'cercle');

export async function zones(A: Page, P: Page): Promise<{ Z: Zone[]; n: number }> {
  const z: Zone[] = [];
  for (const pg of [A, P])
    z.push(
      ...((await pg.evaluate(() => {
        const D = document.getElementById('device')!.getBoundingClientRect();
        const k = D.width / 390 || 1;
        const out: number[][] = [];
        const cv = document.getElementById('dpTrameCv');
        const v = cv?.getAttribute('data-matiere');
        if (cv && v) {
          const c = cv.getBoundingClientRect();
          const [x, y, w, h] = v.split(',').map(Number) as [number, number, number, number];
          out.push([(c.left - D.left) / k + x - 8, (c.top - D.top) / k + y - 8, w + 16, h + 16]);
        }
        for (const d of document.querySelectorAll('#detailPoster .nf-d')) {
          const r = d.getBoundingClientRect();
          out.push([(r.left - D.left) / k - 8, (r.top - D.top) / k - 8, r.width / k + 16, r.height / k + 16]);
        }
        // une zone sous Peaufiner ouvert ne se voit pas : elle n'est pas exceptée (sinon elle masquerait Peaufiner)
        const corps = document.getElementById('dpdCorps');
        const C =
          corps && !corps.hidden && getComputedStyle(corps).display !== 'none' ? corps.getBoundingClientRect() : null;
        return out.filter(([x, y, w, h]) => {
          if (!C) return true;
          const cx = D.left + (x! + w! / 2) * k;
          const cy = D.top + (y! + h! / 2) * k;
          return !(cx >= C.left && cx <= C.right && cy >= C.top && cy <= C.bottom);
        });
      })) as Zone[]),
    );
  const anneaux = (await A.evaluate(() => {
    const D = document.getElementById('detailPoster')!.getBoundingClientRect();
    const k = D.width / 390 || 1;
    // un anneau sous Peaufiner ouvert ne se voit pas : il n'est pas excepté
    const corps = document.getElementById('dpdCorps');
    const ouvert = !!corps && !corps.hidden;
    return ouvert
      ? []
      : [...document.querySelectorAll('#detailPoster.fiche canvas.kr-c')].map((c) => {
          const r = c.getBoundingClientRect();
          return [(r.left - D.left) / k, (r.top - D.top) / k, r.width / k, r.height / k];
        });
  })) as Zone[];
  return { Z: [...z, ...anneaux], n: anneaux.length };
}

/** `admis` : des zones de plus, exceptées des deux côtés (un écart nommé) */
export async function comparer(P: Page, A: Page, nom: string, admis: Zone[] = []): Promise<void> {
  const dv = await P.evaluate(() => {
    const r = document.getElementById('device')!.getBoundingClientRect();
    return { x: r.left, y: r.top, width: r.width, height: r.height };
  });
  let ip: Buffer = Buffer.alloc(0);
  let ia: Buffer = Buffer.alloc(0);
  let Z: Zone[] = [];
  for (let i = 0; i < 12; i++) {
    await Promise.all([images(P, 30), images(A, 30)]);
    const { Z: Z1, n } = await zones(A, P);
    const Z2 = [...admis, ...Z1];
    const ip2 = masquerFiche(await P.screenshot({ clip: dv }), Z2, n);
    const ia2 = masquerFiche(await A.screenshot(), Z2, n);
    const pose = i > 1 && ip2.equals(ip) && ia2.equals(ia);
    [Z, ip, ia] = [Z2, ip2, ia2];
    if (pose) break;
  }
  mkdirSync(RES, { recursive: true });
  writeFileSync(join(RES, `${nom}-prototype.png`), ip);
  writeFileSync(join(RES, `${nom}-app.png`), ia);
  const e = ecart(ip, ia);
  expect(
    { n: e.n, boite: e.boite },
    `${nom} : pixels écartés (zones exceptées ${JSON.stringify(Z)} ; bords lissés hors macOS : ${String(e.bords)})`,
  ).toEqual({ n: 0, boite: null });
}

export async function ouvrirCercle(P: Page, A: Page, k: string): Promise<void> {
  await P.evaluate((k) => (window as unknown as { openNueeDetail(k: string): void }).openNueeDetail(k), k);
  await A.evaluate(`${P_}.fiche().ouvrirCercle(${JSON.stringify(k)})`);
  await poser(P, A, 8);
}
