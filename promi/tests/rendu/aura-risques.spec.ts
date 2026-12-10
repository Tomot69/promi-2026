/**
 * LOT 6, REPRISE (29 nov. 2026) — LES RISQUES DE L'AURA ET DE LA PELOTE (R1 à R11), un test et sa sonde chacun. R12 (l'image de « PARTAGER MA
 * PELOTE ») vient avec l'écran Partager, pas encore porté : sa porte ne mène nulle part aujourd'hui.
 */
import { test, expect, type Page } from '@playwright/test';
import { PNG } from 'pngjs';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { vraieApp, images, sonde, stockageFiches, appareil, P_, RACINE, prototype } from './aides.ts';

type Ls = Record<string, string>;
const LS = (): Ls => ({ ...stockageFiches(true), promi_prenom: 'Tom' });
const AURA = `${P_}.aura()`;
const ev = <T>(pg: Page, code: string): Promise<T> => pg.evaluate(code);

/** la Pelote ouverte, préparée et visible (l'horloge pilotée : la préparation tient dans le geste) */
async function ouvrir(pg: Page): Promise<void> {
  await ev(pg, `${P_}.nav.ouvrir('aura')`);
  for (let k = 0; k < 3; k++) await images(pg, 30);
  expect(await ev(pg, `${AURA}.ouvert()`), 'l’Aura est ouverte').toBe(true);
  expect(await ev(pg, `${AURA}.pelote().etat()`), 'la Pelote est prête').toMatchObject({ pret: true, erreur: null });
}
async function fermer(pg: Page): Promise<void> {
  await ev(pg, `${AURA}.fermer()`);
  for (let k = 0; k < 2; k++) await images(pg, 30);
}
/** compte tout ce que la Pelote fait : les fonctions de son moteur, et ses dessins à la carte graphique */
const COMPTER = (): void => {
  const w = window as unknown as {
    PeloteMoteur?: Record<string, unknown>;
    __pel: { moteur: number; gl: number; contextes: number; toile: number };
  };
  w.__pel = { moteur: 0, gl: 0, contextes: 0, toile: 0 };
  let M: Record<string, unknown> | undefined;
  Object.defineProperty(window, 'PeloteMoteur', {
    configurable: true,
    get: () => M,
    set(v: Record<string, unknown>) {
      for (const k of Object.keys(v)) {
        const f = v[k];
        if (typeof f === 'function')
          v[k] = function (this: unknown, ...a: unknown[]): unknown {
            w.__pel.moteur++;
            return (f as (...x: unknown[]) => unknown).apply(this, a);
          };
      }
      M = v;
    },
  });
  const P2 = WebGL2RenderingContext.prototype;
  for (const k of ['drawArrays', 'drawElements'] as const) {
    const f = P2[k] as (...a: unknown[]) => unknown;
    (P2 as unknown as Record<string, unknown>)[k] = function (this: WebGL2RenderingContext, ...a: unknown[]): unknown {
      w.__pel.gl++;
      return f.apply(this, a);
    };
  }
  const gc = HTMLCanvasElement.prototype.getContext as unknown as (...a: unknown[]) => unknown;
  (HTMLCanvasElement.prototype as unknown as Record<string, unknown>)['getContext'] = function (
    this: HTMLCanvasElement,
    ...a: unknown[]
  ): unknown {
    const c = this as HTMLCanvasElement & { __vu?: 1 };
    if (a[0] === 'webgl2' && !c.__vu) {
      c.__vu = 1;
      w.__pel.contextes++;
    }
    return gc.apply(this, a);
  };
  const C2 = CanvasRenderingContext2D.prototype;
  for (const k of ['clearRect', 'fillRect', 'drawImage', 'fill', 'stroke'] as const) {
    const f = C2[k] as (...a: unknown[]) => unknown;
    (C2 as unknown as Record<string, unknown>)[k] = function (
      this: CanvasRenderingContext2D,
      ...a: unknown[]
    ): unknown {
      if (this.canvas.id === 'toileCv') w.__pel.toile++;
      return f.apply(this, a);
    };
  }
};
const compte = (pg: Page): Promise<{ moteur: number; gl: number; contextes: number; toile: number }> =>
  pg.evaluate(() => ({
    ...(window as unknown as { __pel: { moteur: number; gl: number; contextes: number; toile: number } }).__pel,
  }));

test('R1 : l’état des poils par tranches est celui du moteur, octet pour octet (deux ouvertures, des îles, des caresses)', async ({
  page,
}) => {
  test.setTimeout(180000);
  await vraieApp(page, LS(), 0);
  await ouvrir(page);
  const juger = async (quoi: string): Promise<void> => {
    const a = await ev<string>(page, `${AURA}.pelote().empreinteEtat(false)`);
    const b = await ev<string>(page, `${AURA}.pelote().empreinteEtat(true)`);
    expect(a, quoi).toBe(b);
    expect(a.startsWith('aura|'), quoi).toBe(true);
  };
  await juger('la première ouverture');
  // la sonde : une tranche rend un poil d'une autre couleur
  if (sonde('aura-tranches'))
    await page.evaluate(() => {
      const M = (
        window as unknown as { PeloteMoteur: { peint(c: unknown, o: { semis: Record<string, unknown> }): unknown } }
      ).PeloteMoteur;
      const f = M.peint.bind(M);
      M.peint = (c, o) => {
        const r = f(c, o);
        const s = o.semis;
        if ((s['n'] as number) > 1 && (s['n'] as number) < 5000) {
          const ci = (s['__st'] as { ci: Int16Array }).ci;
          ci[0] = ci[0]! + 1;
        }
        return r;
      };
    });
  await fermer(page);
  await ouvrir(page);
  await juger('la seconde ouverture (la base gardée)');
});

