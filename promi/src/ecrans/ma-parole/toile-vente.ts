/**
 * LA TOILE DE VENTE (le prototype : lot-CERCLE-TOILE, l. 33661–34200 ; Tom, 12 sept. 2026 : « une Toile de démonstration, générée, dense, riche —
 * ce qu'une Toile peut devenir, pas ce qu'il a ») — l'écran « Ma Parole ! » et « Soutenir Promi » la portent, par le MÊME code (v175, C-217 §5).
 *  · UNE COLLECTION de vraies dalles, rendues par le moteur à leur taille finale (100 px), dans les DOUZE mondes payants (v74), pour trois paroles
 *    de l'utilisateur (une de chaque nature quand elles existent, v55) — bâtie en fond, une dalle par tranche, AU REPOS seulement (v44, v143 :
 *    jamais sous un doigt ni pendant une animation) ; l'ouverture n'en exige que trois (le minimum vital) ;
 *  · DES POSES tirées à chaque ouverture (position, rotation) : 100 dans les mondes qui remplissent et les lignes, mêlés, 16 dans les mondes
 *    ajourés au-dessus, au moins une par monde ; aucune dalle n'est redimensionnée à la pose ;
 *  · la CASCADE d'ouverture (420 ms, le pavage se découvre en diagonale), puis la MUE : toutes les 4,5 s, une dalle change de matière (900 ms).
 * Encre, Gravure, Braille, Sillons posent leur dalle sur un sol de leur couleur (chantier 76, 14 sept. : ici seulement).
 * Sans aucune parole à rendre, il n'y a pas de Toile : l'écran le dit (`false`) et son corps remonte.
 */
import type { Facade } from '../../moteur/facade.ts';
import type { Magasin } from '../../etat/magasin.ts';
import type { Parole } from '../../donnees/schema.ts';
import { horloge } from '../../animation/horloge.ts';
import { estClair } from '../../etat/mode.ts';
import { palette } from '../../design/jetons.ts';

const CADW = 346;
const CADH = 206;
const MONDES = [
  'sillons',
  'gravure',
  'terrazzo',
  'bobinette',
  'ritournelle',
  'madrure',
  'chantourne',
  'ramage',
  'volubilis',
  'guingois',
  'chamade',
  'mascaret',
] as const;
const PLEIN = ['terrazzo', 'ritournelle', 'madrure', 'chantourne', 'guingois', 'chamade', 'ramage'];
const LIGNE = ['sillons', 'gravure'];
const HAUT = ['bobinette', 'volubilis', 'mascaret'];
const N_ID = 3;
const COTE = 100;
const N_PLEIN = 78;
const N_LIGNE = 22;
const N_HAUT = 16;
const MINI = 3;
const PERIODE = 4500;
const MUE = 900;
const CASC = 420;
const DEMARRE_APRES = 1800;
const ENTRE_TRANCHES = 420;

interface Dalle {
  cv: HTMLCanvasElement;
  w: number;
  h: number;
  monde: string;
  id: number;
}
interface Pose {
  k: number;
  x: number;
  y: number;
  r: number;
}

export interface ToileVente {
  /** la Toile sur ce canevas (346 × 206 au rendu ; Soutenir : 346 × 188, sa boîte rogne) ; faux : rien à rendre */
  sur(cv: HTMLCanvasElement, hote: HTMLElement): boolean;
  /** l'écran qui la portait s'est fermé */
  arreter(): void;
}

/** la courbe du prototype (`bez`) : une Bézier (0,32 ; 0,72), inversée sur x par dichotomie */
function bez(t: number): number {
  let lo = 0;
  let hi = 1;
  let u = t;
  for (let i = 0; i < 18; i++) {
    u = (lo + hi) / 2;
    const v = 1 - u;
    const x = 3 * v * v * u * 0.32 + u * u * u;
    if (x < t) lo = u;
    else hi = u;
  }
  const v2 = 1 - u;
  return 3 * v2 * v2 * u * 0.72 + 3 * v2 * u * u + u * u * u;
}

