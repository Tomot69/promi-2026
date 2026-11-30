/**
 * C-349 — MEMBRES DÉROULE LES DISQUES DES MEMBRES, LEUR PRÉNOM DESSOUS (Tom, 30 nov. 2026 : « j'ai toujours pas le déplié smooth dessous des disques avec
 * les prénoms en dessous de mes membres, et une mini indication pour remonter plier ») — Peaufiner d'un Cercle : de 1 à 12 membres, 320, 390, 430 de
 * large ; chaque prénom centré sous son disque, aucun disque coupé ; le signe de la barre Peaufiner (▾), retourné une fois déplié ; interrompu, le
 * mouvement repart de la hauteur vue. (Le mouvement lui-même : cercle-depliee.spec.)
 */
import { test, expect, type Page } from '@playwright/test';
import { vraieApp, images, sonde, stockageCercles, P_ } from './aides.ts';

const NOMS = [
  'Lou',
  'Rachel',
  'Jean-Baptiste',
  'Léa',
  'Marion',
  'Nico',
  'Anne',
  'Adrien',
  'Maman',
  'Bo',
  'Mimi',
  'Alexandre',
];
async function toucher(pg: Page, sel: string): Promise<void> {
  await pg.evaluate((s) => {
    const b = document.querySelector<HTMLElement>(s)!;
    const r = b.getBoundingClientRect();
    for (const t of ['pointerdown', 'pointerup'])
      b.dispatchEvent(
        new PointerEvent(t, { bubbles: true, pointerId: 3, clientX: r.left + 20, clientY: r.top + r.height / 2 }),
      );
  }, sel);
}
async function ouvrir(pg: Page, noms: string[]): Promise<void> {
  await pg.evaluate(`${P_}.magasin.membresCercle('n1', ${JSON.stringify(['Moi', ...noms])})`);
  await pg.evaluate(`${P_}.fiche().ouvrirCercle('n1')`);
  await images(pg, 60);
  await toucher(pg, '#dpdTog');
  await images(pg, 40);
}

for (const [w, h] of [
  [320, 693],
  [390, 844],
  [430, 932],
] as const)
  test(`les disques des membres, leur prénom centré dessous, de 1 à 12 — ${String(w)} × ${String(h)} (C-349)`, async ({
    page,
  }) => {
    test.setTimeout(240000);
    await page.setViewportSize({ width: w, height: h });
    await vraieApp(page, { ...stockageCercles(), promi_prenom: 'Tom' }, 123456);
    for (let n = 1; n <= 12; n++) {
      const noms = NOMS.slice(0, n);
      await ouvrir(page, noms);
      expect(
        await page.evaluate(() => getComputedStyle(document.querySelector('#npMemb .np-signe')!).transform),
        'replié : le ▾ droit',
      ).toBe('none');
      await toucher(page, '#npMemb .np-lab');
      await images(page, 60);
      // la sonde : les prénoms décalés de leur disque
      if (sonde('prenom-decale')) await page.addStyleTag({ content: '#npMemb .kr-n{translate:2px 0}' });
      const v = (await page.evaluate(() => {
        const C = document.getElementById('npMemb')!.getBoundingClientRect();
        const k = C.width / 342;
        return {
          k,
          signe: new DOMMatrix(getComputedStyle(document.querySelector('#npMemb .np-signe')!).transform).a,
          d: [...document.querySelectorAll('#npMemb .np-disques .kring')].map((e) => {
            const d = e.querySelector('.kr-wrap')!.getBoundingClientRect();
            const g = document.createRange();
            g.selectNodeContents(e.querySelector('.kr-n')!);
            const t = g.getBoundingClientRect();
            return {
              nom: e.querySelector<HTMLElement>('[data-nom]')?.dataset['nom'],
              dx: ((t.left + t.right) / 2 - (d.left + d.right) / 2) / k,
              sous: (t.top - d.bottom) / k,
              taille: d.width / k,
              dedans:
                d.left >= C.left &&
                d.right <= C.right &&
                t.bottom <= C.bottom &&
                t.left >= C.left &&
                t.right <= C.right,
              b: [t.left, t.top, t.right, t.bottom],
            };
          }),
        };
      })) as {
        k: number;
        signe: number;
        d: Array<{ nom: string; dx: number; sous: number; taille: number; dedans: boolean; b: number[] }>;
      };
      expect(
        v.d.map((x) => x.nom),
        `${String(n)} : un disque par membre, jamais moi`,
      ).toEqual(noms);
      for (const x of v.d) {
        expect(Math.abs(x.dx), `${x.nom} : centré sous son disque`).toBeLessThanOrEqual(0.5);
        expect(x.sous, `${x.nom} : dessous`).toBeGreaterThan(5);
        expect(x.taille, 'le petit disque (58)').toBeCloseTo(58, 1);
        expect(x.dedans, `${x.nom} : entier dans la carte`).toBe(true);
      }
      // aucun prénom sur un autre
      for (const [i, a] of v.d.entries())
        for (const b of v.d.slice(i + 1))
          expect(
            a.b[0]! < b.b[2]! && b.b[0]! < a.b[2]! && a.b[1]! < b.b[3]! && b.b[1]! < a.b[3]!,
            `${a.nom} et ${b.nom} ne se touchent pas`,
          ).toBe(false);
      expect(v.signe, 'déplié : le ▾ retourné').toBeCloseTo(-1, 3);
      await page.evaluate(`${P_}.fiche().fermer()`);
      await images(page, 40);
    }
  });

test('MEMBRES interrompu repart de la hauteur vue ; un membre ajouté : son disque naît en flaques, la hauteur glisse (C-349, C-271)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await vraieApp(page, { ...stockageCercles(), promi_prenom: 'Tom' }, 123456);
  await ouvrir(page, NOMS.slice(0, 4));
  const h = (): Promise<number> => page.evaluate(() => document.getElementById('npMemb')!.offsetHeight);
  await toucher(page, '#npMemb .np-lab');
  await images(page, 9);
  let p = await h();
  await toucher(page, '#npMemb .np-lab');
  // la sonde : le repli repart d'un bout
  if (sonde('membres-repart-de-zero'))
    await page.evaluate(() => {
      document.getElementById('npMemb')!.style.height = '300px';
    });
  expect(Math.abs((await h()) - p), 'interrompu : sans saut').toBeLessThanOrEqual(1);
  for (let k = 0; k < 30; k++) {
    await images(page, 1);
    const v = await h();
    expect(Math.abs(v - p)).toBeLessThan(26);
    p = v;
  }
  expect(p, 'replié').toBe(64);
  await toucher(page, '#npMemb .np-lab');
  await images(page, 60);
  const avant = await h();
  // un cinquième membre : une ligne de disques de plus
  await toucher(page, '#npMemb .ph-o[data-v="Adrien"]');
  const vu = [await h()];
  let flaques = false;
  for (let k = 0; k < 40; k++) {
    flaques ||= await page.evaluate(() => !!document.querySelector('#npMemb .np-disques [data-flaques-mode="ouvre"]'));
    await images(page, 1);
    vu.push(await h());
  }
  expect(flaques, 'son disque naît en flaques').toBe(true);
  expect(Math.abs(vu[0]! - avant), 'la hauteur part de celle qu’on voit').toBeLessThanOrEqual(1);
  expect(vu.at(-1)! - avant, 'une ligne de plus').toBeGreaterThan(60);
  for (let k = 1; k < vu.length; k++) expect(Math.abs(vu[k]! - vu[k - 1]!)).toBeLessThan(14);
});
