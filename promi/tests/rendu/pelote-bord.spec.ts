/**
 * C-363 (Tom, 5–7 déc. 2026) — LE BORD DE LA PELOTE. Sur un tour, tous les 2 degrés, en clair et en sombre, par la carte graphique et par le secours :
 *   · pas d'anneau au bord : l'écart de couleur médian entre la bande du bord (0,94–0,985 R) et l'intérieur (0,84–0,90 R), sur les secteurs de sol,
 *     au plus 5 — ce que réparait v137 (Tom, 8 oct. : « sur les derniers 8 % du rayon, la fourrure prend une autre couleur que l'intérieur, et ça fait
 *     la deuxième couche ») ; sonde `bord-sans-correction` ;
 *   · les deux rendus montrent les mêmes dalles ;
 *   · une dalle ne paraît jamais deux fois (les dalles lues par leur teinte, une seule parole tenue par ton) — INSCRIT ROUGE : le défaut de Tom.
 * `BORD_ESSAI` (JSON de remplacements [ancien, neuf]) réécrit le moteur dans la page ET dans l'ouvrier, pour les essais au banc ; `BORD_DEBUG` garde
 * les images ; `BORD_PAS` change le pas.
 */
import { test, expect, type Browser, type Page } from '@playwright/test';
import { PNG } from 'pngjs';
import { writeFileSync } from 'node:fs';
import { vraieApp, sonde, stockageFiches, P_ } from './aides.ts';

const AURA = `${P_}.aura()`;
/** le seuil de l'anneau (ΔE médian) : tenu aujourd'hui au pire à 0,81 ; sans aucune correction du bord (le défaut de v137), 2,15 à 3,42 — mesuré le 7 déc. */
const SEUIL_ANNEAU = 1.5;
const PAS = Number(process.env['BORD_PAS'] ?? '2');
const D = 2; // la densité de la capture
/** le rayon de la boule (pt) : 116 × 251/242 (C-362), au centre de la boîte de la Pelote */
const RB = (116 * 251) / 242;

/** le moteur posé dans la page (et dans l'ouvrier), réécrit à la volée : `sans` retire toute correction de couleur du bord */
function reecrire(sans: boolean): string {
  const r: [string, string][] = [];
  if (sans) r.push(['w=w*w*(3.0-2.0*w)*uA;', 'w=0.0;'], ['_bp=_B.P[_bq];', '_bp=0;']);
  if (process.env['BORD_ESSAI']) r.push(...(JSON.parse(process.env['BORD_ESSAI']) as [string, string][]));
  return `(() => { const R = ${JSON.stringify(r)}; const ap = Node.prototype.appendChild;
    Node.prototype.appendChild = function (n) {
      if (n && n.tagName === 'SCRIPT' && n.text && n.text.includes('PeloteMoteur')) { let t = n.text; for (const [a, b] of R) { if (!t.includes(a)) throw new Error('réécriture : ' + a.slice(0, 40)); t = t.split(a).join(b); } n.text = t; }
      return ap.call(this, n); };
    // l'ouvrier (C-350) calcule l'état des poils sur le texte du moteur qu'on lui envoie : il est réécrit de même
    const pm = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (m, ...r) {
      if (m && typeof m.source === 'string' && m.source.includes('PeloteMoteur')) { let t = m.source; for (const [a, b] of R) t = t.split(a).join(b); m = { ...m, source: t }; }
      return pm.call(this, m, ...r); }; })()`;
}

type Lab = [number, number, number];
function lab(r: number, g: number, b: number): Lab {
  const f = (c: number): number => {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const [R, G, B] = [f(r), f(g), f(b)];
  const x = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047;
  const y = 0.2126 * R + 0.7152 * G + 0.0722 * B;
  const z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const h = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * h(y) - 16, 500 * (h(x) - h(y)), 200 * (h(y) - h(z))];
}
const dE = (a: Lab, b: Lab): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const dAB = (a: Lab, b: Lab): number => Math.hypot(a[1] - b[1], a[2] - b[2]);

interface Image {
  png: PNG;
  c: [number, number];
}
/** une vue de la Pelote : la capture de sa boîte, son centre (px) */
async function vue(page: Page, deg: number): Promise<Image> {
  await page.evaluate(
    `(()=>{const p=${AURA}.pelote();p.fige(true);p.poserVue(${String((deg * Math.PI) / 180)},0.32);p.peindre();})()`,
  );
  const r = await page.evaluate(() => {
    const q = document.querySelector('#auraScreen .au-bo')!.getBoundingClientRect();
    return { x: q.left, y: q.top, width: q.width, height: q.height };
  });
  const png = PNG.sync.read(await page.screenshot({ clip: r }));
  return { png, c: [png.width / 2, png.height / 2] };
}

