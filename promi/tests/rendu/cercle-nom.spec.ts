/**
 * C-339 — LE NOM D'UN CERCLE SE MODIFIE EN LE TOUCHANT (C-280, C-247 : identique au prototype, lot-V203-TITRE) — sur sa fiche :
 *  · des deux côtés, horloge pilotée : le même toucher, la même frappe, Retour — au pixel ; Échap et le nom vidé : l'ancien revient ;
 *  · au doigt du navigateur, trente fois de suite : le champ garde la main, le nom écrit est le nom, gardé au rechargement (40 caractères) ;
 *  · sa dalle ne change pas de forme ni de place (Q621) : la Toile au pixel, sans texte, dans les vingt mondes.
 */
import { test, expect, type Page } from '@playwright/test';
import { deuxPilotes, images, sonde, stockageCercles, vraieApp, P_ } from './aides.ts';
import { comparer, ouvrirCercle, stockageCerclesIdentite } from './cercles.ts';

export const ECARTS_ADMIS = [
  'C-339, C-049 : le nom neuf paraît tout de suite sous le Noyau du Cercle (le prototype y garde l’ancien jusqu’à la réouverture)',
] as const;

const CURSEUR = '#detailPoster [contenteditable]{caret-color:transparent!important}';
const nomApp = (A: Page): Promise<string> => A.evaluate(`${P_}.magasin.etat().cercles['n1']`);
const nomProto = (P: Page): Promise<string> => P.evaluate("NUE['n1']");
const edite = (pg: Page): Promise<boolean> =>
  pg.evaluate(() => {
    const t = document.querySelector<HTMLElement>('#detailPoster .fi-titre') ?? document.getElementById('dptTitre')!;
    return t.isContentEditable && document.activeElement === t;
  });
async function toucherNom(pg: Page): Promise<void> {
  const r = (await pg.evaluate(() => {
    const t = document.querySelector('#detailPoster .fi-titre') ?? document.getElementById('dptTitre')!;
    const b = t.getBoundingClientRect();
    return [b.left + 40, b.top + b.height / 2];
  })) as [number, number];
  await pg.mouse.click(r[0], r[1]);
}
/** le nom sélectionné en entier : ce qu'on tape le remplace */
const tout = (pg: Page): Promise<void> =>
  pg.evaluate(() => {
    const r = document.createRange();
    r.selectNodeContents(document.activeElement!);
    getSelection()!.removeAllRanges();
    getSelection()!.addRange(r);
  });

