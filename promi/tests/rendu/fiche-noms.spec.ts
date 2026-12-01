/**
 * C-353 — LA LIGNE DE NOMS D'UNE FICHE SE DÉROULE (Tom, 1er déc. 2026 : « mets le aussi dans la fiche quand on touche les nom, en plus de dans peaufiner.
 * repliable meme language etc, juste toucher idealement ») — au geste réel, trois natures, de 1 à 12 personnes, 320, 390 et 430 de large : les disques du
 * composant de MEMBRES, leur prénom centré dessous ; la hauteur à chaque image sur la courbe de ce qui se plie (360 ms), ce qui suit la ligne avec elle ;
 * interrompu, sans saut ; repliée à chaque ouverture ; « Un mot… » d'un Cercle reste visible déplié ; la jonction tient, élan compris.
 */
import { test, expect, type Page } from '@playwright/test';
import { vraieApp, images, sonde, stockageCercles, P_ } from './aides.ts';

export const ECARTS_ADMIS = [
  'C-353 toucher la ligne de noms d’une fiche déroule les disques sous elle ; un nom de la phrase ne mène plus à sa personne (le prénom sous son disque, si) — « + x personnes » garde son geste (le prototype : le nom mène à la personne, rien ne se déroule)',
] as const;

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
  'Zoé',
];
const IMG = 1000 / 60;
const doux = (u: number): number => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);

async function ouvrir(pg: Page, quoi: string): Promise<void> {
  await pg.evaluate(() => {
    document.getElementById('detailPoster')!.style.setProperty('transition', 'none', 'important');
  });
  await pg.evaluate(`${P_}.fiche().${quoi}`);
  await images(pg, 40);
}
async function fermer(pg: Page): Promise<void> {
  await pg.evaluate(`${P_}.fiche().fermer()`);
  await images(pg, 40);
}
/** le doigt, en souris : la ligne, loin de « + x personnes » */
async function toucher(pg: Page): Promise<void> {
  const b = (await pg.locator('#dptQui').boundingBox())!;
  await pg.mouse.click(b.x + 30, b.y + 12);
}
interface Vu {
  bloc: number;
  titre: number;
  etat: number;
}
const vu = (pg: Page): Promise<Vu> =>
  pg.evaluate(() => {
    const D = document.getElementById('dpDefile')!;
    const t = (e: string): number => document.getElementById(e)!.getBoundingClientRect().top + D.scrollTop;
    const b = document.getElementById('fiMembres')!;
    return { bloc: b.hidden ? 0 : b.getBoundingClientRect().height, titre: t('dptTitre'), etat: t('dptQuand') };
  });
const CAS: ReadonlyArray<[string, string, number]> = [
  ['un Cercle', "ouvrirCercle('n1')", 0],
  ['un Cercle vide', "ouvrirCercle('n2')", 0],
  ['un Promi', 'ouvrir(148)', 148],
  ['un Chiche', 'ouvrir(162)', 162],
];
const peupler = (pg: Page, cas: (typeof CAS)[number], n: number): Promise<unknown> =>
  pg.evaluate(
    cas[2]
      ? `${P_}.magasin.peaufiner(${String(cas[2])}, { qui: ${JSON.stringify(NOMS.slice(0, n))} }, Date.now())`
      : `${P_}.magasin.membresCercle('${cas[1].includes('n1') ? 'n1' : 'n2'}', ${JSON.stringify(['Moi', ...NOMS.slice(0, n)])})`,
  );

