/**
 * TOURNER LA PELOTE DANS L'APERÇU DE PARTAGER (C-354, Tom, 1er déc. 2026 : « faut pouvoir faire toucher la pelote sur elle meme pour decouvrir d'autres
 * dalle ») — le doigt posé sur la boule la tourne, dans les deux axes, comme dans l'Aura (le même pas par rayon, l'heure de chaque événement, l'élan pris
 * sur ses 90 dernières ms, éteint en 0,55 s) ; lâchée, elle s'arrête en douceur et reste là. Rien n'est dessiné au repos ; un toucher repris par iOS
 * l'arrête net. Hors de la boule, le doigt n'est pas pris.
 */
import { horloge } from '../../animation/horloge.ts';
import { borne } from '../../metier/derive.ts';
import { GG } from '../aura/gestes.ts';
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
    if (Math.hypot(p.x - c.x, p.y - c.y) > R()) return;
    id = e.pointerId;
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
