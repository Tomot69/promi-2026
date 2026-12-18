/**
 * LOT 4 — A3 (CLAUDE.md, porte de qualité : « toute mesure de mise en page à l'échelle 1 ET à l'échelle 0,79 ») pour l'Index, le Fil et la fiche
 * d'une personne. La vraie app s'adapte à l'écran (L0 §2) : à 390 de large, les cotes du prototype ; plus étroit (330 × 714, la fenêtre de Safari
 * à 0,79), les cartes et les bandeaux suivent la largeur. Le juge vérifie, à 390 et à 330 : aucun texte ne sort de l'écran, le X de l'encart est
 * atteignable au doigt, chaque titre de carte tient (ou s'arrête par « … ») sans toucher son état (C-151).
 */
import { test, expect, type Page } from '@playwright/test';
import { vraieApp, sonde, stockageFiches, P_ } from './aides.ts';

type Releve = { fautes: string[] };

async function relever(page: Page, feuille: string): Promise<Releve> {
  return (await page.evaluate((feuille) => {
    const sh = document.getElementById(feuille)!;
    // l'écran couvre l'appareil : son bord est celui de l'écran du téléphone
    const D = sh.getBoundingClientRect();
    const fautes: string[] = [];
    // C-151 : chaque titre de carte tient dans sa boîte (ou s'arrête par « … ») et le bas de ses lignes reste à 2 pt au moins au-dessus de l'état
    for (const c of sh.querySelectorAll<HTMLElement>('.s4-carte:not(.fil-b)')) {
      const ti = c.querySelector<HTMLElement>('.s4-ti')!;
      const et = c.querySelector<HTMLElement>('.s4-et');
      const kc = c.getBoundingClientRect().width / (c.offsetWidth || 1);
      const coupe = getComputedStyle(ti).webkitLineClamp !== 'none';
      if (!coupe && ti.scrollHeight > ti.clientHeight + 1) fautes.push(`titre coupé net : « ${ti.textContent ?? ''} »`);
      const r = document.createRange();
      r.selectNodeContents(ti);
      if (
        et &&
        (et.textContent ?? '').trim() &&
        r.getBoundingClientRect().bottom > et.getBoundingClientRect().top - 2 * kc + 0.5
      )
        fautes.push(`titre sur l'état : « ${ti.textContent ?? ''} »`);
    }
    // un texte visible hors de l'appareil
    const w = document.createTreeWalker(sh, NodeFilter.SHOW_TEXT);
    let t: Node | null;
    while ((t = w.nextNode())) {
      const el = t.parentElement!;
      if (!(t.nodeValue ?? '').trim() || el.closest('[hidden]') || getComputedStyle(el).visibility === 'hidden')
        continue;
      const r = document.createRange();
      r.selectNodeContents(t);
      let q = r.getBoundingClientRect();
      if (!q.width) continue;
      // un texte qui s'arrête par « … » est rogné par sa boîte : on lit la boîte qui rogne (le juge A3 de la page +)
      for (let x: Element | null = el; x && x !== sh; x = x.parentElement)
        if (getComputedStyle(x).overflowX !== 'visible') {
          const b = x.getBoundingClientRect();
          q = new DOMRect(
            Math.max(q.left, b.left),
            q.top,
            Math.min(q.right, b.right) - Math.max(q.left, b.left),
            q.height,
          );
          break;
        }
      if (q.left < D.left - 1 || q.right > D.right + 1)
        fautes.push(
          `sort de l'écran : « ${(t.nodeValue ?? '').trim().slice(0, 30)} » ${String(Math.round(q.left))} → ${String(Math.round(q.right))} (écran ${String(Math.round(D.left))} → ${String(Math.round(D.right))})`,
        );
    }
    // le X atteignable au doigt
    const x = sh.querySelector('.closeb')!.getBoundingClientRect();
    const sous = document.elementFromPoint(x.left + x.width / 2, x.top + x.height / 2);
    if (!sous?.closest('.closeb')) fautes.push(`le X n'est pas atteignable (${sous?.className ?? 'rien'})`);
    return { fautes };
  }, feuille)) as Releve;
}

const ECRANS: Array<{ nom: string; feuille: string; ouvrir: string }> = [
  { nom: "l'Index", feuille: 'indexSheet', ouvrir: `${P_}.index().ouvrir()` },
  { nom: 'le Fil', feuille: 'feedView', ouvrir: `${P_}.fil().ouvrir()` },
  { nom: 'la fiche de Marion', feuille: 'personSheet', ouvrir: `${P_}.personne().ouvrir('Marion')` },
];

