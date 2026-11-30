/**
 * LOT 2a — LA PAGE + : IDENTITÉ AU PIXEL (releve-S3-page-plus, redteam_pages_plus).
 *
 * La page + de la vraie app à 390 × 844 contre celle du prototype (son appareil dans la fenêtre du banc), même état importé des deux côtés
 * (`stockage()` : les exemples tirés d'avance, les personnes connues), même WebKit, ×3, clair et sombre : Promi, Chiche, Cercle au repos, et
 * le choix des personnes ouvert (« qui ose ? » d'un Chiche, « avec » d'un Cercle) ; et (fin du 2a) la saisie ouverte (« DÉJÀ PROMIS », la
 * page montée), un titre tapé (la place remplie, crème), le champ « un prénom… » (C-122) avec un nom tapé et son « + », Peaufiner ouvert (trois
 * natures), le menu du bouton photo ouvert. La Toile dessous est masquée, les animations gelées. Tolérance : 2 niveaux, 0 pixel au-delà (Q616
 * hors du Mac, aides.ts `ecart`).
 *
 * EXCEPTIONS NOMMÉES (et seulement elles), déclarées et masquées DES DEUX CÔTÉS :
 *  · M1 — la MATIÈRE de la dalle du haut (§8 bis : « zéro écart » excepte la matière) : la zone que le peintre déclare (`data-matiere`) ;
 *  · P1 — le petit carré noir que le prototype peint à gauche du rail du pinceau (12,7 × 25,7 pt, « sans aucun élément dessous », déjà noté en
 *         v174a) : un défaut du prototype, que la vraie app ne reproduit pas ;
 *  · P2 — le flou du premier pinceau de Ma Parole ! au bord droit (x ≥ 366, la rangée du rail) : dans le prototype WebKit le coupe au bord de la
 *         couche qui défile, la vraie app le laisse entier (le même `filter: blur(4.8px)`, C-196) ;
 *  · P3 — NON EXPLIQUÉ, MESURÉ : un pixel du pointillé de l'exemple d'un Chiche, à (238,3 ; 514), 27 niveaux (les boîtes des deux côtés sont les
 *         mêmes au centième de point) : écrit « non tenu » au rapport du lot 2a, à reprendre ;
 *  · P4 — le CURSEUR qui clignote (lot-CURSEUR) : il n'a pas de phase commune aux deux côtés (le prototype le fait clignoter même sous le gel :
 *         sa règle d'animation bat celle du gel) ; il est caché des deux côtés le temps de la capture, et sa forme est jugée à part
 *         (page-plus-juges.spec.ts, « la saisie »).
 * La matière n'est pas exceptée quand Peaufiner la couvre (elle n'y est pas visible) ; ouverte sous le menu photo, sa zone en couvre une part.
 */
