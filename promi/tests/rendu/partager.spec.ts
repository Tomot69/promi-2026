/**
 * LOT 6c — L'ÉCRAN PARTAGER, ET L'IMAGE QU'IL PARTAGE (C-344, Tom, 30 nov. 2026 : « j'ai les coins arrondis du coup ça va pas, mets full screen coin
 * plein » ; image entière, la plus grande possible entre le titre et les boutons) — chaque sujet, clair et sombre : un rectangle plein, opaque jusqu'aux
 * quatre bords, aux couleurs exactes ; et les risques du lot, un test et sa sonde chacun.
 */
import { test, expect, type Page } from '@playwright/test';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { vraieApp, images, sonde, stockageFiches, RACINE, P_ } from './aides.ts';

const PART = `${P_}.partager()`;
type Sujet = 'toile' | 'folio' | 'pelote';
const LS = (theme: string): Record<string, string> => ({
  ...stockageFiches(true),
  promi_prenom: 'Tom',
  promi_theme: theme === 'clair' ? 'light' : 'dark',
});
async function tap(pg: Page, sel: string, i = 0): Promise<void> {
  await pg.evaluate(
    ([s, k]) => {
      const b = document.querySelectorAll<HTMLElement>(s)[k]!;
      const r = b.getBoundingClientRect();
      for (const t of ['pointerdown', 'pointerup'])
        b.dispatchEvent(
          new PointerEvent(t, {
            bubbles: true,
            pointerId: 3,
            clientX: r.left + r.width / 2,
            clientY: r.top + r.height / 2,
          }),
        );
    },
    [sel, i] as const,
  );
}
const RANG: Record<Sujet, number> = { toile: 0, folio: 1, pelote: 2 };
async function choisir(pg: Page, s: Sujet): Promise<void> {
  await tap(pg, '#shcPeaufiner');
  await images(pg, 40);
  await tap(pg, '#shcPile .sujets .sh-p', RANG[s]);
  for (let k = 0; k < 8; k++) await images(pg, 30);
  await tap(pg, '#shcPeaufiner');
  await images(pg, 60);
}
interface Lue {
  W: number;
  H: number;
  coins: number[][];
  alphas: number;
  bord: Record<string, number>;
  milieu: number;
  tons: Record<string, number>;
}
/** l'image du partage, lue : ses coins, ses pixels non opaques, les couleurs de son bord, la variété de son milieu */
const lire = (pg: Page, coin: boolean): Promise<Lue> =>
  pg.evaluate(
    ([code, ronge]) => {
      const c = (0, eval)(code) as HTMLCanvasElement;
      // une copie qui garde la transparence : c'est elle qui dit si un pixel manque
      const k = document.createElement('canvas');
      k.width = c.width;
      k.height = c.height;
      const g = k.getContext('2d', { willReadFrequently: true })!;
      g.drawImage(c, 0, 0);
      // la sonde : un coin arrondi
      if (ronge) g.clearRect(0, 0, 12, 12);
      const d = g.getImageData(0, 0, k.width, k.height).data;
      const px = (x: number, y: number): number[] => {
        const i = (y * k.width + x) * 4;
        return [d[i]!, d[i + 1]!, d[i + 2]!, d[i + 3]!];
      };
      let alphas = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] !== 255) alphas++;
      const bord: Record<string, number> = {};
      for (let x = 0; x < k.width; x += 3)
        for (const y of [0, k.height - 1]) bord[px(x, y).join()] = (bord[px(x, y).join()] ?? 0) + 1;
      for (let y = 0; y < k.height; y += 3)
        for (const x of [0, k.width - 1]) bord[px(x, y).join()] = (bord[px(x, y).join()] ?? 0) + 1;
      const vus = new Set<string>();
      const tons: Record<string, number> = {};
      for (let y = Math.round(k.height * 0.4); y < k.height * 0.6; y += 7)
        for (let x = Math.round(k.width * 0.3); x < k.width * 0.7; x += 7) {
          const q = px(x, y).slice(0, 3).join();
          vus.add(q);
          tons[q] = (tons[q] ?? 0) + 1;
        }
      return {
        W: k.width,
        H: k.height,
        coins: [px(0, 0), px(k.width - 1, 0), px(0, k.height - 1), px(k.width - 1, k.height - 1)],
        alphas,
        bord,
        milieu: vus.size,
        tons,
      };
    },
    [`${PART}.image()`, coin] as const,
  );
const rgb = (h: string): number[] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/**
 * le fond attendu — DÉFAUT 3 (Tom, 16 déc. 2026 : « dans les trois […] en sombre comme en clair c'est les tons de l'app ») : le fond de l'app, #050302 en
 * sombre, #EAD9B9 en clair, pour Mon Folio et Ma Pelote (le prototype : #201502 / #E8D3B0 et #100D0B / #F7F0DE — écart voulu et nommé) ; ⚑ C-390
 * (Tom, 16 déc. : « le mode ne se propage pas ») — par défaut, le fond est CELUI DU MODE de l'app (le prototype : « Sombre » dans les deux thèmes, écart
 * nommé) ; `FONDS(theme)` le donne
 */
const FOND: Record<'folio' | 'pelote', string> = { folio: '#050302', pelote: '#050302' };
const FOND_CLAIR: Record<'folio' | 'pelote', string> = { folio: '#EAD9B9', pelote: '#EAD9B9' };
const FONDS = (theme: 'clair' | 'sombre'): Record<'folio' | 'pelote', string> =>
  theme === 'clair' ? FOND_CLAIR : FOND;

for (const theme of ['clair', 'sombre'] as const)
  for (const s of ['toile', 'folio', 'pelote'] as const)
    test(`l’image partagée est un rectangle plein, ${s}, ${theme} : quatre coins opaques, aucun pixel transparent, les couleurs exactes (C-344)`, async ({
      page,
    }) => {
      test.setTimeout(240000);
      await page.setViewportSize({ width: 390, height: 844 });
      await vraieApp(page, LS(theme), 123456);
      await page.evaluate(`${P_}.nav.ouvrir('partager')`);
      await images(page, 60);
      // la sonde : la Pelote vide (son canevas lu une fois la carte graphique passée) — posée AVANT de la choisir : l'aperçu et le partage prennent la
      // même image d'elle, une fois (C-354)
      // (C-359 : le partage prend l'image nette quand elle est prête — la sonde la vide aussi, le même défaut par le nouveau chemin)
      if (sonde('partage-pelote-vide'))
        await page.evaluate(
          `(() => { const p = ${P_}.aura().pelote(); p.image = () => null; p.imageNette = (v, pret) => { pret(null, 1); return () => {}; }; })()`,
        );
      // la sonde du défaut 3 : les fonds d'avant (ceux du prototype) — un fond hors jeton fait rougir
      if (sonde('partage-fond-hors-jeton'))
        await page.evaluate(() => {
          const d = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'fillStyle')!;
          const AV: Record<string, string> = { '#050302': '#201502', '#EAD9B9': '#E8D3B0' };
          Object.defineProperty(CanvasRenderingContext2D.prototype, 'fillStyle', {
            get: d.get!,
            set(v: unknown) {
              d.set!.call(this, typeof v === 'string' ? (AV[v.toUpperCase()] ?? v) : v);
            },
          });
        });
      if (s !== 'toile') await choisir(page, s);
      for (const [cle, W, H] of [
        ['story', 2160, 3840],
        ['storyfull', 1772, 3840],
        ['square', 3840, 3840],
        ['wide', 3840, 2160],
        ['edito', 3072, 3840],
      ] as const) {
        if (cle !== 'story') {
          if (theme === 'sombre') continue;
          await tap(page, '#shcPeaufiner');
          await images(page, 40);
          await tap(page, '#shcPile .formats .sh-p', ['storyfull', 'story', 'square', 'wide', 'edito'].indexOf(cle));
          await images(page, 60);
          await tap(page, '#shcPeaufiner');
          await images(page, 60);
        }
        const L = await lire(page, sonde('partage-coin'));
        expect([L.W, L.H], `${cle} : ses dimensions`).toEqual([W, H]);
        expect(L.alphas, `${cle} : aucun pixel transparent`).toBe(0);
        for (const c of L.coins) expect(c[3], `${cle} : un coin opaque`).toBe(255);
        if (s === 'toile') {
          // la Toile va jusqu'aux bords : ses coins sont ceux que le moteur rend lui-même là
          expect(Object.keys(L.bord).length, 'la matière de la Toile au bord').toBeGreaterThan(8);
        } else {
          expect(Object.keys(L.bord), `${cle} : tout le bord au fond exact`).toEqual([
            [...rgb(FONDS(theme)[s]), 255].join(),
          ]);
        }
        expect(L.milieu, `${cle} : l’image n’est pas vide`).toBeGreaterThan(s === 'pelote' ? 200 : 4);
        if (s === 'pelote' && cle === 'story') {
          // les tons dominants du milieu sont ceux de la palette (le poil, rendu)
          const t = Object.entries(L.tons)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([c]) => c.split(',').map(Number));
          const pal = (await page.evaluate(
            `(() => { const C = ${P_}.aura().pelote().couleurs(); return [C.sol, C.corps]; })()`,
          )) as number[][];
          const proche = t.filter((c) => pal.some((p) => Math.hypot(c[0]! - p[0]!, c[1]! - p[1]!, c[2]! - p[2]!) < 40));
          expect(proche.length, `le poil à son ton (${JSON.stringify([t, pal])})`).toBeGreaterThanOrEqual(3);
        }
      }
      if (s !== 'toile') {
        // le fond clair
        await tap(page, '#shcPeaufiner');
        await images(page, 40);
        await tap(page, '#shcPile [data-reg="fond"] .sh-p', 1);
        await images(page, 60);
        const L = await lire(page, false);
        expect(Object.keys(L.bord)).toEqual([[...rgb(FOND_CLAIR[s]), 255].join()]);
      }
    });

