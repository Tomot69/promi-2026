/**
 * C-350 — LA PREMIÈRE OUVERTURE DE L'AURA N'ATTEND PLUS (relevé de Tom, 30 nov. 2026 : 586, 711, 899 ms) — la Pelote se prépare au repos : ce qui ne dépend
 * pas de l'état (le semis, l'état nu des poils : un ouvrier ; l'atlas) est gardé d'un lancement à l'autre dans l'appareil ; le reste (les dalles des îles,
 * le ton, la première image) se prépare par tranches. Au toucher, l'Aura part DANS LA TÂCHE DU TOUCHER. R1 : jamais pendant une animation, ni sous un doigt,
 * ni pendant une plantation. Un état changé entre-temps : la Pelote est à jour. Un ouvrier absent : le même résultat (C-206).
 */
import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { sonde, stockageFiches, P_ } from './aides.ts';

const LS = (): Record<string, string> => ({ ...stockageFiches(true), promi_prenom: 'Tom' });
const AURA = `${P_}.aura()`;
type Avance = { prete: boolean; garde: boolean | null; ouvrier: string };
const avance = (pg: Page): Promise<Avance> => pg.evaluate(`${AURA}.pelote().avance()`);

/** un lancement ; l'état n'est importé qu'au premier (au suivant, l'app relit le sien) */
async function lancer(ctx: BrowserContext, o: { importe?: boolean; pelote?: boolean } = {}): Promise<Page> {
  const pg = await ctx.newPage();
  await pg.goto(`http://127.0.0.1:5180/?banc=1${o.pelote === false ? '' : '&pelote=1'}`);
  await pg.waitForFunction(() => !!(window as unknown as { __promi?: unknown }).__promi);
  await pg.evaluate(
    async ([ls, importe]) => {
      const p = (
        window as unknown as { __promi: { magasin: { importer(x: unknown): void }; demarrer(): Promise<void> } }
      ).__promi;
      if (importe) p.magasin.importer({ ls });
      await p.demarrer();
    },
    [LS(), o.importe ?? true] as const,
  );
  return pg;
}
const prete = (pg: Page): Promise<unknown> =>
  pg.waitForFunction(`${AURA}.pelote().avance().prete`, undefined, { timeout: 120000, polling: 100 });
/** le doigt sur l'Aura : est-elle ouverte, la Pelote peinte, dans la tâche même du toucher ? */
const toucher = (pg: Page): Promise<{ ouverte: boolean; pret: boolean; ms: number }> =>
  pg.evaluate(`(() => {
    const b = document.getElementById('souffleBtn'); const r = b.getBoundingClientRect(); const t = performance.now();
    for (const q of ['pointerdown', 'pointerup'])
      b.dispatchEvent(new PointerEvent(q, { bubbles: true, pointerId: 3, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
    return { ouverte: ${AURA}.ouvert(), pret: ${AURA}.pelote().etat().pret, ms: performance.now() - t };
  })()`);
const cleSourde = (ctx: BrowserContext): Promise<unknown> =>
  ctx.addInitScript(() => {
    // la sonde « aura-avance-perimee » : la clé ne voit plus les paroles tenues
    const f = JSON.stringify.bind(JSON);
    if ((window as unknown as { __perimee?: 1 }).__perimee)
      JSON.stringify = ((v: unknown, ...a: []) =>
        Array.isArray(v) && v.length === 8 && v[7] === devicePixelRatio
          ? f([0, ...(v as unknown[]).slice(1)])
          : f(v, ...a)) as typeof JSON.stringify;
  });

