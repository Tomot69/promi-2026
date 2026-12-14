/**
 * L'ONBOARDING (lot 9, C-380) — la vraie app contre le prototype v214b, au premier lancement. Étape 2a : la première page, « Toi, c’est … ? ».
 * Le prototype est ouvert sur un stockage vierge (son onboarding se joue) ; la vraie app au banc avec `&onb=1` (au lancement réel : le verrou,
 * `premierLancement`, jugé par tests/unitaires/premier-lancement.test.ts).
 */
import { test, expect, type Browser, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { P_, ecart, sonde, vraieApp } from './aides.ts';

const RES = join(import.meta.dirname, 'resultats', 'onboarding');
const ONB = `${P_}.onboarding()`;

/** le prototype au tout premier lancement (stockage vierge, une seule fois : un rechargement garde ce que l'onboarding a écrit) */
async function prototypeOnb(page: Page, theme: 'clair' | 'sombre'): Promise<void> {
  await page.addInitScript((t) => {
    try {
      Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false, configurable: true });
    } catch {
      /* rien */
    }
    if (!sessionStorage.getItem('onb-vierge')) {
      localStorage.clear();
      sessionStorage.setItem('onb-vierge', '1');
      if (t === 'sombre') localStorage.setItem('promi_theme', 'dark');
      localStorage.setItem('promi_veille_off', '1');
    }
  }, theme);
  await page.goto('http://127.0.0.1:8753/app.html');
  // la première page posée : la Toile découverte, le mot-marque et la phrase écrits
  await page.waitForFunction(
    () => {
      const w = window as unknown as { TraceLettres?: { actif(): boolean } };
      const ph = document.getElementById('onbPh');
      return (
        !!ph &&
        getComputedStyle(ph).visibility === 'visible' &&
        !document.querySelector('#onbV canvas.passage-flaques, #onbV canvas.voile-cellules') &&
        !w.TraceLettres?.actif()
      );
    },
    undefined,
    { timeout: 30000, polling: 100 },
  );
}
async function appOnb(page: Page, theme: 'clair' | 'sombre'): Promise<void> {
  await vraieApp(page, { promi_theme: theme === 'sombre' ? 'dark' : 'light' }, undefined, '&onb=1');
  await page.waitForFunction(
    `(() => { const o = ${ONB}; return !!o && o.etat().pose && !document.querySelector('#onbV canvas.passage-flaques'); })()`,
    undefined,
    { timeout: 30000, polling: 100 },
  );
}
/** les animations à l'arrêt, au début de leur cycle (le I et le curseur clignotent) — des deux côtés le même instant ; la Toile cachée : sa
 * matière (la Toile vide, tirée au hasard) est exceptée de la comparaison au pixel (§8 bis), la page se juge sur le fond de l'appareil */
async function figer(page: Page): Promise<void> {
  await page.evaluate(() => {
    const t = document.getElementById('toileCv');
    if (t) t.style.setProperty('visibility', 'hidden', 'important');
    for (const a of document.getAnimations()) {
      a.pause();
      a.currentTime = 0;
    }
  });
}
async function deux(browser: Browser): Promise<{ A: Page; P: Page; fermer: () => Promise<void> }> {
  const cA = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true });
  const cP = await browser.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, hasTouch: true });
  return {
    A: await cA.newPage(),
    P: await cP.newPage(),
    fermer: async () => {
      await cA.close();
      await cP.close();
    },
  };
}
async function capture(A: Page, P: Page): Promise<[Buffer, Buffer]> {
  const dv = await P.evaluate(() => {
    const r = document.getElementById('device')!.getBoundingClientRect();
    return { x: r.left, y: r.top, width: r.width, height: r.height };
  });
  return [await A.screenshot(), await P.screenshot({ clip: dv })];
}

for (const theme of ['clair', 'sombre'] as const)
  test(`la première page de l'onboarding, comme le prototype — « Toi, c’est … ? », ${theme} (C-380, 2a)`, async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const { A, P, fermer } = await deux(browser);
    try {
      await Promise.all([appOnb(A, theme), prototypeOnb(P, theme)]);
      // la sonde : la phrase 6 pt plus bas
      if (theme === 'clair' && sonde('onb-prenom-place'))
        await A.addStyleTag({ content: '#onbV .onbv-ph{top:234px!important}' });
      await figer(A);
      await figer(P);
      const [ia, ip] = await capture(A, P);
      mkdirSync(RES, { recursive: true });
      writeFileSync(join(RES, `${theme}-prenom-app.png`), ia);
      writeFileSync(join(RES, `${theme}-prenom-prototype.png`), ip);
      const e = ecart(ip, ia);
      expect(
        { n: e.n, boite: e.boite },
        `la première page au pixel (bords lissés hors macOS : ${String(e.bords)})`,
      ).toEqual({
        n: 0,
        boite: null,
      });
      // les textes, mot pour mot
      const lit = (pg: Page): Promise<string[]> =>
        pg.evaluate(() => [
          (document.querySelector('#onbV .onbv-mm')?.textContent ?? '').trim(),
          (document.getElementById('onbPh')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        ]);
      expect(await lit(A), 'les textes, mot pour mot').toEqual(await lit(P));
    } finally {
      await fermer();
    }
  });

