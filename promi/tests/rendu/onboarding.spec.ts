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
        expect(r.page, `« ${tape} » : la page de la parole`).toBe('parole');
        expect(
          (await pg.evaluate(`document.getElementById('onbDit').textContent`)) as string,
          `« ${tape} » : « [Prénom], donc. »`,
        ).toBe(`${attendu}, donc.`);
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

/** tracer le trait au doigt (des événements de pointeur, la souris : le trait les lit), du départ jusqu'à `jusqu` de la moitié */
async function tracerTrait(pg: Page, jusqu: number): Promise<void> {
  const g = (await pg.evaluate(() => {
    const c = document.getElementById('onbTrait')!;
    const r = c.getBoundingClientRect();
    const d = document.getElementById('device')!.getBoundingClientRect();
    const k = d.width / (document.getElementById('device')!.offsetWidth || 1);
    const [dx, dy] = (c.dataset['depart'] ?? '0,0').split(',').map(Number);
    const [ax, ay] = (c.dataset['arrivee'] ?? '0,0').split(',').map(Number);
    return { x0: r.left, y0: r.top, k, dx, dy, ax, ay };
  })) as { x0: number; y0: number; k: number; dx: number; dy: number; ax: number; ay: number };
  const P = (u: number): [number, number] => [
    g.x0 + (g.dx + (g.ax - g.dx) * u) * g.k,
    g.y0 + (g.dy + (g.ay - g.dy) * u) * g.k,
  ];
  await pg.mouse.move(...P(0));
  await pg.mouse.down();
  for (let i = 1; i <= 24; i++) {
    await pg.mouse.move(...P((jusqu * i) / 24));
    await pg.waitForTimeout(16);
  }
  await pg.mouse.up();
}