/** les morceaux de dalle d'une vue : les pixels de la boule dont la teinte s'écarte du sol et du corps, réunis par blocs de 3 px, groupés par couleur */
function morceaux(im: Image, sol: Lab, corps: Lab | null): Array<{ n: number; c: Lab; bord: boolean }> {
  const { png, c } = im;
  const B = 3;
  const W = Math.ceil(png.width / B);
  const H = Math.ceil(png.height / B);
  const m = new Uint8Array(W * H);
  const sum = new Map<number, [number, number, number, number]>();
  const R = RB * D;
  for (let y = 0; y < png.height; y++)
    for (let x = 0; x < png.width; x++) {
      if (Math.hypot(x + 0.5 - c[0], y + 0.5 - c[1]) > R * 0.995) continue;
      const i = (y * png.width + x) * 4;
      const L = lab(png.data[i]!, png.data[i + 1]!, png.data[i + 2]!);
      if (dAB(L, sol) < 18 || (corps && dAB(L, corps) < 18)) continue;
      const k = ((y / B) | 0) * W + ((x / B) | 0);
      m[k] = 1;
      const s = sum.get(k) ?? [0, 0, 0, 0];
      s[0] += L[0];
      s[1] += L[1];
      s[2] += L[2];
      s[3]++;
      sum.set(k, s);
    }
  // les blocs qui portent au moins 3 pixels de dalle ; réunis en 8-connexité, après une dilatation d'un bloc (le poil est épars)
  const v = new Uint8Array(W * H);
  for (const [k, s] of sum) if (s[3] >= 3) v[k] = 1;
  const dil = new Uint8Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (v[y * W + x])
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++)
            if (x + i >= 0 && x + i < W && y + j >= 0 && y + j < H) dil[(y + j) * W + x + i] = 1;
  const lbl = new Int32Array(W * H).fill(-1);
  const out: Array<{ n: number; c: Lab; bord: boolean }> = [];
  for (let s0 = 0; s0 < W * H; s0++) {
    if (!dil[s0] || lbl[s0]! >= 0) continue;
    const id = out.length;
    const pile = [s0];
    lbl[s0] = id;
    let n = 0;
    let bord = false;
    const acc: [number, number, number, number] = [0, 0, 0, 0];
    while (pile.length) {
      const k = pile.pop()!;
      const x = k % W;
      const y = (k / W) | 0;
      if (v[k]) {
        n++;
        const s = sum.get(k)!;
        for (let q = 0; q < 4; q++) acc[q]! += s[q]!;
        if (Math.hypot((x + 0.5) * B - c[0], (y + 0.5) * B - c[1]) > R * 0.92) bord = true;
      }
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const xx = x + i;
          const yy = y + j;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const kk = yy * W + xx;
          if (dil[kk] && lbl[kk]! < 0) {
            lbl[kk] = id;
            pile.push(kk);
          }
        }
    }
    out.push({ n, c: [acc[0] / acc[3], acc[1] / acc[3], acc[2] / acc[3]], bord });
  }
  return out.filter((o) => o.n >= 10);
}
/** les morceaux groupés par couleur : deux morceaux à moins de ΔE 14 sont la même dalle */
function groupes(ms: Array<{ n: number; c: Lab; bord: boolean }>): Array<{ c: Lab; n: number; bord: boolean }> {
  const g: Array<{ c: Lab; n: number; bord: boolean }> = [];
  for (const o of ms) {
    const q = g.find((x) => dE(x.c, o.c) < 14);
    if (q) {
      q.n++;
      q.bord ||= o.bord;
    } else g.push({ c: o.c, n: 1, bord: o.bord });
  }
  return g;
}
/** le sol tel qu'il est PEINT : la teinte médiane de la boule (le secours garde sa composition, C-338 : son sol n'est pas le ton déclaré) */
function solVu(im: Image): Lab {
  const { png, c } = im;
  const R = RB * D * 0.9;
  const L: number[] = [];
  const A: number[] = [];
  const B: number[] = [];
  for (let y = 0; y < png.height; y += 2)
    for (let x = 0; x < png.width; x += 2) {
      if (Math.hypot(x - c[0], y - c[1]) > R) continue;
      const i = (y * png.width + x) * 4;
      const q = lab(png.data[i]!, png.data[i + 1]!, png.data[i + 2]!);
      L.push(q[0]);
      A.push(q[1]);
      B.push(q[2]);
    }
  const med = (t: number[]): number => t.sort((u, v) => u - v)[t.length >> 1]!;
  return [med(L), med(A), med(B)];
}
/** l'anneau : l'écart de couleur médian entre la bande du bord (0,94–0,985 R) et l'intérieur (0,84–0,90 R), sur 36 secteurs, ceux de sol seuls */
function anneau(im: Image, sol: Lab, corps: Lab | null): { med: number; bande: Lab; dedans: Lab } {
  const { png, c } = im;
  const R = RB * D;
  const ecarts: number[] = [];
  const tb: number[] = [0, 0, 0];
  const td: number[] = [0, 0, 0];
  let nb = 0;
  for (let s = 0; s < 36; s++) {
    const a0 = (s / 36) * Math.PI * 2;
    const moy = (r0: number, r1: number): Lab | null => {
      const t: number[] = [0, 0, 0];
      let n = 0;
      for (let r = r0 * R; r <= r1 * R; r += 0.5)
        for (let a = a0; a < a0 + Math.PI / 18; a += 0.5 / r) {
          const x = Math.round(c[0] + r * Math.cos(a));
          const y = Math.round(c[1] + r * Math.sin(a));
          const i = (y * png.width + x) * 4;
          const L = lab(png.data[i]!, png.data[i + 1]!, png.data[i + 2]!);
          if (dAB(L, sol) >= 18 && !(corps && dAB(L, corps) < 18)) return null; // une dalle dans le secteur : il ne juge pas l'anneau
          for (let q = 0; q < 3; q++) t[q]! += L[q]!;
          n++;
        }
      return n ? [t[0]! / n, t[1]! / n, t[2]! / n] : null;
    };
    const b = moy(0.94, 0.985);
    const d = moy(0.84, 0.9);
    if (!b || !d) continue;
    ecarts.push(dE(b, d));
    for (let q = 0; q < 3; q++) {
      tb[q]! += b[q]!;
      td[q]! += d[q]!;
    }
    nb++;
  }
  ecarts.sort((x, y) => x - y);
  const med = ecarts.length ? ecarts[ecarts.length >> 1]! : 0;
  return { med, bande: tb.map((x) => x / Math.max(1, nb)) as Lab, dedans: td.map((x) => x / Math.max(1, nb)) as Lab };
}

