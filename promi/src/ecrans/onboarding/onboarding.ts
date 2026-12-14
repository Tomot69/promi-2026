/**
 * L'ONBOARDING (lot 9, C-380) — le port de `lot-ONB-V20` du prototype v214b, écran par écran. Il ne paraît qu'au tout premier lancement (le
 * verrou, C-073 : `premierLancement`) ; un état qui porte quelque chose n'est jamais lu ni écrit par lui.
 *
 * ÉTAPE 2a — LA PREMIÈRE PAGE : « Toi, c’est [ton prénom] ? »
 *  · L'arrivée (C-141, transition 1) : le fond de la Toile, plein ; la Toile se découvre EN FLAQUES (1,1 s) quand le démarrage a fini son travail
 *    (trois images de moins de 25 ms de suite, 2,5 s au plus) ; puis le mot-marque, puis la phrase s'écrivent (le tracé des lettres, C-125).
 *  · Le champ est invisible ; toucher la phrase ouvre le clavier DANS le geste du doigt (`ouvrirClavier`, la seule porte du focus).
 *  · La place à exemple : la douceur de la page + (C-282 : « page + et onboarding, le même code ») — à la première lettre l'exemple part en
 *    150 ms et la lettre paraît tout de suite ; vidée, la place se détrace et l'exemple revient en se traçant.
 *  · « → » paraît quand un prénom est écrit, 14 pt sous la phrase ; Retour ou « → » valident. Aucun emoji (C-129) ; 24 caractères au plus.
 * À la validation (v153, C-164) le champ perd le focus : le clavier se ferme ; la page de la parole attend qu'il soit redescendu.
 *
 * ÉTAPE 2b — LA PAGE DE LA PAROLE ET LE PREMIER TRAIT (C-124, C-211, C-212, C-169, C-174, C-237)
 *  · « [Prénom], donc. », « Quid d’un Promi à toi-même ? », puis « Je me promets de [ne plus dire “je commence lundi”] » se tracent l'un après
 *    l'autre ; « de » / « d’ » selon le premier mot (`elision`, C-312 : sans parole, celle de l'exemple), détracé puis tracé quand il change.
 *  · Une parole longue se compose ligne par ligne dans la largeur du contenu (C-180) : au-delà de trois lignes la taille descend jusqu'à 22 px.
 *  · Le trait, son départ et « trace pour planter » n'existent qu'une fois la promesse complétée et le clavier redescendu (C-211) : le trait et
 *    le départ naissent en flaques (700 ms), « Petite ou grande promesse, elle compte. » et le libellé se tracent ; le départ clignote avec le I
 *    de PROMI jusqu'au premier toucher (C-169) ; la parole effacée, tout repart en flaques (300 ms).
 *  · Le trait (× 2, C-174 ; l'onde à 0,5) : le doigt trace sa moitié ; arrivé au milieu, la parole est plantée par le code de la page +
 *    (`magasin.planter`, `facade.planterUne`, la dalle d'avance du moteur, `planteNait` : la naissance et le vol, mêmes temps) ; lâché avant,
 *    le trait revient en 300 ms et rien n'est planté.
 * ⚠ ÉTAPE 2b : « Promi planté ! » et le compte ne sont pas encore portés — la dalle posée, l'accueil reparaît en flaques et l'onboarding est fini.
 */
import './onboarding.css';
import { horloge } from '../../animation/horloge.ts';
import { chargerTrace, changerTexte, type TraceLettres } from '../../animation/trace/trace.ts';
import { ouvrirClavier } from '../../animation/trace/retour.ts';
import { passageFlaques, masqueFlaques, type ControlePassage } from '../../animation/flaques/passage.ts';
import { calerPhase } from '../../animation/phase.ts';
import { creerDouceur } from '../page-plus/douceur.ts';
import { planteNait } from '../page-plus/naissance.ts';
import { onde, cheminOnde, type Onde } from '../page-plus/onde.ts';
import { ruban, chevron, ORANGE_DEPART } from '../page-plus/trait.ts';
import { champSansEmoji, sansEmoji } from '../../metier/emoji.ts';
import { elision } from '../../metier/elision.ts';
import { palette } from '../../design/jetons.ts';
import { REF_L } from '../../design/taille.ts';
import { ajuste } from '../../metier/pelote-couleurs.ts';
import type { Magasin } from '../../etat/magasin.ts';
import type { Facade } from '../../moteur/facade.ts';
import { el, surToucher } from '../commun.ts';
import { TEXTES_ONBOARDING as T } from '../../textes/onboarding.ts';

export interface Onboarding {
  /** l'onboarding est à l'écran */
  actif(): boolean;
  /** pour les tests : la page, le prénom, la parole, la page posée (naissance et tracés finis), l'invite à tracer */
  etat(): { page: Page; prenom: string; parole: string; pose: boolean; invite: boolean; plantee: boolean };
}
type Page = 'prenom' | 'parole' | 'fini';