// (C-350, chef de chantier, 30 nov. 2026 : « R1 reste : aucun travail de Pelote pendant une animation visible ni pendant une plantation » — la préparation
//  d'avance, au repos seulement, se juge dans aura-avance.spec ; elle est éteinte au banc, sauf `&pelote=1`)
test('R1 : aucun travail de Pelote Aura fermée, ni pendant une plantation, ni avant la première ouverture', async ({
  page,
}) => {
  test.setTimeout(180000);
  await page.addInitScript(COMPTER);
  await vraieApp(page, LS());
  const attendre = (ms: number): Promise<void> => page.waitForTimeout(ms);
  await attendre(5000);
  expect(await compte(page), 'cinq secondes au repos, l’Aura jamais ouverte').toMatchObject({
    moteur: 0,
    gl: 0,
    contextes: 0,
  });
  expect(
    await ev(page, `Object.keys(${P_}.magasin.etat().autres).filter((k)=>k.startsWith('promi_pelote_')).length`),
    'aucun tirage de la Pelote écrit',
  ).toBe(0);
  await ev(page, `${P_}.nav.ouvrir('aura')`);
  await page.waitForFunction(`${AURA}.ouvert()`, undefined, { timeout: 90000 });
  await attendre(1500);
  await ev(page, `${AURA}.fermer()`);
  await attendre(900);
  const a = await compte(page);
  expect(a.moteur, 'l’Aura ouverte : le moteur a tourné').toBeGreaterThan(0);
  // la sonde : une préparation au repos, comme en L6-4
  if (sonde('aura-repos'))
    await page.evaluate(() => {
      setTimeout(() => {
        (window as unknown as { PeloteMoteur: { rampeVelours(c: number[]): unknown } }).PeloteMoteur.rampeVelours([
          1, 2, 3,
        ]);
      }, 900);
    });
  // une parole tenue, puis quatre secondes de repos : rien
  await ev(
    page,
    `(()=>{const p=${P_}.magasin.etat().paroles.find((q)=>q.status==='encours'&&!q.draft);${P_}.magasin.tenir(p.id,[{x:0,y:0},{x:1,y:1}],Date.now());})()`,
  );
  await attendre(4500);
  expect(await compte(page), 'l’Aura fermée, une parole vient d’être tenue').toMatchObject({
    moteur: a.moteur,
    gl: a.gl,
    contextes: a.contextes,
  });
});

test('R2 : une seule boucle d’images, menée par l’horloge unique (cinq ouvertures)', async ({ page }) => {
  test.setTimeout(180000);
  await vraieApp(page, LS(), 0);
  for (let k = 0; k < 5; k++) {
    await ouvrir(page);
    if (k < 4) await fermer(page);
  }
  // la sonde : une seconde boucle peint aussi
  if (sonde('aura-boucles'))
    await page.evaluate(() => {
      const p = (window as unknown as { __promi: { aura(): { pelote(): { peindre(): boolean } } } }).__promi
        .aura()
        .pelote();
      const im = (): void => {
        p.peindre();
        requestAnimationFrame(im);
      };
      requestAnimationFrame(im);
    });
  const n0 = await ev<number>(page, `${AURA}.pelote().etat().peints`);
  await images(page, 30);
  expect(
    (await ev<number>(page, `${AURA}.pelote().etat().peints`)) - n0,
    'trente images de l’horloge : trente images de Pelote',
  ).toBe(30);
});

test('R3 : la Toile ne dessine rien sous l’Aura, la Pelote rien une fois l’Aura fermée', async ({ page }) => {
  test.setTimeout(180000);
  await page.addInitScript(COMPTER);
  await vraieApp(page, LS(), 0);
  await ouvrir(page);
  await images(page, 60);
  // la sonde : la Toile n'est plus couverte
  if (sonde('aura-toile'))
    await page.evaluate(() => {
      const c = document.querySelector<HTMLCanvasElement>('#toileCv')!;
      const im = (): void => {
        c.getContext('2d')!.clearRect(0, 0, 1, 1);
        requestAnimationFrame(im);
      };
      requestAnimationFrame(im);
    });
  const a = await compte(page);
  // vingt secondes de l'horloge : la vie au repos de la Toile (5 à 15 s) tomberait dedans
  for (let k = 0; k < 12; k++) await images(page, 100);
  const b = await compte(page);
  expect(b.toile - a.toile, 'des dessins de la Toile sous l’Aura').toBe(0);
  expect(b.gl, 'la Pelote, elle, vit').toBeGreaterThan(a.gl);
  await fermer(page);
  const c = await compte(page);
  for (let k = 0; k < 3; k++) await images(page, 100);
  const d = await compte(page);
  expect([d.gl - c.gl, d.moteur - c.moteur], 'la Pelote, l’Aura fermée').toEqual([0, 0]);
});

test('R4 : la rotation suit le temps — un tour en 67 s à 30 comme à 60 images par seconde', async ({ page }) => {
  test.setTimeout(180000);
  await vraieApp(page, LS(), 0);
  await ouvrir(page);
  await ev(page, `${AURA}.pelote().fige(false)`);
  // l'angle parcouru en 200 s (la dérive de l'axe : les vitesses tirées entre 0,85 et 1,15 s'y moyennent), à deux cadences
  const tours = async (ips: number): Promise<number> =>
    page.evaluate(
      ([ips, faux]) => {
        const p = (
          window as unknown as {
            __promi: { aura(): { pelote(): { tourner(dt: number): void; vue: { om: number } } } };
          }
        ).__promi
          .aura()
          .pelote();
        let a = 0;
        const n = 400 * ips!;
        for (let i = 0; i < n; i++) {
          p.tourner(faux ? 1 / 60 : 1 / ips!);
          a += p.vue.om * (1 / ips!) * (faux ? ips! / 60 : 1);
        }
        return 400 / (a / (2 * Math.PI));
      },
      [ips, sonde('aura-images') ? 1 : 0] as const,
    );
  for (const ips of [30, 60]) {
    const s = await tours(ips);
    // (la sonde : le pas compté en images — un tour deux fois plus long à 30 images par seconde)
    expect(s, `un tour à ${String(ips)} images par seconde (s)`).toBeGreaterThan(66.7 * 0.9);
    expect(s, `un tour à ${String(ips)} images par seconde (s)`).toBeLessThan(66.7 * 1.1);
  }
});

