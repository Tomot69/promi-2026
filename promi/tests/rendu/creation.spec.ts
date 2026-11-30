/**
 * CRÉER, DU PREMIER TOUCHER À LA DALLE NÉE, AU DOIGT (C-336 ; l'iPhone de Tom, 29 nov. 2026 : « peut pas écrire de promi ») — les trois natures, à
 * froid, puis après l'Aura ouverte et fermée, après son aide, après un rechargement. Le + touché, la nature, LA PHRASE touchée en chacun de ses points
 * (chaque ligne, le creux entre deux lignes) : le champ garde la main ; taper, Retour, le trait, la dalle posée sur la Toile.
 * Le doigt est celui du navigateur (`touchscreen` : les événements tactiles, puis le `mousedown` de compatibilité au même point) — les autres juges de
 * la page + envoient le pointeur seul, ou la souris : le `mousedown` venu APRÈS le lever n'existait dans aucun, c'est lui qui retirait le focus.
 */
import { test, expect, type Browser, type Page } from '@playwright/test';
import { vraieApp, stockage, stockageCercles, stockageFiches, sonde, P_ } from './aides.ts';

type Nat = 'promi' | 'chiche' | 'nuee';
type Quand = 'à froid' | 'après l’Aura' | 'après l’aide de l’Aura' | 'après un rechargement';
const TITRE: Record<Nat, string> = { promi: 'appeler Lou', chiche: 'nager une heure', nuee: 'Le potager' };
const PLACE: Record<Nat, string> = {
  promi: '#createSheet .pp-phrase [data-ph="titre"]',
  chiche: '#createSheet .pp-phrase [data-ph="titre"]',
  nuee: '#createSheet .pp-phrase [data-np="nom"]',
};

async function nouvellePage(browser: Browser, fenetre: readonly [number, number] = [390, 844]): Promise<Page> {
  const ctx = await browser.newContext({
    viewport: { width: fenetre[0], height: fenetre[1] },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  });
  const pg = await ctx.newPage();
  // la sonde : le commit fautif rejoué — la garde du clavier (le `mousedown` d'après le lever) n'est jamais posée
  if (sonde('clavier-sans-garde'))
    await pg.addInitScript(() => {
      const pose = document.addEventListener.bind(document) as (t: string, f: unknown, o?: unknown) => void;
      (document as unknown as { addEventListener: unknown }).addEventListener = (
        t: string,
        f: unknown,
        o?: unknown,
      ) => {
        if (t !== 'mousedown') pose(t, f, o);
      };
    });
  // la sonde : la Toile reste en pause sous l'Aura refermée — la dalle plantée ensuite n'est jamais peinte
  if (sonde('creation-sans-toile'))
    await pg.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => {
        const s = document.createElement('style');
        s.textContent = '#toileCv{display:none!important}';
        document.documentElement.appendChild(s);
      });
    });
  return pg;
}
async function centre(pg: Page, sel: string): Promise<[number, number]> {
  await pg.waitForFunction(
    (s) => {
      const e = document.querySelector(s);
      return !!e && e.getBoundingClientRect().width > 0;
    },
    sel,
    { timeout: 20000 },
  );
  return (await pg.evaluate((s) => {
    const r = document.querySelector(s)!.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  }, sel)) as [number, number];
}
async function doigt(pg: Page, sel: string): Promise<void> {
  const [x, y] = await centre(pg, sel);
  await pg.touchscreen.tap(x, y);
}
/** la page + au repos : aucune copie, aucune flaque, aucun tracé en cours, la phrase immobile */
async function posee(pg: Page): Promise<void> {
  await pg.waitForFunction(
    () => {
      const w = window as unknown as { __y?: string; __n?: number };
      const e = document.querySelector('#createSheet .pp-phrase');
      if (!e) return false;
      const c = document.getElementById('createSheet')!;
      const q = e.getBoundingClientRect();
      const y = `${c.className}|${String(Math.round(q.top))}|${String(Math.round(q.height))}`;
      const bouge = !!document.querySelector('[data-flaques-mode], [data-tiroir], #createSheet canvas.passage-flaques');
      w.__n = !bouge && y === w.__y ? (w.__n ?? 0) + 1 : 0;
      w.__y = y;
      return w.__n > 8;
    },
    undefined,
    { timeout: 30000, polling: 60 },
  );
}
const enSaisie = (pg: Page): Promise<string> =>
  pg.evaluate(() => (document.activeElement as HTMLElement | null)?.id ?? '');