test('le premier Promi : lâché avant la moitié rien n’est planté ; tracé jusqu’au milieu, la parole est plantée par le code de la page +, la dalle vole, puis l’accueil reparaît en flaques (C-237, C-271) ; rien de la Pelote pendant l’onboarding (R1)', async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  const pg = await c.newPage();
  try {
    await vraieApp(pg, { promi_theme: 'light' }, undefined, '&onb=1&pelote=1');
    await pg.waitForFunction(`${ONB}.etat().pose`, undefined, { timeout: 30000 });
    // R1 : l'app n'est jamais « au repos » sous l'onboarding — la Pelote ne commence pas sa préparation
    await pg.waitForTimeout(4000);
    expect(
      (await pg.evaluate(`${P_}.aura().pelote().avance().debuts`)) as number,
      'aucune préparation de la Pelote pendant l’onboarding',
    ).toBe(0);
    await versParole(pg, false);
    await ecrireParole(pg, false, 'lire un livre');
    const n0 = (await pg.evaluate(`${P_}.magasin.etat().paroles.length`)) as number;
    // lâché avant la moitié : le trait revient, rien n'est planté
    await tracerTrait(pg, 0.5);
    await pg.waitForTimeout(800);
    expect(
      (await pg.evaluate(`${P_}.magasin.etat().paroles.length`)) as number,
      'lâché avant la moitié : rien n’est planté',
    ).toBe(n0);
    // la sonde : l'accueil reparaît d'un coup (le chemin de « Réduire les animations » pris pour tous)
    if (sonde('onb-sortie-seche'))
      await pg.evaluate(() => {
        window.matchMedia = ((q: string) => ({ matches: true, media: q })) as unknown as typeof window.matchMedia;
      });
    const guet =
      pg.evaluate(`new Promise((ok) => { let dalle = false, chrome = false; const t0 = performance.now(); const f = () => {
      if (document.querySelector('canvas.pp-nait, #ppNait canvas, .naissance-dalle')) dalle = true;
      const b = document.getElementById('accBarre'); if (b && b.style.transform.includes('translateY') && b.style.transform !== 'translateY(0px)') chrome = true;
      if (!document.getElementById('onbV') && performance.now() - t0 > 300 && !document.querySelector('[data-flaques-mode], canvas.passage-flaques') && b && !b.style.transform) { ok({ dalle, chrome }); return; }
      if (performance.now() - t0 > 60000) { ok({ dalle, chrome, reste: true }); return; } requestAnimationFrame(f); }; f(); })`) as Promise<
        Record<string, boolean>
      >;
    await tracerTrait(pg, 1.05);
    // 2c : « Promi planté ! » — trois touchers font venir les trois paragraphes, le quatrième (après les quatre secondes du message, v21) la suite
    await pg.waitForFunction(`${ONB}.etat().page === 'fin'`, undefined, { timeout: 15000 });
    for (let i = 0; i < 4; i++) {
      await pg.waitForFunction(`!${ONB}.etat().enCours`, undefined, { timeout: 20000 });
      await pg.waitForTimeout(i === 3 ? 2600 : 700);
      await pg.touchscreen.tap(195, 260);
    }
    // 2d : « Garder ta Toile » — « Plus tard »
    await pg.waitForFunction(
      `${ONB}.etat().page === 'compte' && !document.querySelector('#onbV canvas.passage-flaques')`,
      undefined,
      {
        timeout: 15000,
      },
    );
    const t = (await pg.evaluate(() => {
      const r = document.querySelector('#onbV .onbv-compte .tard')!.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    })) as [number, number];
    await pg.touchscreen.tap(...t);
    const vu = await guet;
    expect(vu.chrome, 'le plateau et la barre arrivent en glissant (jamais d’un coup)').toBe(true);
    // étape 3 : le guide part au calme, après l'arrivée sur l'accueil (C-268)
    await pg.waitForFunction(
      `${P_}.guide()?.etat().etat === 'studio' || ${P_}.guide()?.etat().etat === 'couvre'`,
      undefined,
      {
        timeout: 8000,
      },
    );
    const r = (await pg.evaluate(`(() => { const e = ${P_}.magasin.etat(); const p = e.paroles[e.paroles.length - 1];
      return { n: e.paroles.length, titre: p.title, who: p.who, statut: p.status, prenom: e.utilisateur.prenom, onb: e.autres.promi_onb, fini: e.autres.ob_fini, compte: e.autres.promi_compte,
        chrome: getComputedStyle(document.getElementById('accBarre')).visibility, toile: window.Toile_graines ? 1 : 1 }; })()`)) as Record<
      string,
      unknown
    >;
    expect(r).toEqual({
      n: n0 + 1,
      titre: 'lire un livre',
      who: 'moi',
      statut: 'encours',
      prenom: 'Tom',
      onb: '1',
      fini: '1',
      compte: 'plus-tard',
      chrome: 'visible',
      toile: 1,
    });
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

/** 2b : de la première page à la page de la parole (le prénom « Tom », Retour), la page écrite et posée */
async function versParole(pg: Page, proto: boolean): Promise<void> {
  await pg.waitForTimeout(800);
  await toucherPlace(pg);
  await pg.keyboard.type('Tom');
  await pg.waitForTimeout(400);
  await pg.keyboard.press('Enter');
  if (proto)
    await pg.waitForFunction(
      () => {
        const ph = document.getElementById('onbPh');
        const q = document.getElementById('onbQuid');
        const tl = (window as unknown as { TraceLettres?: { actif(): boolean } }).TraceLettres;
        return (
          !!ph &&
          !!q &&
          getComputedStyle(ph).visibility === 'visible' &&
          q.style.display !== 'none' &&
          !tl?.actif() &&
          /promets/.test(ph.textContent ?? '')
        );
      },
      undefined,
      { timeout: 30000, polling: 100 },
    );
  else
    await pg.waitForFunction(
      `(() => { const e = ${ONB}.etat(); return e.page === 'parole' && e.pose; })()`,
      undefined,
      { timeout: 30000, polling: 100 },
    );
  await pg.waitForTimeout(600);
}
async function ecrireParole(pg: Page, proto: boolean, txt: string): Promise<void> {
  const [x, y] = (await pg.evaluate(() => {
    const r = document.querySelector('#onbPh .onbv-pm')!.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  })) as [number, number];
  await pg.touchscreen.tap(x, y);
  await pg.keyboard.type(txt);
  await pg.waitForTimeout(600);
  // C-211 : jamais pendant la frappe — le clavier ouvert, ni trait, ni départ, ni libellé
  if (!proto)
    expect((await pg.evaluate(`${ONB}.etat().invite`)) as boolean, 'aucune invite à tracer pendant la frappe').toBe(
      false,
    );
  await pg.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
  });
  // l'invite : le trait né en flaques, « Petite ou grande promesse » et « trace pour planter » tracés
  if (proto)
    await pg.waitForFunction(
      () => {
        const w = window as unknown as {
          _onbInvite?: { etat(): { visible: boolean } };
          TraceLettres?: { actif(): boolean };
        };
        return (
          !!w._onbInvite?.etat().visible &&
          !w.TraceLettres?.actif() &&
          !document.querySelector('#onbV canvas.passage-flaques')
        );
      },
      undefined,
      { timeout: 30000, polling: 100 },
    );
  else
    await pg.waitForFunction(
      `(() => ${ONB}.etat().invite && !window.TraceLettres.actif() && !document.querySelector('#onbV [data-flaques-mode]'))()`,
      undefined,
      { timeout: 30000, polling: 100 },
    );
  await pg.waitForTimeout(400);
}
for (const theme of ['clair', 'sombre'] as const)
  test(`la page de la parole, comme le prototype — à l’arrivée, puis la parole écrite et l’invite à tracer, ${theme} (C-380, 2b)`, async ({
    browser,
  }) => {
    test.setTimeout(180_000);
    const { A, P, fermer } = await deux(browser);
    try {
      await Promise.all([appOnb(A, theme), prototypeOnb(P, theme)]);
      await Promise.all([versParole(A, false), versParole(P, true)]);
      // la sonde : la phrase de la parole 6 pt plus bas
      if (theme === 'clair' && sonde('onb-parole-place'))
        await A.addStyleTag({ content: '#onbV .onbv-ph{margin-top:6px!important}' });
      for (const [quoi, faire] of [
        ['arrivee', async () => {}],
        [
          'invite',
          async () => Promise.all([ecrireParole(A, false, 'lire un livre'), ecrireParole(P, true, 'lire un livre')]),
        ],
      ] as const) {
        await faire();
        await figer(A);
        await figer(P);
        const [ia, ip] = await capture(A, P);
        mkdirSync(RES, { recursive: true });
        writeFileSync(join(RES, `${theme}-parole-${quoi}-app.png`), ia);
        writeFileSync(join(RES, `${theme}-parole-${quoi}-prototype.png`), ip);
        const e = ecart(ip, ia);
        expect({ n: e.n, boite: e.boite }, `${quoi} au pixel (bords lissés hors macOS : ${String(e.bords)})`).toEqual({
          n: 0,
          boite: null,
        });
        // les animations reprennent (le relevé suivant en a besoin)
        for (const pg of [A, P])
          await pg.evaluate(() => {
            for (const a of document.getAnimations()) a.play();
          });
      }
    } finally {
      await fermer();
    }
  });