for (const theme of ['sombre', 'clair'] as const)
  test(`R5 : aucune frange autour de la Pelote — l’anneau qui la suit est le fond exact : ${theme}`, async ({
    browser,
  }) => {
    test.setTimeout(180000);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
    const page = await ctx.newPage();
    try {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await vraieApp(page, { ...LS(), promi_theme: theme === 'clair' ? 'light' : 'dark' }, 0);
      await ouvrir(page);
      // C-357 (5 déc. 2026) — L'AURA ARRIVÉE, PAS EN TRAIN D'ARRIVER. Ce juge rougissait 4 fois sur 120 avant l'agrandissement (b8a2709), 5 sur 120
      // après : captures à l'appui, la photo partait pendant la glissière de l'écran (une transition du navigateur, en temps réel : l'horloge
      // pilotée ne l'attend pas) — la Pelote encore 15 pt plus bas que la place où l'anneau la cherche (il mordait sa silhouette de biais, à 20–47°
      // sous l'horizontale), ou l'écran encore en fondu (le fond à un niveau près). On attend l'écran posé : ni `ix-bas`, ni transition en cours
      // (la glissière, le fondu), opaque. Relu DEPUIS LE BANC toutes les 50 ms : en mode piloté, les minuteurs et les images de la page sont ceux
      // de l'horloge de l'app, qui ne court pas seule — une attente posée dans la page (`waitForFunction`) n'y était jamais relue
      const pose = (): Promise<boolean> =>
        page.evaluate(() => {
          const e = document.getElementById('auraScreen')!;
          return (
            !e.classList.contains('ix-bas') && getComputedStyle(e).opacity === '1' && e.getAnimations().length === 0
          );
        });
      for (let t = 0; !(await pose()); t += 50) {
        expect(t, 'l’écran de l’Aura posé').toBeLessThan(20000);
        await page.waitForTimeout(50);
      }
      // la sonde : une frange claire d'un point autour de la boule
      if (sonde('aura-frange'))
        await page.addStyleTag({
          content: '#auraScreen .au-bo{outline:1px solid #ffffff22;border-radius:50%;outline-offset:-17px}',
        });
      const png = PNG.sync.read(await page.screenshot({ clip: await appareil(page) }));
      const bo = await page.evaluate(() => {
        const r = document.querySelector('#auraScreen .au-bo')!.getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2];
      });
      const decide = theme === 'clair' ? 'rgb(234, 217, 185)' : 'rgb(5, 3, 2)';
      expect(
        await page.evaluate(() => getComputedStyle(document.getElementById('auraScreen')!).backgroundColor),
        'le fond de l’Aura',
      ).toBe(decide);
      // le fond tel que la capture le rend (le profil de l'écran peut décaler d'un niveau) : lu loin de la Pelote, à la même hauteur
      const j = (Math.round(bo[1]! * 3) * png.width + 12) * 4;
      const fond = [...png.data.subarray(j, j + 3)];
      decide.match(/\d+/g)!.forEach((v, k) => {
        expect(Math.abs(fond[k]! - +v), 'le fond rendu').toBeLessThanOrEqual(1);
      });
      const fautes: string[] = [];
      // de 130 à 134 pt du centre pour la Pelote du prototype (les pointes du poil finissent à 128 au plus), hors de l'ombre portée au sol
      // (le bas, ± 40°). C-362 (demande 3, Tom, 4 déc. 2026) : la Pelote de l'Aura est 9 pt plus grande, POILS COMPRIS (silhouette 242 → 251 pt,
      // en dur) : l'anneau suit la même échelle (134,8 → 139 pt)
      const ECH = 251 / 242;
      for (let a = 0; a < 360; a += 1)
        for (let r = 130 * ECH; r <= 134 * ECH; r += 0.5) {
          const t = (a * Math.PI) / 180;
          if (Math.abs(((a - 90 + 540) % 360) - 180) < 40) continue;
          const x = Math.round((bo[0]! + r * Math.cos(t)) * 3);
          const y = Math.round((bo[1]! + r * Math.sin(t)) * 3);
          const i = (y * png.width + x) * 4;
          if ([0, 1, 2].some((k) => png.data[i + k] !== fond[k]))
            fautes.push(`${String(a)}° à ${r.toFixed(1)} pt : ${[...png.data.subarray(i, i + 3)].join(',')}`);
        }
      expect(fautes.slice(0, 5), `${String(fautes.length)} pixels de l'anneau ne sont pas le fond`).toEqual([]);
    } finally {
      await ctx.close();
    }
  });

test('R6 : le contexte de la carte graphique perdu, la Pelote se redessine ; trente ouvertures, un seul contexte', async ({
  page,
}) => {
  test.setTimeout(300000);
  await page.addInitScript(COMPTER);
  await vraieApp(page, LS(), 0);
  await ouvrir(page);
  const etat = await ev<{ gl: boolean }>(page, `${AURA}.pelote().etat()`);
  test.skip(!etat.gl, 'la carte graphique n’est pas disponible ici (le secours au processeur) : R6 ne s’y juge pas');
  for (let k = 0; k < 30; k++) {
    await ev(page, `${AURA}.fermer()`);
    await images(page, 30);
    await ev(page, `${P_}.nav.ouvrir('aura')`);
    await images(page, 2);
    // la sonde : un contexte neuf à chaque ouverture
    if (sonde('aura-contextes')) await page.evaluate(() => document.createElement('canvas').getContext('webgl2'));
  }
  // un contexte pour dire si la carte est là, un pour peindre
  expect((await compte(page)).contextes, 'contextes ouverts').toBeLessThanOrEqual(2);
  const pleins = (): Promise<{ n: number; canevas: number }> =>
    page.evaluate(() => {
      const L = [...document.querySelectorAll<HTMLCanvasElement>('#auBouleGL')];
      const c = L[L.length - 1]!;
      const d = document.createElement('canvas');
      d.width = d.height = 60;
      const g = d.getContext('2d')!;
      g.drawImage(c, 0, 0, 60, 60);
      const px = g.getImageData(0, 0, 60, 60).data;
      let n = 0;
      for (let i = 3; i < px.length; i += 4) if (px[i]! > 200) n++;
      return { n, canevas: L.length };
    });
  const avant = await pleins();
  expect(avant.n).toBeGreaterThan(1000);
  await page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>('#auBouleGL')!;
    c.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext();
  });
  await page.waitForTimeout(400);
  for (let k = 0; k < 2; k++) await images(page, 30);
  const apres = await pleins();
  expect(apres.canevas, 'un seul canevas').toBe(1);
  expect(apres.n, 'la Pelote redessinée').toBeGreaterThan(1000);
  expect(await ev(page, `${AURA}.pelote().etat().gl`), 'par la carte graphique').toBe(true);
});