async function ouvrirPagePlusAuDoigt(pg: Page, nat: Nat): Promise<void> {
  await doigt(pg, '#createBtn');
  await pg.waitForTimeout(1300);
  await doigt(pg, `#accChoix .acc-pil[data-k="${nat}"]`);
  await pg.waitForFunction(`${P_}.pagePlus().ouverte()`, undefined, { timeout: 20000 });
  await pg.waitForTimeout(700);
  await posee(pg);
}

async function avant(pg: Page, quand: Quand): Promise<void> {
  if (quand === 'après un rechargement') {
    // une parole plantée d'abord : le rechargement relit un stockage écrit par l'app
    await pg.evaluate(`${P_}.magasin.planter({ titre: 'déjà là', who: 'moi', chiche: false, sens: 'soi', avec: '', note: '',
      monde: ${P_}.facade.mondeCourant(), due: null, dueISO: null, cercle: null, fichiers: [], dessin: null, photo: null, photoCadre: null }, Date.now())`);
    await pg.reload();
    await pg.waitForFunction(`!!${P_}?.magasin`, undefined, { timeout: 20000 });
    // (aucun import : l'état est celui que le stockage a gardé)
    await pg.evaluate(`${P_}.demarrer()`);
    await pg.waitForTimeout(2500);
    return;
  }
  if (quand === 'à froid') return;
  await doigt(pg, '#souffleBtn');
  await pg.waitForFunction(`${P_}.aura().ouvert()`, undefined, { timeout: 60000 });
  await pg.waitForTimeout(1500);
  if (quand === 'après l’aide de l’Aura') {
    await doigt(pg, '#auraInfoBtn');
    await pg.waitForTimeout(1500);
    await doigt(pg, '#auraHelp .closeb');
    await pg.waitForTimeout(1500);
  }
  await doigt(pg, '#auraScreen .closeb');
  await pg.waitForFunction(`!${P_}.aura().ouvert()`, undefined, { timeout: 20000 });
  await pg.waitForTimeout(800);
}