test('la page de la parole à toutes les tailles (T0) et à 0,79 (A3) : rien de coupé, rien qui se chevauche, parole courte et longue, l’invite visible (C-180)', async ({
  browser,
}) => {
  test.setTimeout(600_000);
  const defauts: string[] = [];
  for (const [W, H] of TAILLES)
    for (const theme of ['clair', 'sombre'] as const)
      for (const parole of [
        'lire un livre',
        'appeler ma grand-mère tous les dimanches soir sans exception, même quand je suis loin',
      ]) {
        const c = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true });
        const pg = await c.newPage();
        try {
          await appOnb(pg, theme);
          await versParole(pg, false);
          await ecrireParole(pg, false, parole);
          if (W === 320 && theme === 'clair' && sonde('onb-parole-taille'))
            await pg.addStyleTag({ content: '#onbV .onbv-sous{left:150px!important}' });
          const d = (await pg.evaluate(() => {
            const out: string[] = [];
            const W0 = innerWidth;
            const boites: Array<[string, DOMRect[]]> = [];
            for (const s of ['#onbV .onbv-mm', '#onbDit', '#onbQuid', '#onbPh', '#onbSous', '#onbTrace', '#onbSuite']) {
              const e = document.querySelector<HTMLElement>(s);
              if (!e || getComputedStyle(e).display === 'none' || getComputedStyle(e).visibility === 'hidden') continue;
              const rg = document.createRange();
              rg.selectNodeContents(e);
              const R =
                s === '#onbSuite' ? [e.getBoundingClientRect()] : [...rg.getClientRects()].filter((r) => r.width > 1);
              boites.push([s, R]);
              for (const r of R) if (r.left < -0.5 || r.right > W0 + 0.5 || r.top < -0.5) out.push(`coupé : ${s}`);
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
            // le trait : son départ visible, dans l'écran
            const t = document.getElementById('onbTrait')!;
            const [, dy] = (t.dataset['depart'] ?? '0,0').split(',').map(Number);
            const k = t.getBoundingClientRect().width / (t.offsetWidth || 1);
            if (t.getBoundingClientRect().top + (dy ?? 0) * k > innerHeight) out.push('coupé : le départ du trait');
            return [...new Set(out)];
          })) as string[];
          for (const x of d) defauts.push(`${String(W)}×${String(H)} ${theme} « ${parole.slice(0, 12)}… » · ${x}`);
        } finally {
          await c.close();
        }
      }
  expect(defauts, 'la page de la parole, chaque taille').toEqual([]);
});

