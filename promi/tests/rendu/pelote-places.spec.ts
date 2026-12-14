/**
 * C-370 (Tom, 10 déc. 2026 : « un appui maintenu sur une dalle de la Pelote permet de la déplacer à sa guise ; la Pelote s'arrête de tourner le temps du
 * placement ; on peut déplacer aussi les autres ; on touche pour quitter et le mouvement reprend — le ressenti du menu de l'iPhone, sans son
 * gigotement ; amenée au bord, la Pelote tourne » ; puis « oui, comme proposé » : l'appui maintenu attrape l'île sans jamais la creuser).
 *   A un appui de 0,7 s sur l'île la plus en face l'attrape : le placement commence, aucun creux, la Pelote ne tourne plus ;
 *   B un glissé : l'île suit le doigt (son centre sous le doigt à la fin) ; les autres îles ne bougent pas ; la carte graphique ne reçoit que les poils
 *     touchés (aucun envoi complet de l'état) ;
 *   C amenée au-delà du bord, la boule tourne ;
 *   D un toucher hors d'une île rend la rotation ;
 *   E les places sont gardées : l'Aura refermée et rouverte, l'île est où on l'a laissée ;
 *   F un appui maintenu HORS d'une île creuse comme avant, sans placement.
 * Lu par les crochets du juge de la Pelote (`ilesEcran`, `places`, `vue`, `acces`) ; la souris joue le doigt (les pointeurs, comme au doigt).
 */
import { test, expect, type Page } from '@playwright/test';
import { vraieApp, sonde, stockageFiches, P_ } from './aides.ts';

const AURA = `${P_}.aura()`;
type Ile = { k: number; x: number; y: number; z: number; c: number[] };
const iles = (pg: Page): Promise<Ile[]> => pg.evaluate(`${AURA}.pelote().ilesEcran()`) as Promise<Ile[]>;
const lac = async (pg: Page): Promise<number> => (await pg.evaluate(`${AURA}.pelote().vue.lac`)) as number;
const placement = async (pg: Page): Promise<boolean> =>
  (await pg.evaluate(`${AURA}.pelote().acces.placement`)) as boolean;
/** la boule à l'écran : son centre et son rayon (en px), comme les gestes la lisent */
const boule = (pg: Page): Promise<{ cx: number; cy: number; R: number }> =>
  pg.evaluate(() => {
    const c = document.getElementById('auBoule')!;
    const b = c.getBoundingClientRect();
    const e = document.getElementById('device')!.getBoundingClientRect().width / 390;
    return { cx: b.left + b.width / 2, cy: b.top + b.height / 2, R: (c.offsetWidth || b.width) * e * 0.392 };
  });