/** le fond de la Toile vide sous l'onboarding (le prototype : `#DFCAA4` en clair, la seiche en sombre) */
const FOND = { clair: '#DFCAA4', sombre: palette.seiche10 } as const;
/** l'arrivée : la Toile se découvre en 1,1 s (C-141) ; la sortie sur l'accueil : 0,9 s (C-141 ⑤) */
const NAISSANCE = 1100;
const SORTIE = 900;

/**
 * LE TRAIT DE L'ONBOARDING (v157, C-174 ; v163 : l'onde à 0,5, figée) — celui d'une fiche par défaut, × 2 vers le bas : épaisseur, chevron, points (rayon
 * et pas) et amplitude × 2 × 0,5, la base reposée pour que le haut de l'encre tombe au même point (le calcul du prototype, `_onbTraitCotes`).
 */
const TR = (() => {
  const E = 2;
  const K = 0.5;
  const W = REF_L;
  const CX = W * 0.11;
  const ON = (b: number, a: number): Onde => onde(b, a, W, 1.5);
  const haut = (b: number, a: number, rr: number, esp: number, ep: number): number => {
    const y = ON(b, a);
    let h = 1e9;
    for (let x = CX + esp * 1.3; x < W - rr; x += esp) h = Math.min(h, y(x) - rr);
    const k = ep / 10;
    const ang = Math.atan2(y(CX + 8) - y(CX - 8), 16);
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    for (const q of [
      [-7 * k, -10 * k],
      [6 * k, 0],
      [-7 * k, 10 * k],
    ] as const)
      h = Math.min(h, y(CX) + q[0] * s + q[1] * c - 3 * k);
    h = Math.min(h, y(0) - 1.1 * ep);
    return h;
  };
  let base = 70;
  let amp = 36;
  let ep = 10;
  let rr = 4.5;
  let esp = 18;
  const h0 = haut(base, amp, rr, esp, ep);
  amp *= E * K;
  ep *= E;
  rr *= E;
  esp *= E;
  base += h0 - haut(base, amp, rr, esp, ep);
  return { base, amp, ep, rr, esp, ht: 118 * E, cx: CX, mid: W / 2 };
})();

function reduit(): boolean {
  try {
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}
function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);
}

