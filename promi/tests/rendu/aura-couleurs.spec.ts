/**
 * C-376 (Tom, 13 déc. 2026) — LES COULEURS DE LA PELOTE SONT EXACTES (C-204), DANS L'AURA ET DANS L'IMAGE PARTAGÉE. La marque d'une île était le bit
 * faible de son bleu : sous Ingénu en sombre le lilas #C9A8F5 sortait #C9A8F4 (142 582 pixels dans l'Aura, 2 196 567 dans l'image partagée, aucun
 * exact) ; le juge de l'Aura tolérait 2 niveaux et ne le voyait pas. Ici, sur les APLATS (un pixel égal à ses huit voisins ; les bords lissés ne
 * sont pas jugés) : pour chaque ton d'Ingénu (écrit en dur), les aplats à 1 ou 2 niveaux de lui ne dépassent pas le millième de ses aplats exacts —
 * une marche voisine de la rampe du velours tombe parfois à 1 niveau du ton sur les trois canaux (7 à 113 pixels dans l'image, pour 1,5 million
 * d'exacts) ; la marque, elle, déplaçait TOUT le ton (aucun pixel exact). Les vingt mondes, clair et sombre ; l'image partagée de la Pelote, une fois par thème. Sonde : #C9A8F4 à la place de
 * #C9A8F5.
 */
import { test, expect, type Page } from '@playwright/test';
import { PNG } from 'pngjs';
import { vraieApp, sonde, stockageFiches, P_ } from './aides.ts';

const AURA = `${P_}.aura()`;
const PART = `${P_}.partager()`;
/** Ingénu, la palette par défaut (CLAUDE.md §3) : ses quatre tons, en dur */
const TONS: Array<[number, number, number]> = [
  [0x82, 0xae, 0xf8],
  [0xff, 0xb8, 0xd2],
  [0xc9, 0xa8, 0xf5],
  [0xef, 0xe3, 0xc7],
];
const MONDES = [
  'encre',
  'touffe',
  'brouillamini',
  'halin',
  'esquille',
  'mosaique',
  'braille',
  'pixel',
  'ramage',
  'guingois',
  'chantourne',
  'volubilis',
  'madrure',
  'chamade',
  'ritournelle',
  'bobinette',
  'mascaret',
  'terrazzo',
  'gravure',
  'sillons',
];

type Compte = { exacts: number[]; proches: number[]; exemple: string };
/** les aplats d'une image RGBA (un pixel égal à ses huit voisins) : par ton, combien sont exacts, combien à 1 ou 2 niveaux de lui */
function compter(d: Uint8Array | Uint8ClampedArray, w: number, h: number, T: Array<[number, number, number]>): Compte {
  const exacts = T.map(() => 0);
  const proches = T.map(() => 0);
  let exemple = '';
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3]! < 255) continue;
      let plat = true;
      for (const j of [i - 4, i + 4, i - w * 4, i + w * 4, i - w * 4 - 4, i - w * 4 + 4, i + w * 4 - 4, i + w * 4 + 4])
        if (d[j] !== d[i] || d[j + 1] !== d[i + 1] || d[j + 2] !== d[i + 2]) {
          plat = false;
          break;
        }
      if (!plat) continue;
      for (let k = 0; k < T.length; k++) {
        const e = Math.max(Math.abs(d[i]! - T[k]![0]), Math.abs(d[i + 1]! - T[k]![1]), Math.abs(d[i + 2]! - T[k]![2]));
        if (e === 0) exacts[k]!++;
        else if (e <= 2) {
          proches[k]!++;
          if (!exemple) exemple = `rgb(${String(d[i])},${String(d[i + 1])},${String(d[i + 2])})`;
        }
      }
    }
  return { exacts, proches, exemple };
}
/** la faute : un ton dont les aplats voisins (1 ou 2 niveaux) dépassent le millième de ses aplats exacts */
const fautesDe = (c: Compte): string[] =>
  TONS.flatMap((t, k) =>
    c.proches[k]! > c.exacts[k]! * 0.001
      ? [`rgb(${t.join(',')}) : ${String(c.exacts[k])} exacts, ${String(c.proches[k])} à 1–2 niveaux (${c.exemple})`]
      : [],
  );

async function poserSonde(pg: Page): Promise<void> {
  // la sonde : le lilas d'Ingénu à 1 niveau de son ton (le défaut de la marque de 1/255)
  if (sonde('pelote-bleu-faux')) await pg.evaluate('window.Toile.palettes().signal.cols[2] = [201, 168, 244]');
}

