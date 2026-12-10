/**
 * TOURNER LA PELOTE DANS L'APERÇU DE PARTAGER (C-354, Tom, 1er déc. 2026 : « faut pouvoir faire toucher la pelote sur elle meme pour decouvrir d'autres
 * dalle ») — le doigt posé sur la boule la tourne, dans les deux axes, comme dans l'Aura (le même pas par rayon, l'heure de chaque événement, l'élan pris
 * sur ses 90 dernières ms, éteint en 0,55 s) ; lâchée, elle s'arrête en douceur et reste là. Rien n'est dessiné au repos ; un toucher repris par iOS
 * l'arrête net. Hors de la boule, le doigt n'est pas pris.
 * C-370 (Tom, 10 déc. 2026) : comme dans l'Aura, un appui maintenu sur une île l'attrape (le placement) ; l'île suit le doigt, les autres s'attrapent
 * d'un toucher, un glissé ailleurs tourne la boule (sans élan), au-delà de 0,8 rayon la boule tourne ; un toucher hors d'une île rend la main.
 */
import { horloge } from '../../animation/horloge.ts';
import { borne } from '../../metier/derive.ts';
import { GG, versObjetSous, type Vec } from '../aura/gestes.ts';
import { haptique } from '../../natif/haptique.ts';

/** C-370 : ce que Partager touche de la Pelote pour placer ses îles */
export interface IlesPartage {
  acces: {
    placement: boolean;
    ou: 'aura' | 'partager' | null;
    ileSous(o: Vec): number;
    placer(on: boolean, ou?: 'aura' | 'partager'): void;
  };
  poserIle(k: number, o: Vec): void;
}
import { BO, R_BOULE } from '../aura/pelote.ts';