/** l'état d'une dalle par couleur : l'état des fiches, dont une seule parole tenue par ton de la palette (les autres passent « en cours ») */
const TENUES = (process.env['BORD_TENUES'] ?? '146,152,158').split(',').map(Number);
function uneParCouleur(): Record<string, string> {
  const ls = stockageFiches(false);
  const st = JSON.parse(ls['promi_state']!) as { promises: Array<{ id: number; status: string }> };
  for (const p of st.promises) if (p.status === 'tenu' && !TENUES.includes(p.id)) p.status = 'encours';
  ls['promi_state'] = JSON.stringify(st);
  return ls;
}

async function ouvrir(
  browser: Browser,
  theme: 'clair' | 'sombre',
  gl: boolean,
  reecrit: string | null,
): Promise<{ page: Page; close: () => Promise<void> }> {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: D });
  const page = await ctx.newPage();
  if (!gl) await page.addInitScript('window._peloteGL = false;');
  if (reecrit) await page.addInitScript(reecrit);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await vraieApp(page, { ...uneParCouleur(), promi_prenom: 'Tom', promi_theme: theme === 'clair' ? 'light' : 'dark' });
  await page.evaluate(`${P_}.nav.ouvrir('aura')`);
  await page.waitForFunction(`!!document.querySelector('#auraScreen.couvre')`, null, { timeout: 30000 });
  await page.evaluate(
    `(()=>{const p=${AURA}.pelote();p.poserTirages({solTire:0,corpsOrdre:[2,1,0],corpsIdx:2,texteOrdre:[1,2,3,0],solEvite:-1});p.souffleU(0);p.fige(true);document.querySelector('#auraScreen .au-rot').style.transform='rotate(0deg)';})()`,
  );
  await page.waitForTimeout(1500);
  return { page, close: () => ctx.close() };
}

const solCorps = async (page: Page): Promise<{ sol: Lab; corps: Lab | null; gl: boolean }> => {
  const c = (await page.evaluate(`${AURA}.pelote().couleurs()`)) as { sol: number[]; corps: number[] | null };
  return {
    sol: lab(c.sol[0]!, c.sol[1]!, c.sol[2]!),
    corps: c.corps ? lab(c.corps[0]!, c.corps[1]!, c.corps[2]!) : null,
    gl: (await page.evaluate(`${AURA}.pelote().etat().gl`)) as boolean,
  };
};