for (const theme of ['sombre', 'clair'] as const)
  test(`les couleurs de la Pelote sont exactes dans l’Aura et dans l’image partagée, les vingt mondes (C-204, C-376) — ${theme}`, async ({
    browser,
  }) => {
    test.setTimeout(14 * 60 * 1000);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await ctx.addInitScript(() => {
      const w = window as unknown as { __fichiers: File[] };
      w.__fichiers = [];
      Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: (x: { files?: File[] }) => {
          w.__fichiers.push(x.files![0]!);
          return Promise.resolve();
        },
      });
    });
    const pg = await ctx.newPage();
    await vraieApp(pg, {
      ...stockageFiches(true),
      promi_prenom: 'Tom',
      promi_theme: theme === 'clair' ? 'light' : 'dark',
    });
    await poserSonde(pg);
    const fautes: string[] = [];
    const total = TONS.map(() => 0);
    for (const m of MONDES) {
      await pg.evaluate(`${P_}.magasin.choisirMonde(${JSON.stringify(m)})`);
      await pg.evaluate(`${P_}.nav.ouvrir('aura')`);
      await pg.waitForFunction(`${AURA}.ouvert() && ${AURA}.pelote().etat().pret`, undefined, {
        timeout: 120000,
        polling: 100,
      });
      // C-378 : l'écran posé (plus aucune animation, à la place de l'appareil) avant la capture — capturée pendant qu'elle montait, l'Aura ne portait
      // aucun aplat exact (CI du 14 déc.)
      await pg.waitForFunction(
        () => {
          const s = document.getElementById('auraScreen');
          const d = document.getElementById('device');
          if (!s || !d) return false;
          const a = s.getBoundingClientRect();
          const b = d.getBoundingClientRect();
          return (
            !s
              .getAnimations({ subtree: true })
              .some((x) => x.playState === 'running' && x.effect?.getTiming().iterations !== Infinity) &&
            Math.abs(a.top - b.top) < 0.5
          );
        },
        undefined,
        { timeout: 60000 },
      );
      await pg.evaluate(`${AURA}.pelote().fige(true)`);
      await pg.waitForTimeout(400);
      const b = await pg.locator('#auBoule').boundingBox();
      const png = PNG.sync.read(await pg.screenshot({ clip: b! }));
      const c = compter(png.data, png.width, png.height, TONS);
      c.exacts.forEach((n, k) => (total[k]! += n));
      for (const f of fautesDe(c)) fautes.push(`${m} · Aura · ${f}`);
      await pg.evaluate(`${AURA}.pelote().fige(false); ${AURA}.fermer()`);
      await pg.waitForFunction(`!${AURA}.ouvert()`, undefined, { timeout: 30000 });
    }
    // l'image partagée de la Pelote (2160 × 3840), lue en entier
    await pg.evaluate(`${P_}.nav.ouvrir('partager', 'pelote')`);
    const sujet = (await pg.evaluate(`${PART}.etat().sujet`)) as string;
    expect(sujet, 'le sujet de l’image : la Pelote').toBe('pelote');
    await pg.waitForFunction(`${PART}.etat().pret`, undefined, { timeout: 60000, polling: 100 });
    const btn = await pg.locator('#shShareBtn').boundingBox();
    await pg.touchscreen.tap(btn!.x + btn!.width / 2, btn!.y + btn!.height / 2).catch(async () => {
      await pg.mouse.click(btn!.x + btn!.width / 2, btn!.y + btn!.height / 2);
    });
    await pg.waitForFunction('window.__fichiers.length === 1', undefined, { timeout: 60000, polling: 100 });
    // compté dans la page (33 Mo de pixels ne traversent pas le protocole), par la même fonction
    const img =
      (await pg.evaluate(`(async () => { const b = await createImageBitmap(window.__fichiers[0]); const c = document.createElement('canvas');
      c.width = b.width; c.height = b.height; const g = c.getContext('2d'); g.drawImage(b, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
      const compter = ${compter.toString()};
      return { w: c.width, h: c.height, ...compter(d, c.width, c.height, ${JSON.stringify(TONS)}) }; })()`)) as Compte & {
        w: number;
        h: number;
      };
    for (const f of fautesDe(img)) fautes.push(`image partagée · ${f}`);
    console.log(
      `C-376 ${theme} : tons exacts dans l’Aura ${JSON.stringify(total)} ; dans l’image (${String(img.w)} × ${String(img.h)}) ${JSON.stringify(img.exacts)}`,
    );
    expect(fautes).toEqual([]);
    // la Pelote porte bien des tons d'Ingénu (sinon ce juge ne jugerait rien)
    expect(
      total.reduce((a, n) => a + n, 0),
      'des aplats aux tons exacts dans l’Aura',
    ).toBeGreaterThan(1000);
    expect(
      img.exacts.reduce((a, n) => a + n, 0),
      'des aplats aux tons exacts dans l’image',
    ).toBeGreaterThan(1000);
    await ctx.close();
  });