for (const theme of ['sombre', 'clair'] as const)
  test(`R7 : les couleurs du canevas sont celles de la palette, en sRGB : ${theme}`, async ({ page }) => {
    test.setTimeout(180000);
    await vraieApp(page, { ...LS(), promi_theme: theme === 'clair' ? 'light' : 'dark' }, 0);
    await ouvrir(page);
    const r = await page.evaluate(() => {
      const p = (
        window as unknown as {
          __promi: {
            aura(): { pelote(): { couleurs(): { sol: number[]; corps: number[] | null } } };
            facade: { tonsPelote(): number[][] };
          };
        }
      ).__promi;
      const c = document.querySelector<HTMLCanvasElement>('#auBouleGL');
      const g = c?.getContext('webgl2') as
        (WebGL2RenderingContext & { drawingBufferColorSpace?: string }) | null | undefined;
      const m = [...document.querySelectorAll<HTMLCanvasElement>('#auraScreen .au-bx canvas')].map(
        (x) =>
          (
            x.getContext('2d') as
              (CanvasRenderingContext2D & { getContextAttributes?(): { colorSpace?: string } }) | null
          )?.getContextAttributes?.().colorSpace ?? 'srgb',
      );
      const C = p.aura().pelote().couleurs();
      return {
        espace: g?.drawingBufferColorSpace ?? 'srgb',
        m,
        sol: C.sol,
        corps: C.corps,
        tons: p.facade.tonsPelote(),
      };
    });
    expect(r.espace, 'le canevas de la Pelote').toBe('srgb');
    expect(
      [...new Set(r.m)].filter((x) => x !== 'srgb'),
      'les dalles',
    ).toEqual([]);
    const sol = sonde('aura-ton') ? [r.sol[0]! + 3, r.sol[1]!, r.sol[2]!] : r.sol;
    const ton = (c: number[] | null): boolean => !!c && r.tons.some((t) => t.every((v, i) => Math.abs(v - c[i]!) < 1));
    expect(ton(sol), `le poil ${JSON.stringify(sol)} est un ton de la palette`).toBe(true);
    expect(ton(r.corps), `le corps ${JSON.stringify(r.corps)} est un ton de la palette`).toBe(true);
  });

test('R8 : une parole tenue entre dans la Pelote et dans « Ce que tu as tenu », sur les trois natures', async ({
  page,
}) => {
  test.setTimeout(240000);
  await vraieApp(page, LS(), 0);
  const lire = (): Promise<{ iles: number; liste: number[] }> =>
    page.evaluate(() => {
      const p = (window as unknown as { __promi: { aura(): { pelote(): { iles(): { n: number } } } } }).__promi;
      return {
        iles: p.aura().pelote().iles().n,
        liste: [...document.querySelectorAll<HTMLElement>('#auraScreen .au-gr .au-c')].map((c) => +c.dataset['pid']!),
      };
    });
  await ouvrir(page);
  let av = await lire();
  for (const [nom, choix] of [
    ['Promi', '!q.chiche&&!q.nuee&&q.who==="moi"'],
    ['Chiche', 'q.chiche'],
    ['Cercle', 'q.nuee&&!q.chiche'],
  ] as const) {
    await fermer(page);
    const id = await ev<number>(
      page,
      `(()=>{const P=${P_}.magasin.etat().paroles.filter((q)=>${choix}&&q.status==='encours'&&!q.draft&&(!q.from||q.from==='moi'));` +
        `for(const p of P){if(${P_}.magasin.tenir(p.id,[{x:0,y:0},{x:1,y:1}],Date.now())==='tenue')return p.id;}return -1;})()`,
    );
    expect(id, `${nom} : une parole à tenir`).toBeGreaterThan(-1);
    // la sonde : l'Aura rouverte montre l'état d'avant
    await ouvrir(page);
    let ap = await lire();
    if (sonde('aura-perimee')) ap = av;
    expect(ap.liste[0], `${nom} : en tête de « Ce que tu as tenu »`).toBe(id);
    expect(ap.iles, `${nom} : une île de plus`).toBe(av.iles + 1);
    av = ap;
  }
});

