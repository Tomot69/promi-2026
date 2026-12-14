/**
 * L'ONBOARDING (lot 9, C-380) — le port de `lot-ONB-V20` du prototype v214b, écran par écran. Il ne paraît qu'au tout premier lancement (le
 * verrou, C-073 : `premierLancement`) ; un état qui porte quelque chose n'est jamais lu ni écrit par lui.
 *
 * ÉTAPE 2a — LA PREMIÈRE PAGE : « Toi, c’est [ton prénom] ? »
 *  · L'arrivée (C-141, transition 1) : le fond de la Toile, plein ; la Toile se découvre EN FLAQUES (1,1 s) quand le démarrage a fini son travail
 *    (trois images de moins de 25 ms de suite, 2,5 s au plus) ; puis le mot-marque, puis la phrase s'écrivent (le tracé des lettres, C-125).
 *  · Le champ est invisible ; toucher la phrase ouvre le clavier DANS le geste du doigt (`ouvrirClavier`, la seule porte du focus).
 *  · La place du prénom : la douceur de la page + (C-282 : « page + et onboarding, le même code ») — à la première lettre l'exemple part en
 *    150 ms et la lettre paraît tout de suite ; vidée, la place se détrace et l'exemple revient en se traçant.
 *  · « → » paraît quand un prénom est écrit, 14 pt sous la phrase ; Retour ou « → » valident.
 *  · Aucun emoji (C-129) ; 24 caractères au plus (le prototype : `maxLength`).
 * À la validation (v153, C-164) le champ perd le focus : le clavier se ferme. ⚠ ÉTAPE 2a : la page de la parole n'est pas encore portée — l'écran
 * entier s'ouvre en flaques sur l'accueil (la transition de fin du prototype, C-141 ⑤), l'onboarding est fini et ne reparaîtra plus.
 */
import './onboarding.css';
import { horloge } from '../../animation/horloge.ts';
import { chargerTrace, type TraceLettres } from '../../animation/trace/trace.ts';
import { ouvrirClavier } from '../../animation/trace/retour.ts';
import { passageFlaques, masqueFlaques, type ControlePassage } from '../../animation/flaques/passage.ts';
import { creerDouceur } from '../page-plus/douceur.ts';
import { champSansEmoji, sansEmoji } from '../../metier/emoji.ts';
import type { Magasin } from '../../etat/magasin.ts';
import { el, surToucher } from '../commun.ts';
import { TEXTES_ONBOARDING as T } from '../../textes/onboarding.ts';

export interface Onboarding {
  /** l'onboarding est à l'écran */
  actif(): boolean;
  /** pour les tests : la page, le prénom, la naissance et le tracé finis */
  etat(): { page: 'prenom' | 'fini'; prenom: string; pose: boolean };
}

/** le fond de la Toile vide sous l'onboarding (le prototype : `#DFCAA4` en clair, la seiche en sombre) */
const FOND = { clair: '#DFCAA4', sombre: '#050302' } as const;
/** l'arrivée : la Toile se découvre en 1,1 s (C-141) ; la sortie sur l'accueil : 0,9 s (C-141 ⑤) */
const NAISSANCE = 1100;
const SORTIE = 900;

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

