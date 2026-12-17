/**
 * LES PAGES DES RANGÉES DES RÉGLAGES (lot 8b) — le prototype, à l'identique : le légal et À propos (lot-V16, `page()`, l. 38171–38206), la Vie
 * privée (`#privScreen`, l. 3091–3107, 3633–3648), les Notifications (lot-V109-NOTIFS, l. 40935–40961). Chacune monte du bas par-dessus les
 * Réglages (la glissière des écrans, `monterPage`) ; son X la redescend et rend les Réglages tels qu'ils étaient (C-193).
 *
 * ÉCARTS NOMMÉS (repris.json, « _ecarts-comportement ») :
 *  · ÉCART NOMMÉ « version-a-propos » — la dernière ligne d'À propos dit « Promi · » et la version de l'app ; le prototype y affiche « Promi · [object Object] »
 *    (`window.PROMI_VERSION` est devenu un objet en v145) ;
 *  · ÉCART NOMMÉ « notifs-permission » — la bascule « Mes paroles datées » écrit `reglages.notifOn` et ne demande aucune permission : le prototype appelle `Notification
 *    .requestPermission`, absent de la WebView d'iOS — il n'y demande donc rien non plus. Les rappels eux-mêmes (R-020 à R-026) attendent leur lot.
 */
import './pages.css';
import { el, surToucher } from '../commun.ts';
import { toast } from '../feuilles/feuilles.ts';
import type { Navigation } from '../../navigation/navigation.ts';
import { monterPage } from './page.ts';
import { APROPOS, CREDITS, OFL } from './pages-textes.ts';

const TXT = {
  legal: 'Légal',
  conditions: 'Conditions d’utilisation',
  politique: 'Politique de confidentialité',
  bientot: 'Bientôt disponible.',
  aPropos: 'Promi',
  version: 'Promi · ',
  viePrivee: 'Vie privée',
  prSub: 'Privé par défaut. Partagé seulement quand tu le choisis.',
  prPromi: 'Tes Promi',
  prPerso: 'Tes Promi perso',
  prPersoV: 'privés sur ton appareil',
  prPartage: 'Ce que tu partages',
  prPartageV: 'synchronisé pour tes proches',
  prCompte: 'Compte',
  prCompteV: 'seulement si tu partages',
  prTraceurs: 'Traceurs',
  prTraceursV: 'aucun',
  prExport: 'Exporter mes données',
  prExportV: 'copier ›',
  prFin:
    "Tes Promi perso restent sur ton téléphone. Ce que tu déposes dans un Cercle est partagé avec ses membres — rien d'autre ne sort.",
  prCopie: 'Tes données sont dans le presse-papier',
  prImpossible: 'Copie impossible ici',
  notifications: 'Notifications',
  ntDatees: 'Mes paroles datées',
  ntDateesS: 'un petit mot la veille',
  ntLair: 'Mes paroles en l’air',
  ntLairS: 'de temps en temps, un mot',
  ntHeure: 'L’heure',
  ntHeureV: 'le soir, vers 19 h',
  ntLance: 'Ce qu’on me lance',
  ntLanceS: 'Chiches, invitations, réponses · bientôt',
} as const;

export interface PagesReglages {
  /** la page ouverte, s'il y en a une (les tests) */
  ouverte: () => string | null;
}