/** toucher au vrai doigt (WebKit : `touchscreen.tap`) le centre de la place du prénom */
async function toucherPlace(pg: Page): Promise<void> {
  const [x, y] = (await pg.evaluate(() => {
    const r = document.querySelector('#onbPh .onbv-pm')!.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  })) as [number, number];
  await pg.touchscreen.tap(x, y);
}

test('le clavier du prénom s’ouvre dans le geste du doigt et reste ouvert, 30 fois de suite (risque 3 du lot 9)', async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  const pg = await c.newPage();
  try {
    await appOnb(pg, 'clair');
    // la sonde : le focus donné après le geste (hors de lui, iOS n'ouvre pas le clavier)
    if (sonde('onb-focus-differe'))
      await pg.evaluate(() => {
        const i = document.getElementById('onbIn') as HTMLInputElement;
        const f = i.focus.bind(i);
        i.focus = () => {
          setTimeout(() => {
            f({ preventScroll: true });
          }, 400);
        };
      });
    let ok = 0;
    for (let k = 0; k < 30; k++) {
      await toucherPlace(pg);
      await pg.waitForTimeout(120);
      if (await pg.evaluate(() => document.activeElement?.id === 'onbIn')) ok++;
      await pg.evaluate(() => {
        (document.activeElement as HTMLElement | null)?.blur();
      });
      await pg.waitForTimeout(60);
    }
    expect(ok, 'le champ a la main après chaque toucher').toBe(30);
    // et ce qu'on tape s'écrit dans la place
    await toucherPlace(pg);
    await pg.keyboard.type('Tom');
    await pg.waitForTimeout(600);
    expect(await pg.evaluate(() => document.querySelector('#onbPh .onbv-pm')?.textContent?.trim())).toBe('Tom');
  } finally {
    await c.close();
  }
});

test('les prénoms difficiles : vide, espaces, très long, accents, apostrophe, emoji (risque 4 du lot 9)', async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const cas: Array<[string, string | null]> = [
    ['', null],
    ['   ', null],
    ['  Élodie  ', 'Élodie'],
    ['N’Golo', 'N’Golo'],
    ["D'Artagnan", "D'Artagnan"],
    ['Tom😀🇫🇷', 'Tom'],
    ['Bruno-Stanislas Maximilien Dupont', 'Bruno-Stanislas Maximili'],
  ];
  for (const [tape, attendu] of cas) {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
    const pg = await c.newPage();
    try {
      await appOnb(pg, 'clair');
      await toucherPlace(pg);
      if (tape) await pg.keyboard.type(tape);
      await pg.waitForTimeout(400);
      await pg.keyboard.press('Enter');
      await pg.waitForTimeout(1500);
      const r =
        (await pg.evaluate(`(() => { const o = ${ONB}; return { page: o.etat().page, prenom: ${P_}.magasin.etat().utilisateur.prenom,
        foc: document.activeElement?.id ?? '', onb: ${P_}.magasin.etat().autres.promi_onb ?? null }; })()`)) as {
          page: string;
          prenom: string | null;
          foc: string;
          onb: string | null;
        };
      if (attendu == null) {
        expect(r, `« ${tape} » : rien n’est validé, le champ garde la main`).toEqual({
          page: 'prenom',
          prenom: null,
          foc: 'onbIn',
          onb: null,
        });
      } else {
        expect(r.prenom, `« ${tape} » : le prénom gardé`).toBe(attendu);
        expect(r.onb, `« ${tape} » : le verrou posé`).toBe('1');
      }
    } finally {
      await c.close();
    }
  }
});