test('R9 : le toucher repris par iOS relâche le creux, et la caresse ne fait pas défiler la colonne', async ({
  page,
}) => {
  test.setTimeout(180000);
  await vraieApp(page, LS(), 0);
  await ouvrir(page);
  const r = await page.evaluate((faux) => {
    const p = (
      window as unknown as {
        __promi: {
          aura(): {
            pelote(): {
              acces: { emp: { tr: number } | null; prise: boolean };
              ilesEcran(): Array<{ x: number; y: number; z: number }>;
            };
          };
          horloge: { images(n: number): void };
        };
      }
    ).__promi;
    const e = document.querySelector<HTMLElement>('#auraScreen .au-prise')!;
    const b = e.getBoundingClientRect();
    const cad = document.getElementById('auCadre')!;
    // C-370 (Tom, 10 déc. 2026) : un appui sur une île l'attrape sans la creuser — le doigt se pose HORS des îles (le premier point, près du centre,
    // à plus d'un demi-rayon d'île de chacune)
    const cvb = document.getElementById('auBoule')!;
    const cb = cvb.getBoundingClientRect();
    // le rayon de la boule tel que les gestes le lisent (gestes.ts, `surBoule`) : la largeur du canevas × l'échelle de l'appareil × R_BOULE
    const Rb =
      (cvb.offsetWidth || cb.width) * (document.getElementById('device')!.getBoundingClientRect().width / 390) * 0.392;
    const iles = p
      .aura()
      .pelote()
      .ilesEcran()
      .filter((i) => i.z > 0);
    let ox = 0;
    let oy = 0;
    cherche: for (const rr of [0, 0.15, 0.3, 0.45])
      for (let a = 0; a < 12; a++) {
        const x = rr * Math.cos((a * Math.PI) / 6);
        const y = rr * Math.sin((a * Math.PI) / 6) - 0.2;
        if (iles.every((i) => Math.hypot(i.x - x, i.y - y) > 0.42)) {
          ox = x * Rb + (cb.left + cb.width / 2) - (b.left + b.width / 2);
          oy = y * Rb + (cb.top + cb.height / 2) - (b.top + b.height / 2);
          break cherche;
        }
      }
    const ptr = (t: string, dx: number, dy: number): void => {
      e.dispatchEvent(
        new PointerEvent(t, {
          bubbles: true,
          cancelable: true,
          pointerId: 7,
          pointerType: 'touch',
          isPrimary: true,
          clientX: b.left + b.width / 2 + ox + dx,
          clientY: b.top + b.height / 2 + oy + dy,
          width: 26,
          height: 26,
        }),
      );
    };
    const A = p.aura().pelote().acces;
    ptr('pointerdown', 0, 0);
    p.horloge.images(20);
    const pose = { emp: !!A.emp && A.emp.tr === 0, prise: A.prise };
    for (let i = 1; i <= 8; i++) ptr('pointermove', 0, i * 6);
    if (!faux) ptr('pointercancel', 0, 48);
    p.horloge.images(240);
    return { pose, prise: A.prise, emp: A.emp, touche: getComputedStyle(e).touchAction, haut: cad.scrollTop };
  }, sonde('aura-cancel'));
  expect(r.pose, 'le doigt posé creuse').toEqual({ emp: true, prise: true });
  expect(r.prise, 'annulé : la Pelote n’est plus tenue').toBe(false);
  expect(r.emp, 'annulé : le creux est revenu').toBeNull();
  expect([r.touche, r.haut], 'la caresse ne défile pas').toEqual(['none', 0]);
});

const etatsTom = (): string[] => {
  const d = join(RACINE, 'etats');
  return existsSync(d)
    ? readdirSync(d)
        .filter((f) => f.startsWith('tom-') && f.endsWith('.json'))
        .sort()
    : [];
};
/** n paroles, toutes tenues : l'état des fiches, ses paroles répétées */
function etatN(n: number): Ls {
  const ls = LS();
  const e = JSON.parse(ls['promi_state']!) as { promises: Array<Record<string, unknown>> };
  const m = e.promises.filter((p) => !p['draft']);
  e.promises = Array.from({ length: n }, (_, i) => ({
    ...m[i % m.length],
    id: 1000 + i,
    title: `parole ${String(i + 1)}`,
    status: n > 1 || i === 0 ? 'tenu' : 'encours',
    from: undefined,
    place: undefined,
  }));
  return { ...ls, promi_state: JSON.stringify(e) };
}
for (const [nom, faire] of [
  ['aucune parole', () => etatN(0)],
  ['une parole', () => etatN(1)],
  ['500 paroles', () => etatN(500)],
  [
    'l’état de Tom (A2, sur le Mac)',
    () => {
      const f = etatsTom().pop();
      if (!f) return null;
      const x = JSON.parse(readFileSync(join(RACINE, 'etats', f), 'utf8')) as { ls?: Ls };
      return x.ls ?? null;
    },
  ],
] as const)
  test(`R10 : l’Aura dans les cas extrêmes : ${nom}`, async ({ page }) => {
    test.setTimeout(300000);
    const ls = faire();
    test.skip(!ls, 'aucun état exporté de Tom ici (hors de son Mac)');
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(String(e)));
    await vraieApp(page, ls!, 0);
    await ouvrir(page);
    // la sonde (sur « une parole ») : la colonne déborde en largeur
    if (sonde('aura-deborde')) await page.addStyleTag({ content: '#auCadre .au-mot{width:520px!important}' });
    const r = await page.evaluate(() => {
      const c = document.getElementById('auCadre')!;
      const vis = (s: string): boolean => {
        const e = document.querySelector<HTMLElement>(s);
        return !!e && e.getClientRects().length > 0;
      };
      const p = (window as unknown as { __promi: { aura(): { pelote(): { iles(): { n: number; peintes: number } } } } })
        .__promi;
      return {
        deborde: c.scrollWidth - c.clientWidth,
        vide: c.classList.contains('au-vide'),
        inv: vis('#auraScreen .au-inv'),
        liste: document.querySelectorAll('#auraScreen .au-gr .au-c').length,
        tenues: p.aura().pelote().iles(),
      };
    });
    expect(r.deborde, 'rien ne déborde en largeur').toBeLessThanOrEqual(0);
    expect(r.inv, 'les deux phrases d’une Aura vide, seulement sans parole').toBe(r.vide);
    expect(r.tenues.n, 'autant de tenues que la liste').toBe(r.liste);
    expect(erreurs).toEqual([]);
  });