for (const [w, h] of [
  [320, 844],
  [390, 844],
  [430, 932],
] as const)
  test(`la ligne de noms se déroule au doigt — ${String(w)} × ${String(h)} : les disques, leur prénom centré, la hauteur à chaque image (C-353)`, async ({
    page,
  }) => {
    test.setTimeout(400000);
    await page.setViewportSize({ width: w, height: h });
    await vraieApp(page, { ...stockageCercles(), promi_prenom: 'Tom' }, 123456);
    // la sonde : un dépliage d'un coup
    if (sonde('noms-sec'))
      await page.evaluate(() => {
        window.matchMedia = ((q: string) => ({
          matches: q.includes('reduce'),
          media: q,
        })) as unknown as typeof matchMedia;
      });
    if (sonde('noms-prenom-decale')) await page.addStyleTag({ content: '#fiMembres .kr-n{translate:2px 0}' });
    for (const cas of CAS)
      for (const n of [1, 2, 4, 5, 8, 12]) {
        const quoi = `${cas[0]}, ${String(n)}`;
        await peupler(page, cas, n);
        await ouvrir(page, cas[1]);
        const v0 = await vu(page);
        expect(v0.bloc, `${quoi} : repliée à l’ouverture`).toBe(0);
        await toucher(page);
        // la hauteur, à chaque image, sur la courbe ; ce qui suit avec elle
        const V: Vu[] = [];
        for (let k = 0; k <= 24; k++) {
          V.push(await vu(page));
          await images(page, 1);
        }
        const H = V.at(-1)!.bloc;
        expect(H, `${quoi} : déroulée`).toBeGreaterThan(60);
        V.forEach((v, k) => {
          const e = doux(Math.min(1, (k * IMG) / 360));
          expect(Math.abs(v.bloc / H - e), `${quoi}, image ${String(k)} : la hauteur`).toBeLessThan(0.05);
          expect(
            Math.abs(v.titre - v0.titre - v.bloc),
            `${quoi}, image ${String(k)} : le titre avec elle`,
          ).toBeLessThan(1);
          expect(Math.abs(v.etat - v0.etat - v.bloc), `${quoi}, image ${String(k)} : l’état avec elle`).toBeLessThan(1);
        });
        const d = await page.evaluate(() =>
          [...document.querySelectorAll('#fiMembres .kring')].map((e) => {
            const o = e.querySelector('.kr-wrap')!.getBoundingClientRect();
            const g = document.createRange();
            g.selectNodeContents(e.querySelector('.kr-n')!);
            const t = g.getBoundingClientRect();
            return {
              nom: e.querySelector<HTMLElement>('[data-nom]')!.dataset['nom']!,
              dx: (t.left + t.right) / 2 - (o.left + o.right) / 2,
              sous: t.top - o.bottom,
              D: o.width,
            };
          }),
        );
        expect(d.map((x) => x.nom).sort(), `${quoi} : un disque par personne`).toEqual(NOMS.slice(0, n).sort());
        for (const x of d) {
          expect(Math.abs(x.dx), `${quoi}, ${x.nom} : centré`).toBeLessThanOrEqual(0.5);
          expect(x.sous).toBeGreaterThan(5);
          expect(x.D).toBeCloseTo(58, 1);
        }
        // retouchée : repliée, au même endroit exactement ; rouverte : repliée
        await toucher(page);
        await images(page, 26);
        const v1 = await vu(page);
        expect(
          [v1.bloc, Math.abs(v1.titre - v0.titre) < 0.1, Math.abs(v1.etat - v0.etat) < 0.1],
          `${quoi} : repliée`,
        ).toEqual([0, true, true]);
        await toucher(page);
        await images(page, 26);
        await fermer(page);
        await ouvrir(page, cas[1]);
        expect((await vu(page)).bloc, `${quoi} : rouverte, repliée`).toBe(0);
        await fermer(page);
      }
  });

test('interrompue, la ligne repart de ce qu’on voit ; un doigt qui arrête l’élan ne la touche pas ; seule, rien ne se déroule (C-353)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await vraieApp(page, { ...stockageCercles(), promi_prenom: 'Tom' }, 123456);
  for (const cas of CAS) {
    await peupler(page, cas, 5);
    await ouvrir(page, cas[1]);
    await toucher(page);
    let p = await vu(page);
    for (const k of [9, 5, 12, 26]) {
      await images(page, k);
      p = await vu(page);
      await toucher(page);
      if (sonde('noms-saute'))
        await page.evaluate(() => {
          document.getElementById('dptTitre')!.style.translate = '0 40px';
        });
      const v = await vu(page);
      expect(Math.abs(v.bloc - p.bloc), `${cas[0]} : la hauteur, sans saut`).toBeLessThan(1);
      expect(Math.abs(v.titre - p.titre), `${cas[0]} : le titre, sans saut`).toBeLessThan(1);
      expect(Math.abs(v.etat - p.etat), `${cas[0]} : l’état, sans saut`).toBeLessThan(1);
    }
    await fermer(page);
  }
  // seul : la ligne n'est pas un bouton
  await page.evaluate(`${P_}.magasin.membresCercle('n2', ['Moi'])`);
  await ouvrir(page, "ouvrirCercle('n2')");
  await toucher(page);
  await images(page, 26);
  expect((await vu(page)).bloc, 'seul').toBe(0);
  expect(await page.locator('#dptQui').getAttribute('role')).toBe(null);
});