export function monterToileVente(facade: Facade, magasin: Magasin, repos: () => boolean): ToileVente {
  const h = horloge();
  let dpr = Math.min(2, window.devicePixelRatio || 1);
  let COLL: Dalle[] = [];
  let cle = '';
  let todo: Array<{ id: number; m: string }> | null = null;
  let todoI = 0;
  let src: number[] | null = null;
  let depart: number | null = null;
  let jeton = 0;
  let poses: Pose[] = [];
  let off: HTMLCanvasElement | null = null;
  let cv: HTMLCanvasElement | null = null;
  let g: CanvasRenderingContext2D | null = null;
  let hote: HTMLElement | null = null;
  let im: number | null = null;
  let ouvertA = 0;
  let posee = false;
  let prochaine = 0;
  let mue: { i: number; t0: number; p: Pose } | null = null;

  const cleCollection = (): string => {
    const m = facade.mondeCourant();
    return `${m.p}|${String(m.h)}|${estClair() ? 'clair' : 'sombre'}`;
  };
  const paroles = (): Parole[] => magasin.etat().paroles.filter((p) => !p.draft);
  const idsUtiles = (): number[] => paroles().map((p) => p.id);
  const srcValide = (): boolean => {
    if (!src?.length) return true;
    const v = new Set(idsUtiles());
    return src.every((i) => v.has(i));
  };
  function listeAFaire(): Array<{ id: number; m: string }> | null {
    src = null;
    const ids = idsUtiles();
    if (!ids.length || !facade.dalleAbs(ids[0]!)) return null;
    const choisis: number[] = [];
    const pas = Math.max(1, Math.floor(ids.length / N_ID));
    depart ??= Math.floor(Math.random() * ids.length);
    const d = depart;
    // une parole de chaque nature quand elles existent (v55 : sous Ingénu la couleur dit la nature)
    const parN: Record<string, number[]> = { promi: [], chiche: [], nuee: [] };
    for (const p of paroles()) parN[p.nuee ? 'nuee' : p.chiche ? 'chiche' : 'promi']!.push(p.id);
    for (const nt of ['promi', 'chiche', 'nuee']) {
      const L = parN[nt]!;
      if (L.length && choisis.length < N_ID) choisis.push(L[(d + L.length) % L.length]!);
    }
    for (let i = 0; choisis.length < N_ID && i < ids.length; i++) {
      const c = ids[(d + i * pas) % ids.length]!;
      if (!choisis.includes(c)) choisis.push(c);
    }
    src = choisis.slice();
    // un monde chacun D'ABORD (la Toile est composable dès la huitième dalle), puis le reste
    const a: Array<{ id: number; m: string }> = [];
    const b: Array<{ id: number; m: string }> = [];
    for (const m of MONDES) choisis.forEach((id, ii) => (ii === 0 ? a : b).push({ id, m }));
    return a.concat(b);
  }
  const rvb = (hx: string): number[] => [1, 3, 5].map((i) => parseInt(hx.slice(i, i + 2), 16));
  function rendUne(t: { id: number; m: string }): boolean {
    const base = facade.mondeCourant();
    const r = facade.rendreDalle(t.id, COTE * dpr, COTE * dpr, { monde: { m: t.m, p: base.p, h: base.h } });
    if (!r) return false;
    let c = r.cv;
    // Gravure, Braille, Sillons : leurs creux sont transparents — la dalle posée sur un sol de sa couleur (chantier 76), ici seulement
    if (t.m === 'gravure' || t.m === 'braille' || t.m === 'sillons') {
      const p = paroles().find((x) => x.id === t.id);
      const hx = p ? facade.couleurDalle(p) : null;
      if (hx) {
        const cm = rvb(hx);
        const vers = estClair() ? [255, 255, 255] : [32, 25, 8];
        const fond = cm.map((v, i) => Math.round(v + (vers[i]! - v) * 0.55));
        const sil = document.createElement('canvas');
        sil.width = c.width;
        sil.height = c.height;
        const gl = sil.getContext('2d');
        if (gl) {
          const R0 = Math.round(5 * dpr);
          const pasR = Math.max(1, Math.round(R0 / 2));
          for (let ox = -R0; ox <= R0; ox += pasR)
            for (let oy = -R0; oy <= R0; oy += pasR) if (ox * ox + oy * oy <= R0 * R0) gl.drawImage(c, ox, oy);
          gl.globalCompositeOperation = 'source-in';
          gl.fillStyle = `rgb(${fond.join(',')})`;
          gl.fillRect(0, 0, sil.width, sil.height);
          gl.globalCompositeOperation = 'source-over';
          gl.drawImage(c, 0, 0);
          c = sil;
        }
      }
    }
    COLL.push({ cv: c, w: c.width / dpr, h: c.height / dpr, monde: t.m, id: t.id });
    return true;
  }
  function neuve(): void {
    COLL = [];
    cle = cleCollection();
    todo = listeAFaire();
    todoI = 0;
    const j = ++jeton;
    h.minuteur(() => {
      fond(j);
    }, 0);
  }
  /** la collection, au moins trois dalles (le minimum vital), rendues en bloquant ; le reste se fait en fond */
  function batCollection(): number {
    if (cle !== cleCollection() || !srcValide()) neuve();
    if (!todo) {
      todo = listeAFaire();
      todoI = 0;
      if (!todo) return COLL.length;
    }
    while (COLL.length < MINI && todoI < todo.length) rendUne(todo[todoI++]!);
    return COLL.length;
  }
  /** une tranche de fond : une dalle, seulement au repos (aucun doigt, aucune animation, aucun écran qui s'ouvre) */
  function fond(j: number): void {
    if (j !== jeton) return;
    if (!repos()) {
      h.minuteur(() => {
        fond(j);
      }, 350);
      return;
    }
    if (cle !== cleCollection() || !srcValide()) {
      neuve();
      return;
    }
    todo ??= listeAFaire();
    if (todo && todoI < todo.length) {
      rendUne(todo[todoI++]!);
      h.minuteur(() => {
        fond(j);
      }, ENTRE_TRANCHES);
      return;
    }
    // rien à faire : on veille, au cas où le thème ou la palette change
    h.minuteur(() => {
      fond(j);
    }, 1400);
  }
  function tirePoses(): void {
    poses = [];
    if (!COLL.length) return;
    const couche = (mondes: string[], n: number): void => {
      const parM: Record<string, number[]> = {};
      COLL.forEach((d, i) => {
        if (mondes.includes(d.monde)) (parM[d.monde] ??= []).push(i);
      });
      const ms = Object.keys(parM);
      if (!ms.length) return;
      for (let i = 0; i < n; i++) {
        const lm = parM[ms[Math.floor(Math.random() * ms.length)]!]!;
        const k = lm[Math.floor(Math.random() * lm.length)]!;
        const d = COLL[k]!;
        poses.push({
          k,
          x: Math.random() * CADW - d.w / 2,
          y: Math.random() * CADH - d.h / 2,
          r: Math.random() * 6.2832,
        });
      }
    };
    couche(PLEIN.concat(LIGNE), N_PLEIN + N_LIGNE);
    couche(HAUT, N_HAUT);
    // au moins une pose par monde
    for (const w of MONDES) {
      if (poses.some((p) => COLL[p.k]!.monde === w)) continue;
      const cd: number[] = [];
      COLL.forEach((d, i) => {
        if (d.monde === w) cd.push(i);
      });
      if (!cd.length) continue;
      const kk = cd[Math.floor(Math.random() * cd.length)]!;
      const dd = COLL[kk]!;
      poses.splice(Math.min(poses.length, N_PLEIN), 0, {
        k: kk,
        x: Math.random() * CADW - dd.w / 2,
        y: Math.random() * CADH - dd.h / 2,
        r: Math.random() * 6.2832,
      });
    }
  }
  function poseUne(gg: CanvasRenderingContext2D, p: Pose, alpha: number | null): void {
    const d = COLL[p.k];
    if (!d) return;
    gg.save();
    if (alpha != null) gg.globalAlpha = alpha;
    gg.translate(p.x + d.w / 2, p.y + d.h / 2);
    gg.rotate(p.r);
    gg.drawImage(d.cv, -d.w / 2, -d.h / 2, d.w, d.h);
    gg.restore();
  }
  function fondPavage(): void {
    if (!g || !cv || !off) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, cv.width, cv.height);
    g.drawImage(off, 0, 0);
  }
  function prepare(): boolean {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!batCollection() || !cv) return false;
    tirePoses();
    cv.width = Math.round(CADW * dpr);
    cv.height = Math.round(CADH * dpr);
    g = cv.getContext('2d');
    if (!g) return false;
    off = document.createElement('canvas');
    off.width = cv.width;
    off.height = cv.height;
    const go = off.getContext('2d');
    if (!go) return false;
    go.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const p of poses) poseUne(go, p, null);
    return true;
  }
  function image(t: number): void {
    im = null;
    if (!hote || hote.hidden || !g || !cv || !off) return;
    if (!ouvertA) {
      ouvertA = t;
      fondPavage();
    }
    const age = t - ouvertA;
    // la cascade : le pavage se découvre en diagonale (420 ms)
    if (age < CASC) {
      const e = bez(age / CASC);
      fondPavage();
      g.save();
      g.globalCompositeOperation = 'destination-in';
      const W = cv.width;
      const H = cv.height;
      const gd = g.createLinearGradient(0, 0, W, H);
      const q = e * 1.35;
      // (un masque d'alpha : le noir plein garde, le transparent efface — le prototype écrit rgba(0,0,0,1) et rgba(0,0,0,0), les mêmes valeurs)
      gd.addColorStop(0, palette.noir00);
      gd.addColorStop(Math.max(0, Math.min(1, q - 0.18)), palette.noir00);
      gd.addColorStop(Math.max(0, Math.min(1, q)), 'transparent');
      gd.addColorStop(1, 'transparent');
      g.fillStyle = gd;
      g.fillRect(0, 0, W, H);
      g.restore();
      im = h.image(image);
      return;
    }
    if (!posee) {
      posee = true;
      fondPavage();
    }
    // la mue : toutes les 4,5 s, une dalle change de matière, reposée en fondu à sa taille, sans toucher au reste
    if (!mue && t >= prochaine && poses.length) {
      const i2 = Math.floor(Math.random() * poses.length);
      const p0 = poses[i2]!;
      const d0 = COLL[p0.k]!;
      const cand: number[] = [];
      COLL.forEach((d, i) => {
        if (d.monde !== d0.monde && Math.abs(d.w - d0.w) < 2) cand.push(i);
      });
      if (cand.length)
        mue = { i: i2, t0: t, p: { k: cand[Math.floor(Math.random() * cand.length)]!, x: p0.x, y: p0.y, r: p0.r } };
      prochaine = t + PERIODE;
    }
    if (mue) {
      const pr = Math.min(1, (t - mue.t0) / MUE);
      fondPavage();
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      poseUne(g, mue.p, bez(pr));
      if (t - mue.t0 >= MUE) {
        poses[mue.i] = mue.p;
        const go = off.getContext('2d');
        if (go) {
          go.setTransform(dpr, 0, 0, dpr, 0, 0);
          poseUne(go, mue.p, null);
        }
        mue = null;
        fondPavage();
      }
    } else if (!prochaine) prochaine = t + PERIODE;
    im = h.image(image);
  }
  function arreter(): void {
    if (im != null) h.annuleImage(im);
    im = null;
  }
  // le bâti de fond part après le démarrage de l'app (v44 : jamais pendant)
  h.minuteur(() => {
    const j = ++jeton;
    fond(j);
  }, DEMARRE_APRES);

  return {
    sur(c, e) {
      arreter();
      cv = c;
      hote = e;
      if (!prepare()) return false;
      ouvertA = 0;
      posee = false;
      prochaine = 0;
      mue = null;
      im = h.image(image);
      return true;
    },
    arreter,
  };
}
