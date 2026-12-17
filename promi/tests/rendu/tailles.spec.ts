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

const TAILLES = [
  [320, 568],
  [375, 667],
  [390, 844],
  [393, 852],
  [430, 932],
  [440, 956],
  [360, 800],
  [412, 915],
] as const;

/**
 * LES ÉCARTS DATÉS des écrans pas encore repris (C-352 : la reprise par écran suit T0 — la fiche, la page +, l'Aura, l'accueil). Clé :
 * « écran · défaut » ; valeur : la date, le lot qui le reprendra, les tailles où il paraît (`*` : toutes celles hors de la référence).
 */
const ECARTS: Record<string, { date: string; lot: string; tailles: string }> = {
  // lot 8b (17 déc. 2026) — Ma Parole ! est posé aux cotes du prototype (390 × 844) et ne défile pas : sous 390 de large ou 800 de haut, le bas de
  // l'écran (le prix, l'essai, l'option, la mention légale) sort de l'appareil. Mesuré, dit au chef de chantier ; rien n'est réduit.
  'Ma Parole ! · coupé : b': {
    date: '2026-12-17',
    lot: 'la reprise de Ma Parole ! aux petites tailles (C-352 ; signalée au chef de chantier le 17 déc. 2026 : la police n’est pas réduite)',
    tailles: '320x568',
  },
  'Ma Parole ! · coupé : div.mp-legal': {
    date: '2026-12-17',
    lot: 'la reprise de Ma Parole ! aux petites tailles (C-352 ; signalée au chef de chantier le 17 déc. 2026 : la police n’est pas réduite)',
    tailles: '320x568,360x800,375x667',
  },
  'Ma Parole ! · coupé : div.mp-sub': {
    date: '2026-12-17',
    lot: 'la reprise de Ma Parole ! aux petites tailles (C-352 ; signalée au chef de chantier le 17 déc. 2026 : la police n’est pas réduite)',
    tailles: '320x568',
  },
  'Ma Parole ! · coupé : i': {
    date: '2026-12-17',
    lot: 'la reprise de Ma Parole ! aux petites tailles (C-352 ; signalée au chef de chantier le 17 déc. 2026 : la police n’est pas réduite)',
    tailles: '320x568',
  },
  'Ma Parole ! · coupé : span': {
    date: '2026-12-17',
    lot: 'la reprise de Ma Parole ! aux petites tailles (C-352 ; signalée au chef de chantier le 17 déc. 2026 : la police n’est pas réduite)',
    tailles: '320x568,375x667',
  },
  'Ma Parole ! · coupé : span.mp-an': {
    date: '2026-12-17',
    lot: 'la reprise de Ma Parole ! aux petites tailles (C-352 ; signalée au chef de chantier le 17 déc. 2026 : la police n’est pas réduite)',
    tailles: '320x568',
  },
  'Ma Parole ! · coupé : span.mp-go': {
    date: '2026-12-17',
    lot: 'la reprise de Ma Parole ! aux petites tailles (C-352 ; signalée au chef de chantier le 17 déc. 2026 : la police n’est pas réduite)',
    tailles: '320x568,375x667',
  },
  'Ma Parole ! · coupé : span.mp-lb': {
    date: '2026-12-17',
    lot: 'la reprise de Ma Parole ! aux petites tailles (C-352 ; signalée au chef de chantier le 17 déc. 2026 : la police n’est pas réduite)',
    tailles: '320x568,375x667',
  },
  'Ma Parole ! · zone sûre : #mpOption': {
    date: '2026-12-17',
    lot: 'la reprise de Ma Parole ! aux petites tailles (C-352 ; signalée au chef de chantier le 17 déc. 2026 : la police n’est pas réduite)',
    tailles: '360x800',
  },

  'Aura · coupé : #auPartage': { date: '2026-12-03', lot: 'la reprise de l’Aura (C-352)', tailles: '320x568,360x800' },
  'Aura · coupé : div.au-mot': { date: '2026-12-03', lot: 'la reprise de l’Aura (C-352)', tailles: '320x568,360x800' },
  'Aura · coupé : h3': { date: '2026-12-03', lot: 'la reprise de l’Aura (C-352)', tailles: '320x568,360x800' },
  'Aura · coupé : span': { date: '2026-12-03', lot: 'la reprise de l’Aura (C-352)', tailles: '320x568,360x800' },
  'fiche d’un Cercle · chevauchement : #nfAdd / b': {
    date: '2026-12-03',
    lot: 'la reprise de la fiche (C-352)',
    tailles: '375x667',
  },
  'fiche d’un Cercle · chevauchement : #nfAdd / em': {
    date: '2026-12-03',
    lot: 'la reprise de la fiche (C-352)',
    tailles: '375x667',
  },
  'fiche d’un Cercle · chevauchement : b / #dpdTog': {
    date: '2026-12-03',
    lot: 'la reprise de la fiche (C-352)',
    tailles: '375x667',
  },
  'fiche d’un Cercle · chevauchement : em / #dpdTog': {
    date: '2026-12-03',
    lot: 'la reprise de la fiche (C-352)',
    tailles: '375x667',
  },
  'fiche d’un Cercle · chevauchement : em / i': {
    date: '2026-12-03',
    lot: 'la reprise de la fiche (C-352)',
    tailles: '375x667',
  },
  'fiche d’un Cercle · coupé : #dptQuand': {
    date: '2026-12-03',
    lot: 'la reprise de la fiche (C-352)',
    tailles: '320x568,360x800',
  },
  'fiche d’un Cercle · coupé : #dptQui': {
    date: '2026-12-03',
    lot: 'la reprise de la fiche (C-352)',
    tailles: '320x568,360x800',
  },
  'fiche d’un Cercle · coupé : #dptTitre': {
    date: '2026-12-03',
    lot: 'la reprise de la fiche (C-352)',
    tailles: '320x568,360x800',
  },
  'fiche d’un Cercle · coupé : #nfAdd': {
    date: '2026-12-03',
    lot: 'la reprise de la fiche (C-352)',
    tailles: '320x568,360x800',
  },
  'fiche d’un Cercle · coupé : b': { date: '2026-12-03', lot: 'la reprise de la fiche (C-352)', tailles: '320x568' },
  'fiche d’un Cercle · coupé : em': { date: '2026-12-03', lot: 'la reprise de la fiche (C-352)', tailles: '320x568' },
  'fiche · chevauchement : #dptQuand / i': {
    date: '2026-12-03',
    lot: 'la reprise de la fiche (C-352)',
    tailles: '375x667',
  },
  'fiche · chevauchement : #dptQuand / span.dpd-mot': {
    date: '2026-12-03',
    lot: 'la reprise de la fiche (C-352)',
    tailles: '375x667',
  },
  'fiche · coupé : #dptQuand': {
    date: '2026-12-03',
    lot: 'la reprise de la fiche (C-352)',
    tailles: '320x568,360x800',
  },
  'fiche · coupé : #dptQui': { date: '2026-12-03', lot: 'la reprise de la fiche (C-352)', tailles: '320x568,360x800' },
  'fiche · coupé : #dptTitre': {
    date: '2026-12-03',
    lot: 'la reprise de la fiche (C-352)',
    tailles: '320x568,360x800',
  },
  'fiche · coupé : #dptTrace': {
    date: '2026-12-03',
    lot: 'la reprise de la fiche (C-352)',
    tailles: '320x568,360x800',
  },
  'page +, chiche · chevauchement : em / span.cbb-lab': {
    date: '2026-12-03',
    lot: 'la reprise de la page + (C-352)',
    tailles: '320x568',
  },
  'page +, chiche · chevauchement : span.ph-m / div.pp-garder': {
    date: '2026-12-03',
    lot: 'la reprise de la page + (C-352)',
    tailles: '320x568',
  },
  'page +, chiche · chevauchement : span.ph-m / span.cbb-lab': {
    date: '2026-12-03',
    lot: 'la reprise de la page + (C-352)',
    tailles: '320x568',
  },
  'page +, nuee · chevauchement : em / span.pc-n': {
    date: '2026-12-03',
    lot: 'la reprise de la page + (C-352)',
    tailles: '320x568',
  },
  'page +, nuee · chevauchement : span.ph-m / span.pc-n': {
    date: '2026-12-03',
    lot: 'la reprise de la page + (C-352)',
    tailles: '320x568',
  },
  'page +, promi · chevauchement : span.ph-m / span.pc-n': {
    date: '2026-12-03',
    lot: 'la reprise de la page + (C-352)',
    tailles: '320x568',
  },
};

