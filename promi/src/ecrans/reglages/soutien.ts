/**
 * LOT 8, ÉTAPE 2 — SOUTENIR PROMI (le prototype : lot-V174-SOUTIEN, l. 44733–44857 ; C-217, C-313, C-318, C-319). Une page des Réglages (`page.ts`).
 *
 * Dans l'ordre du prototype :
 *  · la Toile de l'écran « Ma Parole ! » (sa Toile de vente, son propre code, 22 / 116, 346 × 188, rayon 28) ; sans elle (`so-sans`), le corps remonte ;
 *  · le texte de Tom, mot pour mot ;
 *  · la rangée 5 · 10 · 25 · 50 · 100 · 150 € (deux rangées de trois) ;
 *  · « Autre montant », un CHAMP au dessin des montants : au toucher il déroule les paliers en suggestion (la boîte grandit en 360 ms, la suite glisse
 *    avec elle, le corps suit son bas à chaque image, jamais au-dessus du champ) et ouvre le clavier de chiffres ; quitté avec un montant (Retour,
 *    « OK », un toucher dehors), c'est le montant choisi ; vide, les paliers se replient ; un palier touché remplit le champ et se replie ;
 *  · payé : il ne reste que le prix payé, centré, 28 pt sous le texte, et « Un grand » (Gilbert) « Merci » (PromiLate), tracé (C-319) ; les autres
 *    montants se referment à leur place, le texte et le prix glissent (360 ms). Rouvert : l'écran d'avant.
 * LE PAIEMENT (la vraie app ; le prototype n'en avait aucun) : chaque montant est un consommable (src/metier/achats.ts) ; un montant tapé est ARRONDI
 * au produit le plus proche, et le montant payé est écrit dans le champ AVANT la confirmation du système (C-321) ; annulé, rien ne change.
 */
import './soutien.css';
import type { Achats } from '../../natif/achats.ts';
import type { Navigation } from '../../navigation/navigation.ts';
import { RANGEE_SOUTIEN, PALIERS_SUGGERES, lireMontant } from '../../metier/achats.ts';
import { el, surToucher } from '../commun.ts';
import { horloge } from '../../animation/horloge.ts';
import { PLIE } from '../../animation/plie.ts';
import { chargerTrace } from '../../animation/trace/trace.ts';
import { champExemple, ouvrirClavier } from '../../animation/trace/retour.ts';
import { monterPage } from './page.ts';

const TXT = {
  titre: 'Soutenir Promi',
  texte: 'Promi est fait à la main, par une seule personne. Si l’app t’est chère, tu peux l’aider à grandir.',
  autre: 'Autre montant',
  autreLu: 'Autre montant, en euros',
  unGrand: 'Un grand',
  merci: 'Merci',
} as const;

/** « 1 000 € » : l'espace insécable des milliers, puis avant l'euro (le prototype, `fmt`) */
export function fmtEuros(n: number): string {
  const e = Math.round(n * 100) / 100;
  const s = Number.isInteger(e) ? String(e) : e.toFixed(2).replace('.', ',');
  return (e >= 1000 ? s.replace(/(\d)(\d{3})(?=$|,)/, '$1 $2') : s) + ' €';
}

const reduit = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface Soutien {
  ouvrir(): void;
  fermer(): void;
  ouvert(): boolean;
}

