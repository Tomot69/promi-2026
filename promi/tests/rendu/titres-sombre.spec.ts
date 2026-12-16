/**
 * DÉFAUT 2 DE TOM (16 déc. 2026 : « en mode sombre, les titres des dalles sont en police sombre du coup ça fait souvent ton sur ton. à adapter ») — le
 * titre d'une dalle est peint par le moteur (`_labels`) ; son encre se choisissait sur la couleur de la cellule, jamais sur ce qui est peint sous lui.
 * Mesuré avant la correction (le prototype comme l'app, le moteur est le même) : en sombre, 8 mondes sur 20 portent des titres sous 3:1 (Braille,
 * Taille-douce, Houle : tous). L'écart nommé du moteur (src/repris.json) : en sombre, l'encre sombre se juge sur ce qui est peint sous le titre ; sous
 * 3:1, la crème #F7F0DE. Ici, à l'instant où le moteur écrit chaque titre (son `fillText`), ce qui est peint sous sa boîte contre son encre :
 *  · en sombre, sur les 20 mondes, aucun titre sous 3:1 — sur la Toile, et sur l'image partagée de la Toile (`facade.rendre`, le même moteur) ;
 *  · en clair, rien ne change : les encres sont celles du prototype (#1E1301 ou #FFFFFF), jamais la crème.
 * La fiche et l'Index ne posent aucun titre SUR une dalle (leurs titres sont du texte de la page, hors de la dalle) : rien à y juger.
 */
import { test, expect } from '@playwright/test';
import { P_, sonde, stockage, vraieApp } from './aides.ts';

const MONDES = [
  'encre',
  'touffe',
  'brouillamini',
  'halin',
  'esquille',
  'mosaique',
  'braille',
  'pixel',
  'ramage',
  'guingois',
  'chantourne',
  'volubilis',
  'madrure',
  'chamade',
  'ritournelle',
  'bobinette',
  'mascaret',
  'terrazzo',
  'gravure',
  'sillons',
];
/** le piège : à chaque titre écrit (Atkinson 500 sur un canevas de Toile), la moyenne de ce qui est peint sous sa boîte, et l'encre */
const PIEGE = `(() => { window.__T = []; const P = CanvasRenderingContext2D.prototype, f = P.fillText;
  P.fillText = function (t, x, y, m) { try { if (window.__cap && /^500 .*Atkinson/.test(this.font) && this.canvas.width > 500) {
    const tr = this.getTransform(), w = this.measureText(t).width, fs = parseFloat(this.font.split(' ')[1]);
    const x0 = Math.max(0, Math.round((x - w / 2) * tr.a + tr.e)), y0 = Math.max(0, Math.round((y - fs * 0.55) * tr.d + tr.f));
    const d = this.getImageData(x0, y0, Math.max(1, Math.round(w * tr.a)), Math.max(1, Math.round(fs * 1.1 * tr.d))).data;
    let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 8) continue; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
    if (n) window.__T.push({ t: String(t), ink: String(this.fillStyle), bg: [r / n, g / n, b / n] }); } } catch (e) {} return f.apply(this, arguments); }; })()`;
const lum = (c: number[]): number =>
  c.reduce((s, v, i) => {
    const x = v / 255;
    return s + [0.2126, 0.7152, 0.0722][i]! * (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
  }, 0);
const hex = (s: string): number[] => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const contraste = (a: number[], b: number[]): number => {
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
type Titre = { t: string; ink: string; bg: number[] };

test('en sombre, aucun titre de dalle sous 3:1, sur les 20 mondes et sur l’image partagée ; en clair, rien ne change (défaut 2)', async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const pg = await ctx.newPage();
  try {
    await vraieApp(pg, { ...stockage(), promi_theme: 'dark' });
    await pg.evaluate(`${P_}.magasin.choisirTexte(true)`);
    await pg.evaluate(`${P_}.magasin.choisirTheme('sombre')`);
    await pg.evaluate(PIEGE);
    // la sonde : l'écart défait — l'encre sombre gardée quoi qu'il y ait dessous
    if (sonde('titres-sombre'))
      await pg.evaluate(() => {
        const d = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'fillStyle')!;
        Object.defineProperty(CanvasRenderingContext2D.prototype, 'fillStyle', {
          get: d.get!,
          set(v: string) {
            d.set!.call(this, v === '#F7F0DE' ? '#1E1301' : v);
          },
        });
      });
    const capter = async (): Promise<Titre[]> => {
      await pg.evaluate(`(() => { window.__T = []; window.__cap = true; window.Toile.redraw(); })()`);
      await pg.waitForTimeout(400);
      return (await pg.evaluate(`(() => { window.__cap = false; return window.__T; })()`)) as Titre[];
    };
    const sous: string[] = [];
    let n = 0;
    for (const m of MONDES) {
      await pg.evaluate(`${P_}.magasin.choisirMonde('${m}')`);
      await pg.waitForTimeout(2200);
      for (const x of await capter()) {
        n++;
        const k = contraste(x.ink.startsWith('#') ? hex(x.ink) : [255, 255, 255], x.bg);
        if (k < 3) sous.push(`${m} « ${x.t} » ${x.ink} ${k.toFixed(2)}`);
      }
    }
    expect(n).toBeGreaterThan(100);
    expect(sous).toEqual([]);
    // l'image partagée de la Toile (le même moteur, `renderTo`), en sombre, sous Taille-douce (tous ses titres étaient sous 3:1)
    await pg.evaluate(`${P_}.magasin.choisirMonde('gravure')`);
    await pg.waitForTimeout(1500);
    const part =
      (await pg.evaluate(`(() => { window.__T = []; window.__cap = true; const cv = document.createElement('canvas');
      ${P_}.facade.rendre(cv, 3, false, true, { labels: true, masques: {} }); window.__cap = false; return window.__T; })()`)) as Titre[];
    expect(part.length).toBeGreaterThan(0);
    expect(
      part.filter((x) => contraste(x.ink.startsWith('#') ? hex(x.ink) : [255, 255, 255], x.bg) < 3).map((x) => x.t),
    ).toEqual([]);
    // en clair, rien ne change : jamais la crème
    await pg.evaluate(`${P_}.magasin.choisirTheme('clair')`);
    const encres = new Set<string>();
    for (const m of ['braille', 'gravure', 'sillons', 'encre']) {
      await pg.evaluate(`${P_}.magasin.choisirMonde('${m}')`);
      await pg.waitForTimeout(1800);
      for (const x of await capter()) encres.add(x.ink.toUpperCase());
    }
    expect([...encres].filter((e) => e !== '#1E1301' && e !== '#FFFFFF')).toEqual([]);
  } finally {
    await ctx.close();
  }
});