test('C-308 : l’apostrophe de « L’AURA » clignote avec le I de PROMI, au bleu exact — rien de figé', async ({
  page,
}) => {
  test.setTimeout(180000);
  await vraieApp(page, LS());
  await page.waitForTimeout(370);
  await ev(page, `${P_}.nav.ouvrir('aura')`);
  await page.waitForFunction(`${AURA}.ouvert()`, undefined, { timeout: 90000 });
  await page.waitForTimeout(1200);
  // la sonde : l'apostrophe repart de zéro, hors de phase
  if (sonde('aura-phase'))
    await page.evaluate(() => {
      for (const a of document.querySelector('#auraScreen .au-apo')!.getAnimations())
        a.currentTime = (a.currentTime as number) + 400;
    });
  const r = await page.evaluate(async () => {
    const I = document.querySelector('.acc-mm i')!;
    const A = document.querySelector('#auraScreen .au-apo')!;
    const t = (e: Element): number => Number(e.getAnimations()[0]?.currentTime ?? NaN);
    const vus = new Set<string>();
    let ecart = 0;
    const fin = performance.now() + 2600;
    while (performance.now() < fin) {
      await new Promise((s) => requestAnimationFrame(s));
      ecart = Math.max(ecart, Math.abs(t(I) - t(A)));
      vus.add(getComputedStyle(A).opacity);
    }
    return {
      ecart,
      vus: [...vus].sort(),
      noms: [I, A].map((e) => getComputedStyle(e).animationName),
      coul: [I, A].map((e) => getComputedStyle(e).color),
    };
  });
  expect(r.noms).toEqual(['promiBlink', 'promiBlink']);
  expect(r.ecart, 'la même phase (ms)').toBeLessThan(20);
  expect(r.vus.length, 'elle clignote').toBeGreaterThan(1);
  expect(r.coul, 'le bleu exact #82AEF8').toEqual(['rgb(130, 174, 248)', 'rgb(130, 174, 248)']);
});

test('R11 : dix allers-retours entre l’Aura et la Toile, puis l’arrière-plan : l’état est intact', async ({ page }) => {
  test.setTimeout(240000);
  await vraieApp(page, LS(), 0);
  const etat = (): Promise<string> =>
    ev(
      page,
      `(()=>{const e=JSON.parse(JSON.stringify(${P_}.magasin.etat()));for(const k of Object.keys(e.autres))if(k.startsWith('promi_pelote_'))delete e.autres[k];return JSON.stringify(e);})()`,
    );
  const avant = await etat();
  const noeuds = (): Promise<number> => page.evaluate(() => document.querySelectorAll('canvas').length);
  await ouvrir(page);
  await fermer(page);
  const n0 = await noeuds();
  for (let k = 0; k < 10; k++) {
    await ouvrir(page);
    await fermer(page);
    // la sonde : un canevas oublié à chaque ouverture
    if (sonde('aura-fuite')) await page.evaluate(() => document.body.appendChild(document.createElement('canvas')));
  }
  await page.evaluate(() => {
    for (const v of [true, false]) {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => v });
      document.dispatchEvent(new Event('visibilitychange'));
    }
  });
  await images(page, 60);
  expect(await noeuds(), 'aucun canevas oublié').toBe(n0);
  expect(await etat(), 'l’état').toBe(avant);
  await ouvrir(page);
});

/**
 * LE SECOURS AU PROCESSEUR (chef de chantier, 29 nov. 2026 : « il a son test, mêmes couleurs exactes que le rendu WebGL 2 ») — un appareil sans carte
 * graphique : la même Pelote, les mêmes tirages, la même vue. Le premier test juge ce qui est tenu : le secours peint, aux mêmes tons déclarés, la même
 * silhouette. Le second juge la couleur RENDUE, et il est INSCRIT ROUGE (C-338) : le peintre de secours du moteur repris garde la composition d'avant
 * v202a (le poil s'y mêle au corps) — le moteur est une copie octet pour octet, on ne l'y corrige pas sans Tom. Le jour où il l'est, `test.fail` rougit.
 */
async function rendreSecours(
  browser: import('@playwright/test').Browser,
  theme: 'sombre' | 'clair',
  gl: boolean,
): Promise<{ png: PNG; tons: string; gl: boolean; c: [number, number] }> {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  if (!gl) await page.addInitScript('window._peloteGL = false;');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await vraieApp(page, { ...LS(), promi_theme: theme === 'clair' ? 'light' : 'dark' }, 0);
  await ouvrir(page);
  // la sonde : le secours tire d'autres tons
  const sol = !gl && sonde('secours-ton') ? 1 : 0;
  await ev(
    page,
    `(()=>{const p=${AURA}.pelote();p.poserTirages({solTire:${String(sol)},corpsOrdre:[2,1,0],corpsIdx:2,texteOrdre:[1,2,3,0],solEvite:-1});
      p.sansIles(true);p.fige(true);p.poserVue(2.9,0.32);document.querySelector('#auraScreen .au-rot').style.transform='rotate(0deg)';p.peindre();})()`,
  );
  for (let k = 0; k < 3; k++) await images(page, 30);
  const r = {
    png: PNG.sync.read(await page.screenshot({ clip: await appareil(page) })),
    tons: JSON.stringify(await ev(page, `${AURA}.pelote().couleurs()`)),
    gl: await ev<boolean>(page, `${AURA}.pelote().etat().gl`),
    c: (await page.evaluate(() => {
      const q = document.querySelector('#auraScreen .au-bo')!.getBoundingClientRect();
      return [q.left + q.width / 2, q.top + q.height / 2];
    })) as [number, number],
  };
  await ctx.close();
  return r;
}
/** le rayon de la silhouette (pt), par direction : le dernier pixel qui n'est pas le fond, hors de l'ombre au sol */
function rayons(p: PNG, c: [number, number]): number[] {
  const px = (x: number, y: number): number => (Math.round(y * 2) * p.width + Math.round(x * 2)) * 4;
  const f = px(6, c[1]);
  const out: number[] = [];
  for (let a = -160; a <= -20; a += 5) {
    const t = (a * Math.PI) / 180;
    let r = 140;
    for (; r > 90; r -= 0.5) {
      const i = px(c[0] + r * Math.cos(t), c[1] + r * Math.sin(t));
      if ([0, 1, 2].some((k) => Math.abs(p.data[i + k]! - p.data[f + k]!) > 12)) break;
    }
    out.push(r);
  }
  return out;
}
for (const theme of ['sombre', 'clair'] as const) {
  test(`le secours au processeur : il peint, aux tons et à la silhouette de la carte graphique : ${theme}`, async ({
    browser,
  }) => {
    test.setTimeout(240000);
    const carte = await rendreSecours(browser, theme, true);
    const sec = await rendreSecours(browser, theme, false);
    expect(sec.gl, 'le secours a peint (pas la carte)').toBe(false);
    expect(sec.tons, 'les tons déclarés').toBe(carte.tons);
    const R = rayons(sec.png, sec.c);
    rayons(carte.png, carte.c).forEach((r, k) => {
      expect(Math.abs(r - R[k]!), `la silhouette, direction ${String(k)}`).toBeLessThanOrEqual(3);
    });
  });
  test(`le secours au processeur : mêmes couleurs rendues que la carte graphique : ${theme}`, async ({ browser }) => {
    test.setTimeout(240000);
    const carte = await rendreSecours(browser, theme, true);
    test.skip(!carte.gl, 'la carte graphique n’est pas disponible ici : rien à quoi comparer le secours');
    test.fail(true, 'C-338 : le peintre de secours du moteur repris mêle le poil au corps (composition d’avant v202a)');
    const sec = await rendreSecours(browser, theme, false);
    const som = [0, 0, 0];
    let n = 0;
    for (let y = -100; y <= 100; y += 0.5)
      for (let x = -100; x <= 100; x += 0.5) {
        if (x * x + y * y > 10000) continue;
        const i = (Math.round((carte.c[1] + y) * 2) * carte.png.width + Math.round((carte.c[0] + x) * 2)) * 4;
        n++;
        som.forEach((_, k) => (som[k] = som[k]! + sec.png.data[i + k]! - carte.png.data[i + k]!));
      }
    const moy = som.map((v) => +(v / n).toFixed(2));
    expect(Math.max(...moy.map(Math.abs)), `l'écart moyen (${moy.join()})`).toBeLessThanOrEqual(1);
  });
}