test('l’aperçu est entier, coins pleins, le plus grand possible entre le titre et les boutons ; la ligne, les boutons, les réglages à leur place (Tom, 18 sept. et 30 nov.)', async ({
  page,
}) => {
  for (const [w, h] of [
    [390, 844],
    [330, 714],
    [390, 692],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    await vraieApp(page, LS('clair'), 123456);
    await page.evaluate(`${P_}.nav.ouvrir('partager')`);
    await images(page, 60);
    // (la glissière de l'écran est une transition du navigateur : elle finit en temps réel)
    await page.waitForTimeout(700);
    if (sonde('partage-apercu-petit'))
      await page.addStyleTag({ content: '#shWrap{width:200px!important;border-radius:12px}' });
    const R = (): Promise<Record<string, number[]>> =>
      page.evaluate(() => {
        const D = document.getElementById('device')!.getBoundingClientRect();
        const k = 1;
        return Object.fromEntries(
          ['#shWrap', '#shcPeaufiner', '#shInviteBtn', '#shShareBtn', '#shareScreen .enh', '#shcPile'].map((s) => {
            const r = document.querySelector(s)!.getBoundingClientRect();
            return [
              s,
              [(r.left - D.left) / k, (r.top - D.top) / k, r.width / k, r.height / k].map((v) => Math.round(v)),
            ];
          }),
        );
      });
    const r = await R();
    // l'image : la bande de 112 à 170 du bas, au rapport 9:16, la plus grande possible, centrée
    const iw = Math.min(w, Math.round(((h - 282) * 9) / 16));
    expect(r['#shWrap'], `${String(w)} × ${String(h)} : l’image`).toEqual([Math.round((w - iw) / 2), 112, iw, h - 282]);
    expect(
      await page.evaluate(() => getComputedStyle(document.getElementById('shWrap')!).borderRadius),
      'coins pleins',
    ).toBe('0px');
    expect(r['#shcPeaufiner']).toEqual([24, h - 158, w - 48, 62]);
    expect(r['#shInviteBtn']).toEqual([24, h - 86, (w - 54) / 2, 62]);
    expect(r['#shShareBtn']).toEqual([w - 24 - (w - 54) / 2, h - 86, (w - 54) / 2, 62]);
    await tap(page, '#shcPeaufiner');
    // à chaque image : la ligne monte sans saut, l'image recule avec elle
    let y = h - 158;
    for (let k = 0; k < 24; k++) {
      await images(page, 1);
      const v = (await R())['#shcPeaufiner']![1]!;
      expect(y - v, 'la ligne glisse').toBeLessThan(62);
      expect(v).toBeLessThanOrEqual(y + 1);
      y = v;
    }
    await images(page, 30);
    const o = await R();
    expect(o['#shcPeaufiner']).toEqual([24, 120, w - 48, 62]);
    expect(o['#shcPile']).toEqual([24, 198, w - 48, h - 342]);
    const ih = Math.min(h - 284, Math.round((Math.round(w * 0.9) * 16) / 9));
    expect(
      [o['#shWrap']![1]! + o['#shWrap']![3]!, o['#shWrap']![3]],
      'elle recule, entière, calée à 92 du bas',
    ).toEqual([h - 92, ih]);
  }
});

test('le R de PARTAGER : #82AEF8, calé sur les autres lettres, il clignote avec le I de PROMI (C-281)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const theme of ['clair', 'sombre']) {
    await vraieApp(page, LS(theme));
    await page.evaluate(`${P_}.nav.ouvrir('partager')`);
    await page.waitForTimeout(900);
    if (sonde('partage-r'))
      await page.addStyleTag({ content: '#shareScreen .ti-x{position:relative;top:2px;color:#82AEF7!important}' });
    const v = await page.evaluate(() => {
      const R = document.querySelector<HTMLElement>('#shareScreen .enh-t .ti-x')!;
      const t = document.querySelector<HTMLElement>('#shareScreen .enh-t')!;
      const g = document.createRange();
      g.selectNodeContents(t.firstChild!);
      const de = (e: Element): number =>
        Number(e.getAnimations().find((a) => (a as CSSAnimation).animationName === 'promiBlink')?.currentTime ?? -1) %
        1150;
      const c = getComputedStyle(R);
      return {
        couleur: c.color,
        remplie: c.webkitTextFillColor,
        ombre: c.textShadow,
        police:
          [c.fontFamily, c.fontSize, c.fontWeight].join() ===
          [getComputedStyle(t).fontFamily, getComputedStyle(t).fontSize, getComputedStyle(t).fontWeight].join(),
        dy: R.getBoundingClientRect().top - g.getBoundingClientRect().top,
        phase: Math.abs(de(R) - de(document.querySelector('.acc-mm i')!)),
      };
    });
    expect([v.couleur, v.remplie, v.ombre], theme).toEqual(['rgb(130, 174, 248)', 'rgb(130, 174, 248)', 'none']);
    expect(v.police, 'la même police, la même taille').toBe(true);
    expect(Math.abs(v.dy), 'sur la même ligne').toBeLessThan(0.5);
    expect(Math.min(v.phase, 1150 - v.phase), 'avec le I de PROMI').toBeLessThan(40);
  }
});

/** la feuille du navigateur, guettée : ce qu'on lui donne, et si un geste est en cours */
const GUET = (): void => {
  const w = window as unknown as {
    __feuille: Array<{ actif: boolean; type: string; octets: number }>;
    __fichiers: File[];
  };
  w.__feuille = [];
  w.__fichiers = [];
  Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
  Object.defineProperty(navigator, 'share', {
    configurable: true,
    value: (d: { files?: File[] }) => {
      (w as unknown as { __fichiers?: File[] }).__fichiers?.push(d.files![0]!);
      w.__feuille.push({
        actif: (navigator as unknown as { userActivation?: { isActive: boolean } }).userActivation?.isActive ?? true,
        type: d.files?.[0]?.type ?? 'texte',
        octets: d.files?.[0]?.size ?? 0,
      });
      return Promise.resolve();
    },
  });
};
test('la feuille de partage ne s’ouvre que dans le geste du doigt, avec l’image ; jamais d’elle-même, jamais par un appel (geste réel)', async ({
  browser,
}) => {
  test.setTimeout(180000);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  await ctx.addInitScript(GUET);
  const pg = await ctx.newPage();
  await vraieApp(pg, LS('clair'));
  await pg.touchscreen.tap(...(await centre(pg, '#shareBtn')));
  await pg.waitForFunction(`${PART}.ouvert()`, undefined, { polling: 100 });
  await pg.waitForFunction(`${PART}.etat().pret`, undefined, { timeout: 60000, polling: 100 });
  const n = (): Promise<Array<{ actif: boolean; type: string; octets: number }>> =>
    pg.evaluate(() => (window as unknown as { __feuille: [] }).__feuille);
  expect(await n(), 'rien sans un doigt').toEqual([]);
  await pg.evaluate(() => {
    document.getElementById('shShareBtn')!.click();
  });
  expect(await n(), 'un appel n’ouvre rien').toEqual([]);
  if (sonde('partage-sans-doigt'))
    await pg.evaluate(() => {
      document.getElementById('shShareBtn')!.click();
    });
  else await pg.touchscreen.tap(...(await centre(pg, '#shShareBtn')));
  await pg.waitForTimeout(300);
  const f = await n();
  expect(f.length, 'une feuille').toBe(1);
  expect(f[0]!.actif, 'dans le geste').toBe(true);
  expect(f[0]!.type).toBe('image/png');
  expect(f[0]!.octets, 'l’image y est').toBeGreaterThan(50000);
  await ctx.close();
});
async function centre(pg: Page, s: string): Promise<[number, number]> {
  const r = (await pg.locator(s).boundingBox())!;
  return [r.x + r.width / 2, r.y + r.height / 2];
}

/** l'écart type des pixels de chaque fichier partagé (lus en petit) : 0 pour une image d'une seule couleur */
const ecartType = (pg: Page, liste: string): Promise<number[]> =>
  pg.evaluate(`Promise.all((${liste}).map(async (f) => { const b = await createImageBitmap(f); const c = document.createElement('canvas');
    c.width = 54; c.height = 96; const g = c.getContext('2d'); g.drawImage(b, 0, 0, 54, 96); const d = g.getImageData(0, 0, 54, 96).data;
    let s = 0, s2 = 0, n = 0; for (let i = 0; i < d.length; i += 4) { const v = (d[i] + d[i + 1] + d[i + 2]) / 3; s += v; s2 += v * v; n++; }
    return Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2)); }))`);

