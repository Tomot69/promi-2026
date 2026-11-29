/**
 * LOT 6 — L'AIDE DE L'AURA (le « i » de l'encart ; SPEC-ECRANS §10, le prototype : `#auraHelp`, ses cartes de lot-AURA-PELOTE §6, Q350, v95).
 *
 * Une feuille par-dessus l'Aura : l'encart « L'aura » et son X (il rend l'Aura, d'où l'on vient — C-193), le sous-titre, la légende des deux
 * états (C-210), les cinq cartes « En gratuit », puis les deux cartes de Ma Parole ! floutées (le mur, v104 : 4,8 px, 0,6). La colonne défile sous
 * le plateau ; derrière elle, l'ombre de dalle du prototype (`.tuto-fond::before`, le « ghost-ink » : douze ellipses tirées au hasard à chaque
 * chargement, qui dérivent lentement — `frame` du prototype : t += 0,0016 par image).
 */
import './aide.css';
import type { Facade } from '../../moteur/facade.ts';
import type { Navigation } from '../../navigation/navigation.ts';
import { palette } from '../../design/jetons.ts';
import { el, surToucher } from '../commun.ts';
import { encart, glissiere } from '../liste/ecran-liste.ts';
import { horloge } from '../../animation/horloge.ts';

const TXT = {
  titre: 'L’aura',
  sous: 'ce que chaque élément raconte',
  etats: ['TENUES', 'EN COURS'],
  gratuit: 'En gratuit',
  avec: 'Avec Ma Parole\u00a0!',
  cartes: [
    [
      'sphere',
      'La Pelote',
      'Chaque parole tenue y devient une île : elle s’étoffe à mesure que tu tiens. Touche une île pour la revoir.',
    ],
    ['phrase', 'La phrase', 'Sous la Pelote, quelques mots pour te rappeler ce que tu as déjà tenu.'],
    [
      'noyaux',
      'Les Noyaux',
      '<b>Toi</b>, puis chaque personne avec qui tu échanges des paroles. L’anneau dit où vous en êtes : <b>tenu</b>, <b>en cours</b>.',
    ],
    ['tenu', 'Ce que tu as tenu', 'Tes paroles tenues, la plus récente en premier. Touche-en une pour la revoir.'],
    [
      'partage',
      'Partager ma Pelote',
      'Une image à partager : on y voit que tu tiens parole, jamais ce que tu as promis.',
    ],
  ],
  verrou: [
    [
      'reglages',
      'Peaufiner, avec Ma Parole !',
      'Récurrence, rappel, importance, mémoire et <b>la couleur</b> de ta dalle — sur chaque Promi, Chiche et Cercle.',
    ],
    ['designs', 'Les designs signature', 'Ramage, Madrure et Volubilis pour ta Toile.'],
  ],
} as const;

/** les illustrations (le prototype : `ILL`) — les couleurs du jeu ; `ah-cerne` : la forme d'un état cernée de crème en sombre (`_v16Arcs`) */
const B = palette.bleu45;
const L = palette.mauve77;
const O = palette.orangeDepart;
const ILL: Record<string, string> = {
  sphere: `<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="15" fill="${B}"/><path d="M17 17 Q21 14 24 18 Q25 22 20 23 Q16 22 17 17Z" fill="${L}"/><path class="ah-cerne" d="M27 26 Q32 24 33 29 Q32 33 28 32 Q25 30 27 26Z" fill="${O}"/></svg>`,
  phrase: `<svg viewBox="0 0 48 48" fill="none" stroke="${L}" stroke-width="2.6" stroke-linecap="round"><path d="M10 18H38M10 25H34M10 32H26"/></svg>`,
  noyaux: `<svg viewBox="0 0 48 48" fill="none" stroke-width="3.2"><circle cx="16" cy="24" r="8" stroke="${palette.menthe11}"/><circle cx="34" cy="24" r="6" stroke="${O}"/></svg>`,
  tenu: `<svg viewBox="20 20 152 168" fill="${palette.menthe11}"><path d="M40 34 Q80 24 94 56 Q102 90 66 98 Q30 102 26 68 Q22 40 40 34Z"/><path class="ah-cerne" d="M120 62 Q160 56 166 92 Q170 126 132 132 Q100 134 100 100 Q100 70 120 62Z" fill="${palette.mauve12}"/><path d="M58 122 Q96 116 106 148 Q110 178 74 182 Q42 184 40 152 Q40 128 58 122Z" fill="${L}"/></svg>`,
  partage: `<svg viewBox="0 0 48 48" fill="none" stroke="${B}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M24 30V10"/><path d="M17 17l7-7 7 7"/><path d="M14 24v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V24"/></svg>`,
  reglages: `<svg viewBox="0 0 48 48" fill="none" stroke="${L}" stroke-width="2.6"><rect x="8" y="12" width="32" height="10" rx="5"/><rect x="8" y="27" width="32" height="10" rx="5"/></svg>`,
  designs: `<svg viewBox="0 0 48 48"><circle class="ah-cerne" cx="17" cy="19" r="8" fill="${O}"/><circle cx="31" cy="19" r="8" fill="${B}"/><circle cx="24" cy="31" r="8" fill="${L}"/></svg>`,
};

