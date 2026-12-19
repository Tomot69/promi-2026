/**
 * TOUTES TAILLES (lot T0, C-352 ; Tom, 20 nov. 2026 : « l'app S'ADAPTE à chaque écran ») — LA MATRICE : huit tailles × deux thèmes × chaque écran
 * porté (ECRANS_PORTES), ouvert par le vrai chemin. Pour chacun :
 *  · rien de coupé : aucun texte visible hors de l'écran, sauf dans ce qui défile (une rangée qui glisse, une colonne qui défile) ;
 *  · aucune bande vide : un écran qui couvre l'appareil (`.couvre`) le couvre tout entier, un canevas de fond (un champ, la Toile) va d'un bord à l'autre ;
 *  · la zone sûre : rien de touchable plus haut que l'ancrage du haut, ni plus bas que celui du bas, de la référence (390 × 844) ;
 *  · aucun chevauchement : deux textes visibles ne se recouvrent pas (confirmé au doigt, `elementFromPoint`).
 * Les écrans PAS ENCORE REPRIS portent leurs écarts, NOMMÉS ET DATÉS (ECARTS ci-dessous) : jamais masqués — la liste est comparée telle quelle, un
 * écart neuf fait rougir, un écart disparu aussi (on le retire de la liste quand l'écran est repris).
 */
import { expect, test, type Page } from '@playwright/test';
import { ECRANS_PORTES, pagePlusDeterministe, sonde, stockageFiches, vraieApp } from './aides.ts';

// ⚑ VERSION 1 (chef de chantier, 18 déc. 2026, C-398) : le plancher est 375 pt — la cible est iOS 17 (C-415) ; 320 et 360 sortent du périmètre.
// ⚑ 19 déc. 2026 (chef de chantier) : LES ZONES SÛRES RÉELLES DE CHAQUE iPHONE SUPPORTÉ — la matrice jugeait sans elles (le navigateur rend
// `env(safe-area-inset-*)` à 0). Chaque appareil porte sa zone du haut (barre d'état, encoche, îlot) et du bas (trait d'accueil) : l'app les reçoit
// comme sur le téléphone (`--ancre-haut`, `--ancre-bas`, les deux seules lectures de `env()` de l'app, jetons.css), un texte n'est visible
// qu'entre elles, et les ancrages de la référence se décalent d'autant. Valeurs : celles d'Apple, en portrait.
const APPAREILS = [
  { id: 'se', nom: 'SE 2e et 3e gén.', w: 375, h: 667, haut: 20, bas: 0 },
  { id: 'mini', nom: '12 mini, 13 mini', w: 375, h: 812, haut: 50, bas: 34 },
  { id: 'xs', nom: 'XS, 11 Pro', w: 375, h: 812, haut: 44, bas: 34 },
  { id: '16e', nom: '12, 13, 14, 16e', w: 390, h: 844, haut: 47, bas: 34 },
  { id: '16', nom: '14 Pro, 15, 16', w: 393, h: 852, haut: 59, bas: 34 },
  { id: '16pro', nom: '16 Pro, 17', w: 402, h: 874, haut: 62, bas: 34 },
  { id: 'xr', nom: 'XR, 11', w: 414, h: 896, haut: 48, bas: 34 },
  { id: 'xsmax', nom: 'XS Max, 11 Pro Max', w: 414, h: 896, haut: 44, bas: 34 },
  { id: 'plus', nom: '12 et 13 Pro Max, 14 Plus', w: 428, h: 926, haut: 47, bas: 34 },
  { id: 'promax', nom: '14 et 15 Pro Max, 15 et 16 Plus', w: 430, h: 932, haut: 59, bas: 34 },
  { id: '16promax', nom: '16 et 17 Pro Max', w: 440, h: 956, haut: 62, bas: 34 },
] as const;
type Appareil = (typeof APPAREILS)[number];

