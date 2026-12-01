/**
 * C-347 — PEAUFINER GLISSE DU BAS VERS LE HAUT POUR PARAÎTRE, VERS LE BAS POUR PARTIR (Tom, 30 nov. 2026 : « le peaufiner c'est sec […] smooth rapide
 * glissé vers le haut et vers le bas ») — à l'horloge pilotée : sa place à chaque image, sur la courbe des écrans qui montent du bas (0,4 s,
 * cubic-bezier(.32,.72,0,1)), sur la fiche (Promi, Chiche, Cercle) et la page + (les trois natures), clair et sombre, 390 × 844 et 330 × 714.
 */
import { test, expect, type Page } from '@playwright/test';
import { vraieApp, images, sonde, stockageCercles, P_ } from './aides.ts';

/** les images où il attend, à sa place de départ, que sa première image soit peinte */
const DEPART = 2;

type Lieu = 'fiche' | 'page +';
type Nat = 'promi' | 'chiche' | 'nuee';
const IMG = 1000 / 60;
// les titres : « Peaufiner glisse, fiche, clair, 390 × 844 … » (tiroir-sec)
// la courbe, calculée ici (le juge ne lit pas celle de l'app)
function courbe(x: number): number {
  const B = (a: number, b: number, t: number): number => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  if (x >= 1) return 1;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 50; i++) {
    const m = (lo + hi) / 2;
    if (B(0.32, 0, m) < x) lo = m;
    else hi = m;
  }
  return B(0.72, 1, lo);
}
const SEL: Record<Lieu, { corps: string; barre: string }> = {
  fiche: { corps: '#dpdCorps', barre: '#dpdTog' },
  'page +': { corps: '#csPeauf', barre: '#csBotBar' },
};
/** sa place : 0 posé, 1 sous le bas, −1 caché ; ses libellés */
const lire = (pg: Page, l: Lieu): Promise<{ p: number; n: number; y: number }> =>
  pg.evaluate((s) => {
    const c = document.querySelector<HTMLElement>(s)!;
    if (c.hidden || !c.offsetHeight) return { p: -1, n: 0, y: 0 };
    const m = new DOMMatrix(getComputedStyle(c).transform);
    const r = c.getBoundingClientRect();
    return { p: m.f / c.offsetHeight, n: c.querySelectorAll('.s2-lab, .np-lab').length, y: r.top };
  }, SEL[l].corps);
async function toucher(pg: Page, l: Lieu): Promise<void> {
  await pg.evaluate((s) => {
    const b = document.querySelector<HTMLElement>(s)!;
    const r = b.getBoundingClientRect();
    for (const t of ['pointerdown', 'pointerup'])
      b.dispatchEvent(
        new PointerEvent(t, { bubbles: true, pointerId: 3, clientX: r.left + 40, clientY: r.top + r.height / 2 }),
      );
  }, SEL[l].barre);
}
async function ouvrirPage(pg: Page, l: Lieu, nat: Nat): Promise<void> {
  if (l === 'page +') await pg.evaluate(`${P_}.pagePlus().ouvrir('${nat}')`);
  else if (nat === 'nuee') await pg.evaluate(`${P_}.fiche().ouvrirCercle('n1')`);
  else
    await pg.evaluate(
      `(() => { const P = ${P_}; P.fiche().ouvrir(P.magasin.etat().paroles.find((x) => !x.draft && !x.nuee && !!x.chiche === ${String(nat === 'chiche')}).id); })()`,
    );
  await images(pg, 120);
}

