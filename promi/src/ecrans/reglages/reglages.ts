/**
 * LOT 8, ÉTAPE 1 — LES RÉGLAGES (le prototype : `#settingsScreen`, HTML l. 3110–3124 ; retouché par lot-V16, lot-REGLAGES-PROFIL, lot-CERCLE-MUR
 * `encartReglages`, lot-V109-NOTIFS, lot-V124-GARDER, v163b C-195 / C-197, v213 C-314 / C-315, v214 C-317). Relevé du rendu : planche-lot8-reglages/
 * (WebKit, 430 × 932, l'appareil 390 × 844, clair et sombre).
 *
 * Le prototype, dans son ordre, et rien d'autre (Tom, 17 déc. 2026, point 7 : le choix du mode reste au Studio, C-390) :
 *  · l'encart « RÉGLAGES » (le « s » au bleu #82AEF8 qui clignote, C-281) et son X ;
 *  · TOI : le visage (sa graine ; l'appareil photo en coin), le prénom qui se modifie (le crayon) ;
 *  · l'encart « Découvre Ma Parole ! » (C-315, C-317) — il demande l'offre ;
 *  · « Soutenir Promi » (C-217), « Revoir la présentation » ;
 *  · PARTAGER : « Inviter » ; APP : « Notifications », « Vie privée » ; DONNÉES : « Sauvegarde locale », « Tout effacer » ;
 *  · COMPTE : « Garder ta Toile » (la porte `compte`, le panneau de l'onboarding : un seul code), « Se déconnecter » (avec un compte seulement :
 *    jamais en v1 — la connexion vient avec la Synchro, 1.1) ;
 *  · LÉGAL : « Conditions d’utilisation », « Politique de confidentialité », « À propos » ; le pied.
 * Une rangée dont l'écran n'est pas encore porté (Soutenir, la présentation, les notifications, la vie privée, le légal, à propos, l'offre) le DEMANDE
 * à la navigation : rien ne s'ouvre tant qu'il n'est pas porté (Tom, point 8 : ni cachée, ni rendue active autrement).
 */
import './reglages.css';
import type { Facade } from '../../moteur/facade.ts';
import type { Magasin } from '../../etat/magasin.ts';
import type { Navigation, Destination } from '../../navigation/navigation.ts';
import { estClair } from '../../etat/mode.ts';
import { el, surToucher } from '../commun.ts';
import { encart, glissiere } from '../liste/ecran-liste.ts';
import { fondVisageMoi, grain } from '../fiche/mots.ts';
import { annulable, confirmer } from '../feuilles/feuilles.ts';
import { reduirePhoto } from '../../metier/photo-profil.ts';
import { horloge } from '../../animation/horloge.ts';
import { relever } from '../../animation/releve.ts';
import { ajuste, kaki, vive } from '../../metier/pelote-couleurs.ts';
import { champSansEmoji } from '../../metier/emoji.ts';
import { palette } from '../../design/jetons.ts';

const TXT = {
  titre: 'Réglages',
  toi: 'Toi',
  photo: 'Toucher pour changer la photo',
  retirerPhoto: 'Retirer la photo',
  photoRetiree: 'Photo retirée',
  annuler: 'Annuler',
  decouvre: 'Découvre',
  maParole: 'Ma Parole !',
  soutenir: 'Soutenir Promi',
  revoir: 'Revoir la présentation',
  rejouer: 'rejouer ›',
  partager: 'Partager',
  inviter: 'Inviter',
  app: 'App',
  notifications: 'Notifications',
  viePrivee: 'Vie privée',
  viePriveeV: 'privé & partagé ›',
  donnees: 'Données',
  sauvegarde: 'Sauvegarde locale',
  verification: 'vérification…',
  active: 'active ✓',
  enregistre: 'enregistré ',
  indisponible: 'indisponible ici',
  effacer: 'Tout effacer',
  compte: 'Compte',
  garder: 'Garder ta Toile',
  deconnecter: 'Se déconnecter',
  legal: 'Légal',
  conditions: 'Conditions d’utilisation',
  politique: 'Politique de confidentialité',
  aPropos: 'À propos',
  va: '›',
  pied: ['Tes Promi perso restent sur ton appareil.', 'Privé par défaut, partagé quand tu le choisis. Pas de pub.'],
  // la feuille de « Tout effacer » (v163b C-195, lot-V16 `effaceTout`)
  effTitre: 'Tout effacer ?',
  effTexte: 'Tes Promi, tes Cercles et tes réglages seront effacés de cet appareil.',
  effOui: 'Effacer',
  effNon: 'Garder',
} as const;