test('les îles de la Pelote se déplacent au doigt : appui maintenu, glissé, bord, sortie, places gardées (C-370)', async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const pg = await ctx.newPage();
  try {
    await vraieApp(pg, { ...stockageFiches(false), promi_prenom: 'Tom', promi_theme: 'light' });
    await pg.evaluate(`${P_}.nav.ouvrir('aura')`);
    await pg.waitForFunction(`!!document.querySelector('#auraScreen.couvre')`, null, { timeout: 30000 });
    await pg.waitForTimeout(2500);
    if (sonde('places-attrape')) await pg.evaluate(`${AURA}.pelote().acces.placer = () => {}`);
    if (sonde('places-oubli')) await pg.evaluate(`${P_}.magasin.noterPelote = () => {}`);
    if (sonde('places-sortie'))
      await pg.evaluate(
        `(() => { const a = ${AURA}.pelote().acces; const f = a.placer; a.placer = (on) => { if (on) f(on); }; })()`,
      );
    const B = await boule(pg);
    const L0 = await iles(pg);
    expect(L0.length, 'des îles sur la Pelote').toBeGreaterThan(1);
    const I = L0.filter((i) => i.z > 0.6).sort((a, b) => b.z - a.z)[0]!;
    const X = B.cx + I.x * B.R;
    const Y = B.cy + I.y * B.R;
    // A · l'appui maintenu
    await pg.mouse.move(X, Y);
    await pg.mouse.down();
    await pg.waitForTimeout(750);
    // C-378 (CI du 14 déc. : rouge puis vert) : sous la charge, l'appui long est reconnu plus tard que 750 ms — on attend l'état, 2,5 s au plus
    await expect.poll(() => placement(pg), { message: 'A l’appui maintenu attrape l’île', timeout: 2500 }).toBe(true);
    expect(await pg.evaluate(`${AURA}.pelote().acces.emp`), 'A aucun creux sous l’île').toBeNull();
    const l1 = await lac(pg);
    await pg.waitForTimeout(500);
    expect(Math.abs((await lac(pg)) - l1), 'A la Pelote ne tourne plus').toBeLessThan(1e-6);
    // B · le glissé
    const env0 =
      ((await pg.evaluate('window._peloteGLEtat && window._peloteGLEtat()')) as { envois: number } | null)?.envois ?? 0;
    const autres0 = (await iles(pg)).filter((i) => i.k !== I.k).map((i) => i.c);
    const fx = B.cx - 0.35 * B.R;
    const fy = B.cy - 0.4 * B.R;
    for (let s = 1; s <= 16; s++) {
      await pg.mouse.move(X + ((fx - X) * s) / 16, Y + ((fy - Y) * s) / 16);
      await pg.waitForTimeout(25);
    }
    await pg.waitForTimeout(250);
    const J = (await iles(pg)).find((i) => i.k === I.k)!;
    expect(Math.hypot(J.x - (fx - B.cx) / B.R, J.y - (fy - B.cy) / B.R), 'B l’île sous le doigt').toBeLessThan(0.08);
    const autres1 = (await iles(pg)).filter((i) => i.k !== I.k).map((i) => i.c);
    expect(autres1, 'B les autres îles ne bougent pas').toEqual(autres0);
    const env1 =
      ((await pg.evaluate('window._peloteGLEtat && window._peloteGLEtat()')) as { envois: number } | null)?.envois ?? 0;
    expect(env1, 'B la carte graphique ne reçoit que les poils touchés').toBe(env0);
    // C · au-delà du bord, la boule tourne (le doigt hors de la boule, 0,4 s)
    const l2 = await lac(pg);
    await pg.mouse.move(B.cx + 1.25 * B.R, B.cy, { steps: 8 });
    await pg.waitForTimeout(400);
    expect(Math.abs((await lac(pg)) - l2), 'C au bord, la boule tourne').toBeGreaterThan(0.05);
    await pg.mouse.move(fx, fy, { steps: 8 });
    await pg.waitForTimeout(250);
    await pg.mouse.up();
    const pose = (await iles(pg)).find((i) => i.k === I.k)!.c;
    expect(await placement(pg), 'le placement continue, l’île posée').toBe(true);
    // D · un toucher hors d'une île
    const libre = (await iles(pg)).filter((i) => i.z > 0);
    let tx = 0;
    let ty = 0.55;
    for (const [x, y] of [
      [0, 0.55],
      [0.55, 0],
      [-0.55, 0],
      [0, -0.55],
      [0.4, 0.4],
      [-0.4, 0.4],
    ] as const)
      if (libre.every((i) => Math.hypot(i.x - x, i.y - y) > 0.42)) {
        tx = x;
        ty = y;
        break;
      }
    await pg.mouse.click(B.cx + tx * B.R, B.cy + ty * B.R);
    await pg.waitForTimeout(300);
    expect(await placement(pg), 'D un toucher hors d’une île rend la rotation').toBe(false);
    const l3 = await lac(pg);
    await pg.waitForTimeout(1500);
    expect(Math.abs((await lac(pg)) - l3), 'D la Pelote tourne de nouveau').toBeGreaterThan(1e-3);
    // E · les places gardées
    const gardees = JSON.parse(
      ((await pg.evaluate(`${P_}.magasin.etat().autres['promi_pelote_places'] ?? 'null'`)) as string) || 'null',
    ) as Record<string, number[]> | null;
    expect(Object.keys(gardees ?? {}).length, 'E une place par île, gardée dans l’état').toBe(L0.length);
    await pg.evaluate(`${AURA}.fermer()`);
    await pg.waitForTimeout(800);
    await pg.evaluate(`${P_}.nav.ouvrir('aura')`);
    await pg.waitForFunction(`!!document.querySelector('#auraScreen.couvre')`, null, { timeout: 30000 });
    await pg.waitForTimeout(2500);
    const R = (await iles(pg)).find((i) => i.k === I.k)!.c;
    for (let a = 0; a < 3; a++)
      expect(Math.abs(R[a]! - pose[a]!), 'E rouverte, l’île est où on l’a laissée').toBeLessThan(1e-6);
    // F · un appui maintenu hors d'une île creuse, sans placement
    const B2 = await boule(pg);
    const L2 = (await iles(pg)).filter((i) => i.z > 0);
    // C-378 (14 déc.) : le point le PLUS LOIN de toutes les îles parmi les candidats — la Pelote tourne entre la lecture et l'appui : sous charge, le
    // premier point « à plus de 0,42 » laissait parfois une île passer dessous
    let hx = 0;
    let hy = 0.55;
    let loin = -1;
    for (const [x, y] of [
      [0, 0.55],
      [0.55, 0],
      [-0.55, 0],
      [0, -0.55],
      [0.4, 0.4],
      [-0.4, 0.4],
      [0.4, -0.4],
      [-0.4, -0.4],
    ] as const) {
      const d = Math.min(...L2.map((i) => Math.hypot(i.x - x, i.y - y)));
      if (d > loin) {
        loin = d;
        hx = x;
        hy = y;
      }
    }
    await pg.mouse.move(B2.cx + hx * B2.R, B2.cy + hy * B2.R);
    await pg.mouse.down();
    await pg.waitForTimeout(750);
    expect(await placement(pg), 'F hors d’une île, pas de placement').toBe(false);
    expect(await pg.evaluate(`!!${AURA}.pelote().acces.emp`), 'F hors d’une île, le doigt creuse').toBe(true);
    await pg.mouse.up();
  } finally {
    await ctx.close();
  }
});