/**
 * LES ÉCARTS DATÉS des écrans pas encore repris (C-352 : la reprise par écran suit T0 — la fiche, la page +, l'Aura, l'accueil). Clé :
 * « écran · défaut » ; valeur : la date, le lot qui le reprendra, les tailles où il paraît (`*` : toutes celles hors de la référence).
 */
const ECARTS: Record<string, { date: string; lot: string; tailles: string }> = {
  'Partager · coupé : #shInviteBtn': {
    date: '2026-12-19',
    lot: 'le lot « toutes tailles » (C-352, C-398) — relevé avec les zones sûres réelles le 19 déc. 2026 : un texte de la barre du bas dans la zone du trait d’accueil, posé là par le prototype',
    tailles: '16,16e,16pro,16promax,mini,plus,promax,xr,xs,xsmax',
  },
  'Partager · coupé : #shShareBtn': {
    date: '2026-12-19',
    lot: 'le lot « toutes tailles » (C-352, C-398) — relevé avec les zones sûres réelles le 19 déc. 2026 : un texte de la barre du bas dans la zone du trait d’accueil, posé là par le prototype',
    tailles: '16,16e,16pro,16promax,mini,plus,promax,xr,xs,xsmax',
  },
  'fiche d’un Cercle · chevauchement : #nfAdd / b': {
    date: '2026-12-03',
    lot: 'la reprise de la fiche (C-352)',
    tailles: 'mini,se,xs',
  },
  'fiche d’un Cercle · chevauchement : #nfAdd / em': {
    date: '2026-12-03',
    lot: 'la reprise de la fiche (C-352)',
    tailles: 'se',
  },
  'fiche d’un Cercle · chevauchement : b / #dpdTog': {
    date: '2026-12-03',
    lot: 'la reprise de la fiche (C-352)',
    tailles: 'se',
  },
  'fiche d’un Cercle · chevauchement : em / #dpdTog': {
    date: '2026-12-03',
    lot: 'la reprise de la fiche (C-352)',
    tailles: 'se',
  },
  'fiche d’un Cercle · chevauchement : em / i': {
    date: '2026-12-03',
    lot: 'la reprise de la fiche (C-352)',
    tailles: 'se',
  },
  'fiche d’un Cercle · coupé : #dpdTog': {
    date: '2026-12-19',
    lot: 'le lot « toutes tailles » (C-352, C-398) — relevé avec les zones sûres réelles le 19 déc. 2026 : un texte de la barre du bas dans la zone du trait d’accueil, posé là par le prototype',
    tailles: '16,16e,16pro,16promax,mini,plus,promax,xr,xs,xsmax',
  },
  'fiche d’un Cercle · coupé : i': {
    date: '2026-12-19',
    lot: 'le lot « toutes tailles » (C-352, C-398) — relevé avec les zones sûres réelles le 19 déc. 2026 : un texte de la barre du bas dans la zone du trait d’accueil, posé là par le prototype',
    tailles: '16,16e,16pro,16promax,mini,plus,promax,xr,xs,xsmax',
  },
  'fiche · chevauchement : #dptQuand / i': { date: '2026-12-03', lot: 'la reprise de la fiche (C-352)', tailles: 'se' },
  'fiche · chevauchement : #dptQuand / span.dpd-mot': {
    date: '2026-12-03',
    lot: 'la reprise de la fiche (C-352)',
    tailles: 'se',
  },
  'fiche · coupé : i': {
    date: '2026-12-19',
    lot: 'le lot « toutes tailles » (C-352, C-398) — relevé avec les zones sûres réelles le 19 déc. 2026 : un texte de la barre du bas dans la zone du trait d’accueil, posé là par le prototype',
    tailles: '16,16e,16pro,16promax,mini,plus,promax,xr,xs,xsmax',
  },
  'fiche · coupé : span.dpd-mot': {
    date: '2026-12-19',
    lot: 'le lot « toutes tailles » (C-352, C-398) — relevé avec les zones sûres réelles le 19 déc. 2026 : un texte de la barre du bas dans la zone du trait d’accueil, posé là par le prototype',
    tailles: '16,16e,16pro,16promax,mini,plus,promax,xr,xs,xsmax',
  },
  'page +, chiche · coupé : span.cbb-chev': {
    date: '2026-12-19',
    lot: 'le lot « toutes tailles » (C-352, C-398) — relevé avec les zones sûres réelles le 19 déc. 2026 : un texte de la barre du bas dans la zone du trait d’accueil, posé là par le prototype',
    tailles: '16,16e,16pro,16promax,mini,plus,promax,xr,xs,xsmax',
  },
  'page +, chiche · coupé : span.cbb-lab': {
    date: '2026-12-19',
    lot: 'le lot « toutes tailles » (C-352, C-398) — relevé avec les zones sûres réelles le 19 déc. 2026 : un texte de la barre du bas dans la zone du trait d’accueil, posé là par le prototype',
    tailles: '16,16e,16pro,16promax,mini,plus,promax,xr,xs,xsmax',
  },
  'page +, nuee · coupé : span.cbb-chev': {
    date: '2026-12-19',
    lot: 'le lot « toutes tailles » (C-352, C-398) — relevé avec les zones sûres réelles le 19 déc. 2026 : un texte de la barre du bas dans la zone du trait d’accueil, posé là par le prototype',
    tailles: '16,16e,16pro,16promax,mini,plus,promax,xr,xs,xsmax',
  },
  'page +, nuee · coupé : span.cbb-lab': {
    date: '2026-12-19',
    lot: 'le lot « toutes tailles » (C-352, C-398) — relevé avec les zones sûres réelles le 19 déc. 2026 : un texte de la barre du bas dans la zone du trait d’accueil, posé là par le prototype',
    tailles: '16,16e,16pro,16promax,mini,plus,promax,xr,xs,xsmax',
  },
  'page +, promi · coupé : span.cbb-chev': {
    date: '2026-12-19',
    lot: 'le lot « toutes tailles » (C-352, C-398) — relevé avec les zones sûres réelles le 19 déc. 2026 : un texte de la barre du bas dans la zone du trait d’accueil, posé là par le prototype',
    tailles: '16,16e,16pro,16promax,mini,plus,promax,xr,xs,xsmax',
  },
  'page +, promi · coupé : span.cbb-lab': {
    date: '2026-12-19',
    lot: 'le lot « toutes tailles » (C-352, C-398) — relevé avec les zones sûres réelles le 19 déc. 2026 : un texte de la barre du bas dans la zone du trait d’accueil, posé là par le prototype',
    tailles: '16,16e,16pro,16promax,mini,plus,promax,xr,xs,xsmax',
  },
};