for (const theme of ['clair', 'sombre'] as const)
  for (const [w, h] of [
    [390, 844],
    [330, 714],
  ] as const)
    for (const lieu of ['fiche', 'page +'] as const)
      test(`Peaufiner glisse, ${lieu}, ${theme}, ${String(w)} × ${String(h)} : chaque image sur la courbe, à l’ouverture et à la fermeture, trois natures (C-347)`, async ({
        page,
      }) => {
        test.setTimeout(300000);
        await page.setViewportSize({ width: w, height: h });
        await vraieApp(
          page,
          { ...stockageCercles(), promi_prenom: 'Tom', promi_theme: theme === 'clair' ? 'light' : 'dark' },
          123456,
        );
        // la sonde : la transition retirée
        if (sonde('tiroir-sec'))
          await page.evaluate(() => {
            window.matchMedia = ((q: string) => ({
              matches: q.includes('reduce'),
              media: q,
            })) as unknown as typeof matchMedia;
          });
        for (const nat of ['promi', 'chiche', 'nuee'] as const) {
          const ou = `${lieu}, ${nat}`;
          await ouvrirPage(page, lieu, nat);
          // MONTER
          await toucher(page, lieu);
          const n0 = (await lire(page, lieu)).n;
          // R3 (relevé de Tom, 1er déc. 2026 : une image de 35 ms au départ) : sa première image — mise en page, matière — se peint à sa place de
          // départ ; le mouvement part deux images plus tard, puis chaque image sur la courbe
          for (let k = -DEPART; k <= 24; k++) {
            const v = await lire(page, lieu);
            expect(v.p, `${ou} : image ${String(k)} de la montée`).toBeCloseTo(
              1 - courbe((Math.max(0, k) * IMG) / 400),
              2,
            );
            expect(v.n, `${ou} : son contenu arrive avec lui`).toBe(n0);
            await images(page, 1);
          }
          expect((await lire(page, lieu)).p, `${ou} : posé`).toBe(0);
          // DESCENDRE, interrompu à mi-chemin (deux touchers rapprochés) : il repart de la place vue
          await toucher(page, lieu);
          await images(page, 4);
          const mi = (await lire(page, lieu)).p;
          expect(mi, `${ou} : à mi-chemin`).toBeGreaterThan(0.1);
          await toucher(page, lieu);
          let p = (await lire(page, lieu)).p;
          expect(Math.abs(p - mi), `${ou} : repart de la place vue`).toBeLessThan(0.005);
          for (let k = 1; k <= 25; k++) {
            await images(page, 1);
            const v = (await lire(page, lieu)).p;
            expect(v, `${ou} : il remonte sans saut`).toBeLessThanOrEqual(p + 1e-6);
            expect(p - v).toBeLessThan(0.18);
            p = v;
          }
          // DESCENDRE
          await images(page, 30);
          await toucher(page, lieu);
          for (let k = 0; k <= 23; k++) {
            const v = await lire(page, lieu);
            expect(v.p, `${ou} : image ${String(k)} de la descente`).toBeCloseTo(courbe((k * IMG) / 400), 2);
            expect(v.n, `${ou} : son contenu part avec lui`).toBe(n0);
            await images(page, 1);
          }
          await images(page, 4);
          expect((await lire(page, lieu)).p, `${ou} : parti, caché`).toBe(-1);
          await page.evaluate(lieu === 'fiche' ? `${P_}.fiche().fermer()` : `${P_}.pagePlus().fermer()`);
          await images(page, 60);
        }
      });

test('Peaufiner fermé clavier ouvert : le champ rend la main avant qu’il parte, il glisse de même, l’écriture est gardée (C-347)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await vraieApp(page, { ...stockageCercles(), promi_prenom: 'Tom' }, 123456);
  await ouvrirPage(page, 'fiche', 'nuee');
  await toucher(page, 'fiche');
  await images(page, 40);
  await page.evaluate(() => {
    document.getElementById('nqNote')!.focus();
  });
  await page.keyboard.type('Le menu');
  await images(page, 4);
  const y0 = await page.evaluate(() => document.getElementById('detailPoster')!.scrollTop);
  await toucher(page, 'fiche');
  expect(
    await page.evaluate(() => document.activeElement === document.body || document.activeElement === null),
    'la main est rendue',
  ).toBe(true);
  let p = 0;
  for (let k = 0; k <= 23; k++) {
    const v = (await lire(page, 'fiche')).p;
    expect(v).toBeGreaterThanOrEqual(p - 1e-6);
    expect(v - p, 'sans saut').toBeLessThan(0.18);
    p = v;
    await images(page, 1);
  }
  expect(await page.evaluate(() => document.getElementById('detailPoster')!.scrollTop)).toBe(y0);
  expect(await page.evaluate(`${P_}.magasin.etat().infosCercles['n1']?.note`)).toBe('Le menu');
});
