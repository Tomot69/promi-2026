/**
 * LE MODE SE PROPAGE (Tom, 16 déc. 2026 : « il était en sombre, il est passé en clair : Partager est resté sombre ») — une seule source du mode
 * (`src/etat/mode.ts`), lue par tous les écrans, à chaud.
 *  · À CHAUD, TOUS LES ÉCRANS : chaque écran ouvert dans un mode, le mode changé, montre le fond qu'il montre ouvert directement dans le mode neuf
 *    (la couleur dominante de l'écran ; pour Partager, l'aperçu et l'image exportée, sur ses trois sujets). Deux sens. La fiche d'une parole et celle
 *    d'un Cercle : leur corps est le même dans les deux modes (C-132, décision de Tom) — jugées comme les autres (le fond du mode neuf), sans exiger
 *    qu'il change. Le cadrage de la Pelote dans Partager (`zp`, `vue`) est gardé.
 *  · AU VRAI DOIGT : l'accueil, le Studio (le disque du mode), Partager et ses trois sujets, aller et retour.
 * La sonde : le mode changé, la classe d'avant est reposée sur l'appareil — un écran qui garde l'ancien fond rougit.
 */
import { test, expect, type Browser, type Page } from '@playwright/test';
import { PNG } from 'pngjs';
import { P_, sonde, stockage, vraieApp } from './aides.ts';

type Mode = 'clair' | 'sombre';
const autre = (m: Mode): Mode => (m === 'clair' ? 'sombre' : 'clair');
/** deux fonds lus (« r,g,b », ou « aperçu r,g,b · image r,g,b ») égaux à 16 niveaux près sur chaque canal (une ouverture ne rend pas
 *  la matière au niveau près) */
function memeFond(a: string, b: string): boolean {
  const n = (s: string): number[] => (s.match(/\d+/g) ?? []).map(Number);
  const A = n(a);
  const B = n(b);
  return A.length === B.length && A.every((v, i) => Math.abs(v - B[i]!) <= 16);
}
/** les deux couleurs dominantes d'une capture (réduite au pas de 4 pixels), « a / b ». L'accueil en sombre porte deux fonds presque à parts
 *  égales — le fond de la Toile (5,3,2) et ses cellules vides (23,20,18) — et le premier des deux changeait d'une ouverture à l'autre
 *  (CI de 19474fe, 18 déc. : « passé à chaud 5,3,2, ouvert en sombre 23,20,18 ») : deux fonds sont les mêmes si la première couleur de
 *  l'un est l'une des deux de l'autre (`memeFondCroise`). Un écran resté dans l'ancien mode n'a aucune des deux. */
function dominante(png: Buffer): string {
  const im = PNG.sync.read(png);
  const n = new Map<string, number>();
  for (let y = 0; y < im.height; y += 4)
    for (let x = 0; x < im.width; x += 4) {
      const i = (y * im.width + x) * 4;
      const k = `${String(im.data[i])},${String(im.data[i + 1])},${String(im.data[i + 2])}`;
      n.set(k, (n.get(k) ?? 0) + 1);
    }
  const t = [...n.entries()].sort((a, b) => b[1] - a[1]);
  return `${t[0]![0]} / ${(t[1] ?? t[0]!)[0]}`;
}
function memeFondCroise(a: string, b: string): boolean {
  const [a1, a2] = a.split(' / ');
  const [b1, b2] = b.split(' / ');
  return memeFond(a1!, b1!) || memeFond(a1!, b2!) || memeFond(b1!, a2!);
}
const ECRANS = [
  'accueil',
  'index',
  'fil',
  'aura',
  'studio',
  'personne',
  'fiche',
  'cercle',
  'toile',
  'folio',
  'pelote',
] as const;
type Ecran = (typeof ECRANS)[number];