/** les défauts d'un écran ouvert, lus dans la page — chacun nommé « défaut : élément » */
const DEFAUTS = `(([W, H, ancres]) => {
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
    const horsX = r.left < -0.5 || r.right > W + 0.5, horsY = r.top < -0.5 || r.bottom > H + 0.5, hors = horsX || horsY;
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
 * « toutes tailles : 440 × 956, sombre »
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
    await e.ouvrir(page);
    await page.waitForTimeout(600);
    // (la sonde n'est jamais posée sur la page de référence : ses ancrages en seraient faussés)
    if (a)
      for (const s of Object.values(SONDES))
        if (s.actif && s.ecran === e.nom) await page.addStyleTag({ content: s.css });
    const an = a ?? (await ancres(page));
    const d = (await page.evaluate(
      `${DEFAUTS}([${String(vw)}, ${String(vh)}, [${String(an[0])}, ${String(an[1])}]])`,
    )) as string[];
    return { d, a: an };
  } finally {
    await ctx.close();
  }
}

for (const theme of ['clair', 'sombre'] as const)
  for (const [w, h] of TAILLES)
    test(`toutes tailles : ${String(w)} × ${String(h)}, ${theme}`, async ({ browser }) => {
      test.setTimeout(900000);
      const vus: string[] = [];
      for (const e of ECRANS_PORTES) {
        const cle = theme + '|' + e.nom;
        if (!ANCRES.has(cle) && !(w === 390 && h === 844))
          ANCRES.set(cle, (await lire(browser, e, theme, 390, 844, null)).a);
        const lu = await lire(browser, e, theme, w, h, ANCRES.get(cle) ?? null);
        if (w === 390 && h === 844) ANCRES.set(cle, lu.a);
        for (const x of lu.d) vus.push(`${e.nom} · ${x}`);
      }
      const attendus = Object.entries(ECARTS)
        // (une passe restreinte, `PROMI_ECRANS` : les écarts des seuls écrans passés)
        .filter(([k]) => ECRANS_PORTES.some((e) => k.startsWith(`${e.nom} · `)))
        .filter(([, v]) =>
          v.tailles === '*' ? !(w === 390 && h === 844) : v.tailles.split(',').includes(`${String(w)}x${String(h)}`),
        )
        .map(([k]) => k)
        .sort();
      expect(
        vus.sort(),
        'les défauts lus (hors des écarts datés : à corriger ; un écart daté qui ne paraît plus : à retirer de ECARTS)',
      ).toEqual(attendus);
    });