/** les défauts d'un écran ouvert, lus dans la page — chacun nommé « défaut : élément » */
const DEFAUTS = `(([W, H, ancres, ZH, ZB]) => {
  const vis = (e) => { for (let x = e; x && x !== document.documentElement; x = x.parentElement) { const s = getComputedStyle(x);
    if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.05) return false; } return true; };
  // ce qui défile, par axe, lu sur le style calculé (data-glisse sert aux deux axes dans l'app : il ne dit pas lequel)
  const defile = (e, axe) => { for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) { const s = getComputedStyle(x);
    if (/(auto|scroll)/.test(axe === 'x' ? s.overflowX : s.overflowY)) return true; } return false; };
  const nom = (e) => (e.id ? '#' + e.id : e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\\s+/)[0] : ''));
  const d = new Set();
  const textes = [];
  for (const e of document.querySelectorAll('#device *')) {
    if (!Array.from(e.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    if (!vis(e)) continue;
    const r = e.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const horsX = r.left < -0.5 || r.right > W + 0.5, horsY = r.top < ZH - 0.5 || r.bottom > H - ZB + 0.5, hors = horsX || horsY;
    if ((horsX && !defile(e, 'x')) || (horsY && !defile(e, 'y'))) d.add('coupé : ' + nom(e));
    if (!hors) textes.push([e, r]);
  }
  for (const e of document.querySelectorAll('#device .couvre')) {
    if (!vis(e)) continue;
    const r = e.getBoundingClientRect();
    if (r.left > 0.5 || r.top > 0.5 || r.right < W - 0.5 || r.bottom < H - 0.5) d.add('bande vide : ' + nom(e));
  }
  for (const c of document.querySelectorAll('#device canvas')) {
    if (!vis(c)) continue;
    const r = c.getBoundingClientRect();
    // un canevas de fond : il part du bord gauche et fait au moins les trois quarts de la référence
    if (r.left > 0.5 || r.width < 290) continue;
    if (r.right < W - 0.5) d.add('bande vide : ' + nom(c));
  }
  for (const e of document.querySelectorAll('#device button, #device [role="button"], #device input, #device textarea, #device a')) {
    if (!vis(e) || defile(e, 'y') || defile(e, 'x')) continue;
    const r = e.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > H) continue;
    if (r.top < ancres[0] - 0.5 || H - r.bottom < ancres[1] - 0.5) d.add('zone sûre : ' + nom(e));
  }
  for (let i = 0; i < textes.length; i++)
    for (let j = i + 1; j < textes.length; j++) {
      const [a, ra] = textes[i], [b, rb] = textes[j];
      if (a.contains(b) || b.contains(a)) continue;
      const x0 = Math.max(ra.left, rb.left), x1 = Math.min(ra.right, rb.right), y0 = Math.max(ra.top, rb.top), y1 = Math.min(ra.bottom, rb.bottom);
      if (x1 - x0 < 2 || y1 - y0 < 2) continue;
      const p = document.elementFromPoint((x0 + x1) / 2, (y0 + y1) / 2);
      if (p && (a.contains(p) || b.contains(p)) && document.elementsFromPoint((x0 + x1) / 2, (y0 + y1) / 2).some((q) => q !== p && (a.contains(q) || b.contains(q)) && !(a.contains(p) && a.contains(q)) && !(b.contains(p) && b.contains(q))))
        d.add('chevauchement : ' + nom(a) + ' / ' + nom(b));
    }
  return [...d].sort();
})`;