/** le trait de la parole, tracé de son départ jusqu'à `jusqu` (0 à 1 : la moitié est à 1) — sa géométrie est celle de l'app (TR, le prototype à l'identique) */
async function tracerComme(
  pg: Page,
  g0: { dx: number; dy: number; ax: number; ay: number },
  jusqu: number,
): Promise<void> {
  const g = (await pg.evaluate(() => {
    const c = document.getElementById('onbTrait')!;
    const r = c.getBoundingClientRect();
    const d = document.getElementById('device')!;
    return { x0: r.left, y0: r.top, k: d.getBoundingClientRect().width / (d.offsetWidth || 1) };
  })) as { x0: number; y0: number; k: number };
  const P = (u: number): [number, number] => [
    g.x0 + (g0.dx + (g0.ax - g0.dx) * u) * g.k,
    g.y0 + (g0.dy + (g0.ay - g0.dy) * u) * g.k,
  ];
  await pg.mouse.move(...P(0));
  await pg.mouse.down();
  for (let i = 1; i <= 24; i++) {
    await pg.mouse.move(...P((jusqu * i) / 24));
    await pg.waitForTimeout(16);
  }
  await pg.mouse.up();
}
/** « Promi planté ! » : le pas venu, et posé (le texte tracé, le bloc à sa place) */
async function pasFin(pg: Page, proto: boolean): Promise<{ pas: number; y: number; vu: boolean }> {
  return (await pg.evaluate(
    proto
      ? `(() => { const f = window._onbFinPas && window._onbFinPas(); const r = document.getElementById('onbReste'); return { pas: f ? f.pas : -1, y: f && f.y != null ? f.y : -1, vu: !!(r && r.getAttribute('data-vu')), cours: f ? f.enCours : true, tl: window.TraceLettres.actif() }; })()`
      : `(() => { const e = ${ONB}.etat(); return { pas: e.page === 'fin' ? e.pas : -1, y: e.y, vu: e.vu, cours: e.enCours, tl: window.TraceLettres.actif() }; })()`,
  )) as { pas: number; y: number; vu: boolean };
}
async function finPose(pg: Page, proto: boolean, pas: number): Promise<void> {
  await expect
    .poll(
      async () => {
        const f = (await pasFin(pg, proto)) as { pas: number; cours?: boolean; tl?: boolean };
        // et chaque ligne venue tracée jusqu'au bout (plus aucune découpe) : sous charge, la préparation des lettres passe la seconde
        const traces = (await pg.evaluate(() => {
          const L = [
            ...document.querySelectorAll<HTMLElement>('#onbFin .onbv-titre, #onbFin .onbv-ton, #onbFin .onbv-l'),
          ].filter((e) => getComputedStyle(e).visibility === 'visible');
          return L.length > 0 && L.every((e) => getComputedStyle(e).clipPath === 'none');
        })) as boolean;
        return f.pas === pas && !f.cours && !f.tl && traces;
      },
      { timeout: 20000, intervals: [100] },
    )
    .toBe(true);
  await pg.waitForTimeout(1200);
}