test('l’Aura part dans la tâche du toucher dès la première ouverture : cache absent, présent, puis périmé (C-350)', async ({
  browser,
}) => {
  test.setTimeout(400000);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  if (sonde('aura-avance-perimee'))
    await ctx.addInitScript(() => {
      (window as unknown as { __perimee: 1 }).__perimee = 1;
    });
  await cleSourde(ctx);
  const pelote = !sonde('aura-avance-absente');
  const juger = async (pg: Page, quoi: string): Promise<void> => {
    const t = await toucher(pg);
    expect(t.ouverte, `${quoi} : l’Aura part dans la tâche du toucher (${t.ms.toFixed(0)} ms)`).toBe(true);
    expect(t.pret, `${quoi} : la Pelote pleine`).toBe(true);
    const e = (await pg.evaluate(`${AURA}.pelote().etat()`)) as { erreur: string | null; gl: boolean };
    expect(e.erreur).toBe(null);
  };
  // ABSENT : le premier lancement — calculé par l'ouvrier, gardé
  let pg = await lancer(ctx, { pelote });
  if (pelote) await prete(pg);
  else await pg.waitForTimeout(4000);
  if (pelote) expect(await avance(pg), 'cache absent').toEqual({ prete: true, garde: false, ouvrier: 'prêt' });
  await juger(pg, 'cache absent');
  await pg.waitForTimeout(800);
  // l'empreinte : l'état des poils venu de l'ouvrier est celui du moteur dans la page, octet pour octet
  const a = await pg.evaluate(`${AURA}.pelote().empreinteEtat(false)`);
  expect(a, 'l’état des poils, octet pour octet').toBe(await pg.evaluate(`${AURA}.pelote().empreinteEtat(true)`));
  // fermée : la prochaine se prépare aussi
  await pg.evaluate(`${AURA}.fermer()`);
  await prete(pg);
  await juger(pg, 'la seconde ouverture');
  await pg.close();
  // PRÉSENT : un lancement suivant
  pg = await lancer(ctx, { importe: false });
  await prete(pg);
  expect(await avance(pg), 'cache présent').toEqual({ prete: true, garde: true, ouvrier: 'prêt' });
  // PÉRIMÉ : une parole tenue entre-temps — ce qui était prêt ne vaut plus, la Pelote montre la neuve
  const n0 = ((await pg.evaluate(`${AURA}.pelote().iles()`)) as { n: number }).n;
  await pg.evaluate(
    `(() => { const M = ${P_}.magasin; const p = M.etat().paroles.find((q) => q.status === 'encours' && !q.draft && !q.chiche); M.tenir(p.id, [{x:0,y:0},{x:1,y:1}], Date.now()); })()`,
  );
  expect((await avance(pg)).prete, 'périmée : elle ne vaut plus').toBe(false);
  await pg.evaluate(`${P_}.nav.ouvrir('aura')`);
  await pg.waitForFunction(`${AURA}.ouvert()`, undefined, { timeout: 90000 });
  expect(((await pg.evaluate(`${AURA}.pelote().iles()`)) as { n: number }).n, 'la Pelote est à jour').toBe(n0 + 1);
  await pg.close();
  // et au lancement d'après, la parole tenue est là, dès le toucher
  pg = await lancer(ctx, { importe: false });
  await prete(pg);
  await juger(pg, 'après une parole tenue, au lancement suivant');
  expect(((await pg.evaluate(`${AURA}.pelote().iles()`)) as { n: number }).n).toBe(n0 + 1);
  await ctx.close();
});

test('R1 : la Pelote ne se prépare ni pendant une animation, ni sous un doigt, ni la page + ouverte ; au repos, oui (C-350)', async ({
  browser,
}) => {
  test.setTimeout(240000);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const pg = await lancer(ctx);
  // une animation court, puis un doigt bouge, puis la page + est ouverte — (la sonde : rien de tout cela, elle se prépare)
  const dort = async (ms: number): Promise<void> => {
    await pg.waitForTimeout(ms);
  };
  if (!sonde('aura-avance-anime'))
    await pg.evaluate(
      `(() => { const h = ${P_}.horloge; window.__court = true; const f = () => { if (window.__court) h.image(f); }; h.image(f); })()`,
    );
  await dort(5000);
  expect((await avance(pg)).ouvrier, 'une animation court').toBe('pas demandé');
  await pg.evaluate(() => {
    const w = window as unknown as { __court: boolean; __doigt: number };
    w.__doigt = window.setInterval(() => document.dispatchEvent(new PointerEvent('pointermove')), 200);
    w.__court = false;
  });
  await dort(3000);
  expect((await avance(pg)).ouvrier, 'un doigt est posé').toBe('pas demandé');
  await pg.evaluate(`clearInterval(window.__doigt); ${P_}.pagePlus().ouvrir('promi')`);
  await dort(4000);
  expect((await avance(pg)).ouvrier, 'la page + est ouverte').toBe('pas demandé');
  await pg.evaluate(`${P_}.pagePlus().fermer()`);
  await prete(pg);
  await ctx.close();
});

test('sans ouvrier (absent, muet), la Pelote est la même : calculée par la page, octet pour octet (C-350, C-206)', async ({
  browser,
}) => {
  test.setTimeout(300000);
  const E: string[] = [];
  for (const cas of ['normal', 'absent'] as const) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    if (cas === 'absent')
      await ctx.addInitScript(() => {
        (window as unknown as { Worker: unknown }).Worker = function () {
          throw new Error('sans ouvrier');
        };
      });
    // la sonde : l'ouvrier rend un poil d'une autre couleur
    if (cas === 'normal' && sonde('aura-ouvrier-faux'))
      await ctx.addInitScript(() => {
        const A = Object.getOwnPropertyDescriptor(Worker.prototype, 'onmessage')!;
        Object.defineProperty(Worker.prototype, 'onmessage', {
          configurable: true,
          get() {
            return A.get!.call(this) as unknown;
          },
          set(f: (e: MessageEvent) => void) {
            A.set!.call(this, (e: MessageEvent<{ nu?: { ci: Int16Array } }>) => {
              if (e.data.nu) e.data.nu.ci[0] = e.data.nu.ci[0]! + 1;
              f.call(this, e);
            });
          },
        });
      });
    const pg = await lancer(ctx);
    await prete(pg);
    expect((await avance(pg)).ouvrier).toBe(cas === 'normal' ? 'prêt' : 'absent');
    const x = (await pg.evaluate(`${AURA}.pelote().empreinteEtat(false)`)) as string;
    const y = (await pg.evaluate(`${AURA}.pelote().empreinteEtat(true)`)) as string;
    expect(x, cas).toBe(y);
    E.push(cas);
    await ctx.close();
  }
  expect(E).toEqual(['normal', 'absent']);
});