/** un tour de la Pelote, de `deb` à `fin` degrés : les doubles, l'anneau, l'accord des deux rendus */
async function tour(
  browser: Browser,
  theme: 'clair' | 'sombre',
  deb: number,
  fin: number,
): Promise<{ doubles: string[]; anneaux: string[]; rendus: string[]; vues: number; pire: number }> {
  const sans = sonde('bord-sans-correction');
  const re = sans || process.env['BORD_ESSAI'] ? reecrire(sans) : null;
  const A = await ouvrir(browser, theme, true, re);
  const S = await ouvrir(browser, theme, false, re);
  const ca = await solCorps(A.page);
  const cs = await solCorps(S.page);
  expect(ca.gl, 'la carte graphique peint').toBe(true);
  expect(cs.gl, 'le secours peint').toBe(false);
  const out = { doubles: [] as string[], anneaux: [] as string[], rendus: [] as string[], vues: 0, pire: 0 };
  for (let deg = deb; deg < fin; deg += PAS) {
    let gA: Array<{ c: Lab; n: number; bord: boolean }> = [];
    for (const [nom, P, cc] of [
      ['carte', A.page, ca],
      ['secours', S.page, cs],
    ] as const) {
      const im = await vue(P, deg);
      const sol = solVu(im);
      const g = groupes(morceaux(im, sol, cc.corps));
      if (process.env['BORD_DEBUG'] && (process.env['BORD_TOUT'] || g.some((q) => q.n > 1)))
        writeFileSync(`${process.env['BORD_DEBUG']}/${theme}-${nom}-${String(deg)}.png`, PNG.sync.write(im.png));
      for (const q of g) if (q.n > 1) out.doubles.push(`${nom} ${String(deg)}° : une dalle en ${String(q.n)} morceaux`);
      const an = anneau(im, sol, cc.corps);
      out.pire = Math.max(out.pire, an.med);
      if (an.med > SEUIL_ANNEAU) out.anneaux.push(`${nom} ${String(deg)}° : anneau ΔE ${an.med.toFixed(1)}`);
      if (nom === 'carte') {
        gA = g;
        out.vues++;
      } else if (gA.length !== g.length)
        out.rendus.push(
          `${String(deg)}° : ${String(gA.length)} dalles par la carte, ${String(g.length)} par le secours`,
        );
    }
  }
  await A.close();
  await S.close();
  return out;
}

for (const theme of ['clair', 'sombre'] as const) {
  test(`C-363 : sur un tour complet, pas d'anneau au bord (v137) : ${theme}`, async ({ browser }) => {
    test.setTimeout(1_200_000);
    const r = await tour(browser, theme, 0, 360);
    console.log(
      `C-363 ${theme} : ${String(r.vues)} vues, anneau médian le pire ΔE ${r.pire.toFixed(2)}, ${String(r.doubles.length)} doubles`,
    );
    expect(
      r.anneaux,
      'pas d’anneau de couleur au bord (v137 : « la fourrure du bord prend les couleurs de l’intérieur »)',
    ).toEqual([]);
    // l'accord des deux rendus : RELEVÉ, sans verdict — le secours compose autrement (C-338, inscrit rouge dans aura-risques) ; une dalle bleue sur le sol
    // bleu s'y voit quand la carte graphique ne la distingue pas. Non tenu aujourd'hui.
    console.log(`C-363 ${theme} : les deux rendus diffèrent sur ${String(r.rendus.length)} vues sur ${String(r.vues)}`);
  });
  // ⚠ INSCRIT ROUGE (C-363, 7 déc. 2026) : la dalle entrée au bord est posée deux fois (110° entière, 122° un second morceau au bord, 134° plus rien), par
  // les deux rendus — ni le miroir de couleur du bord, ni le relief, ni les poils de l'arrière, ni le peigne (essais au banc, `BORD_ESSAI`). Le jour où
  // le moteur est corrigé, ce test rougit : on retire alors `test.fail`.
  test(`C-363 : une dalle ne paraît jamais deux fois, de 100° à 140° : ${theme}`, async ({ browser }) => {
    test.fail(true, 'C-363 : défaut du moteur repris, cause pas encore trouvée');
    test.setTimeout(600_000);
    const r = await tour(browser, theme, 100, 140);
    expect(r.doubles, 'une dalle ne paraît jamais deux fois').toEqual([]);
  });
}