export function monterOnboarding(dv: HTMLElement, magasin: Magasin, facade: Facade, fini: () => void): Onboarding {
  const h = horloge();
  const trace = (): TraceLettres | null => {
    try {
      return chargerTrace();
    } catch {
      return null;
    }
  };
  let page: Page = 'prenom';
  let prenom = '';
  let parole = '';
  let pose = false;
  /** la page de la parole s'écrit (ses textes se tracent) : la phrase n'est pas recomposée sous son tracé */
  let enTrace = false;
  let plantee = false;
  let depuis = h.maintenant();
  const clair = (): boolean => dv.classList.contains('light');

  // ── la page ──
  const v = el('div', { id: 'onbV' });
  const mm = el('div', { class: 'onbv-a onbv-mm' });
  mm.textContent = T.marque;
  const mi = document.createElement('i');
  mi.textContent = T.marqueI;
  mm.appendChild(mi);
  const dit = el('div', { class: 'onbv-a onbv-dit', id: 'onbDit' });
  const quid = el('div', { class: 'onbv-a onbv-quid', id: 'onbQuid' });
  const ph = el('div', { class: 'onbv-a onbv-ph', id: 'onbPh' });
  const sous = el('div', { class: 'onbv-a onbv-sous', id: 'onbSous' });
  sous.textContent = T.sous;
  const su = el('div', { class: 'onbv-a onbv-suite', id: 'onbSuite', role: 'button', 'aria-label': T.suiteAria });
  su.textContent = T.suite;
  const tt = el('div', { class: 'onbv-a onbv-trace', id: 'onbTrace' });
  tt.textContent = T.trace;
  const cvT = el('canvas', { class: 'onbv-a onbv-trait', id: 'onbTrait', 'aria-label': T.traceAria });
  const cvD = el('canvas', { class: 'onbv-a onbv-trait onbv-dep', id: 'onbDepart', 'aria-hidden': 'true' });
  const inp = el('input', {
    class: 'onbv-a onbv-in',
    id: 'onbIn',
    autocomplete: 'off',
    autocorrect: 'off',
    autocapitalize: 'words',
    spellcheck: 'false',
    enterkeyhint: 'done',
    'aria-label': T.champAria,
  });
  inp.maxLength = 24;
  for (const e of [dit, quid, sous, su, tt, cvT, cvD]) e.style.display = 'none';
  v.append(mm, dit, quid, ph, sous, su, tt, cvT, cvD, inp);
  dv.classList.add('onb-actif');
  dv.appendChild(v);

  const aFocus = (): boolean => document.activeElement === inp;
  const W = (): number => v.offsetWidth || TR.mid * 2;
  /** l'ancrage du haut de l'écran (T0) : le mot-marque y est posé 14 pt plus bas */
  const A = (): number => mm.offsetTop - 14;

  // ── la phrase ──
  /** une place à exemple, marquée comme une place de la page + (`data-ph`, `ph-vide`, `ph-caret`) : la douceur la lit */
  function pastille(val: string, ex: string, cle: string, role: string): string {
    const car = aFocus() ? '<span class="onbv-car ph-caret"></span>' : '';
    if (!val.trim()) {
      const i0 = ex.indexOf(' ');
      const tete = i0 < 0 ? ex : ex.slice(0, i0);
      const reste = i0 < 0 ? '' : ex.slice(i0);
      return `<span class="onbv-pm ph-vide" data-ph="${cle}" data-onb="${role}"><span style="white-space:nowrap">${car}${esc(tete)}</span>${esc(reste)}</span>`;
    }
    return `<span class="onbv-pm" data-ph="${cle}" data-onb="${role}">${esc(val.trim())}${car}</span>`;
  }
  /** la liaison de la parole (C-312 : sans parole, celle de l'exemple) */
  const liaison = (): string => (elision(parole.trim() ? parole : T.exempleParole) === 'd’' ? T.dApostrophe : T.de);
  /**
   * LA PAROLE COMPOSÉE LIGNE PAR LIGNE (v160c, C-180 ; le prototype : `composeParole`) — dans la largeur du contenu : coupe aux espaces, chaque
   * ligne remplie (seule la dernière courte), un mot trop long coupé à la largeur, chaque ligne insécable ; au-delà de trois lignes la taille descend
   * d'1 px à la fois (35 → 22) ; à 22 px autant de lignes que la place en laisse au-dessus du trait ; au-delà, une coupe propre : le premier mot, « … »,
   * puis la fin de la parole.
   */
  function composer(): void {
    const f = aFocus();
    const pre = liaison();
    const MOTS = parole.trim().split(/\s+/);
    const Wl = ph.clientWidth || W() - 48;
    const PAD = 24;
    const CAR = 5;
    const ELL = '…';
    const k = (): number => ph.getBoundingClientRect().width / (ph.offsetWidth || 1) || 1;
    const mesure = (fs: number): { pb: number; pre: number; esp: number; ell: number; w: number[] } => {
      ph.style.setProperty('font-size', `${String(fs)}px`);
      ph.style.setProperty('line-height', `${((66 * fs) / 35).toFixed(2)}px`);
      ph.style.setProperty('letter-spacing', `${((-1.05 * fs) / 35).toFixed(3)}px`);
      const m = document.createElement('div');
      m.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap;pointer-events:none';
      let hm = `<span class="onbv-pb">${esc(T.jeMePromets)}</span><span data-m="pre">\u00a0${esc(pre.replace(' ', '\u00a0'))}</span><span data-m="esp">x x</span><span data-m="xx">xx</span><span data-m="ell">${ELL}</span>`;
      MOTS.forEach((w, i) => {
        hm += `<span data-m="w${String(i)}">${esc(w)}</span>`;
      });
      m.innerHTML = hm;
      ph.appendChild(m);
      const kk = k();
      const r: Record<string, number> = {};
      const ws: number[] = [];
      const pb = (m.firstChild as HTMLElement).getBoundingClientRect().width / kk;
      m.querySelectorAll<HTMLElement>('[data-m]').forEach((e) => {
        const n = e.dataset['m']!;
        const x = e.getBoundingClientRect().width / kk;
        if (n.startsWith('w')) ws[+n.slice(1)] = x;
        else r[n] = x;
      });
      m.remove();
      return { pb, pre: r['pre']!, esp: r['esp']! - r['xx']!, ell: r['ell']!, w: ws };
    };
    const largeur = (t: string): number => {
      const m = document.createElement('span');
      m.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap';
      m.textContent = t;
      ph.appendChild(m);
      const x = m.getBoundingClientRect().width / k();
      m.remove();
      return x;
    };
    const decoupe = (w: string, place: number): number => {
      const m = document.createElement('span');
      m.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap';
      ph.appendChild(m);
      const kk = k();
      let n = 1;
      for (let j = 1; j <= w.length; j++) {
        m.textContent = w.slice(0, j);
        if (m.getBoundingClientRect().width / kk <= place) n = j;
        else break;
      }
      m.remove();
      return Math.max(1, n);
    };
    const compose = (r: ReturnType<typeof mesure>, d0: number): Array<{ tete: boolean; mots: string[] }> => {
      const L: Array<{ tete: boolean; mots: string[] }> = [];
      let cur: string[] = [];
      let x = r.pb + r.pre;
      let debut = true;
      let i = 0;
      let M = MOTS.slice(d0);
      let larg = r.w.slice(d0);
      if (d0 > 0) {
        M = [MOTS[0]!, ELL, ...M];
        larg = [r.w[0]!, r.ell, ...larg];
      }
      const ferme = (): void => {
        L.push({ tete: debut, mots: cur });
        cur = [];
        debut = false;
        x = 0;
      };
      while (i < M.length) {
        const w = M[i]!;
        const lw = larg[i]! + (i === M.length - 1 ? CAR : 0);
        const besoin = cur.length ? r.esp + lw : PAD + lw;
        if (x + besoin <= Wl) {
          cur.push(w);
          x += besoin;
          i++;
          continue;
        }
        if (cur.length || debut) {
          ferme();
          continue;
        }
        const n = decoupe(w, Wl - PAD - (i === M.length - 1 ? CAR : 0));
        cur.push(w.slice(0, n));
        M[i] = w.slice(n);
        larg[i] = largeur(M[i]!);
        ferme();
      }
      if (cur.length || debut) ferme();
      return L;
    };
    const maxLignes = (fs: number): number => {
      const haut = quid.offsetTop + quid.offsetHeight + 32;
      const soH = sous.style.display !== 'none' ? sous.offsetHeight : 0;
      // la place du trait : sa cote de référence, ou plus haut sur un écran court (T0 : son départ au-dessus de l'ancrage du bas)
      const zMax = Math.min(A() + 646, v.offsetHeight - 34 - 110);
      return Math.max(3, Math.floor((zMax - 84 - soH - 40 - haut) / ((66 * fs) / 35)));
    };
    let fs = 35;
    let r = mesure(fs);
    let L = compose(r, 0);
    // T0 (un écran étroit) : la tête « Je me promets de » tient sur sa ligne — la taille descend d'abord pour elle
    while (r.pb + r.pre > Wl && fs > 22) {
      fs--;
      r = mesure(fs);
      L = compose(r, 0);
    }
    while (L.length > 3 && fs > 22) {
      fs--;
      r = mesure(fs);
      L = compose(r, 0);
    }
    const ML = maxLignes(fs);
    let d0 = 0;
    if (L.length > ML) {
      d0 = 1;
      while (L.length > ML && d0 < MOTS.length - 1) {
        d0++;
        L = compose(r, d0);
      }
    }
    let hm = '';
    L.forEach((l, j) => {
      const der = j === L.length - 1;
      const tete = l.tete
        ? `<span class="onbv-pb">${esc(T.jeMePromets)}</span>\u00a0<span class="onbv-de">${esc(pre.replace(' ', '\u00a0'))}</span>`
        : '';
      const car = der ? `<span class="onbv-car ph-caret"${f ? '' : ' style="visibility:hidden"'}></span>` : '';
      const pm = l.mots.length
        ? `<span class="onbv-pm"${j === 0 || (j === 1 && !L[0]!.mots.length) ? ' data-ph="titre"' : ''} data-onb="parole">${esc(l.mots.join(' '))}${car}</span>`
        : '';
      hm += `<span class="onbv-ligne" style="display:block;white-space:nowrap">${tete}${pm}</span>`;
    });
    ph.innerHTML = hm;
    ph.dataset['taille'] = String(fs);
    ph.dataset['lignes'] = String(L.length);
    ph.dataset['coupe'] = String(d0);
  }
  function peindre(): void {
    if (page === 'prenom') {
      ph.innerHTML = `${esc(T.toi)}<span style="white-space:nowrap">${pastille(prenom, T.exemplePrenom, 'nom', 'prenom')}${T.fin}</span>`;
    } else {
      for (const p of ['font-size', 'line-height', 'letter-spacing']) ph.style.removeProperty(p);
      delete ph.dataset['taille'];
      delete ph.dataset['lignes'];
      delete ph.dataset['coupe'];
      if (parole.trim()) composer();
      else
        ph.innerHTML = `<span class="onbv-pb">${esc(T.jeMePromets)}</span> <span class="onbv-de">${liaison()}</span>${pastille('', T.exempleParole, 'titre', 'parole')}`;
    }
    placer();
  }
  /** la liaison qui change (« de » ↔ « d’ ») se détrace puis se trace (C-279, le prototype : `_retour.liaison`) */
  let deVu = '';
  function liaisonDouce(): void {
    const de = ph.querySelector<HTMLElement>('.onbv-de');
    if (!de) return;
    const neuf = de.textContent ?? '';
    const ancien = deVu;
    deVu = neuf;
    if (ancien && ancien.trim() !== neuf.trim() && pose && !enTrace) {
      de.textContent = ancien;
      changerTexte(de, ancien, neuf);
    }
  }

  // ── les cotes : elles se DÉRIVENT des bas réels (§8 : un texte qui passe à la ligne), sur l'ancrage du haut (T0) ──
  let zoneY = 0;
  function placer(): void {
    const a = A();
    if (page === 'prenom') {
      su.style.left = '';
      su.style.top = `${String(ph.offsetTop + ph.offsetHeight + 14)}px`;
      su.style.display = page === 'prenom' && prenom.trim() ? 'block' : 'none';
      return;
    }
    // les cotes du prototype : 144 pt sous l'ancrage, puis 16 · 32 · 40 pt d'air, le trait 84 pt sous « Petite ou grande promesse » (50 + 34),
    // entre 550 et 646 pt sous l'ancrage (590 et 686 à la référence)
    const textes = dit.offsetHeight + quid.offsetHeight + ph.offsetHeight + sous.offsetHeight;
    const haut0 = a + 144;
    const z0 = Math.max(a + 550, Math.min(a + 646, Math.round(haut0 + textes + 16 + 32 + 40 + 84)));
    // T0 (un écran court) : le départ du trait (≈ 110 pt sous sa cote) reste au-dessus de l'ancrage du bas. S'il sortirait, le bloc remonte
    // d'abord (jamais à moins de 16 pt sous le mot-marque), puis l'air entre les blocs se resserre ; à 390 × 844, rien ne change.
    const plafondZone = v.offsetHeight - 34 - 110;
    let haut = haut0;
    let g = 1;
    if (z0 > plafondZone) {
      let manque = z0 - plafondZone;
      const m1 = Math.max(0, Math.min(manque, haut0 - (mm.offsetTop + mm.offsetHeight + 16)));
      haut -= m1;
      manque -= m1;
      if (manque > 0) g = Math.max(0, 1 - manque / (16 + 32 + 40 + 34));
    }
    dit.style.top = `${String(haut)}px`;
    quid.style.top = `${String(haut + dit.offsetHeight + 16 * g)}px`;
    ph.style.top = `${String(haut + dit.offsetHeight + 16 * g + quid.offsetHeight + 32 * g)}px`;
    const bas = ph.offsetTop + ph.offsetHeight;
    sous.style.top = `${String(bas + 40 * g)}px`;
    zoneY = z0 > plafondZone ? Math.round(bas + 40 * g + sous.offsetHeight + 50 + 34 * g) : z0;
    // T0 (un écran étroit) : le libellé se cale à la marge de droite plutôt que de sortir
    tt.style.left = '';
    if (tt.style.display !== 'none' && tt.offsetLeft + tt.offsetWidth > W())
      tt.style.left = `${String(Math.max(24, W() - 24 - tt.offsetWidth))}px`;
    cvT.style.top = `${String(zoneY)}px`;
    cvD.style.top = `${String(zoneY)}px`;
    tt.style.top = `${String(zoneY - 34)}px`;
    const plein = !!parole.trim() && aFocus();
    su.style.display = plein && !plantee ? 'block' : 'none';
    if (plein) {
      // v158 (C-176, Q567) : « → » prend la place LIBRE la plus proche de la sienne, lue sur les lignes réelles des textes, 6 pt d'air
      const Dv = v.getBoundingClientRect();
      const kk = Dv.width / (v.offsetWidth || 1) || 1;
      const lignes: number[][] = [];
      for (const e of [ph, sous, tt, dit, quid]) {
        if (e.style.display === 'none') continue;
        const rg = document.createRange();
        rg.selectNodeContents(e);
        for (const q of rg.getClientRects())
          if (q.width > 1)
            lignes.push([
              (q.left - Dv.left) / kk,
              (q.top - Dv.top) / kk,
              (q.right - Dv.left) / kk,
              (q.bottom - Dv.top) / kk,
            ]);
      }
      const H = 52;
      const M = 6;
      const voulu = bas + 40 * g + sous.offsetHeight + 16;
      const plafond = zoneY - 38;
      const sol = zoneY - 38 + 19;
      const libre = (x0: number, t: number): boolean =>
        lignes.every((l) => !(l[2]! > x0 - M && l[0]! < x0 + H + M && l[3]! > t - M && l[1]! < t + H + M)) &&
        t + H <= sol;
      const xd = W() - 24 - H;
      let best: number | null = null;
      let col = xd;
      for (let d = 0; d <= 260 && best === null; d++) {
        if (libre(xd, voulu - d)) best = voulu - d;
        else if (libre(xd, voulu + d)) best = voulu + d;
      }
      if (best === null) {
        col = 24;
        for (let d = 0; d <= 260 && best === null; d++) if (libre(24, plafond - d)) best = plafond - d;
      }
      if (best !== null) {
        su.style.top = `${String(best)}px`;
        su.style.left = col === xd ? '' : `${String(col)}px`;
      }
    }
  }

  // C-282 : la place qui porte un exemple — la douceur de la page +, le même code
  const douceur = creerDouceur({
    txt: ph,
    hote: v,
    h,
    trace,
    vivante: () => pose && !enTrace && page !== 'fini' && h.maintenant() - depuis >= 600,
    cle: () => page,
  });
  function repeindre(): void {
    if (enTrace) return;
    const a = douceur.avant();
    peindre();
    douceur.apres(a);
    if (page === 'parole') liaisonDouce();
  }

  // ── la saisie ──
  champSansEmoji(inp);
  inp.addEventListener('input', () => {
    const s = sansEmoji(inp.value);
    if (s !== inp.value) inp.value = s;
    if (page === 'prenom') prenom = inp.value;
    else if (page === 'parole') parole = inp.value;
    repeindre();
  });
  inp.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      suite();
    }
  });
  inp.addEventListener('focus', repeindre);
  inp.addEventListener('blur', repeindre);
  function focus(): void {
    inp.value = page === 'prenom' ? prenom : parole;
    if (page === 'prenom') inp.maxLength = 24;
    else inp.removeAttribute('maxlength');
    inp.setAttribute('autocapitalize', page === 'prenom' ? 'words' : 'none');
    ouvrirClavier(inp);
  }
  // un toucher sur la phrase ouvre le clavier, dans le geste du doigt ; ailleurs, la parole écrite, il le referme
  surToucher(v, (ev) => {
    if (!pose || page === 'fini' || plantee) return;
    const t = ev.target as Element | null;
    if (t?.closest('#onbSuite, #onbTrait')) return;
    if (t?.closest('.onbv-pm, #onbPh, #onbDit')) {
      if (page === 'prenom' || ph.style.visibility !== 'hidden') focus();
    } else if (page === 'parole' && aFocus() && parole.trim()) inp.blur();
  });
  surToucher(su, () => {
    suite();
  });
  function suite(): void {
    if (page === 'prenom') {
      const p = sansEmoji(prenom).trim();
      if (!p) {
        focus();
        return;
      }
      prenom = p;
      magasin.choisirPrenom(p);
      inp.blur();
      apresClavier(allerParole);
    } else if (page === 'parole') {
      if (!parole.trim()) {
        focus();
        return;
      }
      inp.blur();
    }
  }
  /** v153 (C-164) : attendre que le clavier soit redescendu (la hauteur visible revenue, stable 160 ms ; 1,6 s au plus) */
  function apresClavier(fn: () => void): void {
    const vv = window.visualViewport;
    const t0 = h.maintenant();
    let dernier = t0;
    const ouvert = (): boolean => (vv ? vv.height * (vv.scale || 1) : innerHeight) < innerHeight - 60;
    if (!vv || !ouvert()) {
      fn();
      return;
    }
    const onR = (): void => {
      dernier = h.maintenant();
    };
    vv.addEventListener('resize', onR);
    const veille = (): void => {
      const n = h.maintenant();
      if (n - t0 > 1600 || (!ouvert() && n - dernier >= 160)) {
        vv.removeEventListener('resize', onR);
        fn();
        return;
      }
      h.image(veille);
    };
    h.image(veille);
  }

  // ── l'écriture des textes : préparés d'abord (v170d : aucun calcul pendant l'affichage), puis tracés l'un après l'autre ──
  function preparer(L: HTMLElement[], ok: () => void): void {
    const tl = trace();
    if (!tl || reduit()) {
      ok();
      return;
    }
    const prep = (j: number): void => {
      if (j >= L.length) {
        ok();
        return;
      }
      void tl
        .trace(L[j]!, null, { preparer: true })
        .fin.then(() => {
          prep(j + 1);
        })
        .catch(() => {
          prep(j + 1);
        });
    };
    prep(0);
  }
  function tracer(L: HTMLElement[], ok: () => void): void {
    const tl = trace();
    for (const e of L) e.style.visibility = 'hidden';
    if (!tl || reduit()) {
      for (const e of L) e.style.visibility = 'visible';
      ok();
      return;
    }
    preparer(L, () => {
      const un = (i: number): void => {
        if (i >= L.length) {
          ok();
          return;
        }
        const e = L[i]!;
        e.style.visibility = 'visible';
        tl.trace(e, null, {
          depart: 'h',
          surFin: () => {
            un(i + 1);
          },
        });
      };
      un(0);
    });
  }

  // ── la page de la parole ──
  function allerParole(): void {
    page = 'parole';
    pose = false;
    enTrace = true;
    su.style.display = 'none';
    dit.textContent = `${prenom}${T.donc}`;
    // v125, v149 (C-124) : Promi à la couleur de sa nature, en gras — en sombre, exactement #82AEF8 ; en clair, sa teinte foncée jusqu'à 3:1 sur le fond
    // de la Toile vide (`_teinte.ajuste`, le même calcul)
    const nc = clair() ? ajuste([130, 174, 248], [223, 202, 164], 3) : [130, 174, 248];
    const col = `rgb(${nc.map((x) => String(Math.round(x))).join(', ')})`;
    quid.innerHTML = `${esc(T.quidAvant)}<i class="onbv-nat" data-n="promi">${esc(T.promi)}</i>${esc(T.quidApres)}<span style="white-space:nowrap">${esc(T.toiMeme)}</span>`;
    const nat = quid.querySelector<HTMLElement>('.onbv-nat')!;
    nat.style.color = col;
    nat.style.setProperty('-webkit-text-fill-color', col);
    for (const e of [dit, quid, sous]) e.style.display = 'block';
    sous.style.visibility = 'hidden';
    for (const e of [dit, quid, ph]) e.style.visibility = 'hidden';
    peindre();
    deVu = ph.querySelector('.onbv-de')?.textContent ?? '';
    tracer([dit, quid], () => {
      tracer([ph], () => {
        enTrace = false;
        pose = true;
        depuis = h.maintenant();
        // le libellé du trait et « Petite ou grande promesse » se préparent pendant qu'on lit (cachés)
        tt.style.visibility = 'hidden';
        tt.style.display = 'block';
        preparer([sous, tt], () => {
          if (!invite) tt.style.display = 'none';
          tt.style.visibility = 'visible';
        });
        veille = h.intervalle(veilleInvite, 50);
      });
    });
  }

  // ── l'invite à tracer (C-211, la règle de la page + C-209) ──
  let veille: number | null = null;
  let invite = false;
  let sortie = false;
  let vvH = 0;
  let vvT = 0;
  let departTouche = false;
  function veilleInvite(): void {
    if (page !== 'parole' || plantee) return;
    const vv = window.visualViewport;
    const hv = vv ? vv.height : innerHeight;
    const n = h.maintenant();
    if (Math.abs(hv - vvH) > 0.5) {
      vvH = hv;
      vvT = n;
    }
    if (!parole.trim()) {
      if (invite) retireInvite();
      return;
    }
    if (invite || sortie || enTrace) return;
    if (aFocus()) return;
    if (vv && vv.height < innerHeight - 40) return;
    if (n - vvT < 160) return;
    montreInvite();
  }
  function montreInvite(): void {
    invite = true;
    departTouche = false;
    for (const e of [cvT, cvD, tt]) e.style.display = 'block';
    placer();
    peindreTrait();
    clignote(true);
    if (!reduit())
      for (const c of [cvT, cvD])
        masqueFlaques(c, {
          mode: 'ouvre',
          duree: 700,
        });
    // « Petite ou grande promesse » et « trace pour planter » se tracent avec le trait (v196, C-266 : dans la même image)
    const tl = trace();
    for (const e of [sous, tt]) {
      e.style.visibility = 'visible';
      if (tl && !reduit()) tl.trace(e, null, { depart: 'h' });
    }
  }
  function retireInvite(): void {
    invite = false;
    sortie = true;
    clignote(false);
    const fin = (): void => {
      sortie = false;
      if (invite) return;
      for (const e of [cvT, cvD, tt]) e.style.display = 'none';
      sous.style.visibility = 'hidden';
      placer();
    };
    if (reduit()) {
      fin();
      return;
    }
    let n = 0;
    for (const c of [cvT, cvD, tt, sous])
      masqueFlaques(c, {
        mode: 'couvre',
        duree: 300,
        fin: () => {
          if (++n === 4) fin();
        },
      });
  }
  /** le départ clignote avec le I de PROMI (`promiBlink`, la même phase), jusqu'au premier toucher sur le trait (C-169) */
  function clignote(oui: boolean): void {
    cvD.classList.toggle('clignote', oui && !departTouche && !reduit());
    if (!cvD.classList.contains('clignote')) return;
    const cale = (): void => {
      const f = (n: Element): Animation | undefined =>
        n.getAnimations().find((x) => (x as CSSAnimation).animationName === 'promiBlink');
      calerPhase(f(cvD), f(mi));
    };
    cale();
    h.image(() => {
      cale();
      h.image(cale);
    });
  }

  // ── le trait ──
  let prog: number = TR.cx;
  let actif = false;
  const yOnde = (): Onde => onde(TR.base, TR.amp, W(), 1.5);
  function peindreTrait(): void {
    const Wd = W();
    const dpr = 2;
    for (const c of [cvT, cvD])
      if (c.width !== Wd * dpr || c.height !== TR.ht * dpr) {
        c.width = Wd * dpr;
        c.height = TR.ht * dpr;
      }
    const gt = cvT.getContext('2d')!;
    const g = cvD.getContext('2d')!;
    for (const x of [gt, g]) {
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.clearRect(0, 0, Wd, TR.ht);
    }
    const y = yOnde();
    const cPts = clair() ? palette.noir00 : palette.creme95;
    const points = (x0: number): void => {
      gt.fillStyle = cPts;
      for (let x = x0; x < Wd - TR.rr; x += TR.esp) {
        gt.beginPath();
        gt.arc(x, y(x), TR.rr, 0, 6.2832);
        gt.fill();
      }
    };
    g.fillStyle = ORANGE_DEPART;
    g.strokeStyle = ORANGE_DEPART;
    g.lineWidth = TR.ep;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const x = Math.max(TR.cx, Math.min(TR.mid, prog));
    if (x <= TR.cx + 0.5) {
      ruban(g, y, -Wd * 0.03, TR.cx - TR.ep * 0.15, TR.ep * 2.2, TR.ep * 0.15);
      g.fill();
      chevron(g, y, TR.cx, TR.ep);
      points(TR.cx + TR.esp * 1.3);
    } else {
      g.beginPath();
      cheminOnde(g, y, 0, x, Wd);
      g.stroke();
      chevron(g, y, x, TR.ep);
      points(x + TR.esp);
    }
    // le prototype les déclare (les juges : où le trait part, où il arrive)
    cvT.dataset['depart'] = `${String(Math.round(TR.cx))},${String(Math.round(y(TR.cx)))}`;
    cvT.dataset['arrivee'] = `${String(TR.mid)},${String(Math.round(y(TR.mid)))}`;
  }
  const loc = (e: PointerEvent): { x: number; y: number } => {
    const r = cvT.getBoundingClientRect();
    const s = r.width / W();
    return { x: (e.clientX - r.left) / s, y: (e.clientY - r.top) / s };
  };
  cvT.addEventListener('pointerdown', (e) => {
    if (plantee || page !== 'parole' || !invite) return;
    if (!departTouche) {
      departTouche = true;
      cvD.classList.remove('clignote');
    }
    if (!parole.trim()) {
      focus();
      e.preventDefault();
      return;
    }
    if (aFocus()) inp.blur();
    const p = loc(e);
    const y = yOnde();
    if (p.x > W() * 0.3 || Math.abs(p.y - y(p.x)) > 48) return;
    actif = true;
    prog = Math.max(TR.cx, p.x);
    try {
      cvT.setPointerCapture(e.pointerId);
    } catch {
      /* rien */
    }
    peindreTrait();
    e.preventDefault();
  });
  cvT.addEventListener('pointermove', (e) => {
    if (!actif) return;
    const p = loc(e);
    const y = yOnde();
    if (Math.abs(p.y - y(Math.min(W(), Math.max(0, p.x)))) < 52 && p.x > prog - 24 && p.x < prog + 90)
      prog = Math.max(prog, Math.min(TR.mid, p.x));
    peindreTrait();
    if (prog >= TR.mid - 2) {
      actif = false;
      prog = TR.mid;
      peindreTrait();
      planter();
    }
  });
  const lache = (): void => {
    if (!actif) return;
    actif = false;
    // un trait lâché avant le milieu revient : rien n'est planté
    const p0 = prog;
    const t0 = h.maintenant();
    const r = (): void => {
      const u = Math.min(1, (h.maintenant() - t0) / 300);
      prog = p0 + (TR.cx - p0) * u;
      peindreTrait();
      if (u < 1) h.image(r);
    };
    r();
  };
  cvT.addEventListener('pointerup', lache);
  cvT.addEventListener('pointercancel', lache);

  // ── planter : le code de la page + (la dalle d'avance du moteur, la naissance et le vol, mêmes temps) ──
  function planter(): void {
    if (plantee) return;
    plantee = true;
    su.style.display = 'none';
    const titre = parole.trim();
    const id = magasin.etat().compteurs.nid;
    const k = dv.getBoundingClientRect().width / (dv.offsetWidth || 1) || 1;
    const E = Math.min(2, window.devicePixelRatio || 1) * k;
    const w0 = 241;
    const pre = facade.dalleAvenir(id, w0 * E, 1e5, { chiche: false, title: titre, who: 'moi' });
    magasin.planter(
      {
        titre,
        who: 'moi',
        chiche: false,
        sens: 'soi',
        avec: '',
        note: '',
        monde: facade.mondeCourant(),
        due: 7,
        dueISO: null,
        cercle: null,
        fichiers: [],
      },
      Date.now(),
    );
    facade.planterUne(id);
    const by = zoneY + yOnde()(TR.mid);
    const cacher = (): void => {
      for (const e of [dit, quid, ph, sous, tt, cvT, cvD, mm]) e.style.visibility = 'hidden';
    };
    if (!pre || reduit()) {
      cacher();
      terminer();
      return;
    }
    planteNait({
      dv,
      facade,
      h,
      id,
      pre,
      bx: TR.mid,
      by,
      w: w0,
      fermer: cacher,
      fin: () => {
        terminer();
      },
    });
  }

  /** la fin provisoire (2a, 2b) : l'accueil reparaît en flaques (C-141 ⑤), le verrou est posé */
  function terminer(): void {
    if (page === 'fini') return;
    page = 'fini';
    su.style.display = 'none';
    if (veille != null) h.annuleMinuteur(veille);
    magasin.finirOnboarding();
    douceur.arrete();
    const part = (): void => {
      v.remove();
      fini();
    };
    if (reduit()) {
      dv.classList.remove('onb-actif');
      part();
      return;
    }
    if (plantee) {
      // la dalle est posée sur la Toile : le chrome de l'accueil paraît en flaques sur elle, la page vide part
      dv.classList.remove('onb-actif');
      v.remove();
      for (const id of ['accPlat', 'accBarre']) {
        const e = document.getElementById(id);
        if (e) masqueFlaques(e, { mode: 'ouvre', duree: SORTIE });
      }
      fini();
      return;
    }
    dv.classList.remove('onb-actif');
    masqueFlaques(v, {
      mode: 'couvre',
      duree: SORTIE,
      fin: (c) => {
        if (!c.arrete) part();
      },
    });
  }

  // ── l'arrivée : la Toile se découvre en flaques, puis le mot-marque et la phrase s'écrivent ──
  peindre();
  for (const e of [mm, ph]) e.style.visibility = 'hidden';
  const montre = (): void => {
    for (const e of [mm, ph]) e.style.visibility = 'visible';
    pose = true;
    depuis = h.maintenant();
  };
  if (reduit()) montre();
  else {
    const voile: ControlePassage = passageFlaques(v, {
      mode: 'ouvre',
      couleur: clair() ? FOND.clair : FOND.sombre,
      duree: NAISSANCE,
      attend: true,
      fin: () => {
        tracer([mm, ph], montre);
      },
    });
    // la page vient de se charger : la Toile naît quand le démarrage a fini son travail (trois images de moins de 25 ms, 2,5 s au plus)
    let pr = 0;
    let tp = 0;
    const t0 = h.maintenant();
    const calme = (t: number): void => {
      if (tp && t - tp < 25) pr++;
      else if (tp) pr = 0;
      tp = t;
      if (pr < 3 && h.maintenant() - t0 < 2500) {
        h.image(calme);
        return;
      }
      voile.lance?.();
    };
    h.image(calme);
  }

  return {
    actif: () => v.isConnected,
    etat: () => ({ page, prenom, parole, pose, invite, plantee }),
  };
}