async function ouvrirApp(browser: Browser, m: Mode): Promise<{ pg: Page; fermer: () => Promise<void> }> {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true });
  const pg = await ctx.newPage();
  await vraieApp(pg, { ...stockage(), promi_theme: m === 'clair' ? 'light' : 'dark', promi_guide: '1' });
  return { pg, fermer: () => ctx.close() };
}
/** ouvre l'écran (Partager : son sujet) et rend son fond */
async function ouvrirEcran(pg: Page, e: Ecran): Promise<void> {
  if (e === 'accueil') return;
  const arg = (await pg.evaluate(`(() => { const E = ${P_}.magasin.etat(), e = ${JSON.stringify(e)};
    if (e === 'fiche') return E.paroles.find((p) => !p.draft)?.id ?? null;
    if (e === 'cercle') return Object.keys(E.cercles)[0] ?? null;
    if (e === 'personne') return E.paroles.find((p) => p.who && p.who !== 'moi')?.who ?? 'Rachel';
    return null; })()`)) as string | number | null;
  const nav = ['toile', 'folio', 'pelote'].includes(e) ? 'partager' : e;
  if (e === 'cercle' && arg == null) return;
  await pg.evaluate(`${P_}.nav.ouvrir(${JSON.stringify(nav)}, ${JSON.stringify(arg ?? undefined)})`);
  // (l'Aura prépare sa Pelote en s'ouvrant : sous charge, 2 s ne suffisent pas toujours — on attend qu'elle soit posée)
  await pg.waitForTimeout(e === 'aura' ? 4000 : 2200);
  if (e === 'folio' || e === 'pelote') {
    await pg.evaluate(
      (k) => {
        const t = (s: string, i = 0): void => {
          const b = document.querySelectorAll<HTMLElement>(s)[i]!;
          const r = b.getBoundingClientRect();
          for (const q of ['pointerdown', 'pointerup'])
            b.dispatchEvent(
              new PointerEvent(q, { bubbles: true, pointerId: 3, clientX: r.left + 9, clientY: r.top + 9 }),
            );
        };
        t('#shcPeaufiner');
        t('#shcPile .sujets .sh-p', k);
        t('#shcPeaufiner');
      },
      e === 'folio' ? 1 : 2,
    );
    await pg.waitForTimeout(2500);
  }
}
async function fond(pg: Page, e: Ecran): Promise<string> {
  if (e === 'toile' || e === 'folio' || e === 'pelote')
    return (await pg.evaluate(`(() => { const sh = document.getElementById('shareScreen');
      const cv = [...sh.querySelectorAll('canvas')].filter((c) => c.getBoundingClientRect().width > 100 && !c.classList.contains('sh-avant'))[0];
      // Mon Folio et Ma Pelote : le pixel du coin (leur fond) ; Ma Toile : la couleur dominante (l'aperçu et l'image ne sont pas cadrés pareil)
      const lit = (c) => { if (${JSON.stringify(e)} !== 'toile') { const a = c.getContext('2d').getImageData(3, 3, 1, 1).data; return a[0] + ',' + a[1] + ',' + a[2]; }
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, n = new Map(), p = Math.max(4, Math.round(c.width / 60)) * 4;
        for (let i = 0; i < d.length; i += p) { const k = d[i] + ',' + d[i + 1] + ',' + d[i + 2]; n.set(k, (n.get(k) || 0) + 1); }
        return [...n.entries()].sort((a, b) => b[1] - a[1])[0][0]; };
      return 'aperçu ' + lit(cv) + ' · image ' + lit(${P_}.partager().image()); })()`)) as string;
  return dominante(await pg.screenshot());
}

for (const depart of ['sombre', 'clair'] as const)
  test(`le mode change à chaud, chaque écran prend le fond du mode neuf, Partager se redessine, la Pelote garde son cadrage (${depart} → ${autre(depart)})`, async ({
    browser,
  }) => {
    test.setTimeout(420_000);
    const fautes: string[] = [];
    for (const e of ECRANS) {
      const A = await ouvrirApp(browser, depart);
      let chaud = '';
      let avant = '';
      const cadrage = ['', ''];
      try {
        await ouvrirEcran(A.pg, e);
        avant = await fond(A.pg, e);
        if (e === 'pelote')
          cadrage[0] = JSON.stringify(
            await A.pg.evaluate(`(() => { const s = ${P_}.partager().etat(); return [s.zp, s.vue]; })()`),
          );
        if (sonde('mode-garde'))
          await A.pg
            .evaluate(`(() => { const dv = document.getElementById('device'), avant = dv.classList.contains('light');
            ${P_}.magasin.abonner(() => queueMicrotask(() => dv.classList.toggle('light', avant))); })()`);
        await A.pg.evaluate(`${P_}.magasin.choisirTheme(${JSON.stringify(autre(depart))})`);
        await A.pg.waitForTimeout(2500);
        chaud = await fond(A.pg, e);
        if (e === 'pelote')
          cadrage[1] = JSON.stringify(
            await A.pg.evaluate(`(() => { const s = ${P_}.partager().etat(); return [s.zp, s.vue]; })()`),
          );
      } finally {
        await A.fermer();
      }
      const B = await ouvrirApp(browser, autre(depart));
      let neuf = '';
      try {
        await ouvrirEcran(B.pg, e);
        neuf = await fond(B.pg, e);
      } finally {
        await B.fermer();
      }
      if (!(chaud.includes(' / ') ? memeFondCroise(chaud, neuf) : memeFond(chaud, neuf)))
        fautes.push(
          `${e} : ouvert en ${depart} « ${avant} », passé à chaud « ${chaud} », ouvert en ${autre(depart)} « ${neuf} »`,
        );
      if (e === 'pelote' && cadrage[0] !== cadrage[1]) fautes.push(`pelote : le cadrage ${cadrage[0]} → ${cadrage[1]}`);
      if (fautes.length && sonde('mode-garde')) break;
    }
    expect(fautes).toEqual([]);
  });