// C-378, LA CAUSE (15 déc. 2026) : l'ancienne comparaison prenait l'image de DEUX lancements de l'app (l'un par l'ouvrier, l'autre par le repli). Sous
// charge, d'un lancement à l'autre, le dessin de la Toile varie d'un niveau sur une vingtaine de pixels de bord (22 sur 8,3 millions, mesuré), PAR LE
// MÊME CHEMIN (l'ouvrier : deux empreintes sur six lancements) ; dans une même page, trois images de suite sont identiques au bit près. Ce n'était donc
// ni l'ouvrier ni le repli. Le contrat se juge maintenant sur le MÊME canevas : l'image que rend l'ouvrier, contre `toBlob` (le repli) de ce canevas-là.
test('risque 7 du lot 6c — l’image du partage s’encode hors du fil principal ; sans ouvrier, le repli rend les mêmes pixels', async ({
  browser,
}) => {
  test.setTimeout(240000);
  const lire = async (
    sansOuvrier: boolean,
  ): Promise<{ enc: { fil: number; ouvrier: number }; appels: number; px: string; repli: string }> => {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      hasTouch: true,
    });
    await ctx.addInitScript(GUET);
    await ctx.addInitScript(() => {
      (window as unknown as { _vivantOff: boolean })._vivantOff = true;
    });
    // la sonde : l'ouvrier absent alors qu'on l'attend
    if (sansOuvrier || sonde('partage-encode-fil'))
      await ctx.addInitScript(() => {
        delete (window as unknown as { OffscreenCanvas?: unknown }).OffscreenCanvas;
      });
    // le fil principal : chaque encodage d'un canevas y est compté ; le canevas confié à l'ouvrier est retenu (pour l'encoder ensuite par le repli)
    await ctx.addInitScript(() => {
      const w = window as unknown as { __enc: number; __src: HTMLCanvasElement | null };
      w.__enc = 0;
      w.__src = null;
      const tb = HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob = function (this: HTMLCanvasElement, ...a: Parameters<typeof tb>) {
        if (this.width * this.height > 2e6) w.__enc++;
        return tb.apply(this, a);
      };
      const cib = window.createImageBitmap.bind(window);
      window.createImageBitmap = ((src: ImageBitmapSource, ...r: unknown[]) => {
        if (src instanceof HTMLCanvasElement && src.width * src.height > 2e6) w.__src = src;
        return (cib as (...x: unknown[]) => Promise<ImageBitmap>)(src, ...r);
      }) as typeof window.createImageBitmap;
    });
    // la sonde : l'ouvrier reçoit une autre image que le canevas (retournée) — ses pixels ne sont plus ceux du repli
    if (!sansOuvrier && sonde('partage-ouvrier-pixels'))
      await ctx.addInitScript(() => {
        const cib = window.createImageBitmap.bind(window);
        window.createImageBitmap = ((src: ImageBitmapSource, ...r: unknown[]) =>
          src instanceof HTMLCanvasElement && src.width * src.height > 2e6
            ? cib(src, { imageOrientation: 'flipY' })
            : (cib as (...x: unknown[]) => Promise<ImageBitmap>)(src, ...r)) as typeof window.createImageBitmap;
      });
    const pg = await ctx.newPage();
    await vraieApp(pg, LS('clair'));
    await pg.evaluate(`new Promise((ok) => { let d = performance.now(); const t0 = d; const pas = () => { if (window.Toile_state().running) d = performance.now();
    if (performance.now() - d > 600 || performance.now() - t0 > 20000) ok(); else requestAnimationFrame(pas); }; requestAnimationFrame(pas); })`);
    await pg.evaluate(`${P_}.nav.ouvrir('partager')`);
    await pg.waitForFunction(`${PART}.etat().pret`, undefined, { timeout: 60000, polling: 100 });
    await pg.touchscreen.tap(...(await centre(pg, '#shShareBtn')));
    await pg.waitForFunction('window.__fichiers.length === 1', undefined, { timeout: 20000, polling: 100 });
    const enc = ((await pg.evaluate(`${PART}.etat()`)) as { encodages: { fil: number; ouvrier: number } }).encodages;
    const appels = (await pg.evaluate('window.__enc')) as number;
    // les pixels d'une image (lus en entier, résumés)
    const H = `(async (bl) => { const b = await createImageBitmap(bl); const c = document.createElement('canvas');
    c.width = b.width; c.height = b.height; const g = c.getContext('2d'); g.drawImage(b, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
    let h = 0; for (let i = 0; i < d.length; i++) h = (Math.imul(h, 31) + d[i]) | 0; return c.width + '×' + c.height + ':' + h; })`;
    const px = (await pg.evaluate(`${H}(window.__fichiers[0])`)) as string;
    // le repli, sur le canevas même qu'a reçu l'ouvrier
    const repli = sansOuvrier
      ? px
      : ((await pg.evaluate(
          `new Promise((ok) => window.__src ? HTMLCanvasElement.prototype.toBlob.call(window.__src, async (bl) => ok(await ${H}(bl)), 'image/png') : ok('aucun canevas'))`,
        )) as string);
    await ctx.close();
    return { enc, appels, px, repli };
  };
  const a = await lire(false);
  expect(a.enc, 'encodée par l’ouvrier').toEqual({ fil: 0, ouvrier: 1 });
  expect(a.appels, 'aucun encodage sur le fil principal').toBe(0);
  expect(a.repli, 'les mêmes pixels, par l’ouvrier et par le repli (le même canevas)').toBe(a.px);
  const b = await lire(true);
  expect(b.enc, 'sans ouvrier : le repli sur le fil').toEqual({ fil: 1, ouvrier: 0 });
});

test('l’image est bornée : 3840 au plus, 12 Mo au plus ; dix partages de suite ne laissent rien derrière eux', async ({
  browser,
}) => {
  test.setTimeout(300000);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true });
  await ctx.addInitScript(GUET);
  await ctx.addInitScript(() => {
    const w = window as unknown as { __cv: number; __url: number };
    w.__cv = 0;
    w.__url = 0;
    const f = document.createElement.bind(document);
    document.createElement = ((n: string, o?: ElementCreationOptions) => {
      const e = f(n, o);
      if (n === 'canvas') w.__cv++;
      return e;
    }) as typeof document.createElement;
    const a = URL.createObjectURL.bind(URL);
    const b = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = (x: Blob) => {
      w.__url++;
      return a(x);
    };
    URL.revokeObjectURL = (u: string) => {
      w.__url--;
      b(u);
    };
  });
  // la sonde : l'image sort blanche (le canevas vidé, comme une mémoire refusée sur l'iPhone)
  if (sonde('partage-blanc'))
    await ctx.addInitScript(() => {
      CanvasRenderingContext2D.prototype.drawImage = () => {};
    });
  const pg = await ctx.newPage();
  await vraieApp(pg, LS('clair'));
  await pg.evaluate(`${P_}.nav.ouvrir('partager')`);
  await pg.waitForFunction(`${PART}.etat().pret`, undefined, { timeout: 60000, polling: 100 });
  const url0 = (await pg.evaluate('window.__url')) as number;
  const cv0 = (await pg.evaluate('window.__cv')) as number;
  for (let k = 0; k < 10; k++) {
    await pg.touchscreen.tap(...(await centre(pg, '#shShareBtn')));
    await pg.waitForTimeout(120);
    // la sonde : un canevas de plus à chaque partage
    if (sonde('partage-fuit'))
      await pg.evaluate(() => {
        document.createElement('canvas');
      });
  }
  const f = (await pg.evaluate('window.__feuille')) as Array<{ octets: number }>;
  expect(f.length, 'dix feuilles').toBe(10);
  for (const x of f) expect(x.octets).toBeLessThan(12e6);
  // aucun retour à blanc : chacune des dix images porte la même image, et elle n'est pas d'une seule couleur
  expect(new Set(f.map((x) => x.octets)).size, 'dix fois la même image').toBe(1);
  expect(await pg.evaluate('window.__cv'), 'aucun canevas de plus').toBe(cv0);
  expect(await pg.evaluate('window.__url'), 'aucune adresse gardée').toBe(url0);
  // (après le compte : la lecture crée ses propres canevas)
  for (const e of await ecartType(pg, 'window.__fichiers')) expect(e, 'une image, pas un aplat').toBeGreaterThan(8);
  const c = (await pg.evaluate(`(() => { const c = ${PART}.image(); return [c.width, c.height]; })()`)) as number[];
  expect(Math.max(...c) * (sonde('partage-lourd') ? 2 : 1)).toBeLessThanOrEqual(3840);
  await ctx.close();
});

test('l’image du partage se prépare au repos seulement : jamais pendant une animation, jamais sous un doigt', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await vraieApp(page, LS('clair'), 123456);
  // le banc piloté : le temps n'avance qu'avec le test — la Toile finit de se poser AVANT qu'on ouvre Partager (sinon ses graines bougent sous
  // l'aperçu, qui se refait, à juste titre : 15 déc. 2026 — et la préparation tombait au-delà de la fenêtre que la sonde regarde)
  for (let i = 0; i < 40 && ((await page.evaluate('window.Toile_state().running')) as boolean); i++)
    await images(page, 15);
  await page.evaluate(`${P_}.nav.ouvrir('partager')`);
  const prepares = (): Promise<number> => page.evaluate(`${PART}.etat().prepares`) as Promise<number>;
  // (la glissière de l'écran est une transition du navigateur : elle finit en temps réel)
  await page.waitForTimeout(900);
  if (!sonde('partage-prepare-tot'))
    await page.evaluate(
      `(() => { const h = ${P_}.horloge; window.__court = true; const f = () => { if (window.__court) h.image(f); }; h.image(f); })()`,
    );
  await images(page, 180);
  expect(await prepares(), 'trois secondes d’animation').toBe(0);
  await page.evaluate('window.__court = false');
  await images(page, 10);
  await page.evaluate(() =>
    document.getElementById('shWrap')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9 })),
  );
  await images(page, 180);
  expect(await prepares(), 'un doigt posé').toBe(0);
  await page.evaluate(() =>
    document.getElementById('shWrap')!.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 9 })),
  );
  await images(page, 180);
  expect(await prepares(), 'le repos').toBe(1);
});

test('le partage d’une fiche : sa parole seule, ou son Cercle ; refermé, Mon Folio retrouve toutes ses paroles (C-097, v117)', async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 390, height: 844 });
  await vraieApp(page, LS('clair'), 123456);
  const id = (await page.evaluate(
    `${P_}.magasin.etat().paroles.find((p) => !p.draft && !p.nuee && !p.chiche).id`,
  )) as number;
  await page.evaluate(`${P_}.fiche().ouvrir(${String(id)})`);
  await images(page, 90);
  if (!sonde('partage-fiche-sourd')) await tap(page, '#detailPoster .dpd-part');
  await images(page, 60);
  const ids = (): Promise<number[]> =>
    page.evaluate(`(${PART}.etat().folio?.cases ?? []).map((c) => c.id)`) as Promise<number[]>;
  expect(await page.evaluate(`${PART}.ouvert()`), 'il ouvre Partager').toBe(true);
  expect(await ids()).toEqual([id]);
  expect(await page.evaluate(() => document.querySelector('#dpdCorps')!.clientHeight), 'Peaufiner reste fermé').toBe(0);
  await tap(page, '#shareScreen .closeb');
  await images(page, 60);
  await page.evaluate(`${P_}.fiche().fermer()`);
  await images(page, 60);
  await page.evaluate(`${P_}.nav.ouvrir('partager')`);
  await images(page, 60);
  expect(await page.evaluate(`${PART}.etat().sujet`)).toBe('toile');
  await choisir(page, 'folio');
  expect((await ids()).length).toBe(
    await page.evaluate(`${P_}.magasin.etat().paroles.filter((p) => !p.draft && !p.suite?.req).length`),
  );
});