/** l'ombre de dalle (le prototype : `ghostInk`) — douze ellipses tirées au hasard, une image SVG (une matière plate, sans flou ni dégradé) */
export function ombreDalle(hasard: () => number = Math.random): string {
  let s = (hasard() * 99999) | 0;
  const r = (): number => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  const f = encodeURIComponent(palette.creme78);
  let e = '';
  for (let b = 0; b < 12; b++) {
    const cx = (100 + (r() - 0.5) * 88).toFixed(0);
    const cy = (100 + (r() - 0.5) * 88).toFixed(0);
    const rx = (24 + r() * 40).toFixed(0);
    const ry = (18 + r() * 34).toFixed(0);
    const rot = (r() * 180) | 0;
    e += `<ellipse cx='${cx}' cy='${cy}' rx='${rx}' ry='${ry}' transform='rotate(${String(rot)} ${cx} ${cy})' fill='${f}'/>`;
  }
  return `url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'>${e}</svg>")`;
}

export interface AideAura {
  ouvrir(): void;
  fermer(): void;
  ouvert(): boolean;
}

export function monterAideAura(
  facade: Facade,
  nav: Navigation,
  aura: { fermer(): void; ouvrir(avant?: () => void): void } | null,
): AideAura {
  const dv = facade.appareil();
  const sh = el('div', { id: 'auraHelp', class: 'ecran-liste ecran-aide', role: 'dialog' });
  sh.hidden = true;
  const { plateau, croix, poserEncart } = encart(TXT.titre);
  // la structure du prototype (les juges du socle comparent nœud à nœud) : l'écran défile lui-même — il le déclare (`data-glisse`) — et porte,
  // dans l'ordre, l'encart, le sous-titre, la légende, la liste, le voile ; l'ombre de dalle est son `::before`
  sh.setAttribute('data-glisse', '1');
  sh.style.setProperty('--ghost-ink', ombreDalle());
  const sous = el('div', { class: 'ah-sub' });
  sous.textContent = TXT.sous;
  const lg = el('div', { class: 'ah-legend' });
  TXT.etats.forEach((m, i) => {
    const s = el('span');
    const p = el('i');
    p.style.background = [palette.menthe11, palette.mauve12][i]!;
    s.append(p, document.createTextNode(m));
    lg.appendChild(s);
  });
  const carte = ([ill, t, s]: readonly [string, string, string]): HTMLElement => {
    const c = el('div', { class: 'ah-card' });
    const i = el('div', { class: 'ah-ill' });
    i.innerHTML = ILL[ill]!;
    const tx = el('div', { class: 'ah-tx' });
    const tt = el('div', { class: 'ah-t' });
    tt.textContent = t;
    const ss = el('div', { class: 'ah-s' });
    ss.innerHTML = s;
    tx.append(tt, ss);
    c.append(i, tx);
    return c;
  };
  const sect = (cls: string, t: string): HTMLElement => {
    const d = el('div', { class: 'ah-sect' });
    const b = el('span', { class: `ah-badge ${cls}` });
    b.textContent = t;
    d.appendChild(b);
    return d;
  };
  const liste = el('div', { class: 'ah-list' });
  const verrou = el('div', { id: 'ahLocked', class: 'ah-locked' });
  TXT.verrou.forEach((c) => verrou.appendChild(carte(c)));
  // la seconde section (« Avec Ma Parole ! ») : son étiquette et la porte « ✦ Ma Parole ! » ne sont montrées qu'à un membre (v104 : en gratuit,
  // le mur dit l'offre) — la section reste, vide (sa marge compte)
  const cta = el('div', { class: 'ah-cercle-cta', role: 'button' });
  cta.hidden = true;
  liste.append(sect('free', TXT.gratuit), ...TXT.cartes.map(carte), sect('prem', TXT.avec), cta, verrou);
  const voile = el('div', { class: 'enh-voile', 'aria-hidden': 'true' });
  sh.append(plateau, sous, lg, liste, voile);
  dv.appendChild(sh);

  // l'ombre de dalle dérive (le prototype : x = 52·sin t·cos 0,37 t, y = 84·sin 0,63 t, 3°·sin 0,5 t ; t += 0,0016 par image), tant que l'aide est
  // ouverte ; immobile sous « Réduire les animations »
  let t = 0;
  let im: number | null = null;
  const reduit = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const derive = (): void => {
    im = null;
    if (sh.hidden) return;
    t += 0.0016;
    const x = 52 * Math.sin(t) * Math.cos(t * 0.37);
    const y = 84 * Math.sin(t * 0.63);
    const r = 3 * Math.sin(t * 0.5);
    sh.style.setProperty('--gx', `${x.toFixed(2)}px`);
    sh.style.setProperty('--gy', `${y.toFixed(2)}px`);
    sh.style.setProperty('--grot', `${r.toFixed(3)}deg`);
    if (!reduit()) im = horloge().image(derive);
  };

  const G = glissiere(sh, dv, false, () => {
    sh.scrollTop = 0;
    poserEncart();
  });
  void document.fonts.ready.then(() => {
    if (!sh.hidden) poserEncart();
  });
  // comme le prototype (`closeAll` puis l'aide) : l'Aura se referme quand l'aide s'ouvre ; le X la rouvre (C-193 : fermer ramène d'où l'on vient)
  function ouvrir(): void {
    aura?.fermer();
    G.ouvrir();
    if (im == null) derive();
  }
  function fermer(): void {
    G.fermer();
    if (im != null) horloge().annuleImage(im);
    im = null;
  }
  surToucher(croix, () => {
    // l'Aura se prépare sous l'aide, puis les deux glissent ensemble
    if (aura) aura.ouvrir(fermer);
    else fermer();
  });
  nav.poser('aideAura', () => {
    ouvrir();
  });
  return { ouvrir, fermer, ouvert: G.ouvert };
}