test('C-338 : le secours ne peint que si WebGL 2 est absent, et le relevé dit quel rendu peint', async ({
  browser,
}) => {
  test.setTimeout(240000);
  const jouer = async (avant: string): Promise<{ note: string; secours: number; gl: boolean }> => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.addInitScript(avant);
    // le moteur, posé sur la fenêtre : ce qui peint au processeur est compté (pas le calcul du creux, `seulementEtat`, que la carte demande elle-même)
    await page.addInitScript(`(() => { let M; window.__sec = 0; Object.defineProperty(window, 'PeloteMoteur', { configurable: true, get: () => M, set(v) {
      const p = v.peint; v.peint = function (cv, o) { if (!o.seulementEtat) window.__sec++; return p.apply(this, arguments); };
      if (window.__rate) { v.peintGL = () => false; }
      if (${String(sonde('secours-libre'))}) v.glDispo = () => false;
      M = v; } }); })()`);
    await vraieApp(page, LS(), 0);
    await ev(page, `${P_}.nav.ouvrir('aura')`);
    for (let k = 0; k < 3; k++) await images(page, 30);
    const r = {
      note: (await ev<string | null>(page, `localStorage.getItem('promi_rendu')`)) ?? '',
      secours: await ev<number>(page, 'window.__sec'),
      gl: await ev<boolean>(page, `${AURA}.pelote().etat().gl`),
    };
    await ctx.close();
    return r;
  };
  const la = await jouer('');
  test.skip(!la.gl, 'la carte graphique n’est pas disponible ici');
  expect(la.note, 'le relevé').toMatch(/^WebGL 2 /);
  expect(la.secours, 'la carte peint : le processeur jamais').toBe(0);
  const rate = await jouer('window.__rate = true;');
  expect(rate.secours, 'la carte là mais une image manquée : le processeur ne peint pas').toBe(0);
  const absent = await jouer('window._peloteGL = false;');
  expect(absent.note, 'WebGL 2 absent').toMatch(/^secours au processeur/);
  expect(absent.secours).toBeGreaterThan(0);
});

/**
 * DEMANDE 3 (Tom, 4 déc. 2026 : « dans aura mets la pelote 1,5 mm plus gros de diamètre ») — ÉCART VOULU AU PROTOTYPE : la silhouette de la Pelote,
 * poils compris, lue sur le canevas peint, à la même vue figée des deux côtés : celle de l'app = celle du prototype + 9 pt (à 0,5 pt près), au même
 * centre (195 ; 253,532), aucun poil coupé par le bord du canevas, la même densité (pixels du canevas par pt). Clair et sombre, huit tailles.
 */
const SILHOUETTE = `(() => { const c = document.querySelector('#auraScreen .au-bo canvas:last-of-type'); const r = c.getBoundingClientRect();
  const dv = document.getElementById('device').getBoundingClientRect(); const g = document.createElement('canvas'); g.width = c.width; g.height = c.height;
  const x = g.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0); const d = x.getImageData(0, 0, g.width, g.height).data;
  let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, bord = 0;
  for (let j = 0; j < g.height; j++) for (let i = 0; i < g.width; i++) { if (d[(j * g.width + i) * 4 + 3] <= 8) continue;
    x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); if (i < 2 || j < 2 || i >= g.width - 2 || j >= g.height - 2) bord++; }
  const b = document.querySelector('#auraScreen .au-bo').getBoundingClientRect();
  const k = c.width / r.width; return { d: Math.max(x1 - x0 + 1, y1 - y0 + 1) / k, cx: r.left - dv.left + (x0 + x1 + 1) / 2 / k,
    cy: r.top - dv.top + (y0 + y1 + 1) / 2 / k, bx: b.left - dv.left + b.width / 2, by: b.top - dv.top + b.height / 2, bord, densite: k }; })()`;