// A3 (chef de chantier, 30 nov. 2026 : « joue aussi la création au doigt à 0,79 et à la largeur 330 ») : à froid, les deux fenêtres de la porte
const CAS: ReadonlyArray<{ quand: Quand; fenetre: readonly [number, number] }> = [
  ...(['à froid', 'après l’Aura', 'après l’aide de l’Aura', 'après un rechargement'] as const).map((quand) => ({
    quand,
    fenetre: [390, 844] as const,
  })),
  { quand: 'à froid', fenetre: [330, 714] },
  { quand: 'à froid', fenetre: [390, 692] },
];
// les titres (les sondes les nomment) :
//   « créer au doigt, promi, à froid : la saisie reste ouverte … » (clavier-sans-garde)
//   « créer au doigt, promi, après l’Aura : la saisie reste ouverte … » (creation-sans-toile)
for (const { quand, fenetre } of CAS)
  for (const nat of ['promi', 'chiche', 'nuee'] as const)
    test(`créer au doigt, ${nat}, ${quand}${fenetre[0] === 390 && fenetre[1] === 844 ? '' : `, ${String(fenetre[0])} × ${String(fenetre[1])}`} : la saisie reste ouverte où qu’on touche la phrase, taper, Retour, tracer, la dalle posée (C-336)`, async ({
      browser,
    }) => {
      test.setTimeout(180000);
      const pg = await nouvellePage(browser, fenetre);
      const erreurs: string[] = [];
      pg.on('pageerror', (e) => erreurs.push(String(e)));
      await vraieApp(pg, stockage());
      await avant(pg, quand);
      const compte = (): Promise<{ n: number; c: number; g: number }> =>
        pg.evaluate(`(() => { const e = ${P_}.magasin.etat(); return { n: e.paroles.length, c: Object.keys(e.cercles).length,
          g: window.Toile_lecture().graines.filter((x) => x.pid != null || x.kind === 'nuee').length }; })()`);
      const n0 = await compte();
      await ouvrirPagePlusAuDoigt(pg, nat);

      // LA SAISIE, en chaque point de la place : le champ a toujours la main une seconde après le lever
      const points = (await pg.evaluate((s) => {
        const e = document.querySelector(s)!;
        const L = [...e.getClientRects()].filter((r) => r.width > 8);
        const P = L.flatMap((r) => [
          [r.left + 20, r.top + r.height / 2],
          [r.left + r.width / 2, r.top + r.height / 2],
          [r.right - 12, r.bottom - 6],
        ]);
        for (let i = 1; i < L.length; i++)
          P.push([Math.max(L[i]!.left, L[i - 1]!.left) + 40, (L[i - 1]!.bottom + L[i]!.top) / 2]);
        return P;
      }, PLACE[nat])) as [number, number][];
      const perdus: string[] = [];
      for (const [x, y] of points) {
        await pg.touchscreen.tap(x, y);
        await pg.waitForTimeout(1000);
        if ((await enSaisie(pg)) !== 'phIn') perdus.push(`(${x.toFixed(0)}, ${y.toFixed(0)})`);
        await pg.evaluate(() => {
          (document.activeElement as HTMLElement | null)?.blur();
        });
        await pg.waitForTimeout(700);
        await posee(pg);
      }
      expect(perdus, 'la saisie se referme toute seule (le clavier de l’iPhone part)').toEqual([]);

      // TAPER, RETOUR : la phrase porte le mot, le trait naît
      await doigt(pg, PLACE[nat]);
      await pg.waitForTimeout(1000);
      await pg.keyboard.type(TITRE[nat], { delay: 40 });
      await pg.waitForFunction(
        ([s, t]) => (document.querySelector(s!)?.textContent ?? '').replace(/\s+/g, ' ').includes(t!),
        [PLACE[nat], TITRE[nat]],
        { timeout: 10000 },
      );
      await pg.keyboard.press('Enter');
      await pg.waitForFunction(`${P_}.pagePlus().etat().invite.visible`, undefined, { timeout: 30000 });
      await pg.waitForFunction(() => !document.querySelector('#createSheet canvas.passage-flaques'), undefined, {
        timeout: 20000,
      });

      // TRACER : le doigt part du départ, arrive au milieu (un Cercle : au bout)
      await pg.evaluate(
        async (bout) => {
          const cs = document.getElementById('createSheet')!;
          const C = cs.getBoundingClientRect();
          const k = C.width / cs.offsetWidth;
          const h = parseFloat(getComputedStyle(cs).getPropertyValue('--pp-h')) || 0;
          const [dx, dy] = document.getElementById('csTrameCv')!.getAttribute('data-depart')!.split(',').map(Number);
          const x0 = C.left + dx! * k;
          const y0 = C.top + (dy! + h) * k;
          const cible = document.elementFromPoint(x0, y0)!;
          const o = (x: number): PointerEventInit => ({
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y0,
            pointerId: 5,
            pointerType: 'touch',
            isPrimary: true,
          });
          cible.dispatchEvent(new PointerEvent('pointerdown', o(x0)));
          for (let x = x0; x <= C.left + bout * k; x += 8 * k) {
            cible.dispatchEvent(new PointerEvent('pointermove', o(x)));
            await new Promise((s) => requestAnimationFrame(() => s(0)));
          }
          cible.dispatchEvent(new PointerEvent('pointerup', o(C.left + bout * k)));
        },
        nat === 'nuee' ? 340 : 200,
      );
      await pg.waitForFunction(
        `document.getElementById('createSheet').hidden && !document.getElementById('ppNait')`,
        undefined,
        { timeout: 15000 },
      );
      const n1 = await compte();
      expect(nat === 'nuee' ? n1.c : n1.n, 'écrite').toBe((nat === 'nuee' ? n0.c : n0.n) + 1);
      expect(n1.g, 'la Toile a reçu la dalle').toBe(n0.g + 1);
      // LA DALLE NÉE : peinte sur la Toile visible, à la couleur de la graine
      await pg.waitForTimeout(2500);
      const vue = (await pg.evaluate(() => {
        const c = document.getElementById('toileCv') as HTMLCanvasElement;
        const r = c.getBoundingClientRect();
        return { w: r.width, vis: getComputedStyle(c).visibility, peint: c.width > 0 };
      })) as { w: number; vis: string; peint: boolean };
      expect(vue.w, 'la Toile est à l’écran, jamais laissée en pause').toBeGreaterThan(100);
      expect(vue.vis).toBe('visible');
      // LE JOURNAL (lu sur l'iPhone) : chaque étape, dans l'ordre, sans un mot de la personne
      const etapes = (
        await pg.evaluate(() => JSON.parse(localStorage.getItem('promi_etapes') ?? '[]') as string[])
      ).map((s) => s.slice(13));
      for (const e of [
        `page + ouverte (${nat})`,
        'saisie ouverte',
        'première lettre',
        'Retour',
        'doigt posé sur la page, trait né',
        `plantée (${nat})`,
      ])
        expect(etapes, `l’étape « ${e} »`).toContain(e);
      expect(etapes.join('|')).not.toContain(TITRE[nat]);
      expect(erreurs).toEqual([]);
      await pg.context().close();
    });

// ── C-336, RED TEAM (chef de chantier, 29 nov. 2026 : « cherche le même enchaînement sur tous les autres champs ») — chaque champ de l'app, touché au
//    doigt : il a la main une seconde après le lever, et ce qu'on tape y entre. (L'ajout d'une personne, quatre endroits : membres.spec ;
//    le nom d'un Cercle : la page +, plus haut. Sur sa fiche il n'est pas encore modifiable dans la vraie app : C-339.) ──
const FICHE = (choix: string): string =>
  `(() => { const P = ${P_}; const q = P.magasin.etat().paroles.find((x) => !x.draft && (${choix})); P.fiche().ouvrir(q.id); })()`;