test('les fichiers temporaires s’effacent après chaque partage, et au lancement ; le texte des Photos est en français', () => {
  const ios = join(RACINE, 'promi', 'ios', 'App', 'App');
  let s = readFileSync(join(ios, 'Partage.swift'), 'utf8');
  if (sonde('partage-reste'))
    s = s.replace(/ouvrir\(\[fichier\]\)[\s\S]*?removeItem\(at: dossier\)/, 'ouvrir([fichier])');
  expect(s, 'à la fin du partage').toMatch(
    /ouvrir\(\[fichier\]\) \{ partagee in\s+try\? FileManager\.default\.removeItem\(at: dossier\)/,
  );
  expect(s, 'au lancement').toMatch(/func load\(\) \{\s+try\? FileManager\.default\.removeItem\(at: Self\.racine\)/);
  expect(readFileSync(join(ios, 'SceneDelegate.swift'), 'utf8')).toContain('PontPromi()');
  let p = readFileSync(join(ios, 'Info.plist'), 'utf8');
  if (sonde('partage-photos')) p = p.replace('Pour enregistrer', 'To save');
  expect(/NSPhotoLibraryAddUsageDescription<\/key>\s*<string>([^<]*)</.exec(p)?.[1]).toBe(
    'Pour enregistrer dans tes Photos l’image que tu partages.',
  );
});

test('Ma Toile se place et se pince : le contenu va toujours jusqu’aux quatre bords, et la Toile n’est pas rendue à chaque image', async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 390, height: 844 });
  await vraieApp(page, LS('clair'), 123456);
  await page.evaluate(`${P_}.nav.ouvrir('partager')`);
  await images(page, 60);
  await page.evaluate(() => {
    const w = window as unknown as { Toile: { renderTo(...a: unknown[]): unknown }; __rendus: number };
    const f = w.Toile.renderTo.bind(w.Toile);
    w.__rendus = 0;
    w.Toile.renderTo = (...a) => {
      w.__rendus++;
      return f(...a);
    };
  });
  const doigt = (t: string, id: number, x: number, y: number): Promise<void> =>
    page.evaluate(
      ([t, id, x, y]) => {
        document.getElementById('shWrap')!.dispatchEvent(
          new PointerEvent(t as string, {
            bubbles: true,
            pointerId: id as number,
            clientX: x as number,
            clientY: y as number,
          }),
        );
      },
      [t, id, x, y] as const,
    );
  // un doigt pousse l'image loin : elle bute, aucun bord vide
  await doigt('pointerdown', 3, 200, 400);
  for (let k = 1; k <= 12; k++) {
    await doigt('pointermove', 3, 200 - 20 * k, 400 - 30 * k);
    await images(page, 1);
    if (sonde('partage-geste-rend'))
      await page.evaluate(() => {
        (window as unknown as { __rendus: number }).__rendus++;
      });
  }
  // un second : ils s'écartent
  await doigt('pointerdown', 4, 220, 420);
  for (let k = 1; k <= 12; k++) {
    await doigt('pointermove', 4, 220 + 8 * k, 420 + 8 * k);
    await images(page, 1);
  }
  expect(await page.evaluate('window.__rendus'), 'pendant le geste, rien n’est rendu').toBe(0);
  await doigt('pointerup', 4, 320, 520);
  await doigt('pointerup', 3, 0, 40);
  await images(page, 5);
  expect(await page.evaluate('window.__rendus'), 'le geste fini, une fois').toBe(1);
  const L = await lire(page, false);
  expect(L.alphas).toBe(0);
  // les quatre bords portent la Toile : aucun n'est une bande d'une seule couleur noire
  expect(L.bord['0,0,0,255'] ?? 0, 'aucun bord vide').toBe(0);
});

test('la Pelote se tourne au doigt dans l’aperçu, dans les deux axes ; lâchée, elle s’amortit et reste ; l’image partagée est celle qu’on voit, au pixel (C-354)', async ({
  page,
}) => {
  test.setTimeout(240000);
  await page.setViewportSize({ width: 390, height: 844 });
  await vraieApp(page, LS('clair'), 123456);
  await page.evaluate(`${P_}.nav.ouvrir('partager')`);
  await images(page, 60);
  // la sonde : l'image ignore la rotation (le juge garde la vraie pour son attendu)
  await page.evaluate(
    `(() => { const p = ${P_}.aura().pelote(), im = p.image; window.__image = (v) => im(v, null); window.__nette = p.imageNette; ${sonde('partage-ignore-rotation') ? 'const v0 = { ...p.vue }; p.image = (v, d) => im(v0, d); const n = p.imageNette; p.imageNette = (v, pret) => n(v0, pret); const rn = p.rendreNette; p.rendreNette = () => rn(v0);' : ''} })()`,
  );
  await choisir(page, 'pelote');
  const vue = (): Promise<{ lac: number; tan: number }> => page.evaluate(`${PART}.etat().vue`);
  const peints = (): Promise<number> => page.evaluate(`${P_}.aura().pelote().etat().peints`);
  const z = (await page.locator('#shWrap').boundingBox())!;
  const [cx, cy] = [z.x + z.width / 2, z.y + z.height / 2];
  // le pas de l'Aura, rapporté au rayon montré (C-359 : la Pelote, poils compris, fait le petit côté moins 12 pt de chaque côté)
  const poils0 = (await ecartMaPelote(page, FOND_CLAIR.pelote)).poils;
  const R = ((Math.min(z.width, z.height) - 2 * MARGE_MOT) / poils0) * 0.392;
  const k = (0.011 * 142) / R;
  // hors de la boule : rien
  const v0 = await vue();
  const n0 = await peints();
  await page.mouse.move(z.x + 12, z.y + 40);
  await page.mouse.down();
  await page.mouse.move(z.x + 90, z.y + 60);
  await page.mouse.up();
  await images(page, 10);
  expect(await vue(), 'hors de la boule, elle ne tourne pas').toEqual(v0);
  expect(await peints(), 'et rien n’est dessiné').toBe(n0);
  // elle suit le doigt, dans les deux axes
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (const [dx, dy] of [
    [20, 0],
    [40, 0],
    [40, 10],
    [40, -25],
    [-30, -25],
  ] as const) {
    await page.mouse.move(cx + dx, cy + dy);
    await images(page, 2);
    const v = await vue();
    expect(v.lac - v0.lac, 'le tour suit le doigt').toBeCloseTo(dx * k, 2);
    expect(v.tan - v0.tan, 'l’inclinaison aussi').toBeCloseTo(-dy * k, 2);
  }
  await images(page, 30);
  // une pause avant de lâcher : elle reste là, et plus rien ne se dessine
  await page.evaluate(`${P_}.horloge.images(12)`);
  await page.waitForTimeout(150);
  await page.mouse.up();
  await images(page, 30);
  const v1 = await vue();
  const n1 = await peints();
  await images(page, 60);
  expect(await vue(), 'elle reste où elle est').toEqual(v1);
  expect(await peints(), 'aucune image au repos').toBe(n1);
  // un lancer : l'élan s'amortit, sans à-coup, puis s'arrête
  const lancer = (fin: 'pointerup' | 'pointercancel'): Promise<void> =>
    page.evaluate(
      ([x, y, f]) => {
        const w = document.getElementById('shWrap')!;
        const t = performance.now();
        const ev = (type: string, dx: number, dt: number): void => {
          const e = new PointerEvent(type, { bubbles: true, pointerId: 9, clientX: x + dx, clientY: y });
          Object.defineProperty(e, 'timeStamp', { value: t + dt });
          w.dispatchEvent(e);
        };
        ev('pointerdown', 0, 0);
        for (let i = 1; i <= 6; i++) ev('pointermove', i * 8, i * 16);
        ev(f, 48, 100);
      },
      [cx, cy, fin] as const,
    );
  await lancer('pointerup');
  let p = (await vue()).lac;
  let d0 = Infinity;
  let tours = 0;
  for (let i = 0; i < 240; i++) {
    await images(page, 1);
    const l = (await vue()).lac;
    const d = l - p;
    expect(d, 'jamais en arrière').toBeGreaterThanOrEqual(-1e-9);
    expect(d, 'l’élan ne fait que décroître').toBeLessThanOrEqual(d0 + 1e-6);
    if (i > 0) d0 = d;
    if (d > 1e-6) tours++;
    p = l;
  }
  expect(tours, 'il y a eu un élan').toBeGreaterThan(20);
  expect(d0, 'il s’est arrêté').toBe(0);
  const n2 = await peints();
  await images(page, 60);
  expect(await peints(), 'aucune image au repos').toBe(n2);
  // le toucher repris par iOS : rien ne reste collé
  await lancer('pointercancel');
  await images(page, 2);
  const v3 = await vue();
  await images(page, 40);
  expect(await vue(), 'annulé : elle s’arrête net').toEqual(v3);
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 10, cy);
  await images(page, 2);
  expect((await vue()).lac - v3.lac, 'et le doigt suivant la reprend').toBeCloseTo(10 * k, 2);
  await page.waitForTimeout(150);
  await page.mouse.up();
  await images(page, 20);
  // ce qui part est ce qu'on voit : l'aperçu et l'image du partage sont, au pixel, la Pelote sous cette vue (nette, une fois arrivée : C-359)
  for (let i = 0; i < 40 && !(await page.evaluate(`${PART}.etat().nette`)); i++) await images(page, 20);
  const e0 = await ecartMaPelote(page, FOND_CLAIR.pelote);
  const e = { apercu: e0.apercu, partage: e0.partage };
  expect(e, 'l’aperçu et l’image du partage, au pixel').toEqual({ apercu: 0, partage: 0 });
  const L = await lire(page, false);
  expect(L.alphas, 'aucun pixel transparent (C-344)').toBe(0);
  expect(Object.keys(L.bord), 'les bords au fond exact').toEqual([[...rgb(FOND_CLAIR.pelote), 255].join()]);
  // la vue de l'Aura n'est pas changée
  expect(await page.evaluate(`${P_}.aura().pelote().vue.lac`)).toBe(v0.lac);
});

/**
 * C-359 — MA PELOTE, RECOMPOSÉE PAR LE JUGE : la règle écrite EN DUR (Tom, 2 déc. 2026) — par défaut ses poils font le petit côté moins la marge du
 * mot « Promi » (12 pt) de chaque côté ; × le zoom ; le centre décalé de (x, y) × le petit côté. La part du canevas que ses poils occupent est lue
 * par le juge sur l'image même (sa propre mesure, pas celle de l'app). Rend les pixels écartés de plus de 2, dans le disque de la Pelote.
 */
const MARGE_MOT = 12;
const ecartMaPelote = (
  pg: Page,
  fond: string,
): Promise<{ apercu: number; partage: number; poils: number; source: number }> =>
  pg.evaluate(`(() => {
    const e = ${PART}.etat(), p = ${P_}.aura().pelote();
    let src = null; (window.__nette || p.imageNette)(e.vue, (c) => { src = c; }); if (!src) src = window.__image(e.vue);
    const sg = document.createElement('canvas'); sg.width = src.width; sg.height = src.height; const sgg = sg.getContext('2d'); sgg.drawImage(src, 0, 0);
    const sd = sgg.getImageData(0, 0, sg.width, sg.height).data; let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
    for (let y = 0; y < sg.height; y++) for (let x = 0; x < sg.width; x++) if (sd[(y * sg.width + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    // la part des poils, lue par le juge sur la PREMIÈRE image qu'il voit, puis gardée : la Pelote ne change pas de taille en tournant
    // (son étendue varie de 1 à 3 px sur 2 048 d'une vue à l'autre ; l'app la mesure une fois aussi, à l'ouverture)
    const poils = (window.__poilsJuge ??= Math.max(x1 - x0 + 1, y1 - y0 + 1) / sg.width);
    const bw = document.getElementById('shWrap').getBoundingClientRect().width;
    const refaire = (W, H) => { const k = W / bw, m = Math.min(W, H), d = (m - 2 * ${MARGE_MOT} * k) * e.zp.z, cx = W / 2 + e.zp.x * m, cy = H / 2 + e.zp.y * m, c = d / poils;
      const t = document.createElement('canvas'); t.__juge = 1; t.width = W; t.height = H; const g = t.getContext('2d', { alpha: false });
      g.fillStyle = '${fond}'; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high'; g.drawImage(src, cx - c / 2, cy - c / 2, c, c); return { t, cx, cy, d }; };
    const ecart = (a) => { const { t, cx, cy, d } = refaire(a.width, a.height); const b = document.createElement('canvas'); b.width = a.width; b.height = a.height;
      const g = b.getContext('2d', { alpha: false }); g.drawImage(a, 0, 0); const p1 = g.getImageData(0, 0, a.width, a.height).data, q = t.getContext('2d').getImageData(0, 0, a.width, a.height).data;
      // le mot « Promi » (en bas à gauche) est excepté : il est posé par-dessus, son propre juge le lit
      const r2 = (d / 2 - 2) ** 2, mot = a.height - 40 * (a.width / bw); let n = 0;
      for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) { if ((x - cx) ** 2 + (y - cy) ** 2 > r2 || y > mot) continue; const i = (y * a.width + x) * 4;
        if (Math.max(Math.abs(p1[i] - q[i]), Math.abs(p1[i + 1] - q[i + 1]), Math.abs(p1[i + 2] - q[i + 2])) > 2) n++; } return n; };
    return { apercu: ecart(document.getElementById('shCanvas')), partage: ecart(${PART}.image()), poils, source: src.width };
  })()`);