/** les ellipses de la prise photo et du crayon (le prototype, `prof-cam`, `prof-pen`) */
const CAM =
  '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M4.5 8.5h3L9 6.5h6l1.5 2h3v10.5h-15z"/><circle cx="12" cy="13.2" r="3"/></svg>';
const PEN =
  '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19.5 8.5l-4-4L4 16z"/></svg>';

/** « #RRGGBB » → [r, g, b] */
function rvb(h: string): number[] {
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
}

export interface Reglages {
  ouvrir(): void;
  fermer(): void;
  ouvert(): boolean;
}

export function monterReglages(
  facade: Facade,
  magasin: Magasin,
  nav: Navigation,
  o: { inviter: () => void },
): Reglages {
  const dv = facade.appareil();
  const sh = el('div', { id: 'settingsScreen', class: 'ecran-liste ecran-reglages', role: 'dialog' });
  sh.hidden = true;
  const { plateau, croix, poserEncart } = encart(TXT.titre, true);
  const sc = el('div', { id: 'stScroll' });
  // l'écran déclare ce qui défile en lui (les juges du socle : `data-glisse`)
  sc.setAttribute('data-glisse', '1');

  const lab = (t: string): HTMLElement => {
    const g = el('div', { class: 'grouplab' });
    g.textContent = t;
    return g;
  };
  /** une rangée : son libellé (`.k`), sa valeur (`.v`), et ce qu'elle demande */
  const rangee = (id: string, k: string, v: string, dest: Destination | (() => void) | null, cls = ''): HTMLElement => {
    const c = el('div', { id, class: `scard${cls ? ' ' + cls : ''}`, role: 'button' });
    const kk = el('span', { class: 'k' });
    kk.textContent = k;
    const vv = el('span', { class: 'v ac' });
    vv.textContent = v;
    c.append(kk, vv);
    if (dest)
      surToucher(c, () => {
        if (typeof dest === 'function') dest();
        else nav.ouvrir(dest);
      });
    return c;
  };

  // ── TOI ──
  const prof = el('div', { class: 'prof-card' });
  const avW = el('div', { class: 'prof-ava-wrap' });
  const ava = el('div', { id: 'setAva', class: 'prof-ava', title: TXT.photo });
  const gr = el('div', { class: 'prof-grain' });
  ava.appendChild(gr);
  const cam = el('span', { class: 'prof-cam', 'aria-hidden': 'true' });
  cam.innerHTML = CAM;
  // le ✕ qui retire la photo (le prototype : `#setDelPhoto`, montré seulement s'il y a une photo) ; le sélecteur du système, caché
  const del = el('button', {
    id: 'setDelPhoto',
    class: 'prof-del',
    type: 'button',
    title: TXT.retirerPhoto,
    'aria-label': TXT.retirerPhoto,
  });
  del.textContent = '✕';
  const choix = el('input', { id: 'setPhotoInput', type: 'file', accept: 'image/*', hidden: '' });
  avW.append(ava, cam, del, choix);
  const nomR = el('div', { class: 'prof-name-row' });
  const nom = el('input', { id: 'setNameInput', class: 'prof-name-input', spellcheck: 'false', maxlength: '24' });
  champSansEmoji(nom);
  const pen = el('span', { class: 'prof-pen', 'aria-hidden': 'true' });
  pen.innerHTML = PEN;
  nomR.append(nom, pen);
  prof.append(avW, nomR);

  // ── L'ENCART « Découvre Ma Parole ! » (C-315 : « Découvre » à l'encre opposée de la pastille ; « Ma Parole ! » au bleu #82AEF8, C-317) ──
  const enc = el('div', { id: 'openPlusTop', class: 'set-cercle', role: 'button' });
  const scT = el('div', { class: 'sc-t' });
  const dec = el('span', { class: 'sc-dec' });
  dec.textContent = TXT.decouvre;
  scT.append(dec, document.createTextNode(' ' + TXT.maParole));
  enc.appendChild(scT);
  surToucher(enc, () => {
    nav.ouvrir('offre');
  });

  // ── LES RANGÉES, dans l'ordre du prototype ──
  const soutien = rangee('soutienCard', TXT.soutenir, TXT.va, 'soutien');
  const revoir = rangee('replayOnb', TXT.revoir, TXT.rejouer, 'presentation');
  const invite = rangee('setInvite', TXT.inviter, TXT.va, () => {
    o.inviter();
  });
  const notif = rangee('notifCard', TXT.notifications, TXT.va, 'notifications');
  const priv = rangee('privCard', TXT.viePrivee, TXT.viePriveeV, 'viePrivee');
  // la sauvegarde : son libellé, son état dessous (`v16-pile`) ; elle ne se touche pas
  const save = el('div', { class: 'scard v16-pile' });
  const saveK = el('span', { class: 'k' });
  saveK.textContent = TXT.sauvegarde;
  const saveV = el('span', { id: 'saveStatus', class: 'v' });
  saveV.textContent = TXT.verification;
  save.append(saveK, saveV);
  const effacer = rangee('resetData', TXT.effacer, TXT.va, () => {
    confirmer(dv, {
      titre: TXT.effTitre,
      texte: TXT.effTexte,
      oui: TXT.effOui,
      non: TXT.effNon,
      faire: toutEffacer,
    });
  });
  effacer.querySelector('.v')!.id = 'resetV';
  const garder = rangee('compteCard', TXT.garder, TXT.va, 'compte');
  const sortir = rangee('logoutCard', TXT.deconnecter, TXT.va, null);
  // v163b (C-195) : « Se déconnecter » seulement avec un compte — la v1 n'en a pas (la connexion vient avec la Synchro, 1.1)
  sortir.hidden = true;
  const cgu = rangee('cguCard', TXT.conditions, TXT.va, 'conditions');
  const pol = rangee('polCard', TXT.politique, TXT.va, 'politique');
  const apropos = rangee('aboutCard', TXT.aPropos, TXT.va, 'aPropos');
  const pied = el('div', { class: 'set-pied' });
  pied.append(TXT.pied[0], el('br'), TXT.pied[1]);

  sc.append(
    lab(TXT.toi),
    prof,
    enc,
    soutien,
    revoir,
    lab(TXT.partager),
    invite,
    lab(TXT.app),
    notif,
    priv,
    lab(TXT.donnees),
    save,
    effacer,
    lab(TXT.compte),
    garder,
    sortir,
    lab(TXT.legal),
    cgu,
    pol,
    apropos,
    pied,
  );
  sh.append(plateau, sc);
  dv.appendChild(sh);

  // ── le visage et le prénom ──
  function poserVisage(): void {
    const v = fondVisageMoi(magasin.etat().utilisateur);
    ava.style.background = v.fond;
    gr.style.backgroundImage = v.photo ? '' : `url(${grain()})`;
    gr.hidden = v.photo;
    del.hidden = !v.photo;
  }
  // ── la photo (v5, Tom 17 déc. : elle survit au rechargement) : toucher le visage ouvre le sélecteur du système (dans le geste) ; la photo choisie
  // est réduite (256 px, JPEG 0,85) puis rangée — jamais l'original ; le ✕ la retire et tire une graine neuve (un autre visage, le prototype),
  // « Annuler » rend la photo et la graine d'avant ──
  surToucher(ava, () => {
    choix.value = '';
    choix.click();
  });
  choix.addEventListener('change', () => {
    const f = choix.files?.[0];
    if (!f) return;
    void reduirePhoto(f).then((p) => {
      if (p) magasin.choisirPhoto(p);
    });
  });
  surToucher(del, () => {
    const u = magasin.etat().utilisateur;
    const avant = { photo: u.photo ?? null, graine: u.graine ?? 0 };
    magasin.choisirPhoto(null, (Math.random() * 1e9) | 0);
    annulable(dv, {
      mot: TXT.photoRetiree,
      annuler: TXT.annuler,
      defaire: () => {
        magasin.choisirPhoto(avant.photo, avant.graine);
      },
    });
  });
  /** le champ prend la largeur de son texte (lot-V16 `tailleNom` : la mesure, la chasse de chaque lettre, ses marges, 3 de jeu ; 240 au plus) */
  let cvN: HTMLCanvasElement | null = null;
  function tailleNom(): void {
    const c = getComputedStyle(nom);
    cvN ??= document.createElement('canvas');
    const g = cvN.getContext('2d');
    if (!g) return;
    g.font = `${c.fontStyle} ${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;
    const v = nom.value;
    const w =
      g.measureText(v).width +
      (parseFloat(c.letterSpacing) || 0) * v.length +
      (parseFloat(c.paddingLeft) || 0) +
      (parseFloat(c.paddingRight) || 0) +
      3;
    const px = `${String(Math.ceil(w))}px`;
    if (nom.style.getPropertyValue('width') !== px) {
      nom.style.setProperty('width', px, 'important');
      nom.style.setProperty('min-width', px, 'important');
    }
  }
  function poserNom(): void {
    nom.value = magasin.etat().utilisateur.prenom ?? '';
    tailleNom();
  }
  // le prototype (`wireProfile`) : vidé, l'ancien revient ; Retour valide (le champ perd la main). ÉCART NOMMÉ : le prototype ne gardait le nom
  // que pour la séance (`USER.name`) ; ici il s'enregistre (Tom, lot 8 : « les réglages gardés au rechargement »), par l'action de l'onboarding
  nom.addEventListener('input', tailleNom);
  nom.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') nom.blur();
  });
  nom.addEventListener('blur', () => {
    const v = nom.value.trim();
    if (v) magasin.choisirPrenom(v);
    poserNom();
  });

  // ── « Garder ta Toile » : un ton de la palette du Studio, retiré à chaque retour sur la page (v124, lot-V124-GARDER) — sa teinte gardée, sa
  // clarté ajustée jusqu'à 4,5:1 sur son fond (v125) ; jamais kaki ; aucun ton possible : l'encre du mode ; un retour change de ton quand la
  // palette le permet ──
  let dernier = -1;
  function tirerGarder(): void {
    const k = garder.querySelector<HTMLElement>('.k')!;
    const P = facade.tonsPelote();
    // le fond sous le libellé : la crème de la rangée en clair ; en sombre la rangée est transparente, c'est le corps de l'écran
    const fond = rvb(estClair() ? palette.creme95 : palette.seiche10);
    let bons: Array<[number, readonly number[]]> = [];
    for (let i = 0; i < P.length; i++) {
      const q = ajuste(P[i]!, fond, 4.5);
      if (!kaki(q)) bons.push([i, q]);
    }
    if (!bons.length)
      for (let i = 0; i < P.length; i++) {
        const q = ajuste(vive(ajuste(P[i]!, fond, 4.5)), fond, 4.5);
        if (!kaki(q)) bons.push([i, q]);
      }
    let c: readonly number[];
    let idx = -1;
    if (bons.length) {
      const cand = bons.filter((b) => b[0] !== dernier);
      if (cand.length) bons = cand;
      const t = bons[Math.floor(Math.random() * bons.length)]!;
      c = t[1];
      idx = t[0];
    } else c = rvb(estClair() ? palette.brun09 : palette.creme95);
    dernier = idx;
    const v = `rgb(${String(c[0])}, ${String(c[1])}, ${String(c[2])})`;
    k.style.setProperty('color', v, 'important');
    k.style.setProperty('-webkit-text-fill-color', v, 'important');
  }

  // ── « Sauvegarde locale » (le prototype, `updateSaveStatus`) : « active ✓ » tant que rien ne s'est écrit dans la séance, puis « enregistré HH:MM » ;
  // « indisponible ici » si le stockage refuse ──
  function poserSauvegarde(): void {
    const t = magasin.dernierEnregistrement();
    if (t === false) saveV.textContent = TXT.indisponible;
    else if (t == null) saveV.textContent = TXT.active;
    else {
      const d = new Date(t);
      saveV.textContent =
        TXT.enregistre + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    }
  }
  magasin.abonner((_e, action) => {
    if (sh.hidden) return;
    poserSauvegarde();
    if (action === 'choisirPhoto') poserVisage();
  });

  // ── « Tout effacer » (C-233) : l'aplat de l'onboarding posé, l'état de l'appareil effacé, puis l'app se recharge UNE FOIS L'APLAT PEINT (deux
  // images) — l'onboarding revient (le verrou : un stockage vierge) ──
  function toutEffacer(): void {
    const ap = el('div', { class: 'aplat-efface' });
    dv.appendChild(ap);
    magasin.effacerTout();
    horloge().image(() => {
      horloge().image(() => {
        location.reload();
      });
    });
  }

  // « un retour » (le prototype : la page redevient celle qu'on voit au milieu de l'écran) : une couche posée par-dessus les Réglages — le panneau
  // du compte, la feuille de confirmation — vient de partir
  new MutationObserver((ms) => {
    if (sh.hidden) return;
    for (const m of ms)
      for (const n of m.removedNodes)
        if (n instanceof HTMLElement && (n.id === 'accRappelCompte' || n.id === 'v16Conf')) {
          tirerGarder();
          return;
        }
  }).observe(dv, { childList: true });

  const G = glissiere(sh, dv, false, () => {
    sc.scrollTop = 0;
    poserEncart();
  });
  void document.fonts.ready.then(() => {
    if (!sh.hidden) {
      poserEncart();
      tailleNom();
    }
  });
  function ouvrir(): void {
    poserVisage();
    poserNom();
    poserSauvegarde();
    tirerGarder();
    G.ouvrir();
    // R3 : les images de l'ouverture, relevées sur l'iPhone (comme Partager)
    relever('Réglages : ouverture', 800);
  }
  function fermer(): void {
    if (document.activeElement === nom) nom.blur();
    G.fermer();
    relever('Réglages : fermeture', 800);
  }
  surToucher(croix, fermer);
  nav.poser('reglages', ouvrir);
  return { ouvrir, fermer, ouvert: G.ouvert };
}