type Sil = { d: number; cx: number; cy: number; bx: number; by: number; bord: number; densite: number };
for (const theme of ['sombre', 'clair'] as const)
  test(`demande 3 : la Pelote de l’Aura, 9 pt de plus de diamètre que dans le prototype, au même centre, aucun poil coupé : ${theme}`, async ({
    browser,
  }) => {
    test.setTimeout(600000);
    const ls = { ...stockageFiches(), promi_prenom: 'Tom', promi_theme: theme === 'clair' ? 'light' : 'dark' };
    // le prototype, à la vue figée
    const cp = await browser.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 3 });
    const P = await cp.newPage();
    await prototype(P, ls);
    await P.evaluate(() => (document.getElementById('souffleBtn') as HTMLElement).click());
    await P.waitForTimeout(4000);
    await P.evaluate(() => {
      const a = (window as unknown as { _aura: { fige(b: boolean): void; vue(l: number, t: number): void } })._aura;
      a.fige(true);
      a.vue(2.9, 0.32);
      const r = document.querySelector<HTMLElement>('#auraScreen .au-rot');
      if (r) r.style.transform = 'rotate(0deg)';
    });
    await P.waitForTimeout(800);
    const sP = (await P.evaluate(SILHOUETTE)) as Sil;
    await cp.close();
    expect(sP.d, 'le prototype : sa silhouette (242 pt environ)').toBeGreaterThan(230);
    for (const [w, h] of [
      [390, 844],
      [320, 568],
      [375, 667],
      [393, 852],
      [430, 932],
      [440, 956],
      [360, 800],
      [412, 915],
    ] as const) {
      const ca = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 3 });
      const A = await ca.newPage();
      try {
        await vraieApp(A, ls, 123456);
        // la sonde : la boîte de la Pelote rendue à celle du prototype (l'ancien diamètre)
        if (sonde('aura-ancien-diametre'))
          await A.addStyleTag({
            content: '#auraScreen .au-bo{--bo-x:47px!important;--bo-y:105.532px!important;--bo-d:296px!important}',
          });
        await A.evaluate(`${P_}.nav.ouvrir('aura')`);
        await A.waitForFunction(`${AURA}.ouvert()`, undefined, { timeout: 60000 });
        await images(A, 60);
        await A.evaluate(
          `(()=>{const p=${AURA}.pelote();p.fige(true);p.poserVue(2.9,0.32);document.querySelector('#auraScreen .au-rot').style.transform='rotate(0deg)';p.peindre();})()`,
        );
        await images(A, 30);
        const sA = (await A.evaluate(SILHOUETTE)) as Sil;
        const nom = `${String(w)} × ${String(h)}`;
        expect(
          Math.abs(sA.d - sP.d - 9),
          `${nom} : le diamètre ${String(sA.d)} pt (prototype ${String(sP.d)} + 9)`,
        ).toBeLessThanOrEqual(0.5);
        // le même centre : à la référence, celui du prototype ; à toute taille, le centre de sa boîte (l'Aura n'est pas encore reprise aux autres
        // tailles : sa colonne s'y pose ailleurs — écart daté de la matrice)
        if (w === 390 && h === 844) {
          expect(Math.abs(sA.cx - sP.cx), `${nom} : le centre du prototype (x)`).toBeLessThanOrEqual(0.5);
          expect(Math.abs(sA.cy - sP.cy), `${nom} : le centre du prototype (y)`).toBeLessThanOrEqual(0.5);
        }
        // (dans sa boîte, à la place de celle du prototype — ses poils ne sont pas tout à fait centrés : le même décalage, à l'échelle 251/242)
        const S = 251 / 242;
        expect(
          Math.abs(sA.cx - sA.bx - (sP.cx - sP.bx) * S),
          `${nom} : dans sa boîte, à la place du prototype (x)`,
        ).toBeLessThanOrEqual(0.5);
        expect(
          Math.abs(sA.cy - sA.by - (sP.cy - sP.by) * S),
          `${nom} : dans sa boîte, à la place du prototype (y)`,
        ).toBeLessThanOrEqual(0.5);
        expect(sA.bord, `${nom} : aucun poil coupé par le bord du canevas`).toBe(0);
        expect(sA.densite, `${nom} : nette — la densité du canevas, celle du prototype`).toBeGreaterThanOrEqual(
          sP.densite - 0.01,
        );
      } finally {
        await ca.close();
      }
    }
  });

// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// C-357 (5 déc. 2026) — LA COULEUR DE LA PAGE LUE SUR L'ÉCRAN. La Pelote relit le fond de l'Aura à chaque image (`pageCouleur`, v207) ; le juge
// « aspect B » retire tous les fonds (« rgba(0, 0, 0, 0) ») et, sur une machine lente, la Pelote peignait encore une image : lu comme du NOIR, le
// fond transparent faisait choisir le poil, le corps et le bouton comme en sombre — « PARTAGER MA PELOTE » passait du lilas au rose (la CI de
// 3940767). Un fond transparent n'est pas une page : la couleur du bouton, du poil et du corps ne bougent pas.
// La sonde rend ce que l'ancienne lecture rendait (du noir), et le test rougit.
// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
test('C-357 : un fond transparent ne change ni le bouton, ni le poil, ni le corps de l’Aura (clair)', async ({
  page,
}) => {
  await vraieApp(page, { ...LS(), promi_theme: 'light' }, 0);
  await ev(page, 'Math.random = () => 0.13');
  await ouvrir(page);
  const lire = (): Promise<string> =>
    ev(page, `JSON.stringify([${AURA}.pelote().couleurs(), document.getElementById('auPartage').style.color])`);
  const avant = await lire();
  await page.addStyleTag({ content: '#device *{background:transparent!important}' });
  if (sonde('aura-fond-transparent'))
    await ev(
      page,
      `(() => { const g = window.getComputedStyle; window.getComputedStyle = (e, p) => { const r = g(e, p);
        return e && e.id === 'auraScreen' ? new Proxy(r, { get: (o, k) => (k === 'backgroundColor' ? 'rgb(0, 0, 0)' : o[k]) }) : r; }; })()`,
    );
  // la Pelote peint une image de plus (sa boucle tourne : la couleur du bouton se recalcule après chaque image)
  await ev(page, `${AURA}.pelote().peindre()`);
  await images(page, 10);
  expect(await lire(), 'le bouton, le poil et le corps, le fond retiré').toBe(avant);
});