const CERCLE = `${P_}.fiche().ouvrirCercle('n1')`;
const PEAUF_FICHE = ['#dpDetails'];
const CHAMPS: ReadonlyArray<{ nom: string; ouvrir: string; touches: readonly string[]; champ: string; date?: true }> = [
  { nom: 'recherche de l’Index', ouvrir: `${P_}.index().ouvrir()`, touches: [], champ: '#ixSearch' },
  { nom: 'recherche du Fil', ouvrir: `${P_}.fil().ouvrir()`, touches: [], champ: '#fdSearch' },
  { nom: 'Un mot…, Promi', ouvrir: FICHE('!x.nuee && !x.chiche'), touches: [], champ: '#cm5Ligne' },
  { nom: 'Un mot…, Chiche', ouvrir: FICHE('x.chiche'), touches: [], champ: '#cm5Ligne' },
  { nom: 'Un mot…, Cercle', ouvrir: CERCLE, touches: [], champ: '#cm5Ligne' },
  { nom: 'titre, Promi', ouvrir: FICHE('!x.nuee && !x.chiche'), touches: [], champ: '#detailPoster .fi-titre' },
  { nom: 'titre, Chiche', ouvrir: FICHE('x.chiche'), touches: [], champ: '#detailPoster .fi-titre' },
  {
    nom: 'NOTE, fiche Promi',
    ouvrir: FICHE('!x.nuee && !x.chiche'),
    touches: PEAUF_FICHE,
    champ: '#dpdCorps textarea.s2-txt',
  },
  { nom: 'NOTE, fiche Chiche', ouvrir: FICHE('x.chiche'), touches: PEAUF_FICHE, champ: '#dpdCorps textarea.s2-txt' },
  { nom: 'DESCRIPTION, Cercle', ouvrir: CERCLE, touches: PEAUF_FICHE, champ: '#nqNote' },
  { nom: 'NOTE, page +', ouvrir: 'page+', touches: ['#csBotBar'], champ: '#csPeauf textarea.s2-txt' },
  {
    nom: 'date, page +',
    ouvrir: 'page+',
    touches: ['#csBotBar', '#csPeauf .s2-reg:has(.s2-lab)'],
    champ: '#csPeauf .due-datein',
    date: true,
  },
];
for (const c of CHAMPS)
  test(`champ au doigt, ${c.nom} : la main reste, on y écrit (C-336)`, async ({ browser }) => {
    test.setTimeout(120000);
    const pg = await nouvellePage(browser);
    await vraieApp(pg, c.ouvrir === CERCLE ? stockageCercles() : stockageFiches(true));
    if (c.ouvrir === 'page+') await ouvrirPagePlusAuDoigt(pg, 'promi');
    else {
      await pg.evaluate(c.ouvrir);
      await pg.waitForTimeout(2500);
    }
    for (const t of c.touches) {
      await doigt(pg, t);
      await pg.waitForTimeout(1500);
    }
    // ce qui a la main est le champ, ou vit dedans (la ligne « Un mot… » porte le sien ; un titre déplié se touche une seconde fois, C-244)
    const main = (): Promise<boolean> =>
      pg.evaluate((s) => {
        const a = document.activeElement;
        const e = document.querySelector(s);
        return !!a && !!e && a !== document.body && (a === e || e.contains(a));
      }, c.champ);
    for (let essai = 0; essai < 5; essai++) {
      await pg.evaluate((s) => document.querySelector(s)!.scrollIntoView({ block: 'nearest' }), c.champ);
      await doigt(pg, c.champ);
      await pg.waitForTimeout(1000);
      if (c.champ.endsWith('.fi-titre') && !(await main())) {
        await doigt(pg, c.champ);
        await pg.waitForTimeout(1000);
      }
      expect(await main(), `essai ${String(essai + 1)} : le champ a la main une seconde après le lever`).toBe(true);
      if (!c.date) {
        await pg.keyboard.type('ab');
        expect(
          await pg.evaluate(() => {
            const a = document.activeElement as HTMLInputElement;
            return (a.isContentEditable ? a.textContent : a.value) ?? '';
          }),
          'ce qu’on tape y entre',
        ).toContain('ab');
      }
      await pg.evaluate(() => {
        (document.activeElement as HTMLElement | null)?.blur();
      });
      await pg.waitForTimeout(700);
    }
    await pg.context().close();
  });