export function brancherTourner(
  zone: HTMLElement,
  o: {
    actif(): boolean;
    local(e: { clientX: number; clientY: number }): { x: number; y: number };
    /** le côté du canevas de la boule et son centre, dans l'image (pt) */
    rayon(): number;
    centre(): { x: number; y: number };
    vue(): { lac: number; tan: number } | null;
    tourne(): void;
    debut(): void;
    /** C-370 : les îles de la Pelote (null : pas de Pelote) ; `pose` : une île a changé de place (l'aperçu se refait) */
    iles?: () => IlesPartage | null;
    pose?: () => void;
  },
): { arreter(): void; reprendre(pid: number, p: { x: number; y: number }): void } {
  const H = horloge();
  let id: number | null = null;
  let x = 0;
  let y = 0;
  let h: Array<{ t: number; l: number; g: number }> = [];
  let vl = 0;
  let vg = 0;
  let im: number | null = null;
  let tp = 0;
  let sale = false;
  const R = (): number => o.rayon() * R_BOULE;
  // ── C-370 : l'île tenue, l'appui qui attend de l'attraper ──
  let ile = -1;
  let att: number | null = null;
  let parc = 0;
  let surIle = false;
  let bordT = 0;
  let fx = 0;
  let fy = 0;
  /** le point de l'objet sous un point de l'image (rien hors de la boule), sous la vue de l'aperçu */
  function objetSous(p: { x: number; y: number }, borneR = 1): Vec | null {
    const v = o.vue();
    if (!v) return null;
    const c = o.centre();
    let x = (p.x - c.x) / R();
    let y = (p.y - c.y) / R();
    const m = Math.hypot(x, y);
    if (m > borneR) {
      x = (x / m) * borneR;
      y = (y / m) * borneR;
    }
    const q = x * x + y * y;
    return q >= 1 ? null : versObjetSous([x, y, Math.sqrt(1 - q)], v.lac, v.tan);
  }
  function suitIle(): void {
    const I = o.iles?.();
    const v = o.vue();
    if (ile < 0 || id == null || !I || !v) {
      bordT = 0;
      return;
    }
    const n = H.maintenant();
    const dt = bordT ? Math.min(0.1, (n - bordT) / 1000) : 0;
    bordT = n;
    const c = o.centre();
    const x = (fx - c.x) / R();
    const y = (fy - c.y) / R();
    const m = Math.hypot(x, y);
    if (m > GG.BORD) {
      const sp = GG.BORD_V * Math.min(1, (m - GG.BORD) / 0.45);
      v.lac -= (x / m) * sp * dt;
      v.tan = borne(v.tan + (y / m) * sp * dt);
    }
    const ob = objetSous({ x: fx, y: fy }, GG.BORD);
    if (ob) {
      I.poserIle(ile, ob);
      o.pose?.();
    }
    H.image(suitIle);
  }
  /** radians par point : le pas de l'Aura (une boule de 116), rapporté au rayon montré */
  const pas = (): number => (GG.SENS * (BO.d * R_BOULE)) / R();
  function boucle(ts: number): void {
    im = null;
    const v = o.vue();
    if (!v) return;
    const dt = tp ? Math.min(0.1, (ts - tp) / 1000) : 1 / 60;
    tp = ts;
    if (id == null && (vl || vg)) {
      const k = Math.exp(-dt / GG.TAU);
      vl *= k;
      vg *= k;
      if (Math.hypot(vl, vg) < 0.02) vl = vg = 0;
      v.lac += vl * dt;
      v.tan = borne(v.tan + vg * dt);
      sale = true;
    }
    if (sale) {
      sale = false;
      o.tourne();
    }
    if (id == null && (vl || vg)) im = H.image(boucle);
  }
  const demander = (): void => {
    im ??= H.image(boucle);
  };
  function arreter(): void {
    id = null;
    vl = vg = 0;
    h = [];
    sale = false;
    if (im != null) H.annuleImage(im);
    im = null;
  }
  zone.addEventListener('pointerdown', (e) => {
    // C-359 suite (défaut 1, Tom, 4 déc.) : le premier doigt d'un toucher neuf repart d'un état neuf — un doigt dont le lever s'est perdu ne bloque rien
    if (e.isPrimary) id = null;
    if (!o.actif() || id != null) return;
    const p = o.local(e);
    const c = o.centre();
    const I = o.iles?.() ?? null;
    if (Math.hypot(p.x - c.x, p.y - c.y) > R()) {
      // en placement, un toucher hors de la boule rend la main (rien d'autre)
      if (I?.acces.placement && I.acces.ou === 'partager') {
        I.acces.placer(false);
        e.preventDefault();
      }
      return;
    }
    id = e.pointerId;
    ile = -1;
    parc = 0;
    surIle = false;
    if (att != null) H.annuleMinuteur(att);
    att = null;
    const ob = I ? objetSous(p) : null;
    const k = I && ob ? I.acces.ileSous(ob) : -1;
    if (I?.acces.placement) {
      surIle = true;
      if (k >= 0) {
        ile = k;
        haptique('saisir');
      }
    } else if (I && k >= 0) {
      surIle = true;
      att = H.minuteur(() => {
        att = null;
        if (id == null || parc > GG.TAP) return;
        I.acces.placer(true, 'partager');
        ile = k;
        vl = vg = 0;
        haptique('saisir');
      }, GG.TENIR);
    }
    vl = vg = 0;
    h = [];
    tp = 0;
    x = p.x;
    y = p.y;
    o.debut();
    e.preventDefault();
  });
  zone.addEventListener('pointermove', (e) => {
    const v = o.vue();
    if (e.pointerId !== id || !v) return;
    const pm = o.local(e);
    if (ile >= 0) {
      parc += Math.hypot(pm.x - x, pm.y - y);
      x = fx = pm.x;
      y = fy = pm.y;
      if (!bordT) {
        bordT = H.maintenant();
        H.image(suitIle);
      }
      e.preventDefault();
      return;
    }
    parc += Math.hypot(pm.x - x, pm.y - y);
    if (att != null && parc > GG.TAP) {
      H.annuleMinuteur(att);
      att = null;
    }
    let L = e.getCoalescedEvents?.() ?? [];
    if (!L.length) L = [e];
    const k = pas();
    for (const ce of L) {
      const p = o.local(ce);
      const l = (p.x - x) * k;
      const g = -(p.y - y) * k;
      x = p.x;
      y = p.y;
      v.lac += l;
      v.tan = borne(v.tan + g);
      h.push({ t: ce.timeStamp || e.timeStamp || H.maintenant(), l, g });
    }
    h = h.slice(-32);
    sale = true;
    demander();
    e.preventDefault();
  });
  function lever(e: PointerEvent): void {
    if (e.pointerId !== id) return;
    id = null;
    if (att != null) H.annuleMinuteur(att);
    att = null;
    const I = o.iles?.() ?? null;
    if (ile >= 0) {
      ile = -1;
      h = [];
      return;
    }
    if (I?.acces.placement && I.acces.ou === 'partager') {
      // un toucher hors d'une île rend la main ; un glissé (la boule tournée à la main) ne lance pas d'élan
      if (parc <= GG.TAP) {
        const ob = objetSous(o.local(e));
        if (!(surIle && ob && I.acces.ileSous(ob) >= 0)) I.acces.placer(false);
      }
      h = [];
      return;
    }
    // repris par iOS : rien ne reste en mouvement
    const der = h.at(-1);
    if (e.type !== 'pointerup' || !der || (e.timeStamp || H.maintenant()) - der.t > 90) {
      h = [];
      return;
    }
    const F = h.filter((q) => der.t - q.t <= 90);
    const dt = (der.t - F[0]!.t) / 1000;
    h = [];
    if (dt < 0.012) return;
    const lim = (w: number): number => Math.max(-GG.VMAX, Math.min(GG.VMAX, w));
    vl = lim(F.slice(1).reduce((s, q) => s + q.l, 0) / dt);
    vg = lim(F.slice(1).reduce((s, q) => s + q.g, 0) / dt);
    tp = 0;
    demander();
  }
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) zone.addEventListener(t, lever);
  /** deux doigts devenus un : le doigt restant reprend la rotation là où il est, sans saut (aucun élan, la vue part d'où elle est) */
  function reprendre(pid: number, p: { x: number; y: number }): void {
    if (!o.actif()) return;
    arreter();
    id = pid;
    tp = 0;
    x = p.x;
    y = p.y;
  }
  return { arreter, reprendre };
}