test('le nom d’un Cercle se modifie comme le prototype : le toucher, la frappe, Retour, au pixel ; Échap et vidé rendent l’ancien (C-339, C-280)', async ({
  browser,
}) => {
  test.setTimeout(420000);
  const { P, A, erreurs } = await deuxPilotes(browser, { ...stockageCerclesIdentite(), promi_prenom: 'Tom' });
  try {
    for (const pg of [P, A]) await pg.addStyleTag({ content: CURSEUR });
    // la sonde : un contour autour du nom en modification
    if (sonde('nom-cercle-encart'))
      await A.addStyleTag({ content: '#detailPoster .fi-titre.ti-edition{outline:2px solid #fff!important}' });
    await ouvrirCercle(P, A, 'n1');
    await Promise.all([toucherNom(P), toucherNom(A)]);
    await Promise.all([images(P, 4), images(A, 4)]);
    expect([await edite(P), await edite(A)], 'en modification des deux côtés').toEqual([true, true]);
    await comparer(P, A, 'nom-edition');
    for (const pg of [P, A]) {
      await tout(pg);
      await pg.keyboard.type('Les vacances à Marseille en juillet');
    }
    await Promise.all([images(P, 20), images(A, 20)]);
    await comparer(P, A, 'nom-frappe');
    for (const pg of [P, A]) await pg.keyboard.press('Enter');
    await Promise.all([images(P, 60), images(A, 60)]);
    expect(await nomApp(A)).toBe('Les vacances à Marseille en juillet');
    expect(await nomProto(P)).toBe('Les vacances à Marseille en juillet');
    expect([await edite(P), await edite(A)]).toEqual([false, false]);
    expect(
      await A.evaluate(() => document.querySelector('#dAura .kring[data-nuee] .kr-n')?.textContent),
      'le Noyau du Cercle porte son nom neuf (C-049)',
    ).toBe('Les vacances à Marseille en juillet');
    // ÉCART ADMIS : le nom sous le Noyau (le prototype y garde l'ancien jusqu'à la réouverture)
    await comparer(P, A, 'nom-renomme', [[24, 300, 342, 26]]);
    // Échap, puis le nom vidé : l'ancien
    for (const fin of ['Escape', 'vide']) {
      await Promise.all([toucherNom(P), toucherNom(A)]);
      await Promise.all([images(P, 4), images(A, 4)]);
      for (const pg of [P, A]) {
        await tout(pg);
        if (fin === 'vide') await pg.keyboard.press('Backspace');
        else await pg.keyboard.type('xyz');
        await pg.keyboard.press(fin === 'vide' ? 'Enter' : 'Escape');
      }
      await Promise.all([images(P, 120), images(A, 120)]);
      expect([await nomApp(A), await nomProto(P)], fin).toEqual([
        'Les vacances à Marseille en juillet',
        'Les vacances à Marseille en juillet',
      ]);
      expect(await A.evaluate(() => document.querySelector('#detailPoster .fi-titre')!.textContent)).toBe(
        'Les vacances à Marseille en juillet',
      );
    }
    expect(erreurs).toEqual([]);
  } finally {
    await Promise.all([P.context().close(), A.context().close()]);
  }
});

test('le nom d’un Cercle au doigt, trente fois de suite : la main reste, le nom écrit est le nom, gardé au rechargement, 40 caractères (C-339)', async ({
  browser,
}) => {
  test.setTimeout(600000);
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  });
  const pg = await ctx.newPage();
  const erreurs: string[] = [];
  pg.on('pageerror', (e) => erreurs.push(String(e)));
  await vraieApp(pg, { ...stockageCercles(), promi_prenom: 'Tom' });
  // la sonde : le magasin ne prend pas le nom
  if (sonde('nom-cercle-perdu')) await pg.evaluate(`${P_}.magasin.renommerCercle = () => {}`);
  await pg.evaluate(`${P_}.fiche().ouvrirCercle('n1')`);
  await pg.waitForTimeout(1500);
  const rates: string[] = [];
  for (let i = 1; i <= 30; i++) {
    const [x, y] = (await pg.evaluate(() => {
      const b = document.querySelector('#detailPoster .fi-titre')!.getBoundingClientRect();
      return [b.left + 30, b.top + Math.min(b.height, 40) / 2];
    })) as [number, number];
    await pg.touchscreen.tap(x, y);
    await pg.waitForTimeout(900);
    if (!(await edite(pg))) {
      rates.push(`${String(i)} : la main perdue`);
      continue;
    }
    await tout(pg);
    const nom = `Cercle numéro ${String(i)}`;
    await pg.keyboard.type(nom);
    await pg.keyboard.press('Enter');
    await pg.waitForTimeout(250);
    if ((await nomApp(pg)) !== nom) rates.push(`${String(i)} : le nom n’est pas gardé`);
  }
  expect(rates).toEqual([]);
  // 40 caractères au plus, collage compris
  const t = (await pg.evaluate(() => {
    const b = document.querySelector('#detailPoster .fi-titre')!.getBoundingClientRect();
    return [b.left + 30, b.top + 20];
  })) as [number, number];
  await pg.touchscreen.tap(t[0], t[1]);
  await pg.waitForTimeout(900);
  await tout(pg);
  await pg.keyboard.type('Un nom de Cercle beaucoup trop long pour tenir');
  // un toucher ailleurs valide
  await pg.touchscreen.tap(340, 300);
  await pg.waitForTimeout(600);
  const long = 'Un nom de Cercle beaucoup trop long pour tenir'.slice(0, 40).trim();
  expect(await nomApp(pg)).toBe(long);
  await pg.waitForTimeout(1800);
  await pg.reload();
  await pg.waitForFunction(`!!${P_}?.magasin`, undefined, { timeout: 20000 });
  await pg.evaluate(`${P_}.demarrer()`);
  await pg.waitForTimeout(1500);
  expect(await nomApp(pg), 'gardé au rechargement').toBe(long);
  await pg.evaluate(`${P_}.index().ouvrir()`);
  await pg.waitForTimeout(1500);
  expect(
    await pg.evaluate(() => [...document.querySelectorAll('#indexList .s4-ti')].map((e) => e.textContent)),
    'l’Index le montre',
  ).toContain(long);
  expect(erreurs).toEqual([]);
  await ctx.close();
});