for (const theme of ['clair', 'sombre'] as const)
  test(`la première page remplie, comme le prototype — « Toi, c’est Tom ? » et → , ${theme} (C-380, 2a)`, async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const { A, P, fermer } = await deux(browser);
    try {
      await Promise.all([appOnb(A, theme), prototypeOnb(P, theme)]);
      for (const pg of [A, P]) {
        await toucherPlace(pg);
        await pg.keyboard.type('Tom');
      }
      // la première lettre : l'exemple part (150 ms), la pastille se remplit (200 ms) — puis tout est posé
      for (const pg of [A, P])
        await pg.waitForFunction(
          () =>
            !document.querySelector('#onbV .pp-ex-part, #onbV canvas.passage-flaques, #onbV .v203-exw') &&
            !(window as unknown as { TraceLettres?: { actif(): boolean } }).TraceLettres?.actif(),
          undefined,
          { timeout: 10000, polling: 100 },
        );
      await A.waitForTimeout(400);
      await figer(A);
      await figer(P);
      const [ia, ip] = await capture(A, P);
      mkdirSync(RES, { recursive: true });
      writeFileSync(join(RES, `${theme}-tom-app.png`), ia);
      writeFileSync(join(RES, `${theme}-tom-prototype.png`), ip);
      const e = ecart(ip, ia);
      expect(
        { n: e.n, boite: e.boite },
        `la page remplie au pixel (bords lissés hors macOS : ${String(e.bords)})`,
      ).toEqual({
        n: 0,
        boite: null,
      });
    } finally {
      await fermer();
    }
  });

test('validé, l’écran s’ouvre en flaques sur l’accueil (C-271, C-141 ⑤) ; le prénom et le verrou sont écrits ; rien de la Pelote ne se prépare pendant l’onboarding (R1)', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  const pg = await c.newPage();
  try {
    await vraieApp(pg, { promi_theme: 'light' }, undefined, '&onb=1&pelote=1');
    await pg.waitForFunction(`${ONB}.etat().pose`, undefined, { timeout: 30000 });
    // R1 : l'app n'est jamais « au repos » sous l'onboarding — la Pelote ne commence pas sa préparation
    await pg.waitForTimeout(4000);
    const debuts = (await pg.evaluate(`${P_}.aura().pelote().avance().debuts`)) as number;
    expect(debuts, 'aucune préparation de la Pelote pendant l’onboarding').toBe(0);
    await toucherPlace(pg);
    await pg.keyboard.type('Tom');
    await pg.waitForTimeout(500);
    // la sonde : la page retirée d'un coup (le chemin de « Réduire les animations » pris pour tous)
    if (sonde('onb-sortie-seche'))
      await pg.evaluate(() => {
        window.matchMedia = ((q: string) => ({ matches: true, media: q })) as unknown as typeof window.matchMedia;
      });
    await pg.keyboard.press('Enter');
    // la sortie : un passage en flaques sur la page, jamais un retrait d'un coup
    const vu = (await pg.evaluate(`new Promise((ok) => { let vu = false; const t0 = performance.now(); const f = () => {
      const v = document.getElementById('onbV'); if (v && v.hasAttribute('data-flaques-mode')) vu = true;
      if (!v) { ok(vu); return; } if (performance.now() - t0 > 5000) { ok('reste'); return; } requestAnimationFrame(f); }; f(); })`)) as
      boolean | string;
    expect(vu, 'la page part en flaques, puis elle est retirée').toBe(true);
    const r =
      (await pg.evaluate(`(() => ({ prenom: ${P_}.magasin.etat().utilisateur.prenom, onb: ${P_}.magasin.etat().autres.promi_onb,
      fini: ${P_}.magasin.etat().autres.ob_fini, chrome: getComputedStyle(document.getElementById('accBarre')).visibility }))()`)) as Record<
        string,
        string
      >;
    expect(r).toEqual({ prenom: 'Tom', onb: '1', fini: '1', chrome: 'visible' });
  } finally {
    await c.close();
  }
});

