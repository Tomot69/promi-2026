/**
 * C-351 — ÉCRIRE UN MOT DANS UN CERCLE, MÊME VIDE (Tom, 1er déc. 2026 : « je vois pas de quoi mettre un commentaire dans un cercle, c'est primordial […] ça
 * remonte le trait pour liberer de l'espace et permettre la mise en page bien »). La cause : un Cercle sans parole n'avait pas la ligne (le prototype, v146,
 * Q511) — et tous les juges écrivaient dans un Cercle qui en porte. « Un mot… » est entièrement visible à l'ouverture, sans défiler, au-dessus de la barre,
 * sous la ligne d'état ; il prend le focus dans le geste ; trente mots de suite ; gardés après rechargement. Même règle pour un Promi et un Chiche.
 */
import { test, expect, type Page } from '@playwright/test';
import { vraieApp, images, sonde, stockageCercles, CAS_FICHES, P_ } from './aides.ts';

export const ECARTS_ADMIS = [
  'C-351 « Un mot… » sur tout Cercle, même vide ; le trait remonte du strict nécessaire (le prototype : pas de ligne sur un Cercle vide, trait à 374) ; un Promi ou un Chiche au texte si long que la ligne passerait sous la barre : de même',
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
const LONG =
  'appeler toute la famille pour organiser la grande fête des trente ans de mariage au bord de la mer avec les cousins de Bretagne, les voisins, et tous les amis de toujours que nous n’avons pas revus depuis longtemps et encore un peu plus';

interface Vu {
  haut: number;
  bas: number;
  barre: number;
  sousEtat: number;
  entier: boolean;
  defile: number;
  base: number;
}
const vu = (pg: Page): Promise<Vu> =>
  pg.evaluate(() => {
    const F = document.getElementById('detailPoster')!;
    const D = F.getBoundingClientRect();
    const l = document.getElementById('cm5Ligne')!;
    const r = l.getBoundingClientRect();
    const k = r.width / 342;
    const e = document.querySelector('#detailPoster .fi-etat')!.getBoundingClientRect();
    // sous le doigt : ses quatre coins et son milieu sont à elle (rien ne la couvre, elle n'est pas hors de l'écran)
    const entier = (
      [
        [4, 4],
        [r.width - 4, 4],
        [4, r.height - 4],
        [r.width - 4, r.height - 4],
        [r.width / 2, r.height / 2],
      ] as const
    ).every(([x, y]) => {
      const q = document.elementFromPoint(r.left + x, r.top + y);
      return !!q && l.contains(q);
    });
    return {
      haut: (r.top - D.top) / k,
      bas: (r.bottom - D.top) / k,
      barre: (document.getElementById('dpDetails')!.getBoundingClientRect().top - D.top) / k,
      sousEtat: (r.top - e.bottom) / k,
      entier,
      defile: document.querySelector('#detailPoster .fi-defile')?.scrollTop ?? 0,
      base: +(document.querySelector('#detailPoster .fi-trait')!.getAttribute('data-trait') ?? '0').split(',')[0]!,
    };
  });
function juger(v: Vu, quoi: string): void {
  expect(v.entier, `${quoi} : « Un mot… » entièrement visible (${JSON.stringify(v)})`).toBe(true);
  expect(v.bas, `${quoi} : au-dessus de la barre`).toBeLessThanOrEqual(v.barre);
  expect(v.sousEtat, `${quoi} : sous la ligne d’état, son air`).toBeGreaterThanOrEqual(8);
  expect(v.defile, `${quoi} : sans défiler`).toBe(0);
}
/** la fiche montée (sa transition, en temps réel, n'est pas jugée ici : retirée) */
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
const sondeHors = async (pg: Page): Promise<void> => {
  // la sonde : le champ hors de l'écran
  if (sonde('mot-hors-ecran')) await pg.addStyleTag({ content: '#detailPoster #cmCale{translate:0 180px}' });
};

for (const theme of ['clair', 'sombre'] as const)
  for (const [w, h] of [
    // (la vraie app n'a pas de mise à l'échelle : à 320 × 568 tout l'écran est coupé, pas ce champ seul — C-352, décision à Tom)
    [390, 844],
    [430, 932],
  ] as const)
    test(`« Un mot… » visible à l’ouverture d’un Cercle — ${theme}, ${String(w)} × ${String(h)} : vide ou non, 1 à 12 membres, nom court ou long (C-351)`, async ({
      page,
    }) => {
      test.setTimeout(300000);
      await page.setViewportSize({ width: w, height: h });
      await vraieApp(
        page,
        { ...stockageCercles(), promi_prenom: 'Tom', promi_theme: theme === 'clair' ? 'light' : 'dark' },
        123456,
      );
      await sondeHors(page);
      for (const nom of ['Atelier', 'Les copains du marathon de Paris et de Marseille'])
        for (const n of [0, 1, 5, 12])
          for (const k of ['n1', 'n2'] as const) {
            await page.evaluate(
              `${P_}.magasin.membresCercle('${k}', ${JSON.stringify(['Moi', ...NOMS.slice(0, n)])}); ${P_}.magasin.renommerCercle('${k}', ${JSON.stringify(nom)})`,
            );
            await ouvrir(page, `ouvrirCercle('${k}')`);
            juger(await vu(page), `${k === 'n2' ? 'vide' : 'cinq paroles'}, « ${nom} », ${String(n)} membres`);
            await fermer(page);
          }
      // une, puis deux, puis trois paroles
      for (let i = 1; i <= 3; i++) {
        await page.evaluate(
          `${P_}.magasin.planter({ titre: 'lire ${String(i)}', who: 'moi', chiche: false, sens: 'soi', avec: '', note: '', monde: { m: 'encre', p: 'signal', h: 0 }, due: null, dueISO: null, cercle: 'n2', fichiers: [] }, Date.now())`,
        );
        await ouvrir(page, `ouvrirCercle('n2')`);
        juger(await vu(page), `${String(i)} parole(s)`);
        await fermer(page);
      }
      // Promi et Chiche, titre court et titre de 220 caractères
      for (const [id, nom] of CAS_FICHES)
        for (const long of [false, true]) {
          if (long) await page.evaluate(`${P_}.magasin.renommer(${String(id)}, ${JSON.stringify(LONG)}, Date.now())`);
          await ouvrir(page, `ouvrir(${String(id)})`);
          juger(await vu(page), `${nom}${long ? ', titre long' : ''}`);
          await fermer(page);
        }
    });

test('trente mots de suite dans un Cercle vide, au doigt ; le champ prend la main dans le geste ; gardés après rechargement (C-351)', async ({
  page,
}) => {
  test.setTimeout(240000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('http://127.0.0.1:5180/?banc=1');
  await page.waitForFunction(() => !!(window as unknown as { __promi?: unknown }).__promi);
  await page.evaluate(
    async (ls) => {
      const p = (
        window as unknown as { __promi: { magasin: { importer(x: unknown): void }; demarrer(): Promise<void> } }
      ).__promi;
      p.magasin.importer({ ls });
      await p.demarrer();
    },
    { ...stockageCercles(), promi_prenom: 'Tom' },
  );
  await page.evaluate(`${P_}.fiche().ouvrirCercle('n2')`);
  await page.waitForTimeout(700);
  await sondeHors(page);
  const b = (await page.locator('#cm5Ligne').boundingBox())!;
  // le geste : dans la tâche du lever, le champ a la main
  const main = await page.evaluate(
    ([x, y]) => {
      const e = document.elementFromPoint(x!, y!)!;
      for (const t of ['pointerdown', 'pointerup'])
        e.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 4, clientX: x!, clientY: y! }));
      return document.activeElement?.className ?? '';
    },
    [b.x + b.width / 3, b.y + b.height / 2],
  );
  expect(main, 'le champ a la main dans le geste').toContain('cm5-saisie');
  for (let i = 1; i <= 30; i++) {
    await page.keyboard.type(`mot ${String(i)}`);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(120);
  }
  const lire = (): Promise<string[]> =>
    page.evaluate(`(${P_}.magasin.etat().infosCercles['n2']?.mots ?? []).map((m) => m.t)`);
  const attendu = Array.from({ length: 30 }, (_, i) => `mot ${String(i + 1)}`);
  expect((await lire()).sort()).toEqual(attendu.slice().sort());
  expect(await page.locator('#cm5Liste .cm5-un').count(), 'la liste les montre').toBe(30);
  await page.waitForTimeout(1800);
  await page.reload();
  await page.waitForFunction(() => !!(window as unknown as { __promi?: unknown }).__promi);
  await page.evaluate(`${P_}.demarrer()`);
  expect((await lire()).sort(), 'gardés après rechargement').toEqual(attendu.slice().sort());
  await page.evaluate(`${P_}.fiche().ouvrirCercle('n2')`);
  await page.waitForTimeout(700);
  juger(await vu(page), 'rouvert');
});