/** le mot-marque, piégé à l'écriture : ce qui s'écrit vraiment sur l'image du partage */
type Ecrit = { t: string; x: number; y: number; police: string; encre: string; bas: number };
const marque = (pg: Page): Promise<Ecrit[]> =>
  pg.evaluate(`(() => {
    const P = CanvasRenderingContext2D.prototype, f = P.fillText, L = [];
    P.fillText = function (t, x, y) { if ((t === 'Prom' || t === 'i') && /PromiLate/.test(this.font)) L.push({ t, x, y, police: this.font, encre: this.fillStyle, bas: y + this.measureText('Promi').actualBoundingBoxDescent }); return f.apply(this, arguments); };
    const im = ${PART}.image(); P.fillText = f; return L.map((q) => ({ ...q, y: im.height - q.y, bas: im.height - q.bas }));
  })()`);

for (const theme of ['clair', 'sombre'] as const)
  test(`le mot « Promi » de l’image : × 1,15, au même coin, à l’encre du mode, le i en #82AEF8 — chaque sujet, ${theme} (C-355)`, async ({
    page,
  }) => {
    test.setTimeout(240000);
    await page.setViewportSize({ width: 390, height: 844 });
    await vraieApp(page, LS(theme), 123456);
    await page.evaluate(`${P_}.nav.ouvrir('partager')`);
    await images(page, 60);
    // la sonde : une encre approchée
    if (sonde('marque-encre'))
      await page.evaluate(() => {
        const P = CanvasRenderingContext2D.prototype;
        const d = Object.getOwnPropertyDescriptor(P, 'fillStyle')!;
        Object.defineProperty(P, 'fillStyle', {
          ...d,
          set(v: string) {
            d.set!.call(this, /^#(201908|F7F0DE)$/i.test(v) ? '#222222' : v);
          },
        });
      });
    const bord = await page.evaluate(() => {
      const g = document.createElement('canvas').getContext('2d')!;
      g.textBaseline = 'middle';
      g.font = '400 17px PromiLate,Gilbert,system-ui';
      return 18.5 - g.measureText('Promi').actualBoundingBoxDescent;
    });
    const juger = async (quoi: string, clair: boolean): Promise<void> => {
      const L = await marque(page);
      expect(
        L.map((q) => q.t),
        `${quoi} : le mot, puis sa dernière lettre`,
      ).toEqual(['Prom', 'i']);
      const W = (await page.evaluate(`${PART}.image().width`)) as number;
      const k = W / ((await page.evaluate(`parseFloat(document.getElementById('shWrap').style.width)`)) as number);
      expect(L[0]!.encre, `${quoi} : l’encre du mode`).toBe(clair ? '#201908' : '#f7f0de');
      expect(L[1]!.encre, `${quoi} : la dernière lettre`).toBe('#82aef8');
      expect(parseFloat(/([\d.]+)px/.exec(L[0]!.police)![1]!) / k, `${quoi} : sa taille`).toBeCloseTo(17 * 1.15, 1);
      expect(L[0]!.x / k, `${quoi} : à 12 du bord`).toBeCloseTo(12, 1);
      expect(L[0]!.bas / k, `${quoi} : le bas de son encre où il était`).toBeCloseTo(bord, 0);
    };
    await juger('Ma Toile', theme === 'clair');
    for (const s of ['folio', 'pelote'] as const) {
      await choisir(page, s);
      // C-390 : par défaut, le fond du mode de l'app ; puis la rangée FOND, dans l'autre sens, et retour
      await juger(`${s}, le fond du mode`, theme === 'clair');
      for (const k of theme === 'clair' ? [0, 1] : [1, 0]) {
        await tap(page, '#shcPeaufiner');
        await images(page, 40);
        await tap(page, '#shcPile [data-reg="fond"] .sh-p', k);
        await images(page, 60);
        await tap(page, '#shcPeaufiner');
        await images(page, 60);
        await juger(`${s}, fond ${k ? 'clair' : 'sombre'}`, k === 1);
      }
    }
  });

/** deux doigts sur l'aperçu : de (écart e0, milieu m0) à (écart e1, milieu m1), en n pas ; `fin` : les lever, ou les laisser reprendre par iOS */
const deuxDoigts = (
  pg: Page,
  o: {
    e0: number;
    e1: number;
    m0: [number, number];
    m1: [number, number];
    n?: number;
    fin?: 'pointerup' | 'pointercancel' | null;
  },
): Promise<void> =>
  pg.evaluate((o) => {
    const w = document.getElementById('shWrap')!;
    const ev = (t: string, id: number, x: number, y: number): void => {
      w.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: id, clientX: x, clientY: y }));
    };
    const pose = (u: number, t: string): void => {
      const e = o.e0 + (o.e1 - o.e0) * u;
      const mx = o.m0[0] + (o.m1[0] - o.m0[0]) * u;
      const my = o.m0[1] + (o.m1[1] - o.m0[1]) * u;
      ev(t, 21, mx - e / 2, my);
      ev(t, 22, mx + e / 2, my);
    };
    pose(0, 'pointerdown');
    const n = o.n ?? 10;
    for (let i = 1; i <= n; i++) pose(i / n, 'pointermove');
    if (o.fin) pose(1, o.fin);
  }, o);