export function monterOnboarding(dv: HTMLElement, magasin: Magasin, fini: () => void): Onboarding {
  const h = horloge();
  const trace = (): TraceLettres | null => {
    try {
      return chargerTrace();
    } catch {
      return null;
    }
  };
  let page: 'prenom' | 'fini' = 'prenom';
  let prenom = '';
  let pose = false;
  let depuis = h.maintenant();

  // ── la page ──
  const v = el('div', { id: 'onbV' });
  const mm = el('div', { class: 'onbv-a onbv-mm' });
  mm.textContent = T.marque;
  const mi = document.createElement('i');
  mi.textContent = T.marqueI;
  mm.appendChild(mi);
  const ph = el('div', { class: 'onbv-a onbv-ph', id: 'onbPh' });
  const su = el('div', { class: 'onbv-a onbv-suite', id: 'onbSuite', role: 'button', 'aria-label': T.suiteAria });
  su.textContent = T.suite;
  su.style.display = 'none';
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
  v.append(mm, ph, su, inp);
  dv.classList.add('onb-actif');
  dv.appendChild(v);

  const aFocus = (): boolean => document.activeElement === inp;
  /** la place du prénom (le prototype : `pastille`) — marquée comme une place de la page + (`data-ph`, `ph-vide`, `ph-caret`) : la douceur la lit */
  function pastille(): string {
    const f = aFocus();
    const car = f ? '<span class="onbv-car ph-caret"></span>' : '';
    if (!prenom.trim()) {
      const i0 = T.exemplePrenom.indexOf(' ');
      const tete = i0 < 0 ? T.exemplePrenom : T.exemplePrenom.slice(0, i0);
      const reste = i0 < 0 ? '' : T.exemplePrenom.slice(i0);
      return `<span class="onbv-pm ph-vide" data-ph="nom" data-onb="prenom"><span style="white-space:nowrap">${car}${esc(tete)}</span>${esc(reste)}</span>`;
    }
    return `<span class="onbv-pm" data-ph="nom" data-onb="prenom">${esc(prenom.trim())}${car}</span>`;
  }
  function placer(): void {
    // les cotes sous la phrase se DÉRIVENT de son bas réel (§8) : « → » 14 pt sous elle
    const bas = ph.offsetTop + ph.offsetHeight;
    su.style.top = `${String(bas + 14)}px`;
    su.style.display = page === 'prenom' && prenom.trim() ? 'block' : 'none';
  }
  function peindre(): void {
    ph.innerHTML = `${esc(T.toi)}<span style="white-space:nowrap">${pastille()}${T.fin}</span>`;
    placer();
  }
  // C-282 : la place qui porte un exemple — la douceur de la page +, le même code
  const douceur = creerDouceur({
    txt: ph,
    hote: v,
    h,
    trace,
    vivante: () => pose && page === 'prenom' && h.maintenant() - depuis >= 600,
    cle: () => 'onboarding',
  });
  function repeindre(): void {
    const a = douceur.avant();
    peindre();
    douceur.apres(a);
  }

  // ── la saisie ──
  champSansEmoji(inp);
  inp.addEventListener('input', () => {
    const s = sansEmoji(inp.value);
    if (s !== inp.value) inp.value = s;
    prenom = inp.value;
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
    inp.value = prenom;
    ouvrirClavier(inp);
  }
  // un toucher sur la phrase ouvre le clavier, dans le geste du doigt
  surToucher(v, (ev) => {
    if (page !== 'prenom' || !pose) return;
    const t = ev.target as Element | null;
    if (t?.closest('#onbSuite')) return;
    if (t?.closest('.onbv-pm, #onbPh')) focus();
  });
  surToucher(su, () => {
    suite();
  });

  // ── la suite ──
  function suite(): void {
    if (page !== 'prenom') return;
    const p = sansEmoji(prenom).trim();
    if (!p) {
      focus();
      return;
    }
    prenom = p;
    magasin.choisirPrenom(p);
    inp.blur();
    terminer();
  }
  /** ÉTAPE 2a : l'onboarding s'arrête ici — l'écran s'ouvre en flaques sur l'accueil (C-141 ⑤), le verrou est posé */
  function terminer(): void {
    page = 'fini';
    su.style.display = 'none';
    magasin.finirOnboarding();
    douceur.arrete();
    dv.classList.remove('onb-actif');
    const part = (): void => {
      v.remove();
      fini();
    };
    if (reduit()) {
      part();
      return;
    }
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
  const clair = dv.classList.contains('light');
  for (const e of [mm, ph]) e.style.visibility = 'hidden';
  const montre = (): void => {
    for (const e of [mm, ph]) e.style.visibility = 'visible';
    pose = true;
    depuis = h.maintenant();
  };
  function ecrire(): void {
    const tl = trace();
    if (!tl || reduit()) {
      montre();
      return;
    }
    // AUCUN CALCUL PENDANT L'AFFICHAGE (v170d) : les deux textes préparés à leur place, puis tracés l'un après l'autre
    const L = [mm, ph];
    const prep = (j: number, ok: () => void): void => {
      if (j >= L.length) {
        ok();
        return;
      }
      void tl
        .trace(L[j]!, null, { preparer: true })
        .fin.then(() => {
          prep(j + 1, ok);
        })
        .catch(() => {
          prep(j + 1, ok);
        });
    };
    prep(0, () => {
      const un = (i: number): void => {
        if (i >= L.length) {
          montre();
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
  if (reduit()) montre();
  else {
    const voile: ControlePassage = passageFlaques(v, {
      mode: 'ouvre',
      couleur: clair ? FOND.clair : FOND.sombre,
      duree: NAISSANCE,
      attend: true,
      fin: () => {
        ecrire();
      },
    });
    v.insertBefore(voile.canevas, v.firstChild);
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
    etat: () => ({ page, prenom, pose }),
  };
}
