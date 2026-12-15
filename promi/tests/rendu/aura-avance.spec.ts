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
type Avance = { prete: boolean; garde: boolean | null; ouvrier: string; etape: number; debuts: number };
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

// LA DETTE (15 déc. 2026, CI de d43b902) : rouge puis vert au rejeu — à la première tentative de la tranche 1, avec deux autres tests de durée de la même
// tranche, tous verts au rejeu ; cause non prouvée (probable : la machine de la CI lente au départ de la tranche). Le job « dette ». CHANTIERS C-378
test(
  'l’Aura part dans la tâche du toucher dès la première ouverture : cache absent, présent, puis périmé (C-350)',
  { tag: '@dette' },
  async ({ browser }) => {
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
    if (pelote) expect(await avance(pg), 'cache absent').toMatchObject({ prete: true, garde: false, ouvrier: 'prêt' });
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
    expect(await avance(pg), 'cache présent').toMatchObject({ prete: true, garde: true, ouvrier: 'prêt' });
    // PÉRIMÉ : une parole tenue entre-temps — ce qui était prêt ne vaut plus, la Pelote montre la neuve
    const n0 = ((await pg.evaluate(`${AURA}.pelote().iles()`)) as { n: number }).n;
    // C-378 : tenir et lire dans la MÊME tâche — entre deux appels, la préparation du nouvel état pouvait finir (la CI : « prête » relue, à raison)
    const perimee = await pg.evaluate(
      `(() => { const M = ${P_}.magasin; const p = M.etat().paroles.find((q) => q.status === 'encours' && !q.draft && !q.chiche); M.tenir(p.id, [{x:0,y:0},{x:1,y:1}], Date.now()); return ${AURA}.pelote().avance().prete; })()`,
    );
    expect(perimee, 'périmée : elle ne vaut plus').toBe(false);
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
  },
);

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
    // le doigt est là AVANT la fin de l'animation, il bouge (le second, posé sans bouger, est jugé ensuite)
    const bouge = (): boolean => document.dispatchEvent(new PointerEvent('pointermove'));
    bouge();
    w.__doigt = window.setInterval(bouge, 200);
    w.__court = false;
  });
  await dort(3000);
  expect((await avance(pg)).ouvrier, 'un doigt est posé').toBe('pas demandé');
  await pg.evaluate(
    `document.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 9 })); clearInterval(window.__doigt);`,
  );
  await dort(3000);
  expect((await avance(pg)).ouvrier, 'un doigt est posé, sans bouger').toBe('pas demandé');
  await pg.evaluate(
    `document.dispatchEvent(new PointerEvent('pointerup', { pointerId: 9 })); ${P_}.pagePlus().ouvrir('promi')`,
  );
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
  for (const cas of ['normal', 'absent', 'muet'] as const) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    if (cas === 'absent')
      await ctx.addInitScript(() => {
        (window as unknown as { Worker: unknown }).Worker = function () {
          throw new Error('sans ouvrier');
        };
      });
    // muet : il ne reçoit rien, il ne répond jamais (la page attend 6 s, puis calcule)
    if (cas === 'muet')
      await ctx.addInitScript(() => {
        Worker.prototype.postMessage = function () {
          /* muet */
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
  expect(E).toEqual(['normal', 'absent', 'muet']);
});

test('touchée pendant qu’elle se prépare, la Pelote REPREND là où elle en est : rien ne recommence, l’état est le même (C-350)', async ({
  browser,
}) => {
  test.setTimeout(240000);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  // la sonde « aura-avance-recommence » : la clé change à chaque lecture — ce qui se préparait ne vaut plus, tout recommence
  if (sonde('aura-avance-recommence'))
    await ctx.addInitScript(() => {
      const f = JSON.stringify.bind(JSON);
      let n = 0;
      JSON.stringify = ((v: unknown, ...a: []) =>
        Array.isArray(v) && v.length === 8 && v[7] === devicePixelRatio
          ? f([n++, v])
          : f(v, ...a)) as typeof JSON.stringify;
    });
  // un premier lancement garde le semis et l'atlas ; on juge le suivant
  let pg = await lancer(ctx);
  if (!sonde('aura-avance-recommence')) await prete(pg);
  else await pg.waitForTimeout(6000);
  await pg.close();
  pg = await lancer(ctx, { importe: false });
  await pg.waitForFunction(`${AURA}.pelote().avance().etape > 4`, undefined, { timeout: 60000, polling: 5 });
  const t = await toucher(pg);
  const milieu = await avance(pg);
  expect(milieu.debuts, 'touchée au milieu de la préparation').toBe(1);
  expect(t.ouverte, 'au milieu : elle n’est pas encore prête').toBe(false);
  await pg.waitForFunction(`${AURA}.ouvert()`, undefined, { timeout: 60000 });
  expect((await avance(pg)).debuts, 'une seule préparation, reprise').toBe(1);
  expect((await pg.evaluate(`${AURA}.pelote().etat()`)) as { erreur: string | null; pret: boolean }).toMatchObject({
    erreur: null,
    pret: true,
  });
  await pg.waitForTimeout(800);
  expect(await pg.evaluate(`${AURA}.pelote().empreinteEtat(false)`)).toBe(
    await pg.evaluate(`${AURA}.pelote().empreinteEtat(true)`),
  );
  await ctx.close();
});

test('la préparation n’écrit rien dans l’état, et s’arrête dès que la Toile bouge — frémissement, plantation (C-350, R1)', async ({
  browser,
}) => {
  test.setTimeout(240000);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const pg = await lancer(ctx);
  const tout = (): Promise<string> =>
    pg.evaluate(
      `JSON.stringify([${P_}.magasin.etat(), Object.entries(localStorage).filter(([k]) => !/^promi_(rendu|releve)$/.test(k)).sort()])`,
    );
  // l'état, avant que la préparation ne commence (le doigt la tient)
  await pg.evaluate(() => document.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 9 })));
  await pg.waitForTimeout(2600);
  const avant = await tout();
  await pg.evaluate(() => document.dispatchEvent(new PointerEvent('pointerup', { pointerId: 9 })));
  // (la sonde : elle écrit)
  if (sonde('aura-avance-ecrit'))
    await pg.evaluate(() => {
      localStorage.setItem('promi_pelote_vue', 'x');
    });
  await prete(pg);
  expect(await tout(), 'préparée : l’état et le stockage sont ceux d’avant').toBe(avant);
  // le frémissement, puis une plantation, pendant qu'elle se prépare : aucune étape tant que la Toile bouge
  for (const quoi of ['frémissement', 'plantation'] as const) {
    await pg.evaluate(`${P_}.aura().pelote().invalider()`);
    const r = (await pg.evaluate(`(async () => {
      const H = ${P_}.horloge, A = () => ${AURA}.pelote().avance();
      ${AURA}.pelote().avancer();
      while (A().etape < 4 && !A().prete) await new Promise((r) => setTimeout(r, 4));
      const prise = !A().prete;
      ${quoi === 'frémissement' ? 'window.Toile_liven();' : `${P_}.magasin.planter({ titre: 'lire', who: 'moi', chiche: false, sens: 'soi', avec: '', note: '', monde: { m: 'encre', p: 'signal', h: 0 }, due: null, dueISO: null, cercle: null, fichiers: [] }, Date.now()); window.Toile.sync(${P_}.magasin.etat().paroles.map((p) => p.id));`}
      ${sonde('aura-avance-continue') ? 'H.libre = () => true; document.getAnimations = () => [];' : ''}
      let bouge = 0, fautes = 0;
      for (const t0 = performance.now(); performance.now() - t0 < 1500; ) {
        const libre = window.Toile_state ? !window.Toile_state().running : H.libre();
        const e0 = A().etape + 1000 * A().debuts;
        await new Promise((r) => requestAnimationFrame(r));
        const e1 = A().etape + 1000 * A().debuts;
        if (!libre && !(window.Toile_state ? !window.Toile_state().running : H.libre())) { bouge++; if (e1 !== e0) fautes++; }
      }
      return { prise, bouge, fautes };
    })()`)) as { prise: boolean; bouge: number; fautes: number };
    expect(r.prise, `${quoi} : pris en cours de préparation`).toBe(true);
    // C-378 : deux images en mouvement au moins (sous la CI une image dure jusqu'à 0,3 s : le mouvement n'y fait que cinq images, « plus de cinq »
    // jugeait la machine) ; c'est « aucune étape pendant ces images » qui juge la préparation
    expect(r.bouge, `${quoi} : la Toile a bougé`).toBeGreaterThan(1);
    expect(r.fautes, `${quoi} : aucune étape pendant que la Toile bouge`).toBe(0);
    await prete(pg);
  }
  await ctx.close();
});