test('le mode au vrai doigt : le disque du Studio, puis Partager et ses trois sujets, aller et retour', async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const A = await ouvrirApp(browser, 'sombre');
  const pg = A.pg;
  const gestes: string[] = [];
  const tap = async (sel: string, i = 0, quoi = sel): Promise<void> => {
    const r = (await pg.evaluate(
      ([s, k]) => {
        const b = document.querySelectorAll(s as string)[k as number]!.getBoundingClientRect();
        return [b.left + b.width / 2, b.top + b.height / 2];
      },
      [sel, i] as const,
    )) as [number, number];
    await pg.touchscreen.tap(...r);
    gestes.push(quoi);
    await pg.waitForTimeout(900);
  };
  try {
    const sujets: Ecran[] = ['toile', 'folio', 'pelote'];
    for (const m of ['clair', 'sombre'] as const) {
      await tap('#studioBtn', 0, 'STUDIO (la barre)');
      await pg.waitForTimeout(1500);
      await tap(`#stpVue .stp-d.stp-${m}`, 0, `le disque ${m}`);
      await tap('#studioScreen .closeb', 0, 'le X du Studio');
      await pg.waitForTimeout(800);
      expect(await pg.evaluate(`${P_}.magasin.etat().reglages.theme`)).toBe(m);
      await tap('#shareBtn', 0, 'Partager (l’accueil)');
      await pg.waitForTimeout(2200);
      for (const [k, s] of sujets.entries()) {
        await tap('#shcPeaufiner', 0, 'Peaufiner');
        await tap('#shcPile .sujets .sh-p', k, `le sujet ${s}`);
        await tap('#shcPeaufiner', 0, 'Peaufiner');
        await pg.waitForTimeout(2200);
        // C-411 (CI de 45188d3 : « clair, toile : aperçu 0,0,0 · image 0,0,0 », rouge puis vert) — un canevas pas encore peint se lit 0,0,0 (transparent) ;
        // aucun fond de l'app n'est 0,0,0 (le sombre est 5,3,2) : on relit tant qu'un des deux n'est pas peint, 6 s au plus, puis on juge
        let f = await fond(pg, s);
        for (let i = 0; i < 12 && / 0,0,0( |$)/.test(f); i++) {
          await pg.waitForTimeout(500);
          f = await fond(pg, s);
        }
        const vu = f.split(' · ').map((x) => x.split(' ')[1]!);
        // Mon Folio et Ma Pelote : le fond de l'app, exact (#EAD9B9 en clair, #050302 en sombre), dans l'aperçu et dans l'image ; Ma Toile : sa
        // couleur dominante claire en clair, sombre en sombre, dans l'aperçu et dans l'image
        if (s !== 'toile')
          expect(vu, `${m}, ${s}`).toEqual(m === 'clair' ? ['234,217,185', '234,217,185'] : ['5,3,2', '5,3,2']);
        else {
          const lum = (x: string): number =>
            x
              .split(',')
              .map(Number)
              .reduce((t, v) => t + v, 0) / 3;
          expect(
            vu.map((x) => lum(x) > 128),
            `${m}, ${s} : ${f}`,
          ).toEqual(m === 'clair' ? [true, true] : [false, false]);
        }
      }
      await tap('#shareScreen .closeb', 0, 'le X de Partager');
    }
    test.info().annotations.push({ type: 'gestes', description: gestes.join(' · ') });
  } finally {
    await A.fermer();
  }
});