test('déroulée : « Un mot… » d’un Cercle reste visible, le prénom sous un disque mène à la personne, le + garde sa place, la jonction tient — élan compris (C-353, C-351)', async ({
  page,
}) => {
  test.setTimeout(240000);
  await page.setViewportSize({ width: 390, height: 844 });
  await vraieApp(page, { ...stockageCercles(), promi_prenom: 'Tom' }, 123456);
  for (const cas of CAS)
    for (const n of [1, 7, 12]) {
      const quoi = `${cas[0]}, ${String(n)}`;
      await peupler(page, cas, n);
      await ouvrir(page, cas[1]);
      const plus = (): Promise<number[] | null> =>
        page.evaluate(() => {
          const e = document.querySelector<HTMLElement>('#detailPoster .fi-plus-membres');
          if (!e || e.hidden) return null;
          const r = e.getBoundingClientRect();
          return [r.left, r.top];
        });
      const p0 = await plus();
      await toucher(page);
      await images(page, 30);
      expect(await plus(), `${quoi} : le + à sa place`).toEqual(p0);
      if (!cas[2]) {
        const r = await page.evaluate(() => {
          const l = document.getElementById('cm5Ligne')!;
          const b = l.getBoundingClientRect();
          const q = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
          return { bas: b.bottom, a: !!q && l.contains(q) };
        });
        expect(r, `${quoi} : « Un mot… » visible, déroulée`).toEqual({ bas: r.bas, a: true });
        expect(r.bas).toBeLessThanOrEqual(760);
      }
      // la jonction : un élan (décroissance d'iOS) ; à chaque image, passée l'accroche, le trait plat est collé à 112
      const J = (await page.evaluate(`(async () => {
        const D = document.getElementById('dpDefile'); const out = [];
        let v = 1500 / 60, s = 0;
        const max = D.scrollHeight - D.clientHeight;
        const H = ${P_}.horloge;
        while (Math.abs(v) > 0.5 && s < max) { s = Math.min(max, s + v); v *= Math.pow(0.998, 16.7); D.scrollTop = s;
          const e = document.getElementById('v195Plat') ?? document.querySelector('#detailPoster [data-jonction-plat], #detailPoster .fi-plat');
          out.push([D.scrollTop, e ? e.getBoundingClientRect().top : null]); await new Promise((r) => { H.images(1); r(); }); }
        return { out, max, etat: JSON.stringify(${P_}.fiche().jonction ? ${P_}.fiche().jonction() : null) }; })()`)) as {
        out: Array<[number, number | null]>;
        max: number;
      };
      expect(J.max, `${quoi} : la fiche défile`).toBeGreaterThanOrEqual(0);
      const plats = J.out.map((x) => x[1]).filter((x): x is number => x != null);
      if (plats.length)
        expect(Math.max(...plats) - Math.min(...plats), `${quoi} : le trait plat collé`).toBeLessThanOrEqual(0.5);
      await page.evaluate(() => {
        document.getElementById('dpDefile')!.scrollTop = 0;
      });
      await images(page, 3);
      await fermer(page);
    }
  // le prénom sous un disque mène à la personne (C-128)
  await peupler(page, CAS[2]!, 2);
  await ouvrir(page, CAS[2]![1]);
  await toucher(page);
  await images(page, 30);
  const b = (await page.locator('#fiMembres .nom-lien[data-nom="Rachel"]').boundingBox())!;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await images(page, 30);
  expect(await page.evaluate(`${P_}.personne().ouvert()`)).toBe(true);
});