test('renommer un Cercle ne change ni la forme ni la place de sa dalle, dans les vingt mondes (C-339, Q621)', async ({
  page,
}) => {
  test.setTimeout(900000);
  const ls: Record<string, string> = { ...stockageCercles(), promi_prenom: 'Tom' };
  const st = JSON.parse(ls['promi_state']!) as { state: { labels: boolean } };
  // sans texte : le nom écrit sur la dalle ne compte pas dans sa forme
  st.state.labels = false;
  ls['promi_state'] = JSON.stringify(st);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    (window as unknown as { _vivantOff: boolean })._vivantOff = true;
  });
  await vraieApp(page, ls, 123456);
  const toile = (): Promise<string> =>
    page.evaluate(() => (document.getElementById('toileCv') as HTMLCanvasElement).toDataURL());
  const posee = async (): Promise<string> => {
    let d0 = await toile();
    for (let k = 0; k < 30; k++) {
      await images(page, 20);
      const d = await toile();
      if (d === d0) return d;
      d0 = d;
    }
    return d0;
  };
  const mondes = (await page.evaluate(`${P_}.facade.mondes()`)) as string[];
  expect(mondes.length, 'les vingt mondes').toBe(20);
  const juges: string[] = [];
  const geo: string[] = [];
  type G = [number | null, string, string | null, number, number];
  const graines = (): Promise<G[]> =>
    page.evaluate('window.Toile_lecture().graines.map((g) => [g.pid ?? null, g.kind, g.nuee ?? null, g.x, g.y])');
  // les mêmes graines, à moins d'un point de leur place (une Toile qui se pose encore ne se répète pas mieux)
  const memes = (a: G[], b: G[]): boolean =>
    a.length === b.length &&
    a.every(
      (g, k) => g.slice(0, 3).join() === b[k]!.slice(0, 3).join() && Math.hypot(g[3] - b[k]![3], g[4] - b[k]![4]) < 1,
    );
  const changes: string[] = [];
  let i = 0;
  for (const m of mondes) {
    await page.evaluate(`${P_}.magasin.choisirMonde(${JSON.stringify(m)})`);
    // le témoin (Q621) : la Toile repeinte (ce que fait un renommage), la même durée, sans renommer — un monde où elle ne se répète pas n'est pas jugé
    await page.evaluate(`${P_}.facade.redessiner()`);
    const d0 = await posee();
    await page.evaluate(`${P_}.facade.redessiner()`);
    await images(page, 64);
    // un monde qui ne se répète pas au pixel se juge sur ses graines (places, natures) et sur ce que la dalle garde (couleur, clé) — CLAUDE.md, Q621
    const pixel = (await toile()) === d0;
    if (pixel) juges.push(m);
    else geo.push(m);
    const g0 = await graines();
    const dc0 = await page.evaluate(`JSON.stringify(${P_}.magasin.etat().dallesCercles)`);
    await page.evaluate(`${P_}.magasin.renommerCercle('n1', ${JSON.stringify(`Nom ${String(++i)}`)})`);
    // la sonde : la Toile ressemée au renommage
    if (sonde('nom-cercle-resseme')) await page.evaluate(`${P_}.facade.planterTout()`);
    await images(page, 64);
    if (pixel ? (await toile()) !== d0 : !memes(await graines(), g0)) changes.push(m);
    if ((await page.evaluate(`JSON.stringify(${P_}.magasin.etat().dallesCercles)`)) !== dc0)
      changes.push(`${m} (dalle)`);
  }
  expect(changes, 'les mondes où la Toile a changé').toEqual([]);
  expect(juges.length + geo.length, 'les vingt mondes jugés').toBe(20);
  expect(juges.length, `au pixel : ${juges.join(', ')} ; à la géométrie : ${geo.join(', ')}`).toBeGreaterThanOrEqual(
    10,
  );
});