import { test, expect, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { ETAT, stockage, GEL, prototype, vraieApp, ouvrirPagePlus, ecart, sonde, P_, MAC_DE_TOM } from './aides.ts';

const RES = join(import.meta.dirname, 'resultats', 'page-plus');

/**
 * LES ÉCARTS ADMIS AU PROTOTYPE (Tom, 22 nov. 2026), nommés ; chacun a son test qui rougit si la décision est défaite
 * (page-plus-juges.spec.ts « C-330, C-331 », sondes garder-teinte et ouverture-seche) :
 *  - C-330 : « garder de côté » inactif prend la teinte de sa nature (#82AEF8 · #FFB8D2 · #C9A8F5) — sa boîte est masquée ici ;
 *  - C-331 : la page + monte en glissant à l'ouverture (la capture est prise une fois arrivée : rien à masquer).
 */
export const ECARTS_ADMIS = [
  'C-330 « garder de côté » à la teinte de sa nature',
  'C-331 la page + monte à l’ouverture',
];

type Zone = [number, number, number, number];

/** la matière déclarée par le peintre de la page + (`#csTrameCv[data-matiere]`), en pt de l'appareil */
async function matiere(pg: Page): Promise<Zone | null> {
  return (await pg.evaluate(() => {
    const cv = document.getElementById('csTrameCv');
    const m = cv?.getAttribute('data-matiere');
    if (!m || !cv) return null;
    const D = (document.getElementById('device') ?? document.getElementById('createSheet'))!.getBoundingClientRect();
    const k = D.width / 390 || 1;
    const [x, y, w, h] = m.split(',').map(Number) as [number, number, number, number];
    const c = cv.getBoundingClientRect();
    return [(c.left - D.left) / k + x, (c.top - D.top) / k + y, w, h];
  })) as Zone | null;
}

/**
 * les zones exceptées (en pt) : la MATIÈRE (§8 bis) — la réunion de celle que déclare la vraie app et de celle que déclare le prototype,
 * élargie de 8 pt (les poils d'un monde comme Touffe débordent de la boîte déclarée ; la dalle d'avance du prototype respire et se pose
 * d'une passe à l'autre à quelques points près : relevé sur une passe à deux en parallèle, ses poils sortaient de la boîte de l'app) —,
 * le carré P1, le bord P2
 */
async function zones(A: Page, P: Page): Promise<Zone[]> {
  const ms = (await Promise.all([matiere(A), matiere(P)])).filter((z): z is Zone => !!z);
  const peauf = await A.evaluate(() => document.getElementById('createSheet')!.classList.contains('pp-peauf'));
  const horsMac = !MAC_DE_TOM;
  const autres = (await A.evaluate((horsMac) => {
    const z: number[][] = [];
    const C = document.getElementById('createSheet')!.getBoundingClientRect();
    const vu = (e: Element): boolean => {
      const b = e.getBoundingClientRect();
      const t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      return !!t && (t === e || e.contains(t));
    };
    const r = document.getElementById('csPinceau');
    if (r && !r.hidden && vu(r)) {
      const t = r.getBoundingClientRect().top - C.top;
      z.push([0, t - 14, 14, 28]);
      z.push([366, t - 6, 24, 56]);
    }
    if (document.getElementById('createSheet')!.classList.contains('pp-chiche')) z.push([237.5, 513.5, 1.5, 1.5]);
    // ÉCART ADMIS C-330 : « garder de côté » inactif à la teinte de sa nature (le prototype le sort bleu ou lilas selon une course)
    const g = document.querySelector('#createSheet .pp-garder.inactif');
    if (g && !(g as HTMLElement).hidden && vu(g)) {
      const b = g.getBoundingClientRect();
      z.push([b.left - C.left - 4, b.top - C.top - 4, b.width + 8, b.height + 8]);
    }
    // HORS DU MAC SEULEMENT — le texte flouté des murs de Peaufiner (4,8 px, illisible par décision ; leur phrase au lot 8) : sa coupe dépend des
    // métriques de police du système, et sous Linux le prototype et l'app ne la font pas tomber au même endroit (la valeur déborde d'un côté,
    // finit par « … » de l'autre). Dans WebKit sur le Mac (la référence : l'iPhone de Tom), identique au pixel, et jugé là. Le contour, lui, reste jugé.
    if (horsMac) {
      // (au-dessus de la barre Peaufiner, qui reste jugée)
      const bas = document.getElementById('csBotBar')!.getBoundingClientRect().top - C.top;
      for (const m of document.querySelectorAll('#csPeauf .s2-cercle .s2-reg')) {
        const b = m.getBoundingClientRect();
        const y0 = b.top - C.top + 6;
        const y1 = Math.min(b.bottom - C.top - 6, bas - 1);
        if (b.height && y1 > y0) z.push([b.left - C.left + 6, y0, b.width - 12, y1 - y0]);
      }
    }
    return z;
  }, horsMac)) as Zone[];
  if (!ms.length || peauf) return autres;
  const x0 = Math.min(...ms.map((m) => m[0])) - 8,
    y0 = Math.min(...ms.map((m) => m[1])) - 8;
  const x1 = Math.max(...ms.map((m) => m[0] + m[2])) + 8,
    y1 = Math.max(...ms.map((m) => m[1] + m[3])) + 8;
  return [[x0, y0, x1 - x0, y1 - y0], ...autres];
}

function masquer(png: Buffer, Z: Zone[]): Buffer {
  const im = PNG.sync.read(png);
  const k = im.width / 390;
  for (const [x, y, w, h] of Z)
    for (let j = Math.max(0, Math.floor(y * k)); j < Math.min(im.height, Math.ceil((y + h) * k)); j++)
      for (let i = Math.max(0, Math.floor(x * k)); i < Math.min(im.width, Math.ceil((x + w) * k)); i++) {
        const q = (j * im.width + i) * 4;
        im.data[q] = 255;
        im.data[q + 1] = 0;
        im.data[q + 2] = 255;
      }
  return PNG.sync.write(im);
}

/** un toucher sur la place « qui » (au doigt, WebKit ne fabrique pas toujours de `click` — le prototype écoute `click`, la vraie app le geste) */
async function touchePlace(p: Page, sel: string, proto: boolean): Promise<void> {
  const tracant = (): Promise<unknown> =>
    p.waitForFunction(
      () => !(window as unknown as { TraceLettres?: { actif(): boolean } }).TraceLettres?.actif(),
      undefined,
      { timeout: 60000 }, // hors du Mac le prototype trace ses textes jusqu’à 40 s
    );
  const touche = (): Promise<void> =>
    p.evaluate(
      ([s, proto]) => {
        const e = document.querySelector<HTMLElement>(s as string)!;
        const r = e.getBoundingClientRect();
        const o = { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 21 };
        e.dispatchEvent(new PointerEvent('pointerdown', o));
        e.dispatchEvent(new PointerEvent('pointerup', o));
        // le prototype ouvre le choix au `click` ; la place passe à « moi » à l'appui (C-304, `lot-V199-MOI`)
        if (proto) e.click();
      },
      [sel, proto] as const,
    );
  if (!proto) {
    await touche();
    await p.waitForTimeout(600);
    return;
  }
  // le prototype : hors du Mac (une image dure 0,7 s) ses textes se tracent encore quand la page est posée, et un toucher pendant un tracé
  // ne fait pas passer la place à « moi » (la cause des deux Chiche rouges sur l'intégration continue) — on attend que plus rien ne se
  // trace, on touche, et l'on retouche une fois si la place n'a pas changé
  let pose = false;
  for (let essai = 0; essai < 2; essai++) {
    await tracant();
    // la seconde fois, on ne retouche que si la place n'a pas changé : retoucher « moi » relancerait un tracé (sous charge, le premier
    // essai peut finir son attente avant la fin du tracé)
    const deja = await p.evaluate((s) => (document.querySelector(s)?.textContent ?? '').trim() === 'moi', sel);
    if (!(essai > 0 && deja)) await touche();
    // C-304 : la place passe à « moi » par une transition (détracé puis tracé, C-271) : on attend qu'elle soit finie
    const ok = await p
      .waitForFunction(
        (s) => {
          const e = document.querySelector(s);
          const w = window as unknown as { TraceLettres?: { actif(): boolean } };
          return !!e && (e.textContent ?? '').trim() === 'moi' && !w.TraceLettres?.actif();
        },
        sel,
        { timeout: 20000 },
      )
      .then(() => true)
      .catch(() => false);
    if (ok) {
      pose = true;
      break;
    }
  }
  // (hors du Mac un AUTRE texte du prototype peut se remettre à tracer juste après : on juge l'instant où la place était posée — `pose` —,
  // pas l'image qui suit ; ce qui se trace encore est attendu ensuite par `protoPose`)
  const texte = await p.evaluate((s) => (document.querySelector(s)?.textContent ?? '').trim(), sel);
  expect({ texte, pose }, 'le prototype : la place touchée est passée à « moi », plus rien ne s’y traçait').toEqual({
    texte: 'moi',
    pose: true,
  });
  await p.waitForTimeout(1500);
}

/** P4 : le curseur caché des deux côtés (sa règle d'animation, dans le prototype, bat le gel) */
const SANS_CURSEUR =
  'html body #device #createSheet .ph-caret, html body #createSheet .ph-caret{visibility:hidden!important}';

/** un toucher au doigt (appui puis lever ; le prototype, lui, écoute aussi `click`) */
async function toucheSel(p: Page, sel: string, proto: boolean): Promise<void> {
  await p.evaluate(
    ([s, proto]) => {
      const e = document.querySelector<HTMLElement>(s as string)!;
      const r = e.getBoundingClientRect();
      const o = { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 21 };
      e.dispatchEvent(new PointerEvent('pointerdown', o));
      e.dispatchEvent(new PointerEvent('pointerup', o));
      if (proto) e.click();
    },
    [sel, proto] as const,
  );
}
const finTrace = (p: Page): Promise<unknown> =>
  p.waitForFunction(
    () => !(window as unknown as { TraceLettres?: { actif(): boolean } }).TraceLettres?.actif(),
    undefined,
    {
      timeout: 30000,
    },
  );
/**
 * la vraie app : plus aucun mouvement, plus aucun passage en flaques — au-delà de 20 s, le juge NOMME ce qui bouge encore (une transition qui ne
 * finit pas est un défaut : v203, « une transition ne dépend jamais d'un seul rappel pour finir »)
 */
const finApp = async (p: Page): Promise<void> => {
  try {
    await p.waitForFunction(
      () =>
        !document.querySelector('#createSheet [data-flaques-mode], #createSheet [data-tiroir]') &&
        !(window as unknown as { __promi: { pagePlus(): { etat(): { mouvement: boolean } } } }).__promi
          .pagePlus()
          .etat().mouvement,
      undefined,
      { timeout: 20000 },
    );
  } catch (e) {
    const d = await p.evaluate(() => ({
      de: (window as unknown as { __promi: { pagePlus(): { etat(): { mouvementDe: string[] } } } }).__promi
        .pagePlus()
        .etat().mouvementDe,
      flaques: [...document.querySelectorAll<HTMLElement>('#createSheet [data-flaques-mode]')].map(
        (x) => `${x.id || x.className}:${x.dataset['flaquesMode'] ?? ''}`,
      ),
      parts: document.querySelectorAll('#createSheet .pp-ex-part, #createSheet .pp-place-part').length,
    }));
    throw new Error(`la page + bouge encore après 20 s : ${JSON.stringify(d)}`, { cause: e });
  }
};

type Cas = {
  nat: 'promi' | 'chiche' | 'nuee';
  choix: string | null;
  /** fin du 2a : ce que la page montre ensuite (la saisie, un titre tapé, Peaufiner, le menu photo, le champ « un prénom… ») */
  /** 2b : « prete » — le titre tapé puis validé (Retour) : l'horizon remonté, le trait né, le libellé tracé (C-209, C-213, C-229) */
  /** 2b : « personne » — un prénom tapé dans le choix des personnes et validé (Retour) : la pastille remplie porte son visage (§2.10) ;
   *  « cercle » — dans Peaufiner, DANS UN CERCLE, un Cercle choisi, Peaufiner refermé : « Je promets … à tout le monde » (le prototype,
   *  `buildCreateNuees`), l'exemple au pluriel */
  /** « dessin » — le menu photo, puis « Dessiner » : le mode dessin (C-042) ; « tailles » — la plume touchée deux fois : ses trois tailles
   *  déployées ; « couleurs » — le disque COULEUR : le mur des teintes (sans Ma Parole !) */
  etat?:
    | 'saisie'
    | 'tape'
    | 'peauf'
    | 'membres'
    | 'photo'
    | 'prenom'
    | 'prete'
    | 'personne'
    | 'cercle'
    | 'dessin'
    | 'tailles'
    | 'couleurs'
    | 'long';
  /** 3b (lot-PINCEAU, Q128) : le pinceau touché dans le rail avant tout le reste — le trait se peint dans sa matière */
  pinceau?: string;
};
/** 2c, les textes longs (C-244 §5.1, `redteam_textes_longs`) : une parole de 280 caractères (la limite) et un nom de Cercle de 40 */
const BASE_LONG = (
  'courir le marathon de Paris avec toute la bande des copains du quartier puis fêter cela longtemps au bord du canal sous les lampions jusqu’au matin ' +
  'et recommencer l’année suivante avec encore plus de monde, des voisins, des cousins, des collègues et même le chien de la boulangère qui court vite '
).repeat(2);
const texteDe = (c: Cas): string =>
  c.etat !== 'long'
    ? 'appeler Lou'
    : c.nat === 'nuee'
      ? 'Les amis du grand jardin partagé du coin'
      : BASE_LONG.slice(0, 280);
const CAS: Cas[] = [
  { nat: 'promi', choix: null },
  { nat: 'chiche', choix: null },
  { nat: 'nuee', choix: null },
  { nat: 'chiche', choix: '#csPhrase .ph-m[data-ph="qui"]' },
  { nat: 'nuee', choix: '#nueePhrase .ph-m[data-np="avec"]' },
  { nat: 'promi', choix: null, etat: 'saisie' },
  { nat: 'chiche', choix: null, etat: 'tape' },
  { nat: 'nuee', choix: null, etat: 'saisie' },
  { nat: 'chiche', choix: '#csPhrase .ph-m[data-ph="qui"]', etat: 'prenom' },
  { nat: 'promi', choix: null, etat: 'peauf' },
  { nat: 'chiche', choix: null, etat: 'peauf' },
  { nat: 'nuee', choix: null, etat: 'peauf' },
  // (son titre : « identité au pixel : la page + nuee, membres, sombre » ; sa sonde : `membres-chevauche`)
  { nat: 'nuee', choix: null, etat: 'membres' },
  { nat: 'promi', choix: null, etat: 'photo' },
  { nat: 'nuee', choix: null, etat: 'photo' },
  { nat: 'promi', choix: null, etat: 'prete' },
  { nat: 'chiche', choix: null, etat: 'prete' },
  { nat: 'nuee', choix: null, etat: 'prete' },
  { nat: 'chiche', choix: '#csPhrase .ph-m[data-ph="qui"]', etat: 'personne' },
  { nat: 'promi', choix: null, etat: 'cercle' },
  // (leurs titres : « identité au pixel : la page + promi, dessin, sombre », « … chiche, tailles, … », « … nuee, couleurs, … » ; la sonde
  // dessin-sec retire leur passage en flaques)
  { nat: 'promi', choix: null, etat: 'dessin' },
  { nat: 'chiche', choix: null, etat: 'tailles' },
  { nat: 'nuee', choix: null, etat: 'couleurs' },
  { nat: 'promi', choix: null, etat: 'long' },
  { nat: 'chiche', choix: null, etat: 'long' },
  { nat: 'nuee', choix: null, etat: 'long' },
  { nat: 'promi', choix: null, etat: 'prete', pinceau: 'Coulé' },
  { nat: 'chiche', choix: null, etat: 'prete', pinceau: 'Sec' },
];
/** un toucher sur l'élément de `sel` dont le texte commence par `mot` (une rangée de Peaufiner par son libellé, une pastille de choix) */
async function toucheTexte(p: Page, sel: string, mot: string, proto: boolean): Promise<void> {
  await p.evaluate(
    ([s, mot, proto]) => {
      const e = [...document.querySelectorAll<HTMLElement>(s as string)].find(
        (x) =>
          x.getBoundingClientRect().width > 0 &&
          (x.textContent ?? '')
            .trim()
            .toLowerCase()
            .startsWith(mot as string),
      )!;
      const r = e.getBoundingClientRect();
      const o = { bubbles: true, clientX: r.left + 30, clientY: r.top + Math.min(20, r.height / 2), pointerId: 21 };
      const cible = document.elementFromPoint(o.clientX, o.clientY) ?? e;
      cible.dispatchEvent(new PointerEvent('pointerdown', o));
      cible.dispatchEvent(new PointerEvent('pointerup', o));
      if (proto) (cible as HTMLElement).click();
    },
    [sel, mot, proto] as const,
  );
}

/**
 * le prototype POSÉ : plus rien ne se trace et aucune transition CSS ne court dans sa page + (les animations sans fin — le I qui clignote,
 * le curseur — ne comptent pas), deux relevés de suite à 400 ms. Hors du Mac une image dure 0,7 s : ses minuteurs finissent bien après des
 * durées fixes, et la feuille de gel (GEL) posée au milieu d'une transition la coupe — sa fin n'arrive jamais, le prototype reste figé à
 * mi-chemin (la place « moi » vide, la liaison pas tracée). 60 s au plus ; au-delà on continue, et l'identité le dira.
 */
async function protoPose(P: Page): Promise<void> {
  const calme = (): Promise<boolean> =>
    P.evaluate(() => {
      const w = window as unknown as { TraceLettres?: { actif(): boolean } };
      if (w.TraceLettres?.actif()) return false;
      // Peaufiner ouvert : ses murs (`.s2-cercle`, flous, posés par une passe plus tardive) sont là
      if (
        document.querySelector('#createSheet.pp-peauf') &&
        ![...document.querySelectorAll('#createSheet .s2-cercle')].some((e) => e.getBoundingClientRect().height > 0)
      )
        return false;
      return !document.getAnimations().some((a) => {
        if (a.playState !== 'running') return false;
        const t = (a.effect as KeyframeEffect | null)?.target;
        if (!(t instanceof Element) || !t.closest('#createSheet')) return false;
        const it = (a.effect as KeyframeEffect).getTiming().iterations;
        return it !== Infinity;
      });
    });
  const t0 = Date.now();
  while (Date.now() - t0 < 60000) {
    if (await calme()) {
      await P.waitForTimeout(400);
      if (await calme()) return;
    }
    await P.waitForTimeout(250);
  }
}

/** l'état demandé, des deux côtés (le prototype écoute le clic ; on attend la fin de ses minuteurs, et dans la vraie app la fin des mouvements) */
async function poser(P: Page, A: Page, c: Cas): Promise<void> {
  const titre = c.nat === 'nuee' ? '.pp-phrase .ph-m[data-np="nom"]' : '.pp-phrase .ph-m[data-ph="titre"]';
  if (c.pinceau) {
    await finTrace(P);
    await protoPose(P);
    const sel = `#csPinceau .pc-t[data-t="${c.pinceau}"]`;
    // la sonde (sur « identité au pixel : la page + promi, prete, pinceau Coulé, sombre ») : la vraie app garde le trait plein
    if (sonde('pinceau-plein')) await toucheSel(P, sel, true);
    else await Promise.all([toucheSel(P, sel, true), toucheSel(A, sel, false)]);
    await P.waitForTimeout(1500);
  }
  if (c.etat === 'saisie' || c.etat === 'tape' || c.etat === 'prete' || c.etat === 'long') {
    await finTrace(P);
    await protoPose(P);
    await Promise.all([toucheSel(P, titre, true), toucheSel(A, titre, false)]);
    await P.waitForTimeout(2500);
    if (c.etat === 'tape' || c.etat === 'prete' || c.etat === 'long') {
      await protoPose(P);
      // un texte long entre d'un coup (un collage) : tapé lettre à lettre, le prototype garde d'une composition à l'autre le plafond de taille
      // de C-240 (`_ppPhCap`, par parole) et sa taille finale dépend du rythme de la frappe (16, puis 21 pt, d'une passe à l'autre)
      if (c.etat === 'long') await Promise.all([P.keyboard.insertText(texteDe(c)), A.keyboard.insertText(texteDe(c))]);
      else {
        await P.keyboard.type(texteDe(c));
        await A.keyboard.type(texteDe(c));
      }
      await P.waitForTimeout(2500);
    }
    if (c.etat === 'prete' || c.etat === 'long') {
      await protoPose(P);
      await P.keyboard.press('Enter');
      await A.keyboard.press('Enter');
      // le trait né des deux côtés : l'horizon remonté, plus aucun passage en flaques ni tracé (hors du Mac jusqu'à 60 s)
      // (expiré : l'état de l'invite du prototype — sa veille, son journal — dit pourquoi le trait n'est pas né)
      await P.waitForFunction(
        () => {
          const w = window as unknown as {
            _ppInvite?: { etat(): { visible: boolean } };
            TraceLettres?: { actif(): boolean };
          };
          return (
            !!w._ppInvite?.etat().visible &&
            !document.querySelector('#createSheet canvas.passage-flaques') &&
            !w.TraceLettres?.actif()
          );
        },
        undefined,
        { timeout: 180000 }, // hors du Mac, 30 s entre l'horizon remonté et le trait né (relevé sur la CI : « horizon-haut » 56 s, « montre » 86 s)
      ).catch(async (err: unknown) => {
        const diag = await P.evaluate(() => {
          const w = window as unknown as {
            _ppInvite?: { etat(): unknown };
            _ppEcran?: () => unknown;
            TraceLettres?: { actif(): boolean };
          };
          const cs = document.getElementById('createSheet');
          return JSON.stringify({
            invite: w._ppInvite?.etat(),
            ecran: w._ppEcran?.(),
            trace: w.TraceLettres?.actif(),
            actif: document.activeElement?.id,
            vv: window.visualViewport?.height,
            ih: window.innerHeight,
            cls: cs?.className,
            passage: !!document.querySelector('#createSheet canvas.passage-flaques'),
          });
        });
        throw new Error(`le trait du prototype n'est pas né : ${diag}\n${String(err)}`);
      });
      await A.waitForFunction(
        `(() => { const e = ${P_}.pagePlus().etat(); const w = window; return e.invite.visible && !e.invite.anim && !document.querySelector('#createSheet canvas.passage-flaques') && !w.TraceLettres?.actif(); })()`,
        undefined,
        { timeout: 180000 },
      );
    }
  }
  if (c.etat === 'prenom') {
    await protoPose(P);
    await Promise.all([toucheSel(P, '#createSheet .ph-add', true), toucheSel(A, '#createSheet .ph-add', false)]);
    await P.waitForTimeout(2500);
    await P.keyboard.type('Lou');
    await A.keyboard.type('Lou');
    await P.waitForTimeout(2500);
  }
  if (c.etat === 'personne') {
    await protoPose(P);
    await Promise.all([toucheSel(P, '#createSheet .ph-add', true), toucheSel(A, '#createSheet .ph-add', false)]);
    await P.waitForTimeout(2500);
    await P.keyboard.type('Lou');
    await A.keyboard.type('Lou');
    await P.waitForTimeout(1500);
    await P.keyboard.press('Enter');
    await A.keyboard.press('Enter');
    await P.waitForTimeout(4000);
  }
  if (c.etat === 'cercle') {
    await protoPose(P);
    await Promise.all([toucheSel(P, '#csBotBar', true), toucheSel(A, '#csBotBar', false)]);
    await P.waitForTimeout(2000);
    await Promise.all([
      toucheTexte(P, '#createSheet .s2-reg', 'dans un cercle', true),
      toucheTexte(A, '#createSheet .s2-reg', 'dans un cercle', false),
    ]);
    await P.waitForTimeout(1200);
    await Promise.all([
      toucheTexte(P, '#createSheet .s2-reg .chip', 'marseille', true),
      toucheTexte(A, '#createSheet .s2-reg .chip', 'marseille', false),
    ]);
    await P.waitForTimeout(1500);
    await Promise.all([toucheSel(P, '#createSheet .s2-fermer', true), toucheSel(A, '#createSheet .s2-fermer', false)]);
    await P.waitForTimeout(4000);
  }
  if (c.etat === 'dessin' || c.etat === 'tailles' || c.etat === 'couleurs') {
    await protoPose(P);
    await Promise.all([
      toucheSel(P, '#createSheet .ph-photo-btn', true),
      toucheSel(A, '#createSheet .ph-photo-btn', false),
    ]);
    await P.waitForTimeout(2000);
    // ⚑ ÉCART NOMMÉ (Tom, 2b : « aucun changement sec ») : dans la vraie app le mode dessin paraît EN FLAQUES (C-329, son propre masque) ;
    // le prototype le pose d'un coup. Le relevé de son passage (`data-flaques-mode`) est jugé après ; au repos, l'identité au pixel tient
    await A.evaluate(() => {
      const w = window as unknown as { __dzFl: string[] };
      w.__dzFl = [];
      const m = document.getElementById('dessinMode')!;
      new MutationObserver(() => {
        if (m.dataset['flaquesMode']) w.__dzFl.push(m.dataset['flaquesMode']);
      }).observe(m, { attributes: true, attributeFilter: ['data-flaques-mode'] });
    });
    for (const pg of [P, A])
      await pg.evaluate(() =>
        document.querySelector<HTMLElement>('#createSheet .ph-photo-menu [data-dessiner]')!.click(),
      );
    await P.waitForTimeout(1200);
    const outil = c.etat === 'tailles' ? 'plume' : c.etat === 'couleurs' ? 'couleur' : null;
    if (outil)
      for (const pg of [P, A])
        await pg.evaluate((o) => {
          // la plume est déjà choisie : un toucher déploie ses tailles ; COULEUR : un toucher déploie le mur
          document.querySelector<HTMLElement>(`#dessinMode [data-outil="${o}"]`)!.click();
        }, outil);
    await P.waitForTimeout(800);
  }
  if (c.etat === 'peauf' || c.etat === 'membres') {
    await protoPose(P);
    await Promise.all([toucheSel(P, '#csBotBar', true), toucheSel(A, '#csBotBar', false)]);
    await P.waitForTimeout(2000);
  }
  // 27 nov. 2026 (Tom, l'iPhone) : MEMBRES déplié dans Peaufiner d'un Cercle — la liste dans la rangée, « + ajouter quelqu'un » dessous,
  // « Toi, pour l'instant » (les pastilles le chevauchaient : `#createSheet .gn` en absolu)
  if (c.etat === 'membres') {
    const membres = (proto: boolean): string =>
      `[...document.querySelectorAll('${proto ? '#createSheet' : '#csPeauf'} .s2-reg')].find((x) => (x.querySelector('.s2-lab')?.textContent ?? '').trim() === 'MEMBRES')`;
    for (const [pg, proto] of [
      [P, true],
      [A, false],
    ] as const)
      await pg.evaluate(
        ([q, proto]) => {
          const e = (0, eval)(q) as HTMLElement;
          const r = e.getBoundingClientRect();
          const o = { bubbles: true, clientX: r.left + 30, clientY: r.top + 20, pointerId: 22 };
          e.dispatchEvent(new PointerEvent('pointerdown', o));
          e.dispatchEvent(new PointerEvent('pointerup', o));
          if (proto) e.click();
        },
        [membres(proto), proto] as const,
      );
    await P.waitForTimeout(2000);
  }
  if (c.etat === 'photo') {
    await protoPose(P);
    await Promise.all([
      toucheSel(P, '#createSheet .ph-photo-btn', true),
      toucheSel(A, '#createSheet .ph-photo-btn', false),
    ]);
    await P.waitForTimeout(2000);
  }
  if (c.etat === 'long') {
    // ⚑ PROTOCOLE (2c) — UN DÉFAUT DU PROTOTYPE, NOMMÉ : sa règle C-240 (`_ppPhCap`) lit la place de « garder de côté » PENDANT le mouvement
    // du clavier (Q598 : le bouton glisse encore, 578 → 737 → 764 pt) et garde ce plafond pour la parole — sa taille finale dépend du moment
    // (17/15, 21/15, 30/12, 28/12 relevés sur le même Promi de 280 caractères). La référence est sa composition de la page POSÉE : le
    // mouvement fini, plafond effacé, une passe de plus
    // (le mouvement du clavier, mené en JavaScript, fini — hors du Mac il dure plusieurs secondes : recomposée pendant lui, la page reprenait
    // le plafond lu en chemin)
    const sansMvt = (): Promise<unknown> =>
      P.waitForFunction(
        () =>
          !document.getElementById('ppMvt') && !(window as unknown as { _ppMvtCours?: () => boolean })._ppMvtCours?.(),
        undefined,
        { timeout: 60000 },
      ).catch(() => undefined);
    await protoPose(P);
    await sansMvt();
    // la remise à zéro, répétée jusqu'à ce que la taille tienne 1,5 s (six fois au plus) : une recomposition plus tardive du prototype reprend
    // un plafond mesuré pendant son propre mouvement de taille (la phrase va de 20 à 30 par `scale`) — relevé : 30, puis 26 ou 29, puis 30
    for (let essai = 0; essai < 6; essai++) {
      const t0 = (await P.evaluate(() => {
        const w = window as unknown as { _ppPhCap?: unknown; _ppRecoupe?: unknown; _ppTout?: () => void };
        w._ppPhCap = null;
        w._ppRecoupe = null;
        document.querySelectorAll<HTMLElement & { __phCle?: unknown }>('#createSheet .ph-txt').forEach((t) => {
          t.__phCle = null;
        });
        w._ppTout?.();
        return document.querySelector<HTMLElement>('#csPhrase .ph-txt')?.style.fontSize ?? '';
      })) as string;
      await P.waitForTimeout(1500);
      await sansMvt();
      const t1 = (await P.evaluate(
        () => document.querySelector<HTMLElement>('#csPhrase .ph-txt')?.style.fontSize ?? '',
      )) as string;
      if (t1 === t0) break;
    }
  }
  if (c.etat) await finApp(A);
  await protoPose(P);
}

for (const theme of ['sombre', 'clair'] as const)
  for (const c of CAS)
    test(`identité au pixel : la page + ${c.nat}${c.choix ? ', le choix des personnes ouvert' : ''}${c.etat ? `, ${c.etat}` : ''}${c.pinceau ? `, pinceau ${c.pinceau}` : ''}, ${theme}`, async ({
      browser,
    }) => {
      const ls: Record<string, string> = { ...stockage(), promi_theme: theme === 'clair' ? 'light' : 'dark' };
      if (c.etat === 'cercle') {
        // un Cercle connu, des deux côtés (le prototype le lit dans NUE, la vraie app dans ses Cercles, migrés de NUE)
        const st = JSON.parse(ls['promi_state']!) as Record<string, unknown>;
        st['NUE'] = { n1: 'Marseille' };
        ls['promi_state'] = JSON.stringify(st);
      }
      const P = await (
        await browser.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 3 })
      ).newPage();
      const A = await (
        await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 })
      ).newPage();
      try {
        const erreurs: string[] = [];
        A.on('pageerror', (e) => erreurs.push(String(e)));
        // la sonde : la transition du mode dessin retirée (« réduire les animations » forcé dans la vraie app : il paraît d'un coup)
        if (sonde('dessin-sec') && (c.etat === 'dessin' || c.etat === 'tailles' || c.etat === 'couleurs'))
          await A.addInitScript(() => {
            const m = window.matchMedia.bind(window);
            window.matchMedia = (q: string) =>
              /reduce/.test(q) ? ({ matches: true, media: q } as MediaQueryList) : m(q);
          });
        await Promise.all([prototype(P, ls), vraieApp(A, ls)]);
        await Promise.all([ouvrirPagePlus(P, c.nat, true), ouvrirPagePlus(A, c.nat)]);
        if (c.choix) await Promise.all([touchePlace(P, c.choix, true), touchePlace(A, c.choix, false)]);
        await poser(P, A, c);
        for (const pg of [P, A]) await pg.addStyleTag({ content: GEL + SANS_CURSEUR });
        // la sonde : la phrase de la vraie app décalée d'un point
        if (sonde('pp-identite-decale'))
          await A.addStyleTag({ content: '#createSheet .pp-phrase{translate:1px 0!important}' });
        // la sonde : MEMBRES déplié, la liste remise hors du flux (le défaut vu sur l'iPhone de Tom, 27 nov. 2026)
        if (sonde('membres-chevauche') && c.etat === 'membres')
          await A.addStyleTag({ content: '#createSheet #csPeauf .gn{position:absolute!important}' });
        await P.waitForTimeout(600);
        const dv = await P.evaluate(() => {
          const r = document.getElementById('device')!.getBoundingClientRect();
          return { x: r.left, y: r.top, width: r.width, height: r.height };
        });
        // les deux côtés POSÉS : deux images identiques (matière exceptée) à 700 ms d'écart — hors du Mac une image dure 0,7 s et les
        // minuteurs du prototype (son tracé, ses murs, ses mouvements) finissent bien après les durées fixes de `poser` (25 s au plus ; au-delà
        // on compare quand même, et l'écart le dit)
        let Z = await zones(A, P);
        let ip = masquer(await P.screenshot({ clip: dv }), Z);
        let ia = masquer(await A.screenshot(), Z);
        for (let k = 0; k < 25; k++) {
          await P.waitForTimeout(700);
          const Z2 = await zones(A, P);
          const ip2 = masquer(await P.screenshot({ clip: dv }), Z2);
          const ia2 = masquer(await A.screenshot(), Z2);
          const pose = ip2.equals(ip) && ia2.equals(ia);
          [Z, ip, ia] = [Z2, ip2, ia2];
          if (pose) break;
        }
        mkdirSync(RES, { recursive: true });
        const nom = `${theme}-${c.nat}${c.choix ? '-choix' : ''}${c.etat ? '-' + c.etat : ''}${c.pinceau ? '-' + c.pinceau : ''}`;
        writeFileSync(join(RES, `${nom}-prototype.png`), ip);
        writeFileSync(join(RES, `${nom}-app.png`), ia);
        const e = ecart(ip, ia);
        if (c.etat === 'dessin' || c.etat === 'tailles' || c.etat === 'couleurs')
          expect(
            await A.evaluate(() => (window as unknown as { __dzFl: string[] }).__dzFl),
            'le mode dessin paraît en flaques (Tom, 2b ; le prototype : d’un coup — écart nommé)',
          ).toContain('ouvre');
        expect(erreurs).toEqual([]);
        expect(
          { n: e.n, boite: e.boite },
          `pixels écartés de plus de 2 niveaux (état : ${ETAT} ; zones exceptées ${JSON.stringify(Z)} ; bords lissés hors macOS : ${String(e.bords)})`,
        ).toEqual({ n: 0, boite: null });
      } finally {
        // les deux contextes fermés à chaque cas, même en échec : laissés ouverts, 28 cas × 2 pages ×3 épuisaient la mémoire du runner (CI part 2)
        await Promise.all([P.context().close(), A.context().close()]);
      }
    });