/**
 * les sondes : chacune pose un défaut d'une famille, sur l'écran donné ; le juge doit la prendre — inscrites (sondes/tailles.json) sur le test
 * « toutes tailles : 440 × 956 (16 et 17 Pro Max), sombre »
 */
const SONDES: Record<string, { actif: boolean; ecran: string; css: string; famille: string }> = {
  'tailles-coupe': {
    actif: sonde('tailles-coupe'),
    ecran: 'Index',
    css: '#indexSheet .enh{left:200px!important}',
    famille: 'coupé',
  },
  'tailles-bande': {
    actif: sonde('tailles-bande'),
    ecran: 'fiche',
    css: '#dpTrameCv{width:200px!important;}#detailPoster.couvre{right:20px!important}',
    famille: 'bande vide',
  },
  'tailles-zone': {
    actif: sonde('tailles-zone'),
    ecran: 'Fil',
    css: '#feedView .enh{top:2px!important}',
    famille: 'zone sûre',
  },
  'tailles-chevauche': {
    actif: sonde('tailles-chevauche'),
    ecran: 'Fil',
    css: '#feedView .s4-carte + .s4-carte{margin-top:-60px!important}',
    famille: 'chevauchement',
  },
};

async function ancres(page: Page): Promise<[number, number]> {
  return (await page.evaluate(`(() => { const H = innerHeight; let h = 1e9, b = 1e9;
    for (const e of document.querySelectorAll('#device button, #device [role="button"], #device input, #device textarea, #device a')) {
      const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > H) continue;
      h = Math.min(h, r.top); b = Math.min(b, H - r.bottom); } return [Math.floor(h), Math.floor(b)]; })()`)) as [
    number,
    number,
  ];
}