export function monterSoutien(
  dv: HTMLElement,
  nav: Navigation,
  achats: Achats,
  o: { toileVente?: { sur(cv: HTMLCanvasElement, hote: HTMLElement): boolean; arreter(): void } },
): Soutien {
  const toile = el('canvas', { class: 'so-toile', 'aria-hidden': 'true' });
  const P = monterPage(dv, {
    id: 'soutienScreen',
    titre: TXT.titre,
    classe: 'ecran-soutien',
    avant: () => {
      remettre();
    },
    apres: () => {
      o.toileVente?.arreter();
    },
  });
  const s = P.page;
  const co = P.corps;
  co.classList.add('so-corps');
  s.insertBefore(toile, co);

  const tx = el('p', { class: 'so-tx' });
  tx.textContent = TXT.texte;
  const bouton = (n: number, cache = false): HTMLButtonElement => {
    const b = el('button', { type: 'button', class: 'so-m' });
    if (cache) b.tabIndex = -1;
    b.textContent = fmtEuros(n);
    b.dataset['euros'] = String(n);
    return b;
  };
  const mts = el('div', { class: 'so-mts' });
  mts.append(...RANGEE_SOUTIEN.map((n) => bouton(n)));
  const ch = el('input', {
    type: 'text',
    inputmode: 'numeric',
    pattern: '[0-9]*',
    enterkeyhint: 'done',
    autocomplete: 'off',
    maxlength: '9',
    class: 'so-m so-autre',
    'aria-label': TXT.autreLu,
    'aria-expanded': 'false',
  });
  const exemple = champExemple(ch, TXT.autre);
  const autres = el('div', { class: 'so-autres', 'aria-hidden': 'true' });
  const pal = el('div', { class: 'so-mts' });
  pal.append(...PALIERS_SUGGERES.map((n) => bouton(n, true)));
  autres.appendChild(pal);
  const fin = el('div', { class: 'so-fin', 'aria-live': 'polite' });
  const pm = el('div', { class: 'so-m so-paye-m' });
  const merci = el('div', { class: 'so-merci' });
  const mg = el('span', { class: 'so-mg' });
  mg.textContent = TXT.unGrand;
  const mm = el('span', { class: 'so-mm' });
  mm.textContent = TXT.merci;
  merci.append(mg, ' ', mm);
  fin.append(pm, merci);
  co.append(tx, mts, ch, autres, fin);

  // ── dérouler / replier les paliers (le prototype, `deroule`) : la boîte part de sa hauteur VUE et va à la hauteur de son contenu (ou 0) ; ouverte,
  // le corps suit son bas À CHAQUE IMAGE (le bas visible : celui de l'écran ou du clavier), jamais le champ au-dessus du haut du corps ──
  let jeu = 0;
  function deroule(ouvre: boolean, net = false): void {
    ch.setAttribute('aria-expanded', ouvre ? 'true' : 'false');
    autres.setAttribute('aria-hidden', ouvre ? 'false' : 'true');
    for (const x of pal.querySelectorAll<HTMLElement>('.so-m')) x.tabIndex = ouvre ? 0 : -1;
    const R = autres.getBoundingClientRect();
    const k = R.width / (autres.offsetWidth || 1) || 1;
    const h0 = R.height / k;
    const h1 = ouvre ? pal.offsetHeight : 0;
    autres.style.transition = 'none';
    autres.style.height = `${String(net || reduit() ? h1 : h0)}px`;
    autres.getBoundingClientRect(); // une mise en page entre les deux : la transition part de la hauteur d'avant
    autres.style.transition = '';
    if (!(net || reduit())) autres.style.height = `${String(h1)}px`;
    const j = ++jeu;
    if (!ouvre || net) return;
    const s0 = co.scrollTop;
    const t0 = horloge().maintenant();
    const suit = (): void => {
      if (j !== jeu) return;
      const r = autres.getBoundingClientRect();
      const kk = r.width / (autres.offsetWidth || 1) || 1;
      let bas = co.getBoundingClientRect().bottom;
      const vv = window.visualViewport;
      if (vv) bas = Math.min(bas, vv.offsetTop + vv.height);
      let c = co.scrollTop + (r.top + pal.offsetHeight * kk - (bas - 24 * kk)) / kk;
      const plafond = ch.offsetTop - 8;
      if (c > plafond) c = plafond;
      if (c > s0 && c > co.scrollTop) co.scrollTop = c;
      if (horloge().maintenant() - t0 < (reduit() ? 0 : 720)) horloge().image(suit);
    };
    suit();
  }

  // ── le champ (C-318) : chiffres seuls ; au toucher, le clavier dans le geste (C-336) et les paliers en suggestion ──
  const chiffres = (): string => (ch.value || '').replace(/\D/g, '').replace(/^0+/, '').slice(0, 6);
  let garde = 0;
  surToucher(ch, () => {
    if (s.classList.contains('so-paye')) return;
    ouvrirClavier(ch);
  });
  ch.addEventListener('focus', () => {
    const d = chiffres();
    if (ch.value !== d) ch.value = d;
    if (ch.getAttribute('aria-expanded') !== 'true') deroule(true);
  });
  ch.addEventListener('input', () => {
    const d = chiffres();
    if (ch.value !== d) ch.value = d;
    exemple.etat();
  });
  ch.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      ch.blur();
    }
  });
  autres.addEventListener(
    'pointerdown',
    () => {
      garde = horloge().maintenant();
    },
    true,
  );
  ch.addEventListener('blur', () => {
    const v = lireMontant(ch.value);
    if (v != null) {
      // le montant payé (arrondi au produit le plus proche) est écrit dans le champ AVANT la confirmation du système (C-321)
      const d = achats.devis(v);
      ch.value = fmtEuros(d.paye);
      exemple.etat();
      payer(d.paye, ch);
    } else
      horloge().minuteur(() => {
        if (horloge().maintenant() - garde < 600 || document.activeElement === ch) return;
        deroule(false);
      }, 120);
  });
  for (const b of co.querySelectorAll<HTMLButtonElement>('button.so-m'))
    surToucher(b, () => {
      const n = Number(b.dataset['euros']);
      if (b.closest('.so-autres')) {
        ch.value = b.textContent ?? '';
        exemple.etat();
      }
      payer(n, b);
    });

  // ── payer : le devis, l'achat ; réussi, le merci (C-319) ; annulé ou en échec, rien ne change ──
  let enCours = false;
  function payer(euros: number, src: HTMLElement): void {
    if (enCours || s.classList.contains('so-paye')) return;
    enCours = true;
    void achats.soutenir(achats.devis(euros)).then((r) => {
      enCours = false;
      if (r.ok) paye(fmtEuros(euros), src);
    });
  }
  /** payé (le prototype, `paye`) : les autres montants se referment à leur place, le texte et le prix glissent, puis le merci se trace */
  function paye(texte: string, src: HTMLElement): void {
    const R = s.getBoundingClientRect();
    const k = R.width / (s.offsetWidth || R.width) || 1;
    const vis = (e: HTMLElement): DOMRect | null => {
      const r = e.getBoundingClientRect();
      if (r.height < 1 || r.width < 1) return null;
      const a = e.closest('.so-autres');
      if (a && a.getBoundingClientRect().height < 1) return null;
      const rc = co.getBoundingClientRect();
      if (r.bottom < rc.top || r.top > rc.bottom) return null;
      return r;
    };
    const avant = [...co.querySelectorAll<HTMLElement>('.so-mts .so-m, .so-autre')]
      .map((e) => ({
        e,
        r: vis(e),
        t: e instanceof HTMLInputElement ? e.value || (e.getAttribute('placeholder') ?? '') : (e.textContent ?? ''),
      }))
      .filter((x) => x.r);
    const rtx = tx.getBoundingClientRect();
    const rsrc = src.getBoundingClientRect();
    s.classList.add('so-paye');
    ch.setAttribute('aria-expanded', 'false');
    pm.textContent = texte;
    merci.style.visibility = 'hidden';
    co.scrollTop = 0;
    if (reduit()) {
      merci.style.visibility = 'visible';
      return;
    }
    const ntx = tx.getBoundingClientRect();
    const npm = pm.getBoundingClientRect();
    // (le prototype, C-319 : 360 ms — la durée unique de ce qui se plie, `PLIE.duree`)
    const DUR = PLIE.duree;
    const EZ = 'cubic-bezier(.33,0,.67,1)';
    const copie = (r: DOMRect, t: string): HTMLElement => {
      const c = el('div', { class: 'so-m so-copie', 'aria-hidden': 'true' });
      c.textContent = t;
      for (const [p, v] of [
        ['left', (r.left - R.left) / k],
        ['top', (r.top - R.top) / k],
        ['width', r.width / k],
        ['height', r.height / k],
      ] as const)
        c.style.setProperty(p, `${String(v)}px`, 'important');
      s.appendChild(c);
      return c;
    };
    if (Math.abs(rtx.top - ntx.top) > 0.5)
      tx.animate([{ transform: `translateY(${String((rtx.top - ntx.top) / k)}px)` }, { transform: 'none' }], {
        duration: DUR,
        easing: EZ,
      });
    for (const x of avant) {
      if (x.e === src || !x.r) continue;
      const c = copie(x.r, x.t);
      const an = c.animate([{ clipPath: 'inset(0 0 0 0 round 31px)' }, { clipPath: 'inset(0 0 100% 0 round 31px)' }], {
        duration: 280,
        easing: EZ,
        fill: 'forwards',
      });
      an.onfinish = () => {
        c.remove();
      };
    }
    const fini = (): void => {
      pm.style.visibility = '';
      merci.style.visibility = 'visible';
      chargerTrace().trace(merci, null, { depart: 'h' });
    };
    if (rsrc.height > 0) {
      pm.style.visibility = 'hidden';
      const c = copie(rsrc, texte);
      c.classList.add('so-glisse');
      const an = c.animate(
        [
          {
            left: `${String((rsrc.left - R.left) / k)}px`,
            top: `${String((rsrc.top - R.top) / k)}px`,
            width: `${String(rsrc.width / k)}px`,
          },
          {
            left: `${String((npm.left - R.left) / k)}px`,
            top: `${String((npm.top - R.top) / k)}px`,
            width: `${String(npm.width / k)}px`,
          },
        ],
        { duration: DUR, easing: EZ, fill: 'forwards' },
      );
      an.onfinish = () => {
        c.remove();
        fini();
      };
    } else fini();
  }

  /** rouvert : l'écran d'avant (le prototype, à chaque `page()`) ; la Toile de vente rendue sur son canevas, sinon le corps remonte */
  function remettre(): void {
    merci.style.visibility = 'hidden';
    s.classList.remove('so-paye');
    for (const c of s.querySelectorAll('.so-copie')) c.remove();
    ch.value = '';
    exemple.etat();
    deroule(false, true);
    co.scrollTop = 0;
    let avec = false;
    try {
      avec = !!o.toileVente?.sur(toile, s);
    } catch {
      avec = false;
    }
    s.classList.toggle('so-sans', !avec);
  }

  nav.poser('soutien', P.ouvrir);
  return { ouvrir: P.ouvrir, fermer: P.fermer, ouvert: P.ouvert };
}