export function monterPagesReglages(
  dv: HTMLElement,
  nav: Navigation,
  o: {
    version: string;
    /** le nombre de paroles (le prototype : `promises.length`, brouillons compris) */
    nbParoles: () => number;
    /** l'export du prototype : `{promises, NUE, NUEEMEM, PEOPLE}`, indenté de 2 */
    exporter: () => string;
    notifs: () => boolean;
    choisirNotifs: (on: boolean) => void;
  },
): PagesReglages {
  // ── le légal (un seul écran pour les deux rangées, comme le prototype : `legalScreen`, titre « Légal ») ──
  const legal = monterPage(dv, { id: 'legalScreen', titre: TXT.legal, marque: true });
  const lH = el('h3');
  const lP = el('p', { class: 'v16-bientot' });
  lP.textContent = TXT.bientot;
  legal.corps.append(lH, lP);
  const ouvreLegal = (nom: string): void => {
    lH.textContent = nom;
    legal.ouvrir();
  };
  nav.poser('conditions', () => {
    ouvreLegal(TXT.conditions);
  });
  nav.poser('politique', () => {
    ouvreLegal(TXT.politique);
  });

  // ── À propos (`aboutScreen`, titre « Promi ») ──
  const ap = monterPage(dv, { id: 'aboutScreen', titre: TXT.aPropos, marque: true });
  ap.corps.innerHTML = APROPOS + CREDITS;
  const pre = ap.corps.querySelector('details pre');
  if (pre) pre.textContent = OFL;
  const ver = el('p', { class: 'v16-version' });
  ver.textContent = TXT.version + o.version;
  ap.corps.appendChild(ver);
  nav.poser('aPropos', () => {
    // le prototype rebâtit la page à chaque ouverture : la licence y est toujours repliée
    ap.corps.querySelector('details')?.removeAttribute('open');
    ap.ouvrir();
  });

  // ── la Vie privée (`privScreen`) ──
  const pv = monterPage(dv, { id: 'privScreen', titre: TXT.viePrivee, marque: true, classe: 'ecran-priv' });
  const sub = el('div', { class: 'sub' });
  sub.textContent = TXT.prSub;
  const cartes = el('div', { class: 'scards' });
  const carte = (k: string, v: string, id?: string, ac = false): HTMLElement => {
    const c = el('div', id ? { class: 'scard', id } : { class: 'scard' });
    const kk = el('span', { class: 'k' });
    kk.textContent = k;
    const vv = el('span', { class: ac ? 'v ac' : 'v' });
    vv.textContent = v;
    c.append(kk, vv);
    cartes.appendChild(c);
    return vv;
  };
  const compte = carte(TXT.prPromi, '—', undefined);
  compte.id = 'pvCount';
  carte(TXT.prPerso, TXT.prPersoV);
  carte(TXT.prPartage, TXT.prPartageV);
  carte(TXT.prCompte, TXT.prCompteV);
  carte(TXT.prTraceurs, TXT.prTraceursV);
  carte(TXT.prExport, TXT.prExportV, 'pvExport', true);
  const fin = el('div', { class: 'pv-fin' });
  fin.textContent = TXT.prFin;
  pv.corps.append(sub, cartes, fin);
  surToucher(cartes.querySelector<HTMLElement>('#pvExport')!, () => {
    let d = '';
    try {
      d = o.exporter();
    } catch {
      toast(dv, TXT.prImpossible);
      return;
    }
    const cb = navigator.clipboard as Clipboard | undefined;
    if (cb?.writeText)
      void cb.writeText(d).then(
        () => {
          toast(dv, TXT.prCopie);
        },
        () => {
          toast(dv, TXT.prImpossible);
        },
      );
    else toast(dv, TXT.prImpossible);
  });
  nav.poser('viePrivee', () => {
    compte.textContent = `${String(o.nbParoles())} Promi`;
    pv.ouvrir();
  });

  // ── les Notifications (`notifScreen`, titre en Gilbert comme Soutenir) ──
  const nt = monterPage(dv, { id: 'notifScreen', titre: TXT.notifications, classe: 'ecran-notif' });
  nt.corps.classList.add('nt-corps');
  const rangee = (k: string, s: string | null, droite: HTMLElement, cls = ''): HTMLElement => {
    const r = el('div', { class: `nt-row${cls ? ' ' + cls : ''}` });
    const tx = el('div', { class: 'nt-tx' });
    const kk = el('span', { class: 'nt-k' });
    kk.textContent = k;
    tx.appendChild(kk);
    if (s) {
      const ss = el('span', { class: 'nt-s' });
      ss.textContent = s;
      tx.appendChild(ss);
    }
    r.append(tx, droite);
    return r;
  };
  const togDatees = el('span', { class: 'nt-tog' });
  const datees = rangee(TXT.ntDatees, TXT.ntDateesS, togDatees);
  datees.setAttribute('role', 'switch');
  // le mur de Ma Parole ! (le flou des murs, 4,8 px : en v1 personne n'est membre, rien ne s'y touche)
  const mur = el('div', { class: 'nt-mur' });
  const lair = rangee(TXT.ntLair, TXT.ntLairS, el('span', { class: 'nt-tog' }));
  lair.setAttribute('role', 'switch');
  lair.setAttribute('aria-checked', 'false');
  const hv = el('span', { class: 'nt-v' });
  hv.textContent = TXT.ntHeureV;
  const heure = rangee(TXT.ntHeure, null, hv);
  heure.setAttribute('role', 'button');
  mur.append(lair, heure);
  const lance = rangee(TXT.ntLance, TXT.ntLanceS, el('span', { class: 'nt-tog' }), 'nt-bientot');
  lance.setAttribute('aria-disabled', 'true');
  nt.corps.append(datees, mur, lance);
  const poseDatees = (): void => {
    const on = o.notifs();
    togDatees.classList.toggle('on', on);
    datees.setAttribute('aria-checked', String(on));
  };
  surToucher(datees, () => {
    o.choisirNotifs(!o.notifs());
    poseDatees();
  });
  nav.poser('notifications', () => {
    poseDatees();
    nt.ouvrir();
  });

  const pages: [string, { ouvert: () => boolean }][] = [
    ['legal', legal],
    ['aPropos', ap],
    ['viePrivee', pv],
    ['notifications', nt],
  ];
  return { ouverte: () => pages.find(([, p]) => p.ouvert())?.[0] ?? null };
}