for (const theme of ['clair', 'sombre'] as const)
  test(`C-359 — Ma Pelote se pince et se déplace dans l’aperçu, comme Photos ; par défaut elle remplit le petit côté moins la marge du mot ; nette au repos ; l’image partagée est l’aperçu : ${theme}`, async ({
    page,
  }) => {
    test.setTimeout(300000);
    await page.setViewportSize({ width: 390, height: 844 });
    await vraieApp(page, LS(theme), 123456);
    await page.evaluate(`${P_}.nav.ouvrir('partager')`);
    await images(page, 60);
    await page.evaluate(`(() => { const p = ${P_}.aura().pelote(), im = p.image; window.__image = (v) => im(v, null); window.__nette = p.imageNette;
      ${sonde('partage-floue') ? 'p.imageNette = (v, pret) => { pret(null, 0); return () => {}; };' : ''} })()`);
    await choisir(page, 'pelote');
    const etat = (): Promise<{
      zp: { z: number; x: number; y: number };
      zMax: number;
      nette: boolean;
      vue: { lac: number; tan: number };
    }> => page.evaluate(`${PART}.etat()`);
    const attendreNette = async (): Promise<void> => {
      for (let i = 0; i < 60 && !(await etat()).nette; i++) await images(page, 20);
    };
    await attendreNette();
    const fond = FONDS(theme).pelote;
    // le juge lit la part des poils sur la première image, à l'ouverture (comme l'app : la Pelote ne change pas de taille en tournant)
    await ecartMaPelote(page, fond);
    const z = (await page.locator('#shWrap').boundingBox())!;
    const [cx, cy] = [z.x + z.width / 2, z.y + z.height / 2];
    // ① la taille par défaut, lue sur les pixels de l'aperçu : les poils font le petit côté moins 12 pt de chaque côté (le mot « Promi » excepté)
    const lu =
      (await page.evaluate(`(() => { const c = document.getElementById('shCanvas'); const g = c.getContext('2d'); const d = g.getImageData(0, 0, c.width, c.height).data;
      const f = [${rgb(fond).join(',')}]; const k = c.width / ${z.width}; const mot = c.height - 40 * k; let x0 = 1e9, x1 = -1;
      for (let y = 0; y < mot; y++) for (let x = 0; x < c.width; x++) { const i = (y * c.width + x) * 4; if (Math.max(Math.abs(d[i] - f[0]), Math.abs(d[i + 1] - f[1]), Math.abs(d[i + 2] - f[2])) > 6) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); } }
      return { w: c.width, k, x0, x1 }; })()`)) as { w: number; k: number; x0: number; x1: number };
    const attendu = lu.w - 2 * MARGE_MOT * lu.k;
    expect(
      Math.abs(lu.x1 - lu.x0 + 1 - attendu),
      `par défaut : ${String(lu.x1 - lu.x0 + 1)} px de poils pour ${String(attendu)}`,
    ).toBeLessThanOrEqual(3);
    expect(Math.abs(lu.x0 - MARGE_MOT * lu.k), 'la marge de gauche : celle du mot').toBeLessThanOrEqual(3);
    expect(Math.abs(lu.w - 1 - lu.x1 - MARGE_MOT * lu.k), 'la marge de droite : la même').toBeLessThanOrEqual(3);
    // ② un doigt ne zoome pas (il tourne)
    const v0 = (await etat()).vue;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 30, cy);
    await images(page, 2);
    await page.waitForTimeout(150);
    await page.mouse.up();
    await images(page, 40);
    const e1 = await etat();
    expect(e1.zp, 'un doigt : ni zoom ni déplacement').toEqual({ z: 1, x: 0, y: 0 });
    expect(e1.vue.lac, 'un doigt : il tourne').not.toBe(v0.lac);
    // ③ deux doigts ne tournent pas ; pincer zoome autour du point entre eux ; au-delà de la butée le geste résiste, lâché il y revient
    const v1 = e1.vue;
    await deuxDoigts(page, { e0: 60, e1: 400, m0: [cx, cy], m1: [cx, cy], fin: null });
    await images(page, 2);
    const pendant = await etat();
    expect(pendant.vue, 'deux doigts : elle ne tourne pas').toEqual(v1);
    expect(pendant.zp.z, 'au-delà de la butée, le geste résiste (élastique)').toBeGreaterThan(pendant.zMax);
    expect(pendant.zp.z, 'mais pas autant que les doigts').toBeLessThan((pendant.zMax * 400) / 60);
    await deuxDoigts(page, { e0: 400, e1: 400, m0: [cx, cy], m1: [cx, cy], n: 1, fin: 'pointerup' });
    await images(page, 40);
    const haut = await etat();
    expect(
      haut.zp.z,
      `lâché : à la butée haute, ${String(haut.zMax)} (le zoom net le plus fort, 2,5 au plus)`,
    ).toBeCloseTo(haut.zMax, 6);
    expect(haut.zMax).toBeLessThanOrEqual(2.5);
    // ④ au repos, nette : un pixel dessiné au moins par pixel affiché
    await attendreNette();
    const e = await ecartMaPelote(page, fond);
    expect(e.source, 'au repos, la Pelote nette (2 048 px)').toBe(2048);
    const d = (lu.w - 2 * MARGE_MOT * lu.k) * haut.zp.z;
    expect(d / e.poils, 'le canevas posé ne dépasse pas l’image dessinée').toBeLessThanOrEqual(2048 + 1);
    // ⑤ l'image partagée est l'aperçu, au pixel ; coins pleins (C-344)
    expect({ apercu: e.apercu, partage: e.partage }, 'l’aperçu et l’image du partage, au pixel').toEqual({
      apercu: 0,
      partage: 0,
    });
    const L = await lire(page, false);
    expect(L.alphas, 'aucun pixel transparent (C-344)').toBe(0);
    // ⑥ la butée basse ; glisser à deux doigts déplace, le centre reste dans l'image
    await deuxDoigts(page, { e0: 300, e1: 20, m0: [cx, cy], m1: [cx + 400, cy + 300], fin: 'pointerup' });
    await images(page, 40);
    const bas = await etat();
    expect(bas.zp.z, 'lâché : à la butée basse, 0,6').toBeCloseTo(0.6, 6);
    const m = Math.min(z.width, z.height);
    expect(Math.abs(bas.zp.x) * m, 'le centre de la Pelote reste dans l’image (x)').toBeLessThanOrEqual(
      z.width / 2 + 0.5,
    );
    expect(Math.abs(bas.zp.y) * m, 'le centre de la Pelote reste dans l’image (y)').toBeLessThanOrEqual(
      z.height / 2 + 0.5,
    );
    expect(bas.zp.x, 'elle s’est déplacée').toBeGreaterThan(0);
    // ⑦ repris par iOS : rien ne reste collé — un doigt seul ensuite tourne, sans zoomer
    await deuxDoigts(page, { e0: 60, e1: 200, m0: [cx, cy], m1: [cx, cy], fin: 'pointercancel' });
    await images(page, 40);
    const apres = await etat();
    expect(apres.zp.z).toBeGreaterThanOrEqual(0.6);
    expect(apres.zp.z).toBeLessThanOrEqual(apres.zMax + 1e-9);
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 20, cy);
    await images(page, 2);
    await page.waitForTimeout(150);
    await page.mouse.up();
    await images(page, 40);
    expect((await etat()).zp.z, 'un doigt après l’annulation : le zoom ne bouge pas').toBeCloseTo(apres.zp.z, 9);
    // ⑧ dix zooms de suite : ni retour à blanc, ni canevas qui s'accumulent ; puis aucune image au repos
    await page.evaluate(() => {
      const w = window as unknown as { __cvN: number; __dessins: number };
      w.__cvN = 0;
      w.__dessins = 0;
      const f = document.createElement.bind(document);
      document.createElement = ((n: string, o?: ElementCreationOptions) => {
        if (n === 'canvas') w.__cvN++;
        return f(n, o);
      }) as typeof document.createElement;
      const di = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (this: CanvasRenderingContext2D, ...a: unknown[]) {
        if (this.canvas.id === 'shCanvas') w.__dessins++;
        return (di as (...x: unknown[]) => void).apply(this, a);
      } as typeof di;
    });
    for (let i = 0; i < 10; i++) {
      await deuxDoigts(page, { e0: 80, e1: i % 2 ? 80 : 200, m0: [cx, cy], m1: [cx, cy], fin: 'pointerup' });
      await images(page, 30);
    }
    await attendreNette();
    expect(await page.evaluate('window.__cvN'), 'aucun canevas de plus pour dix zooms').toBeLessThanOrEqual(2);
    const blanc =
      (await page.evaluate(`(() => { const c = document.getElementById('shCanvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let s = 0, s2 = 0, n = 0; for (let i = 0; i < d.length; i += 400) { const v = (d[i] + d[i + 1] + d[i + 2]) / 3; s += v; s2 += v * v; n++; } return Math.sqrt(s2 / n - (s / n) ** 2); })()`)) as number;
    expect(blanc, 'l’aperçu n’est pas un aplat (aucun retour à blanc)').toBeGreaterThan(8);
    const n0 = (await page.evaluate('window.__dessins')) as number;
    await images(page, 60);
    expect(await page.evaluate('window.__dessins'), 'aucune image au repos').toBe(n0);
    // la sonde : l'image partagée ignore le zoom (posée à sa place par défaut)
    if (sonde('partage-ignore-zoom'))
      await page.evaluate(`(() => { const di = CanvasRenderingContext2D.prototype.drawImage; const bw = ${z.width};
        CanvasRenderingContext2D.prototype.drawImage = function (s, ...a) { if (!this.canvas.__juge && this.canvas.width >= 2000 && s && s.width === 2048 && a.length === 4) { const W = this.canvas.width, H = this.canvas.height, m = Math.min(W, H), d = m - 2 * 12 * (W / bw), c = d / 0.825; return di.call(this, s, W / 2 - c / 2, H / 2 - c / 2, c, c); } return di.call(this, s, ...a); }; })()`);
    const ef = await ecartMaPelote(page, fond);
    expect(
      { apercu: ef.apercu, partage: ef.partage },
      'après dix zooms, l’aperçu et l’image du partage, au pixel',
    ).toEqual({ apercu: 0, partage: 0 });
  });

/**
 * C-359 SUITE — DÉFAUT 1 (Tom, 4 déc. 2026 : « c'est bloqué une fois qu'on a déplacé ou zoomé dézoomé […] à la fermeture réouverture de page je peux
 * même plus faire tourner la sphère »). La cause : un doigt dont le lever se perdait (Partager fermé pendant le geste, capture perdue) restait « posé »
 * pour toujours — chaque doigt seul devenait un pincement, qui arrête la rotation ; la fermeture ne remettait pas les doigts à zéro.
 * 200 suites de gestes tirées au hasard (graine fixée), des touchers comme ceux d'iOS (`pointerType: 'touch'`, le premier doigt `isPrimary`, un
 * identifiant neuf à chaque doigt) : rotation, pincement, glissé à deux doigts, levers dans les deux ordres, deux doigts devenus un, toucher annulé,
 * lever perdu, fermeture et réouverture (au milieu d'un geste aussi). Après chaque suite : un doigt seul tourne la Pelote, deux doigts la zooment, et
 * plus aucun doigt n'est cru posé.
 * Pourquoi les tests d'avant ne l'ont pas vu : leurs gestes finissaient toujours par leur lever, jamais deux doigts devenus un, jamais une fermeture
 * au milieu d'un geste — et leurs événements n'avaient ni `isPrimary` ni un identifiant neuf par toucher.
 */
