/**
 * C-384 (Tom, 15 déc. 2026) — LA CHAUFFE DE LA CARTE GRAPHIQUE. Au premier lancement après une installation, la Pelote gelait une image de 644 à
 * 1 000 ms (sa chauffe : `peintGL`, relevé de l'iPhone). Au premier lancement d'une version (la marque `promi_chauffe_gl` absente), elle se fait
 * avant la première image de l'app ; aux lancements suivants, rien ne change. Au banc, `&chauffe=1` la permet ; on mesure depuis `demarrer()`.
 */
import { test, expect, type Page } from '@playwright/test';
import { sonde } from './aides.ts';

/** la première création d'un contexte WebGL 2 et la première image après `demarrer()`, relevés dans la page */
const GUET = (): void => {
  const w = window as unknown as Record<string, unknown> & { requestAnimationFrame: typeof requestAnimationFrame };
  w['__gl0'] = null;
  w['__img0'] = null;
  const raf = w.requestAnimationFrame.bind(window);
  w.requestAnimationFrame = (f: FrameRequestCallback): number =>
    raf((t) => {
      if (w['__dem0'] != null && w['__img0'] == null) w['__img0'] = performance.now();
      f(t);
    });
  // la chauffe crée le contexte de la carte graphique (WebGL 2) : son premier appel après `demarrer()`
  const gc = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, t: string, ...r: unknown[]) {
    if (t === 'webgl2' && w['__dem0'] != null && w['__gl0'] == null) w['__gl0'] = performance.now();
    return (gc as (...x: unknown[]) => unknown).call(this, t, ...r);
  } as typeof gc;
};

async function lancer(
  pg: Page,
  marque: string | null,
): Promise<{ gl0: number | null; img0: number | null; marque: string | null; version: string; faite: boolean }> {
  await pg.goto('http://127.0.0.1:5180/?banc=1&chauffe=1');
  await pg.waitForFunction(() => !!(window as unknown as { __promi?: unknown }).__promi);
  return (await pg.evaluate(async (m) => {
    if (m == null) localStorage.removeItem('promi_chauffe_gl');
    else
      localStorage.setItem(
        'promi_chauffe_gl',
        m === 'VERSION' ? ((localStorage.getItem('promi_version') ?? '').split(' ')[0] ?? '') : m,
      );
    const w = window as unknown as Record<string, unknown>;
    const p = w['__promi'] as { magasin: { importer(x: unknown): void }; demarrer(): Promise<void> };
    p.magasin.importer({ ls: { promi_theme: 'light' } });
    w['__dem0'] = performance.now();
    await p.demarrer();
    await new Promise((ok) => setTimeout(ok, 800));
    return {
      gl0: w['__gl0'] as number | null,
      img0: w['__img0'] as number | null,
      marque: localStorage.getItem('promi_chauffe_gl'),
      version: (localStorage.getItem('promi_version') ?? '').split(' ')[0] ?? '',
      faite: (JSON.parse(localStorage.getItem('promi_releve') ?? '[]') as { nom: string }[]).some(
        (r) => r.nom.includes('chauffe') && r.nom.includes('(faite)'),
      ),
    };
  }, marque)) as { gl0: number | null; img0: number | null; marque: string | null; version: string; faite: boolean };
}

test('la chauffe de la carte graphique : au premier lancement d’une version, avant la première image ; ensuite, plus rien avant elle (C-384)', async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await c.addInitScript(GUET);
  const pg = await c.newPage();
  try {
    // le premier lancement de cette version (la sonde : la marque déjà là, comme si la chauffe avait eu lieu — elle n'a pas lieu avant la première image)
    await pg.goto('http://127.0.0.1:5180/?banc=1');
    await pg.evaluate(() => localStorage.removeItem('promi_releve'));
    const a = await lancer(pg, sonde('chauffe-tard') ? 'VERSION' : null);
    expect(a.faite, 'la chauffe faite par la Pelote (le relevé)').toBe(true);
    expect(a.gl0, 'la carte graphique chauffée').not.toBeNull();
    expect(a.img0, 'une image a suivi').not.toBeNull();
    expect(a.gl0!, 'la chauffe avant la première image de l’app').toBeLessThan(a.img0!);
    expect(a.marque, 'la marque de cette version, posée').toBe(a.version);
    // le lancement suivant, même version : rien avant la première image
    const b = await lancer(pg, a.marque);
    expect(b.img0, 'une image').not.toBeNull();
    expect(b.gl0 == null || b.gl0 > b.img0!, 'plus aucune chauffe avant la première image').toBe(true);
  } finally {
    await c.close();
  }
});