test('le nom d’un Cercle ouvert prend une ligne : le trait et ce qui le suit remontent en douceur, jamais d’un coup (C-351, C-271)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await vraieApp(page, { ...stockageCercles(), promi_prenom: 'Tom' }, 123456);
  await ouvrir(page, `ouvrirCercle('n2')`);
  const lire = (): Promise<[number, number, number]> =>
    page.evaluate(() => {
      const t = (s: string): number => document.querySelector(`#detailPoster ${s}`)!.getBoundingClientRect().top;
      return [
        +document.querySelector('#detailPoster .fi-trait')!.getAttribute('data-trait')!.split(',')[0]!,
        t('#dAura'),
        t('#dptTitre'),
      ];
    });
  const av = await lire();
  // la sonde : d'un coup
  if (sonde('mot-trait-sec'))
    await page.evaluate(() => {
      window.matchMedia = ((q: string) => ({
        matches: q.includes('reduce'),
        media: q,
      })) as unknown as typeof matchMedia;
    });
  await page.evaluate(`${P_}.magasin.renommerCercle('n2', 'Les copains du marathon de Paris')`);
  let p = await lire();
  expect(
    p.map((v, i) => Math.abs(v - av[i]!) < 0.6),
    'l’image du changement : rien n’a bougé',
  ).toEqual([true, true, true]);
  for (let k = 0; k < 26; k++) {
    await images(page, 1);
    const v = await lire();
    v.forEach((x, i) => {
      expect(x, `image ${String(k)} : il remonte`).toBeLessThanOrEqual(p[i]! + 0.01);
      expect(p[i]! - x, `image ${String(k)} : sans saut`).toBeLessThan(8);
    });
    p = v;
  }
  expect(av[0] - p[0], 'il a fait la place d’une ligne').toBeGreaterThan(20);
  juger(await vu(page), 'nom de deux lignes');
});