for (const q of [0, 1, 2, 3])
  test(`C-359 suite — après tout geste, un doigt tourne la Pelote et deux doigts la zooment : 200 suites tirées au hasard, fermer et rouvrir compris (part ${String(q + 1)} sur 4)`, async ({
    page,
  }) => {
    test.setTimeout(600000);
    await page.setViewportSize({ width: 390, height: 844 });
    await vraieApp(page, LS('sombre'), 123456);
    await page.evaluate(`${P_}.nav.ouvrir('partager', 'pelote')`);
    await images(page, 80);
    // la sonde : l'état des doigts n'est jamais remis à zéro au premier doigt d'un toucher neuf
    if (sonde('partage-doigts-colles'))
      await page.evaluate(() =>
        Object.defineProperty(PointerEvent.prototype, 'isPrimary', { get: () => false, configurable: true }),
      );
    let a = (0x2026c359 + q) >>> 0;
    const hasard = (): number => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    // un pas de geste, joué dans la page : [type, [id, dx, dy, primaire]…] — dx, dy depuis le centre de la Pelote, en pt
    type Pas = [string, Array<[number, number, number, boolean]>];
    const jouer = (L: Pas[]): Promise<void> =>
      page.evaluate(
        ([L, PART]) => {
          const w = document.getElementById('shWrap')!;
          const r = w.getBoundingClientRect();
          const e = (0, eval)(PART).etat() as { zp: { x: number; y: number } };
          const m = Math.min(r.width, r.height);
          const cx = r.left + r.width / 2 + e.zp.x * m;
          const cy = r.top + r.height / 2 + e.zp.y * m;
          for (const [t, D] of L)
            for (const [id, dx, dy, prim] of D)
              w.dispatchEvent(
                new PointerEvent(t, {
                  bubbles: true,
                  pointerId: id,
                  pointerType: 'touch',
                  isPrimary: prim,
                  clientX: cx + dx,
                  clientY: cy + dy,
                }),
              );
        },
        [L, PART] as const,
      );
    let id = 100;
    const etat = (): Promise<{ vue: { lac: number }; zp: { z: number }; doigts: number }> =>
      page.evaluate(`${PART}.etat()`);
    const gestes = ['tourner', 'pincer', 'glisser', 'deux-un', 'annule', 'perdu', 'fermer'] as const;
    for (let s = q * 50; s < q * 50 + Number(process.env['PROMI_SUITES'] ?? 50); s++) {
      const n = 1 + Math.floor(hasard() * 4);
      for (let k = 0; k < n; k++) {
        const g = gestes[Math.floor(hasard() * gestes.length)]!;
        const A = ++id;
        const B = ++id;
        const ordre = hasard() < 0.5;
        const leve = (t: string): Pas[] =>
          ordre
            ? [
                [t, [[A, -30, 0, true]]],
                [t, [[B, 30, 0, false]]],
              ]
            : [
                [t, [[B, 30, 0, false]]],
                [t, [[A, -30, 0, true]]],
              ];
        if (g === 'tourner')
          await jouer([
            ['pointerdown', [[A, 0, 0, true]]],
            ['pointermove', [[A, 15, 5, true]]],
            ['pointerup', [[A, 15, 5, true]]],
          ]);
        else if (g === 'pincer')
          await jouer([
            ['pointerdown', [[A, -20, 0, true]]],
            ['pointerdown', [[B, 20, 0, false]]],
            [
              'pointermove',
              [
                [A, -40 + hasard() * 30, 0, true],
                [B, 40 - hasard() * 30, 0, false],
              ],
            ],
            ...leve('pointerup'),
          ]);
        else if (g === 'glisser')
          await jouer([
            ['pointerdown', [[A, -20, 0, true]]],
            ['pointerdown', [[B, 20, 0, false]]],
            [
              'pointermove',
              [
                [A, -20 + 25, 18, true],
                [B, 20 + 25, 18, false],
              ],
            ],
            ...leve('pointerup'),
          ]);
        else if (g === 'deux-un') {
          await jouer([
            ['pointerdown', [[A, -20, 0, true]]],
            ['pointerdown', [[B, 20, 0, false]]],
            [
              'pointermove',
              [
                [A, -35, 0, true],
                [B, 35, 0, false],
              ],
            ],
            ['pointerup', [[B, 35, 0, false]]],
          ]);
          const v0 = (await etat()).vue.lac;
          await jouer([['pointermove', [[A, -15, 0, true]]]]);
          expect(
            (await etat()).vue.lac,
            `suite ${String(s)} : deux doigts devenus un, le doigt restant tourne`,
          ).not.toBe(v0);
          await jouer([['pointerup', [[A, -15, 0, true]]]]);
        } else if (g === 'annule')
          await jouer([
            ['pointerdown', [[A, 0, 0, true]]],
            ['pointerdown', [[B, 25, 0, false]]],
            ['pointermove', [[A, 10, 0, true]]],
            ...leve('pointercancel'),
          ]);
        else if (g === 'perdu')
          // les doigts se lèvent, et iOS ne le dit pas
          await jouer([
            ['pointerdown', [[A, 0, 0, true]]],
            ...(hasard() < 0.5 ? ([['pointerdown', [[B, 25, 0, false]]]] as Pas[]) : []),
            ['pointermove', [[A, 12, 0, true]]],
          ]);
        else {
          // fermer (au milieu d'un geste une fois sur deux), puis rouvrir
          if (hasard() < 0.5)
            await jouer([
              ['pointerdown', [[A, 0, 0, true]]],
              ['pointerdown', [[B, 25, 0, false]]],
            ]);
          await page.evaluate(`${PART}.fermer()`);
          await images(page, 30);
          await page.evaluate(`${P_}.nav.ouvrir('partager', 'pelote')`);
          await images(page, 40);
        }
        await images(page, 2);
      }
      await images(page, 22);
      // un doigt seul la tourne
      const C = ++id;
      const e0 = await etat();
      await jouer([
        ['pointerdown', [[C, 0, 0, true]]],
        ['pointermove', [[C, 20, 0, true]]],
      ]);
      const e1 = await etat();
      expect(e1.vue.lac, `suite ${String(s)} : un doigt seul tourne la Pelote`).not.toBe(e0.vue.lac);
      expect(e1.zp.z, `suite ${String(s)} : un doigt seul ne zoome pas`).toBe(e0.zp.z);
      await jouer([['pointerup', [[C, 20, 0, true]]]]);
      await images(page, 22);
      // deux doigts la zooment, et ne la tournent pas
      const D1 = ++id;
      const D2 = ++id;
      await jouer([
        ['pointerdown', [[D1, -15, 0, true]]],
        ['pointerdown', [[D2, 15, 0, false]]],
      ]);
      const e2 = await etat();
      await jouer([
        [
          'pointermove',
          [
            [D1, -30, 0, true],
            [D2, 30, 0, false],
          ],
        ],
      ]);
      const e3 = await etat();
      expect(e3.zp.z, `suite ${String(s)} : deux doigts zooment`).toBeGreaterThan(e2.zp.z);
      expect(e3.vue.lac, `suite ${String(s)} : deux doigts ne tournent pas`).toBe(e2.vue.lac);
      await jouer([
        ['pointerup', [[D2, 30, 0, false]]],
        ['pointerup', [[D1, -30, 0, true]]],
      ]);
      await images(page, 22);
      expect((await etat()).doigts, `suite ${String(s)} : plus aucun doigt cru posé`).toBe(0);
    }
  });

/**
 * C-359 SUITE — DÉFAUT 2 (Tom, 4 déc. 2026 : « la pelote doit être nette directe dans partager ma pelote en zoomant dézoomant ou déplaçant »).
 * L'état des poils à 2 048 px est construit AVANT que Ma Pelote paraisse ; le pincement et le déplacement ne changent que l'échelle d'affichage de
 * cette image ; la rotation la fait repeindre par la carte graphique, à chaque image. Le juge PIÈGE chaque `drawImage` de la Pelote sur l'aperçu
 * (à la densité de l'iPhone, 3) : à chaque image d'un pincement (jusqu'en butée, en tirant au-delà), d'un déplacement et d'une rotation, au moins
 * un pixel dessiné par pixel affiché ; la source garde la même finesse du premier au dernier dessin (rien ne passe du grossier au net à l'arrêt) ;
 * dix ouvertures de Partager ne laissent pas de grand canevas vivant de plus.
 */
test('C-359 suite — Ma Pelote nette à chaque image : pincement, déplacement, rotation ; jamais du grossier au net ; mémoire bornée', async ({
  browser,
}) => {
  test.setTimeout(600000);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
  const page = await ctx.newPage();
  try {
    await page.addInitScript(() => {
      const w = window as unknown as {
        __dessins: Array<[number, number]>;
        __grands: Array<WeakRef<HTMLCanvasElement>>;
      };
      w.__dessins = [];
      w.__grands = [];
      const di = CanvasRenderingContext2D.prototype.drawImage as (...a: unknown[]) => void;
      CanvasRenderingContext2D.prototype.drawImage = function (this: CanvasRenderingContext2D, ...a: unknown[]) {
        const s = a[0] as HTMLCanvasElement;
        // la Pelote sur l'aperçu : une source de plus de 900 px posée en carré (5 arguments) sur #shCanvas
        if (
          this.canvas.id === 'shCanvas' &&
          a.length === 5 &&
          s instanceof HTMLCanvasElement &&
          s.width > 900 &&
          s.width === s.height
        )
          w.__dessins.push([s.width, a[3] as number]);
        di.apply(this, a);
      } as typeof CanvasRenderingContext2D.prototype.drawImage;
      const ce = document.createElement.bind(document);
      document.createElement = ((t: string, o?: ElementCreationOptions) => {
        const e = ce(t, o);
        if (t === 'canvas') w.__grands.push(new WeakRef(e as HTMLCanvasElement));
        return e;
      }) as typeof document.createElement;
    });
    await vraieApp(page, LS('sombre'), 123456);
    // la sonde : l'image nette jamais prête — l'aperçu garde l'image de l'Aura, grossière au zoom
    if (sonde('partage-grossiere'))
      await page.evaluate(
        `(() => { const p = ${P_}.aura().pelote(); p.imageNette = (v, pret) => { pret(null, 0); return () => {}; }; p.rendreNette = () => null; })()`,
      );
    await page.evaluate(`${P_}.nav.ouvrir('partager', 'pelote')`);
    await images(page, 80);
    const z = (await page.locator('#shWrap').boundingBox())!;
    const [cx, cy] = [z.x + z.width / 2, z.y + z.height / 2];
    const ev = (t: string, id: number, x: number, y: number, prim: boolean): Promise<void> =>
      page.evaluate(
        ([t, id, x, y, prim]) => {
          document.getElementById('shWrap')!.dispatchEvent(
            new PointerEvent(t, {
              bubbles: true,
              pointerId: id,
              pointerType: 'touch',
              isPrimary: prim,
              clientX: x,
              clientY: y,
            }),
          );
        },
        [t, id, x, y, prim] as const,
      );
    // le pincement, image par image, jusqu'au-delà de la butée haute
    await ev('pointerdown', 1, cx - 10, cy, true);
    await ev('pointerdown', 2, cx + 10, cy, false);
    for (let i = 1; i <= 40; i++) {
      await ev('pointermove', 1, cx - 10 - i * 6, cy, true);
      await ev('pointermove', 2, cx + 10 + i * 6, cy, false);
      await images(page, 1);
    }
    // le déplacement, image par image
    for (let i = 1; i <= 20; i++) {
      await ev('pointermove', 1, cx - 250 + i * 3, cy + i * 2, true);
      await ev('pointermove', 2, cx + 250 + i * 3, cy + i * 2, false);
      await images(page, 1);
    }
    await ev('pointerup', 2, cx + 310, cy + 40, false);
    await ev('pointerup', 1, cx - 190, cy + 40, true);
    await images(page, 40);
    // la rotation, image par image (un doigt sur la Pelote, là où elle est)
    const e = (await page.evaluate(`${PART}.etat()`)) as { zp: { x: number; y: number } };
    const m = Math.min(z.width, z.height);
    const [px, py] = [cx + e.zp.x * m, cy + e.zp.y * m];
    await ev('pointerdown', 3, px, py, true);
    for (let i = 1; i <= 20; i++) {
      await ev('pointermove', 3, px + i * 3, py + i, true);
      await images(page, 1);
    }
    await ev('pointerup', 3, px + 60, py + 20, true);
    await images(page, 60);
    const D = (await page.evaluate('window.__dessins')) as Array<[number, number]>;
    expect(D.length, 'des dessins de la Pelote relevés').toBeGreaterThan(60);
    const grossiers = D.filter(([sw, dw]) => sw < dw - 0.5);
    expect(grossiers.length, 'au moins un pixel dessiné par pixel affiché, à chaque image').toBe(0);
    expect(
      new Set(D.map(([sw]) => sw)).size,
      'la même finesse du premier au dernier dessin : rien ne passe du grossier au net',
    ).toBe(1);
    // dix ouvertures de Partager : aucun grand canevas vivant de plus
    const grands = (): Promise<number> =>
      page.evaluate(
        () =>
          (window as unknown as { __grands: Array<WeakRef<HTMLCanvasElement>> }).__grands.filter((r) => {
            const c = r.deref();
            return !!c && c.width * c.height >= 2048 * 2048 && (c.isConnected || c.width > 0);
          }).length,
      );
    await page.evaluate(`${PART}.fermer()`);
    await images(page, 40);
    const g0 = await grands();
    for (let k = 0; k < 10; k++) {
      await page.evaluate(`${P_}.nav.ouvrir('partager', 'pelote')`);
      await images(page, 60);
      await page.evaluate(`${PART}.fermer()`);
      await images(page, 30);
    }
    expect(await grands(), 'dix ouvertures : pas un grand canevas de plus').toBeLessThanOrEqual(g0);
  } finally {
    await ctx.close();
  }
});