test('C-350 (lot 6e) — le premier mouvement de l’app (le frémissement de la Toile) attend que la Pelote soit préparée : rien de ce qui ne se découpe pas ne tombe pendant une animation', async ({
  browser,
}) => {
  test.setTimeout(240000);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await cleSourde(ctx);
  if (sonde('premier-mouvement-tot'))
    await ctx.addInitScript(() => {
      (window as unknown as { __sonde: string }).__sonde = 'premier-mouvement-tot';
    });
  const pg = await ctx.newPage();
  await pg.goto('http://127.0.0.1:5180/?banc=1&pelote=1');
  await pg.waitForFunction(() => !!(window as unknown as { __promi?: unknown }).__promi);
  const r = (await pg.evaluate(async (ls) => {
    const p = (
      window as unknown as {
        __promi: {
          magasin: { importer(x: unknown): void };
          demarrer(): Promise<void>;
          facade: { fremir(): void };
          aura(): { pelote(): { avance(): { prete: boolean } } };
        };
      }
    ).__promi;
    p.magasin.importer({ ls });
    const t0 = performance.now();
    let au: { t: number; prete: boolean } | null = null;
    const f = p.facade.fremir.bind(p.facade);
    p.facade.fremir = () => {
      au ??= { t: performance.now() - t0, prete: vraie() };
      f();
    };
    let vraie = (): boolean => false;
    await p.demarrer();
    const pel = p.aura().pelote();
    const avance = pel.avance.bind(pel);
    vraie = () => avance().prete;
    // la sonde : la Pelote se dit prête avant de l'être — la Toile frémit à 1,5 s, la préparation encore en cours
    if ((window as unknown as { __sonde?: string }).__sonde === 'premier-mouvement-tot')
      pel.avance = () => ({ ...avance(), prete: true });
    for (let k = 0; k < 120 && !au; k++) await new Promise((ok) => setTimeout(ok, 50));
    return au;
  }, LS())) as { t: number; prete: boolean } | null;
  expect(r, 'la Toile a frémi (4 s au plus)').not.toBe(null);
  expect(r!.t, `le premier mouvement à ${String(Math.round(r!.t))} ms`).toBeLessThan(4600);
  // la règle : la Toile attend la Pelote, 4 s au plus (une machine trop lente : elle frémit à 4 s, la préparation en cours — c'est voulu)
  expect(
    r!.prete || r!.t >= 4000,
    `la Pelote préparée avant le premier mouvement (${String(Math.round(r!.t))} ms)`,
  ).toBe(true);
  await ctx.close();
});