const TAILLES = [
  [320, 568],
  [375, 667],
  [390, 844],
  [393, 852],
  [430, 932],
  [440, 956],
  [360, 800],
  [412, 915],
  [330, 714],
] as const;
test('la première page à toutes les tailles (T0) et à 0,79 (A3) : rien de coupé, rien qui se chevauche, prénom court et long', async ({
  browser,
}) => {
  test.setTimeout(300_000);
  const defauts: string[] = [];
  for (const [W, H] of TAILLES)
    for (const theme of ['clair', 'sombre'] as const) {
      const c = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true });
      const pg = await c.newPage();
      try {
        await appOnb(pg, theme);
        for (const p of ['', 'Tom', 'Bruno-Stanislas Maximili']) {
          if (p) {
            await toucherPlace(pg);
            await pg.keyboard.press('Meta+A');
            await pg.keyboard.press('Backspace');
            await pg.keyboard.type(p);
            await pg.waitForTimeout(900);
          }
          // la sonde : la phrase repoussée hors de l'écran
          if (W === 320 && p === 'Tom' && sonde('onb-taille-coupe'))
            await pg.addStyleTag({ content: '#onbV .onbv-ph{left:200px!important}' });
          const d = (await pg.evaluate(() => {
            const out: string[] = [];
            const W0 = innerWidth;
            const H0 = innerHeight;
            const boites: Array<[string, DOMRect[]]> = [];
            for (const s of ['#onbV .onbv-mm', '#onbPh', '#onbSuite']) {
              const e = document.querySelector<HTMLElement>(s);
              if (!e || getComputedStyle(e).display === 'none') continue;
              const rg = document.createRange();
              rg.selectNodeContents(e);
              const R =
                s === '#onbSuite' ? [e.getBoundingClientRect()] : [...rg.getClientRects()].filter((r) => r.width > 1);
              boites.push([s, R]);
              for (const r of R)
                if (r.left < -0.5 || r.right > W0 + 0.5 || r.top < -0.5 || r.bottom > H0 + 0.5)
                  out.push(`coupé : ${s}`);
            }
            for (let i = 0; i < boites.length; i++)
              for (let j = i + 1; j < boites.length; j++)
                for (const a of boites[i]![1])
                  for (const b of boites[j]![1])
                    if (
                      a.left < b.right - 0.5 &&
                      b.left < a.right - 0.5 &&
                      a.top < b.bottom - 0.5 &&
                      b.top < a.bottom - 0.5
                    )
                      out.push(`chevauchement : ${boites[i]![0]} / ${boites[j]![0]}`);
            return [...new Set(out)];
          })) as string[];
          for (const x of d) defauts.push(`${String(W)}×${String(H)} ${theme} « ${p} » · ${x}`);
        }
      } finally {
        await c.close();
      }
    }
  // C-382 (14 déc. 2026, à trancher par Tom) — ÉCART DU PROTOTYPE, NOMMÉ ET DATÉ : un prénom long (24 caractères) tient sur une ligne insécable
  // (« [prénom] ? », `white-space:nowrap`) et sort de l'écran par la droite — le prototype aussi (relevé : bord droit à 477 pt à 390 × 844). La
  // vraie app est identique ; rien n'est inventé. Seul ce défaut-là, et pour ce prénom-là, est admis.
  const admis = (x: string): boolean => x.includes('« Bruno-Stanislas Maximili » · coupé : #onbPh');
  expect(
    defauts.filter((x) => !admis(x)),
    'la première page de l’onboarding, chaque taille (hors C-382)',
  ).toEqual([]);
});

test('la place du prénom ne change jamais d’un coup : la première lettre chasse l’exemple, vidée elle le fait revenir en se traçant (C-282, C-274, C-271)', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  const pg = await c.newPage();
  try {
    await appOnb(pg, 'clair');
    // la sonde : le chemin de « Réduire les animations » pris pour tous (le mot change d'un coup)
    if (sonde('onb-place-seche'))
      await pg.evaluate(() => {
        window.matchMedia = ((q: string) => ({ matches: true, media: q })) as unknown as typeof window.matchMedia;
      });
    // la page posée depuis 600 ms (la douceur de la page + ne s'arme pas avant : la page se pose) — une personne lit d'abord la phrase
    await pg.waitForTimeout(800);
    await toucherPlace(pg);
    await pg.waitForTimeout(300);
    /** chaque image, ce que montre la place : son texte, et si un tracé, un détracé ou la sortie de l'exemple est en cours */
    const guette = (): Promise<Array<[string, boolean]>> =>
      pg.evaluate(
        () =>
          new Promise<Array<[string, boolean]>>((ok) => {
            const L: Array<[string, boolean]> = [];
            const t0 = performance.now();
            const f = (): void => {
              const pm = document.querySelector('#onbPh .onbv-pm');
              const tl = (window as unknown as { TraceLettres?: { actif(): boolean } }).TraceLettres;
              const en =
                !!tl?.actif() ||
                !!document.querySelector('#onbV .pp-ex-part, #onbPh .ph-mt, #onbPh canvas.passage-flaques');
              L.push([(pm?.textContent ?? '').trim(), en]);
              if (performance.now() - t0 < 2500) requestAnimationFrame(f);
              else ok(L);
            };
            requestAnimationFrame(f);
          }),
      );
    // la première lettre : l'exemple part (la copie qui s'efface), la lettre paraît tout de suite
    const p1 = guette();
    await pg.keyboard.type('T');
    const L1 = await p1;
    expect(
      L1.some(([, en]) => en),
      'à la première lettre, l’exemple part en s’effaçant (jamais retiré d’un coup)',
    ).toBe(true);
    // vidée : le T se détrace, l'exemple revient en se traçant
    const p2 = guette();
    await pg.keyboard.press('Backspace');
    const L2 = await p2;
    const i = L2.findIndex(([t]) => t === 'ton prénom');
    expect(i, 'l’exemple est revenu').toBeGreaterThanOrEqual(0);
    expect(L2[i]![1], 'il revient en se traçant (pas d’un coup)').toBe(true);
    expect(
      L2.slice(0, i).some(([, en]) => en),
      'le T est parti en se détraçant',
    ).toBe(true);
  } finally {
    await c.close();
  }
});