/** les ancrages de la référence, par thème et par écran (relevés une fois par processus) */
const ANCRES = new Map<string, [number, number]>();

async function lire(
  browser: import('@playwright/test').Browser,
  e: (typeof ECRANS_PORTES)[number],
  theme: 'clair' | 'sombre',
  vw: number,
  vh: number,
  a: [number, number] | null,
  zs: { haut: number; bas: number } = { haut: 0, bas: 0 },
): Promise<{ d: string[]; a: [number, number] }> {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  try {
    await vraieApp(
      page,
      pagePlusDeterministe({
        ...stockageFiches(),
        promi_prenom: 'Tom',
        promi_theme: theme === 'sombre' ? 'dark' : 'light',
      }),
    );
    // les zones sûres de l'appareil, comme les lit l'app (`--ancre-haut`, `--ancre-bas` : jetons.css, max(zone − 4, 40) et max(zone, 34))
    if (zs.haut || zs.bas)
      await page.addStyleTag({
        content: `:root{--ancre-haut:${String(Math.max(zs.haut - 4, 40))}px!important;--ancre-bas:${String(Math.max(zs.bas, 34))}px!important}`,
      });
    await e.ouvrir(page);
    await page.waitForTimeout(600);
    // (la sonde n'est jamais posée sur la page de référence : ses ancrages en seraient faussés)
    if (a)
      for (const s of Object.values(SONDES))
        if (s.actif && s.ecran === e.nom) await page.addStyleTag({ content: s.css });
    const an = a ?? (await ancres(page));
    const d = (await page.evaluate(
      `${DEFAUTS}([${String(vw)}, ${String(vh)}, [${String(an[0])}, ${String(an[1])}], ${String(zs.haut)}, ${String(zs.bas)}])`,
    )) as string[];
    return { d, a: an };
  } finally {
    await ctx.close();
  }
}

for (const theme of ['clair', 'sombre'] as const)
  for (const ap of APPAREILS as readonly Appareil[])
    test(`toutes tailles : ${String(ap.w)} × ${String(ap.h)} (${ap.nom}), ${theme}`, async ({ browser }) => {
      test.setTimeout(900000);
      const vus: string[] = [];
      // les ancrages de la référence (390 × 844, sans zone sûre : la géométrie du prototype), décalés des zones de l'appareil
      const dh = Math.max(ap.haut - 4, 40) - 40;
      const db = Math.max(ap.bas, 34) - 34;
      for (const e of ECRANS_PORTES) {
        const cle = theme + '|' + e.nom;
        if (!ANCRES.has(cle)) ANCRES.set(cle, (await lire(browser, e, theme, 390, 844, null)).a);
        const r = ANCRES.get(cle)!;
        const lu = await lire(browser, e, theme, ap.w, ap.h, [r[0] + dh, r[1] + db], ap);
        for (const x of lu.d) vus.push(`${e.nom} · ${x}`);
      }
      if (process.env['PROMI_TAILLES_RELEVE']) console.log('RELEVE', ap.id, JSON.stringify(vus));
      const attendus = Object.entries(ECARTS)
        // (une passe restreinte, `PROMI_ECRANS` : les écarts des seuls écrans passés)
        .filter(([k]) => ECRANS_PORTES.some((e) => k.startsWith(`${e.nom} · `)))
        .filter(([, v]) => v.tailles.split(',').includes(ap.id))
        .map(([k]) => k)
        .sort();
      expect(
        vus.sort(),
        'les défauts lus (hors des écarts datés : à corriger ; un écart daté qui ne paraît plus : à retirer de ECARTS)',
      ).toEqual(attendus);
    });