/**
 * C-350 SUITE — LE PREMIER MOUVEMENT, L'AURA OUVERTE TÔT (relevé de l'iPhone, 2 déc. 2026 : « Lancement : premier mouvement » à 4 076 ms). La Toile
 * frémit 1,5 s après le chargement, mais attend la préparation de la Pelote (4 s au plus) ; ouverte pendant cette préparation, l'Aura la consomme, et
 * l'attente ne la voyait pas : elle attendait le plafond. L'attente ne vaut que pour la préparation du lancement, l'Aura fermée.
 */
test('C-350 suite : l’Aura ouverte pendant la préparation, la Toile frémit à son heure (1,5 s), pas au plafond de 4 s', async ({
  browser,
}) => {
  test.setTimeout(180000);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    const pg = await lancer(ctx);
    const t0 = (await pg.evaluate(() => {
      const w = window as unknown as { Toile_liven?: () => void; __liven?: number };
      const f = w.Toile_liven;
      w.Toile_liven = () => {
        w.__liven ??= performance.now();
        f?.();
      };
      // C-378 : les images, pour juger le retard en images (sous la CI une image dure jusqu'à 0,7 s : 200 ms ne s'y jugent pas)
      const I: number[] = ((window as unknown as { __img: number[] }).__img = []);
      const pas = (t: number): void => {
        I.push(t);
        if (I.length < 2000) requestAnimationFrame(pas);
      };
      requestAnimationFrame(pas);
      return performance.now();
    })) as number;
    // la sonde : l'attente ne voit pas l'Aura ouverte (le défaut du 2 déc.)
    if (sonde('premier-mouvement-tard')) await pg.evaluate(`${AURA}.ouvert = () => false`);
    // l'instant où l'Aura s'ouvre (elle ne glisse qu'une fois sa Pelote prête, R1)
    await pg.evaluate(
      `(() => { const t = setInterval(() => { if (${AURA}.ouvert()) { window.__ouverte = performance.now(); clearInterval(t); } }, 5); })()`,
    );
    // l'Aura touchée tout de suite, pendant la préparation
    await toucher(pg);
    await pg.waitForFunction(
      () => {
        const w = window as unknown as { __liven?: number; __ouverte?: number };
        return w.__liven != null && w.__ouverte != null;
      },
      undefined,
      { timeout: 20000 },
    );
    const [t, o, I] = (await pg.evaluate(() => {
      const w = window as unknown as { __liven: number; __ouverte?: number; __img: number[] };
      return [w.__liven, w.__ouverte ?? Infinity, w.__img];
    })) as [number, number, number[]];
    expect(o, 'l’Aura s’est ouverte').toBeLessThan(Infinity);
    // la Toile frémit à la plus tardive de ses deux heures — 1,5 s après le démarrage, ou l'Aura ouverte — et au plus tard au plafond de 4 s
    // (sur une machine lente, la préparation dépasse 4 s : la Toile frémit au plafond, l'Aura s'ouvre ensuite — c'est voulu)
    // à son heure : 600 ms au plus, ou quatre images au plus après elle — le défaut (le plafond) en fait des secondes et des dizaines d'images ;
    // C-378 (CI du 14 déc. : 253 ms et 4 images sous la charge de macOS) : 200 ms ou deux images mesuraient la machine, pas le défaut
    const heure = Math.min(Math.max(t0 + 1500, o), t0 + 4000);
    const apres = I.filter((x) => x > heure && x < t).length;
    expect(
      t - heure <= 600 || apres <= 4,
      `le premier mouvement : ${String(Math.round(t - heure))} ms et ${String(apres)} images après son heure`,
    ).toBe(true);
  } finally {
    await ctx.close();
  }
});