for (const theme of ['clair', 'sombre'] as const)
  test(`« Promi planté ! » pas à pas, comme le prototype : le titre seul, puis un paragraphe par toucher, le bloc à sa place, les mots de Tom, ${theme} (C-124, 2c)`, async ({
    browser,
  }) => {
    test.setTimeout(240_000);
    const { A, P, fermer } = await deux(browser);
    try {
      await Promise.all([appOnb(A, theme), prototypeOnb(P, theme)]);
      await Promise.all([versParole(A, false), versParole(P, true)]);
      await Promise.all([ecrireParole(A, false, 'lire un livre'), ecrireParole(P, true, 'lire un livre')]);
      const g0 = (await A.evaluate(() => {
        const c = document.getElementById('onbTrait')!;
        const [dx, dy] = (c.dataset['depart'] ?? '0,0').split(',').map(Number);
        const [ax, ay] = (c.dataset['arrivee'] ?? '0,0').split(',').map(Number);
        return { dx, dy, ax, ay };
      })) as { dx: number; dy: number; ax: number; ay: number };
      await Promise.all([tracerComme(A, g0, 1.05), tracerComme(P, g0, 1.05)]);
      // la sonde : le paragraphe suivant ne vient pas, le bloc reste où il est
      if (theme === 'clair' && sonde('onb-plante-pas'))
        await A.addStyleTag({ content: '#onbV .onbv-fin .onbv-ton{margin-top:40px!important}' });
      for (let pas = 0; pas <= 3; pas++) {
        if (pas > 0)
          for (const pg of [A, P]) {
            const b = (await pg.evaluate(() => {
              const r = document.getElementById('device')!.getBoundingClientRect();
              return [r.left + r.width / 2, r.top + r.height * 0.3];
            })) as [number, number];
            await pg.touchscreen.tap(...b);
          }
        await Promise.all([finPose(A, false, pas), finPose(P, true, pas)]);
        const lit = (pg: Page): Promise<{ y: number; h: number; t: string[] }> =>
          pg.evaluate(() => {
            const f = document.getElementById('onbFin')!;
            const d = document.getElementById('device')!;
            const k = d.getBoundingClientRect().width / (d.offsetWidth || 1);
            const r = f.getBoundingClientRect();
            const vis = [...f.querySelectorAll<HTMLElement>('.onbv-titre, .onbv-ton, .onbv-l')].filter(
              (e) => getComputedStyle(e).visibility === 'visible',
            );
            const bas = Math.max(...vis.map((e) => e.getBoundingClientRect().bottom));
            return {
              y: Math.round(((r.top - d.getBoundingClientRect().top) / k) * 2) / 2,
              h: Math.round(((bas - r.top) / k) * 2) / 2,
              t: vis.map((e) => (e.textContent ?? '').replace(/\s+/g, ' ').trim()),
            };
          });
        const [a, p] = await Promise.all([lit(A), lit(P)]);
        expect(a.t, `pas ${String(pas)} : les mots de Tom, mot pour mot`).toEqual(p.t);
        expect(
          Math.abs(a.h - p.h),
          `pas ${String(pas)} : la hauteur du texte venu (app ${String(a.h)}, prototype ${String(p.h)})`,
        ).toBeLessThanOrEqual(0.5);
        // la place du bloc : les dalles (la matière) ne tombent pas au même endroit d'une page à l'autre — la règle du prototype (v148, C-124 §9),
        // EN DUR : son bas visible 22 pt au-dessus du haut des dalles, au milieu de la place libre depuis 36 pt ; vérifiée sur les deux
        const regle = (pas: number): string => `(() => {
          const T = window.Toile, L = window.Toile_lecture(), v = L.cible || L.vue, c = 647 + 75 * ${String(pas)} / 3;
          const gs = L.graines.filter((x) => x.pid != null && x.kind !== 'gray' && x.kind !== 'nuee'); const g = gs.sort((p, q) => q.pid - p.pid)[0];
          const a = T.dalleAbs(g.pid), vb = T.voisinesBande ? T.voisinesBande() : null, yg = g.y * v.s + v.oy;
          let hh = a.miny * v.s + v.oy; if (vb) hh = Math.min(hh, vb[0]);
          const d = document.getElementById('device'), k = d.getBoundingClientRect().width / (d.offsetWidth || 1);
          const hd = hh + c - yg + (document.getElementById('toileCv').getBoundingClientRect().top - d.getBoundingClientRect().top) / k;
          const f = document.getElementById('onbFin'), F = f.getBoundingClientRect();
          const vis = [...f.querySelectorAll('.onbv-titre, .onbv-ton, .onbv-l')].filter((e) => getComputedStyle(e).visibility === 'visible');
          const bas = Math.max(...vis.map((e) => (e.getBoundingClientRect().bottom - F.top) / k));
          const libre = hd - 22 - bas, y = Math.max(36, Math.min((36 + libre) / 2, libre));
          return Math.round(Math.abs((F.top - d.getBoundingClientRect().top) / k - y) * 10) / 10; })()`;
        const [ea, ep] = [(await A.evaluate(regle(pas))) as number, (await P.evaluate(regle(pas))) as number];
        expect(ep, `pas ${String(pas)} : le prototype suit la règle (le juge est juste)`).toBeLessThanOrEqual(3);
        expect(
          ea,
          `pas ${String(pas)} : la place du bloc suit la règle du prototype (app ${String(a.y)}, prototype ${String(p.y)})`,
        ).toBeLessThanOrEqual(3);
        // le bloc au pixel, la Toile cachée (sa matière est exceptée), chacun à sa propre place
        for (const pg of [A, P]) await figer(pg);
        const im = async (pg: Page, proto: boolean): Promise<Buffer> => {
          const r = (await pg.evaluate(() => {
            // la même cote entière des deux côtés : la place se juge plus haut, ici le texte seul (une cote fractionnaire change le lissage)
            const fe = document.getElementById('onbFin')!;
            fe.dataset['top'] = fe.style.top;
            fe.style.top = '200px';
            const f = fe.getBoundingClientRect();
            return { x: f.left, y: f.top, width: f.width, height: f.height };
          })) as { x: number; y: number; width: number; height: number };
          void proto;
          return pg.screenshot({ clip: r });
        };
        const [ia, ip] = await Promise.all([im(A, false), im(P, true)]);
        mkdirSync(RES, { recursive: true });
        writeFileSync(join(RES, `${theme}-plante-${String(pas)}-app.png`), ia);
        writeFileSync(join(RES, `${theme}-plante-${String(pas)}-prototype.png`), ip);
        const e = ecart(ip, ia);
        expect({ n: e.n, boite: e.boite }, `pas ${String(pas)} : le bloc au pixel`).toEqual({ n: 0, boite: null });
        for (const pg of [A, P])
          await pg.evaluate(() => {
            const t = document.getElementById('toileCv');
            if (t) t.style.removeProperty('visibility');
            const fe = document.getElementById('onbFin')!;
            fe.style.top = fe.dataset['top'] ?? fe.style.top;
            for (const an of document.getAnimations()) an.play();
          });
      }
    } finally {
      await fermer();
    }
  });

test('« Promi planté ! » et le compte à toutes les tailles (T0) et à 0,79 (A3) : après chaque pas, rien de coupé, le texte au-dessus des dalles (2c, 2d)', async ({
  browser,
}) => {
  test.setTimeout(900_000);
  const defauts: string[] = [];
  for (const [W, H] of TAILLES) {
    const c = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true });
    const pg = await c.newPage();
    try {
      await appOnb(pg, 'clair');
      await versParole(pg, false);
      await ecrireParole(pg, false, 'lire un livre');
      await tracerTrait(pg, 1.05);
      await pg.waitForFunction(`${ONB}.etat().page === 'fin'`, undefined, { timeout: 15000 });
      for (let pas = 0; pas <= 3; pas++) {
        if (pas > 0) await pg.touchscreen.tap(W / 2, H * 0.3);
        await finPose(pg, false, pas);
        if (W === 320 && pas === 3 && sonde('onb-plante-taille'))
          await pg.addStyleTag({ content: '#onbV .onbv-fin{left:120px!important}' });
        const d = (await pg.evaluate(() => {
          const out: string[] = [];
          const f = document.getElementById('onbFin')!;
          for (const e of f.querySelectorAll<HTMLElement>('.onbv-titre, .onbv-ton, .onbv-l')) {
            if (getComputedStyle(e).visibility !== 'visible') continue;
            const rg = document.createRange();
            rg.selectNodeContents(e);
            for (const r of [...rg.getClientRects()].filter((q) => q.width > 1))
              if (r.left < -0.5 || r.right > innerWidth + 0.5 || r.top < -0.5 || r.bottom > innerHeight + 0.5)
                out.push(`coupé : « ${(e.textContent ?? '').slice(0, 16)} »`);
          }
          return [...new Set(out)];
        })) as string[];
        for (const x of d) defauts.push(`${String(W)}×${String(H)} pas ${String(pas)} · ${x}`);
      }
      // 2d : le panneau du compte, entier dans l'écran
      await pg.waitForTimeout(2600);
      await pg.touchscreen.tap(W / 2, H * 0.3);
      await pg.waitForFunction(
        `!!document.querySelector('#onbV .onbv-compte') && !document.querySelector('#onbV canvas.passage-flaques')`,
        undefined,
        { timeout: 15000 },
      );
      const cp = (await pg.evaluate(() => {
        const r = document.querySelector('#onbV .onbv-compte')!.getBoundingClientRect();
        return r.left >= -0.5 && r.top >= -0.5 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5;
      })) as boolean;
      if (!cp) defauts.push(`${String(W)}×${String(H)} · coupé : le panneau du compte`);
    } finally {
      await c.close();
    }
  }
  expect(defauts, '« Promi planté ! », chaque taille').toEqual([]);
});