for (const theme of ['sombre', 'clair'] as const)
  test(`A3, à 0,79 (330 × 714) : l'Index, le Fil, la fiche d'une personne — rien hors de l'écran, aucun titre coupé ni collé à son état : ${theme}`, async ({
    page,
  }) => {
    const ls = { ...stockageFiches(), promi_prenom: 'Tom', promi_theme: theme === 'clair' ? 'light' : 'dark' };
    const fautes: string[] = [];
    for (const E of ECRANS) {
      const r: Releve[] = [];
      for (const [w, h] of [
        [390, 844],
        [330, 714],
      ] as const) {
        await page.setViewportSize({ width: w, height: h });
        await vraieApp(page, ls);
        // la sonde (sur « … sombre ») : le titre d'une carte ajusté sans tenir compte de l'échelle (il garde sa taille de départ)
        if (sonde('a3-titres') && w === 330)
          await page.addStyleTag({ content: '#indexSheet .s4-ti{font-size:24px!important}' });
        await page.evaluate(E.ouvrir);
        await page.waitForTimeout(900);
        // C-408 (CI de cb116e0 : « le Fil : le X n'est pas atteignable (rien) », rouge puis vert) — 900 ms ne suffisent pas toujours sur la CI à
        // poser l'écran : on attend que son X ne bouge plus (deux lectures à 250 ms), 8 s au plus ; le relevé juge ensuite, X compris
        await page
          .waitForFunction(
            (f) => {
              const x = document.querySelector(`#${f} .closeb`);
              if (!x) return false;
              const q = x.getBoundingClientRect();
              const w = window as unknown as { __xPose?: string };
              const k = `${q.top.toFixed(1)}/${q.left.toFixed(1)}`;
              const ok = w.__xPose === k;
              w.__xPose = k;
              return ok;
            },
            E.feuille,
            { timeout: 8000, polling: 250 },
          )
          .catch(() => undefined);
        r.push(await relever(page, E.feuille));
      }
      for (const f of [...r[0]!.fautes, ...r[1]!.fautes]) fautes.push(`${E.nom} : ${f}`);
    }
    expect(fautes).toEqual([]);
  });

/** la place du X dans son encart, quelle que soit la largeur (« Fil, clair : X », lot 6) : à 390 et à 330, la même distance au bord droit et au haut
 *  de l'encart, sur l'Index, le Fil, l'Aura et son aide (au pixel à 390 : aspect B) */
for (const theme of ['sombre', 'clair'] as const)
  test(`A3 : le X est à la même place dans son encart à 390 et à 330, sur l'Index, le Fil, l'Aura et son aide : ${theme}`, async ({
    page,
  }) => {
    const ls = { ...stockageFiches(), promi_prenom: 'Tom', promi_theme: theme === 'clair' ? 'light' : 'dark' };
    for (const [f, o] of [
      ['indexSheet', `${P_}.index().ouvrir()`],
      ['feedView', `${P_}.fil().ouvrir()`],
      ['auraScreen', `${P_}.nav.ouvrir('aura')`],
      ['auraHelp', `${P_}.nav.ouvrir('aideAura')`],
    ] as const) {
      const r: number[][] = [];
      for (const [w, h] of [
        [390, 844],
        [330, 714],
      ] as const) {
        await page.setViewportSize({ width: w, height: h });
        await vraieApp(page, ls);
        // la sonde (sur « … clair ») : le X du Fil décalé d'un pixel de l'écran à la petite largeur
        if (sonde('a3-x') && w === 330)
          await page.addStyleTag({
            content: '#feedView .closeb{margin-right:0.34px!important;transform:translateX(0.34px)}',
          });
        await page.evaluate(o);
        await page.waitForTimeout(900);
        // l'Aura ne glisse qu'une fois sa Pelote prête (R1) : sur une machine lente elle n'est pas encore là à 900 ms — on la mesure arrivée
        if (f === 'auraScreen')
          await page.waitForFunction(
            `${P_}.aura().ouvert() && !document.getElementById('auraScreen').getAnimations({ subtree: true }).some((a) => a.effect?.getTiming().iterations !== Infinity)`,
            undefined,
            { timeout: 30000, polling: 100 },
          );
        r.push(
          await page.evaluate((f) => {
            const p = document.querySelector(`#${f} .enh`)!.getBoundingClientRect();
            const x = document.querySelector(`#${f} .cb-mot`)!.getBoundingClientRect();
            return [p.right - x.right, x.top - p.top, p.right - x.left];
          }, f),
        );
      }
      r[0]!.forEach((v, i) => {
        expect(
          Math.abs(v - r[1]![i]!),
          `${f} : la cote ${String(i)} du X, à 390 (${String(v)}) et à 330 (${String(r[1]![i]!)})`,
        ).toBeLessThan(0.1);
      });
    }
  });