/**
 * C-370 (Tom, 10 déc. 2026 : « sur la Pelote, dans l'Aura et dans Partager, un appui maintenu sur une dalle permet de la déplacer ») — dans l'aperçu de
 * Ma Pelote : un appui maintenu sur l'île la plus en face l'attrape (le placement de Partager) ; un glissé la pose sous le doigt, l'aperçu la montre là ;
 * un toucher hors de la boule rend la main ; les places sont gardées dans l'état (celles de l'Aura, les mêmes).
 */
test('Ma Pelote dans Partager : un appui maintenu sur une île l’attrape, elle suit le doigt, un toucher hors de la boule rend la main (C-370)', async ({
  page,
}) => {
  test.setTimeout(240000);
  await page.setViewportSize({ width: 390, height: 844 });
  await vraieApp(page, LS('clair'), 123456);
  await page.evaluate(`${P_}.nav.ouvrir('partager')`);
  await images(page, 60);
  if (sonde('partager-places')) await page.evaluate(`${P_}.aura().pelote().acces.placer = () => {}`);
  await choisir(page, 'pelote');
  for (let i = 0; i < 40 && !(await page.evaluate(`${PART}.etat().nette`)); i++) await images(page, 20);
  const z = (await page.locator('#shWrap').boundingBox())!;
  const [cx, cy] = [z.x + z.width / 2, z.y + z.height / 2];
  const R =
    ((Math.min(z.width, z.height) - 2 * MARGE_MOT) / (await ecartMaPelote(page, FOND_CLAIR.pelote)).poils) * 0.392;
  /** les îles vues dans l'aperçu (sous la vue de Partager), en rayons de la boule depuis son centre */
  const vues = (): Promise<Array<{ k: number; x: number; y: number; z: number }>> =>
    page.evaluate(`(() => { const v = ${PART}.etat().vue; const cl = Math.cos(v.lac), sl = Math.sin(v.lac), ct = Math.cos(v.tan), st = Math.sin(v.tan);
      return ${P_}.aura().pelote().ilesEcran().map((i) => { const [a, b, c] = i.c; const zp = -a * sl + c * cl;
        return { k: i.k, x: a * cl + c * sl, y: b * ct - zp * st, z: b * st + zp * ct }; }); })()`) as Promise<
      Array<{ k: number; x: number; y: number; z: number }>
    >;
  const acces = (): Promise<{ placement: boolean; ou: string | null }> =>
    page.evaluate(
      `(() => { const a = ${P_}.aura().pelote().acces; return { placement: a.placement, ou: a.ou }; })()`,
    ) as Promise<{
      placement: boolean;
      ou: string | null;
    }>;
  const I = (await vues()).filter((i) => i.z > 0.6).sort((a, b) => b.z - a.z)[0]!;
  expect(I, 'une île en face').toBeTruthy();
  if (process.env['PLACES_IMG']) await page.screenshot({ path: `${process.env['PLACES_IMG']}/p0.png` });
  await page.mouse.move(cx + I.x * R, cy + I.y * R);
  await page.mouse.down();
  await images(page, 40);
  expect(await acces(), 'l’appui maintenu attrape l’île (le placement de Partager)').toEqual({
    placement: true,
    ou: 'partager',
  });
  const [tx, ty] = [-0.3, -0.35];
  for (let s = 1; s <= 12; s++) {
    await page.mouse.move(cx + (I.x + ((tx - I.x) * s) / 12) * R, cy + (I.y + ((ty - I.y) * s) / 12) * R);
    await images(page, 2);
  }
  await images(page, 4);
  const J = (await vues()).find((i) => i.k === I.k)!;
  expect(Math.hypot(J.x - tx, J.y - ty), 'l’île sous le doigt').toBeLessThan(0.08);
  if (process.env['PLACES_IMG']) await page.screenshot({ path: `${process.env['PLACES_IMG']}/p1.png` });
  await page.mouse.up();
  await images(page, 4);
  expect((await acces()).placement, 'posée, le placement continue').toBe(true);
  await page.mouse.click(z.x + 12, z.y + 40);
  await images(page, 4);
  expect((await acces()).placement, 'un toucher hors de la boule rend la main').toBe(false);
  const g = JSON.parse(
    ((await page.evaluate(`${P_}.magasin.etat().autres['promi_pelote_places'] ?? 'null'`)) as string) || 'null',
  ) as Record<string, number[]> | null;
  expect(Object.keys(g ?? {}).length, 'les places gardées dans l’état').toBe((await vues()).length);
});

/** l'image qui part (le fichier donné à la feuille) contre l'aperçu tel qu'il était à l'instant du partage : la part des pixels écartés de plus de
 * 40 (%), et l'écart moyen */
const apercuContreFichier = (pg: Page): Promise<{ gros: number; moyen: number }> =>
  pg.evaluate(`(async () => { const a = window.__apercuPartage; const bm = await createImageBitmap(window.__fichiers[window.__fichiers.length - 1]);
    // la COMPOSITION, pas le grain : les deux réduites au quart — au repos, les titres des dalles et le grain, rendus à deux échelles, laissent
    // 1,2 % (Ma Toile) et 1,7 % (Mon Folio), constants ; une Toile qui frémissait, une Pelote absente de l'aperçu : 7 à 40 % (15 déc. 2026)
    const w = Math.round(a.width / 4), h = Math.round(a.height / 4);
    const red = (src) => { const t = document.createElement('canvas'); t.width = w; t.height = h; const g = t.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; };
    const p = red(a), q = red(bm);
    let n = 0, s = 0; for (let i = 0; i < p.length; i += 4) { const d = Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])); s += d; if (d > 40) n++; }
    return { gros: Math.round((n / (p.length / 4)) * 10000) / 100, moyen: Math.round((s / (p.length / 4)) * 100) / 100 }; })()`);

for (const [sujet, quand] of [
  ['toile', 'au repos'],
  ['toile', 'ouvert pendant que la Toile frémit'],
  ['folio', 'au repos'],
  ['pelote', 'au repos'],
] as const)
  test(`l’image partagée est l’aperçu au moment du partage — ${sujet}, ${quand} (Tom, 15 déc. 2026)`, async ({
    browser,
  }) => {
    test.setTimeout(180000);
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      hasTouch: true,
    });
    await ctx.addInitScript(GUET);
    // l'aperçu tel qu'il est À L'INSTANT où la feuille s'ouvre (après, l'image nette de la Pelote peut le repeindre)
    await ctx.addInitScript(() => {
      const n = navigator as unknown as { share: (d: unknown) => Promise<void> };
      const f = n.share.bind(navigator);
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: (d: unknown) => {
          const a = document.getElementById('shCanvas') as HTMLCanvasElement;
          const c = document.createElement('canvas');
          c.width = a.width;
          c.height = a.height;
          c.getContext('2d')!.drawImage(a, 0, 0);
          (window as unknown as { __apercuPartage: HTMLCanvasElement }).__apercuPartage = c;
          return f(d);
        },
      });
    });
    const pg = await ctx.newPage();
    try {
      await vraieApp(pg, LS('clair'));
      await pg.waitForTimeout(3000);
      // (sa sonde, « l'app ne voit plus la Toile bouger », est retirée le 15 déc., 3 h : prise 4 fois sur 4 vers 1 h, 0 sur 6 ensuite — le défaut du
      // frémissement dépend de l'instant où l'aperçu se peint ; une sonde qui ne prend pas toujours n'est pas une preuve. CHANTIERS C-378)
      // la Toile frémit pendant toute l'ouverture (relancée toutes les 250 ms, 4 s)
      if (quand !== 'au repos')
        await pg.evaluate(
          'window.Toile_liven(); (() => { let n = 0; const t = setInterval(() => { window.Toile_liven(); if (++n >= 16) clearInterval(t); }, 250); })()',
        );
      await pg.evaluate(`${P_}.nav.ouvrir('partager')`);
      if (sujet !== 'toile') {
        // le sujet choisi par Peaufiner, au toucher (l'horloge n'est pas pilotée ici : des délais)
        await pg.waitForFunction(`${PART}.etat().pret`, undefined, { timeout: 60000, polling: 100 });
        await tap(pg, '#shcPeaufiner');
        await pg.waitForTimeout(800);
        await tap(pg, '#shcPile .sujets .sh-p', RANG[sujet]);
        await pg.waitForTimeout(1500);
        await tap(pg, '#shcPeaufiner');
      }
      await pg.waitForTimeout(1500);
      await pg.waitForFunction(`${PART}.etat().pret`, undefined, { timeout: 60000, polling: 100 });
      // l'aperçu au repos (une transition qui le refait est finie)
      await pg.waitForFunction(`!document.querySelector('#shWrap .sh-avant')`, undefined, {
        timeout: 10000,
        polling: 100,
      });
      await pg.touchscreen.tap(...(await centre(pg, '#shShareBtn')));
      await pg.waitForFunction('window.__fichiers.length === 1', undefined, { timeout: 20000, polling: 100 });
      const e = await apercuContreFichier(pg);
      if (e.gros > 3) {
        // l'échec garde ses deux images (l'aperçu à l'instant du partage, à gauche ; le fichier, à droite)
        const u =
          (await pg.evaluate(`(async () => { const a = window.__apercuPartage; const bm = await createImageBitmap(window.__fichiers[0]);
          const t = document.createElement('canvas'); t.width = a.width * 2; t.height = a.height; const g = t.getContext('2d'); g.drawImage(a, 0, 0);
          g.drawImage(bm, a.width, 0, a.width, a.height); return t.toDataURL(); })()`)) as string;
        const d = join(RACINE, 'promi', 'tests', 'rendu', 'resultats', 'partager');
        mkdirSync(d, { recursive: true });
        writeFileSync(
          join(d, `apercu-${sujet}-ECHEC-${String(Date.now())}.png`),
          Buffer.from(u.split(',')[1]!, 'base64'),
        );
      }
      expect(
        e.gros,
        `les pixels écartés de plus de 40 : ${String(e.gros)} % (écart moyen ${String(e.moyen)})`,
      ).toBeLessThanOrEqual(3);
      expect(e.moyen, 'l’écart moyen').toBeLessThanOrEqual(3);
    } finally {
      await ctx.close();
    }
  });