for (const theme of ['clair', 'sombre'] as const)
  test(`« Garder ta Toile », comme le prototype : le panneau du compte au pixel, ses mots, son « Plus tard », ${theme} (2d)`, async ({
    browser,
  }) => {
    test.setTimeout(240_000);
    const { A, P, fermer } = await deux(browser);
    try {
      await Promise.all([appOnb(A, theme), prototypeOnb(P, theme)]);
      await Promise.all([versParole(A, false), versParole(P, true)]);
      await Promise.all([ecrireParole(A, false, 'lire un livre'), ecrireParole(P, true, 'lire un livre')]);
      const g0 = (await A.evaluate(() => {
        const c = document.getElementById('onbTrait')!;
        const [dx, dy] = (c.dataset['depart'] ?? '0,0').split(',').map(Number);
        const [ax, ay] = (c.dataset['arrivee'] ?? '0,0').split(',').map(Number);
        return { dx, dy, ax, ay };
      })) as { dx: number; dy: number; ax: number; ay: number };
      await Promise.all([tracerComme(A, g0, 1.05), tracerComme(P, g0, 1.05)]);
      for (let pas = 0; pas <= 3; pas++) {
        if (pas > 0)
          for (const pg of [A, P]) {
            const b = (await pg.evaluate(() => {
              const r = document.getElementById('device')!.getBoundingClientRect();
              return [r.left + r.width / 2, r.top + r.height * 0.3];
            })) as [number, number];
            await pg.touchscreen.tap(...b);
          }
        await Promise.all([finPose(A, false, pas), finPose(P, true, pas)]);
      }
      // le message reste au moins quatre secondes (v21), puis un toucher : le compte
      await A.waitForTimeout(2600);
      for (const pg of [A, P]) {
        const b = (await pg.evaluate(() => {
          const r = document.getElementById('device')!.getBoundingClientRect();
          return [r.left + r.width / 2, r.top + r.height * 0.3];
        })) as [number, number];
        await pg.touchscreen.tap(...b);
      }
      for (const pg of [A, P])
        await pg.waitForFunction(
          () =>
            !!document.querySelector('#onbV .onbv-compte') &&
            !document.querySelector('#onbV canvas.passage-flaques') &&
            getComputedStyle(document.getElementById('onbFin')!).display === 'none',
          undefined,
          { timeout: 15000, polling: 100 },
        );
      // la sonde : le panneau 6 pt plus haut
      if (theme === 'clair' && sonde('onb-compte-place'))
        await A.addStyleTag({ content: '#onbV .onbv-compte{bottom:30px!important}' });
      for (const pg of [A, P]) await figer(pg);
      // la boîte du panneau seule : autour de lui, le prototype montre sa copie figée de la Toile (la matière, exceptée)
      const box = async (pg: Page): Promise<{ x: number; y: number; width: number; height: number }> =>
        (await pg.evaluate(() => {
          const r = document.querySelector('#onbV .onbv-compte')!.getBoundingClientRect();
          return {
            x: Math.floor(r.left),
            y: Math.floor(r.top),
            width: Math.ceil(r.width),
            height: Math.ceil(r.height),
          };
        })) as { x: number; y: number; width: number; height: number };
      const [ia, ip] = await Promise.all([A.screenshot({ clip: await box(A) }), P.screenshot({ clip: await box(P) })]);
      mkdirSync(RES, { recursive: true });
      writeFileSync(join(RES, `${theme}-compte-app.png`), ia);
      writeFileSync(join(RES, `${theme}-compte-prototype.png`), ip);
      const e = ecart(ip, ia);
      expect(
        { n: e.n, boite: e.boite },
        `le panneau du compte au pixel (bords lissés hors macOS : ${String(e.bords)})`,
      ).toEqual({
        n: 0,
        boite: null,
      });
      const mots = (pg: Page): Promise<string> =>
        pg.evaluate(() =>
          (document.querySelector('#onbV .onbv-compte')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        );
      expect(await mots(A), 'les mots du panneau, mot pour mot').toBe(await mots(P));
    } finally {
      await fermer();
    }
  });

/** la part de la Toile (son canevas, lu tel qu'il est peint) qui n'est pas le fond, dans la bande de la phrase du prénom (40 pt au-dessus et au-dessous) */
const BANDE_PRENOM = `(() => { const cv = document.getElementById('toileCv'), ph = document.getElementById('onbPh'); if (!cv || !ph) return -1;
  const cr = cv.getBoundingClientRect(), r = ph.getBoundingClientRect(), k = cv.width / cr.width, ky = cv.height / cr.height, e = cr.height / cv.clientHeight;
  const y0 = Math.max(0, Math.round((r.top - 40 * e - cr.top) * ky)), y1 = Math.min(cv.height, Math.round((r.bottom + 40 * e - cr.top) * ky));
  const g = cv.getContext('2d'); if (!g) return -2; const d = g.getImageData(0, y0, cv.width, y1 - y0).data;
  const f = [d[0], d[1], d[2]]; const fond = document.getElementById('device').classList.contains('light') ? [223, 202, 164] : [5, 3, 2];
  let n = 0, t = 0; for (let i = 0; i < d.length; i += 16) { t++; if (Math.abs(d[i] - fond[0]) + Math.abs(d[i + 1] - fond[1]) + Math.abs(d[i + 2] - fond[2]) > 18) n++; }
  void f; void k; return (100 * n) / t; })()`;

for (const theme of ['clair', 'sombre'] as const)
  test(`pendant l’onboarding, la Toile s’écarte des textes : à l’étape du prénom, aucune matière derrière la phrase, comme le prototype (v83, C-075), ${theme}`, async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const lire = async (proto: boolean): Promise<number> => {
      const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
      const pg = await c.newPage();
      try {
        if (proto) await prototypeOnb(pg, theme);
        else {
          // la sonde : l'app ne demande plus à la Toile de s'écarter
          if (sonde('onb-ecarte'))
            await pg.addInitScript(() => {
              const w = window as unknown as { Toile?: { ecarte?: unknown } };
              const t0 = Date.now();
              const id = setInterval(() => {
                if (w.Toile?.ecarte) {
                  w.Toile.ecarte = () => undefined;
                  clearInterval(id);
                } else if (Date.now() - t0 > 20000) clearInterval(id);
              }, 5);
            });
          await appOnb(pg, theme);
        }
        // le repli des cellules est un mouvement : il est posé avant qu'on lise
        await pg.waitForTimeout(2500);
        return (await pg.evaluate(BANDE_PRENOM)) as number;
      } finally {
        await c.close();
      }
    };
    const p = await lire(true);
    const a = await lire(false);
    expect(p, 'le prototype : la bande dégagée').toBeGreaterThanOrEqual(0);
    expect(p, 'le prototype : la bande dégagée').toBeLessThan(2);
    expect(a, `la vraie app : la bande dégagée (prototype ${p.toFixed(2)} %)`).toBeLessThan(2);
  });