/** la première hypothèse du rouge de la CI (2 déc.) : des polices en retard laisseraient le X à une place mesurée sur la police de repli — polices
 *  retardées de 3 s à 330 : une fois arrivées, le X de l'Aura est à la place qu'il a quand elles sont là d'emblée */
test('A3 : polices retardées (3 s au moins, jusqu’à la Pelote prête) à 330 — une fois arrivées, le X de l’Aura est à sa place', async ({
  browser,
}) => {
  test.setTimeout(180000);
  const ls = { ...stockageFiches(), promi_prenom: 'Tom', promi_theme: 'dark' };
  const lire = async (retard: boolean): Promise<number[]> => {
    const ctx = await browser.newContext({ viewport: { width: 330, height: 714 }, deviceScaleFactor: 3 });
    // la sonde : l'app n'attend plus ses polices et ne repose rien quand elles arrivent (`chargerPolices`, `loadingdone`, `fonts.ready` coupés)
    if (retard && sonde('a3-polices'))
      await ctx.addInitScript(() => {
        const P = FontFaceSet.prototype as unknown as Record<string, unknown>;
        Object.defineProperty(P, 'load', { value: () => Promise.resolve([1]), configurable: true, writable: true });
        Object.defineProperty(P, 'ready', {
          get(this: FontFaceSet) {
            return Promise.resolve(this);
          },
          configurable: true,
        });
        const a = EventTarget.prototype.addEventListener;
        EventTarget.prototype.addEventListener = function (this: EventTarget, t: string, ...r: unknown[]) {
          if (t === 'loadingdone' && this === document.fonts) return;
          return (a as (...x: unknown[]) => void).call(this, t, ...r);
        } as typeof a;
      });
    const page = await ctx.newPage();
    // les polices retenues 3 s AU MOINS, et jusqu'à ce que la Pelote soit prête (l'Aura ne glisse qu'alors, R1) : sur une machine lente (la CI
    // Linux, sans carte graphique), la préparation dépasse 3 s — les polices arrivaient AVANT l'Aura, et la sonde n'était plus prise
    if (retard)
      await page.route('**/*.woff2', async (r) => {
        await new Promise((ok) => setTimeout(ok, 3000));
        await page
          .waitForFunction(`${P_}?.aura?.()?.pelote?.()?.avance?.()?.prete === true`, undefined, {
            timeout: 30000,
            polling: 100,
          })
          .catch(() => undefined);
        await new Promise((ok) => setTimeout(ok, 600));
        await r.continue();
      });
    // l'Aura touchée dès que l'app est là (sans le temps d'attente de `vraieApp`) : elle se pose pendant que les polices sont encore en route
    // `domcontentloaded` : l'événement `load` attendrait les polices retardées
    await page.goto('http://127.0.0.1:5180/?banc=1', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!(window as unknown as { __promi?: unknown }).__promi);
    await page.evaluate(
      async ([ls, o]) => {
        const p = (
          window as unknown as { __promi: { magasin: { importer(x: unknown): void }; demarrer(): Promise<void> } }
        ).__promi;
        p.magasin.importer({ ls });
        await p.demarrer();
        (0, eval)(o);
      },
      [ls, `${P_}.nav.ouvrir('aura')`] as const,
    );
    await page.waitForFunction(
      `document.fonts.status === 'loaded' && ${P_}.aura().ouvert() && !document.getElementById('auraScreen').getAnimations({ subtree: true }).some((a) => a.effect?.getTiming().iterations !== Infinity)`,
      undefined,
      { timeout: 60000, polling: 100 },
    );
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => {
      const p = document.querySelector('#auraScreen .enh')!.getBoundingClientRect();
      const x = document.querySelector('#auraScreen .cb-mot')!.getBoundingClientRect();
      return [p.right - x.right, x.top - p.top];
    });
    await ctx.close();
    return r;
  };
  const a = await lire(false);
  const b = await lire(true);
  for (let i = 0; i < a.length; i++)
    expect(
      Math.abs(a[i]! - b[i]!),
      `la cote ${String(i)} du X, polices d’emblée (${String(a[i])}) et en retard (${String(b[i])})`,
    ).toBeLessThan(0.1);
});