test('C-346 — le nom long d’un Cercle sous son petit disque, comme le prototype : il part du bord gauche du disque, jamais sur « Toi » ; au pixel hors du fondu (M3)', async ({
  browser,
}) => {
  test.setTimeout(240000);
  const ls: Record<string, string> = { ...stockageCerclesIdentite(), promi_prenom: 'Tom' };
  const st = JSON.parse(ls['promi_state']!) as { NUE: Record<string, string> };
  st.NUE['n1'] = 'Les copains du marathon de Paris 26'; // 35 caractères, le relevé de Tom
  ls['promi_state'] = JSON.stringify(st);
  const { P, A } = await deuxPilotes(browser, ls);
  try {
    await ouvrirCercle(P, A, 'n1');
    // la sonde : la boîte du nom reprend la largeur de son texte (la faute d'avant C-346)
    if (sonde('c346-centre'))
      await A.addStyleTag({
        content: '#detailPoster .kr-n{max-width:none!important;box-sizing:content-box!important}',
      });
    await images(A, 10);
    const lire = `(() => { const D = document.getElementById('device').getBoundingClientRect(); const k = D.width / 390;
      const L = [...document.querySelectorAll('#detailPoster .kring')].map((r) => { const n = r.querySelector('.kr-n'); const g = document.createRange();
        g.selectNodeContents(n); const t = g.getBoundingClientRect(); return [n.textContent, Math.round((t.left - D.left) / k * 10) / 10, Math.round((t.right - D.left) / k * 10) / 10]; });
      const a = document.getElementById('dAura').getBoundingClientRect();
      return { L, aura: [(a.left - D.left) / k, (a.top - D.top) / k, a.width / k, a.height / k] }; })()`;
    const p = (await P.evaluate(lire)) as { L: [string, number, number][]; aura: number[] };
    const a = (await A.evaluate(lire)) as { L: [string, number, number][]; aura: number[] };
    expect(a.L.length, 'Toi et le Cercle').toBe(2);
    for (let i = 0; i < 2; i++) {
      expect(a.L[i]![0]).toBe(p.L[i]![0]);
      expect(
        Math.abs(a.L[i]![1] - p.L[i]![1]),
        `${a.L[i]![0]} : le début de l’encre (${String(a.L[i]![1])} contre ${String(p.L[i]![1])})`,
      ).toBeLessThan(0.5);
      expect(Math.abs(a.L[i]![2] - p.L[i]![2]), `${a.L[i]![0]} : la fin de l’encre`).toBeLessThan(0.5);
    }
    expect(a.L[1]![1], 'le nom du Cercle ne passe pas sur « Toi »').toBeGreaterThan(a.L[0]![2]);
    // au pixel, hors de la bande du fondu (M3, écart nommé : 46 pt à droite de la rangée)
    const [x, y, w, h] = a.aura as [number, number, number, number];
    await comparer(P, A, 'nom-long-c346', [[x + w - 46, y, 46, h + 6]]);
  } finally {
    await Promise.all([P.context().close(), A.context().close()]);
  }
});