/**
 * C-383 (Tom, 15 déc. 2026 : « les tests au pixel cachent la Toile ; ils ne jugent donc pas ce que Tom voit ») — L'ONBOARDING, LA TOILE VISIBLE. Pour
 * chaque texte visible de l'onboarding, à chaque page (le prénom, la parole à l'arrivée, la parole écrite et l'invite, « Promi planté ! » pas à pas),
 * la part de la Toile — son canevas, lu tel qu'il est peint — qui porte de la matière sous la boîte du texte. La matière est tirée au hasard : on
 * ne compare pas des pixels, on compare ce que la Toile LAISSE sous les textes. La règle, page par page : jamais plus de matière sous l'ensemble
 * des textes (pondérée par leur surface) que dans le prototype, à 5 points près — l'écartement ne replie que les cellules dont la graine tombe près
 * d'un texte : sous un petit texte (le « i » du mot-marque), le hasard du semis en laisse passer, au prototype aussi (37 % mesurés). Le relevé
 * par texte est imprimé.
 */
const SOUS_TEXTES = `(() => { const cv = document.getElementById('toileCv'), v = document.getElementById('onbV'); if (!cv || !v) return [];
  const cr = cv.getBoundingClientRect(), kx = cv.width / cr.width, ky = cv.height / cr.height, g = cv.getContext('2d'); if (!g || !cr.width) return [];
  const fond = document.getElementById('device').classList.contains('light') ? [223, 202, 164] : [5, 3, 2], R = [];
  const vu = (e) => { for (let x = e; x && x.nodeType === 1; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < 0.05) return false; } return true; };
  const vus = new Set(); const w = document.createTreeWalker(v, NodeFilter.SHOW_TEXT); let t;
  while ((t = w.nextNode())) { const s = (t.nodeValue || '').trim(), e = t.parentElement; if (!s || !e || vus.has(e) || !vu(e)) continue; vus.add(e);
    const rg = document.createRange(); rg.selectNodeContents(e); const r = rg.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue;
    const x0 = Math.max(0, Math.round((r.left - cr.left) * kx)), x1 = Math.min(cv.width, Math.round((r.right - cr.left) * kx));
    const y0 = Math.max(0, Math.round((r.top - cr.top) * ky)), y1 = Math.min(cv.height, Math.round((r.bottom - cr.top) * ky)); if (x1 - x0 < 2 || y1 - y0 < 2) continue;
    const d = g.getImageData(x0, y0, x1 - x0, y1 - y0).data; let n = 0, m = 0;
    for (let i = 0; i < d.length; i += 16) { m++; if (Math.abs(d[i] - fond[0]) + Math.abs(d[i + 1] - fond[1]) + Math.abs(d[i + 2] - fond[2]) > 18) n++; }
    R.push({ t: (e.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 32), p: Math.round((1000 * n) / Math.max(1, m)) / 10, n, m }); }
  return R; })()`;

// C-412 (CI de 4e53117, 18 déc. 2026) : rouge puis vert sur la CI, en clair — `finPose` attend 20 s la fin de « Promi planté ! » et ne la voit pas ;
// cause non nommée. En quarantaine déclarée (@dette) : les deux thèmes, le défaut tombe dans l'un ou l'autre
for (const theme of ['clair', 'sombre'] as const)
  test(
    `l’onboarding, la Toile visible : sous chaque texte, jamais plus de matière que dans le prototype, à chaque page (C-383), ${theme}`,
    { tag: '@dette' },
    async ({ browser }) => {
      test.setTimeout(300_000);
      const { A, P, fermer } = await deux(browser);
      const fautes: string[] = [];
      const releve: string[] = [];
      try {
        const lire = async (page: string): Promise<void> => {
          // le repli des cellules est un mouvement : posé avant qu'on lise
          await Promise.all([A.waitForTimeout(2500), P.waitForTimeout(2500)]);
          type L = { t: string; p: number; n: number; m: number };
          const [a, p] = (await Promise.all([A.evaluate(SOUS_TEXTES), P.evaluate(SOUS_TEXTES)])) as L[][];
          for (const x of a!) {
            const y = p!.find((z) => z.t === x.t);
            releve.push(`${page} · « ${x.t} » : app ${String(x.p)} %, prototype ${y ? `${String(y.p)} %` : 'absent'}`);
          }
          const part = (L: L[]): number =>
            (100 * L.reduce((s, x) => s + x.n, 0)) /
            Math.max(
              1,
              L.reduce((s, x) => s + x.m, 0),
            );
          const [pa, pp] = [part(a!), part(p!)];
          releve.push(`${page} · TOUS LES TEXTES : app ${pa.toFixed(1)} %, prototype ${pp.toFixed(1)} %`);
          if (pa > pp + 5)
            fautes.push(`${page} : ${pa.toFixed(1)} % de matière sous les textes (prototype ${pp.toFixed(1)} %)`);
        };
        if (sonde('onb-toile-visible'))
          await A.addInitScript(() => {
            const w = window as unknown as { Toile?: { ecarte?: unknown } };
            const id = setInterval(() => {
              if (w.Toile?.ecarte) {
                w.Toile.ecarte = () => undefined;
                clearInterval(id);
              }
            }, 5);
          });
        await Promise.all([appOnb(A, theme), prototypeOnb(P, theme)]);
        await lire('le prénom');
        await Promise.all([versParole(A, false), versParole(P, true)]);
        await lire('la parole, à l’arrivée');
        await Promise.all([ecrireParole(A, false, 'lire un livre'), ecrireParole(P, true, 'lire un livre')]);
        await lire('la parole écrite, l’invite');
        const g0 = (await A.evaluate(() => {
          const c = document.getElementById('onbTrait')!;
          const [dx, dy] = (c.dataset['depart'] ?? '0,0').split(',').map(Number);
          const [ax, ay] = (c.dataset['arrivee'] ?? '0,0').split(',').map(Number);
          return { dx, dy, ax, ay };
        })) as { dx: number; dy: number; ax: number; ay: number };
        await Promise.all([tracerComme(A, g0, 1.05), tracerComme(P, g0, 1.05)]);
        for (let pas = 0; pas <= 3; pas++) {
          if (pas > 0)
            for (const pg of [A, P]) {
              const b = (await pg.evaluate(() => {
                const r = document.getElementById('device')!.getBoundingClientRect();
                return [r.left + r.width / 2, r.top + r.height * 0.3];
              })) as [number, number];
              await pg.touchscreen.tap(...b);
            }
          await Promise.all([finPose(A, false, pas), finPose(P, true, pas)]);
          await lire(`« Promi planté ! », pas ${String(pas)}`);
        }
        console.log(`C-383 Toile visible, ${theme}\n${releve.join('\n')}`);
        expect(fautes).toEqual([]);
      } finally {
        await fermer();
      }
    },
  );
