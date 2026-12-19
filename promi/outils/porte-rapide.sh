#!/bin/sh
# LA PORTE RAPIDE (chef de chantier, 16 déc. 2026) — 45 min au plus ; c'est ELLE qui autorise une installation (la porte complète, `npm run porte`, passe
# la nuit, sous caffeinate, 2 ouvriers au plus, jamais pendant la compilation d'un autre projet ; son résultat ouvre le rapport du lendemain).
# Dans l'ordre : vérifier (jetons, types, lint, format, unitaires — dont « jamais rm ») · construire (l'état du banc embarqué, comme la CI) · les tests au
# pixel et au geste des ÉCRANS TOUCHÉS ET DE LEURS VOISINS (la liste ECRANS, écrite ici, se met à jour à chaque lot) · leurs durées (@duree), seules ·
# l'ÉCHANTILLON ÉCRIT DU SOCLE (SOCLE) · les sondes de ces écrans (quatre parts). Une porte rouge n'autorise pas l'installation.
#   npm run porte:rapide
# ⚑ LA CHARGE DU MAC (Tom, 17 déc. 2026, garde-fou 11) — SEUIL = 8 (la charge d'une minute) : au-dessus, la porte ne démarre pas ; elle attend
# (10 min au plus), puis s'arrête en disant pourquoi (NON PASSÉE). Pendant chaque étape, la charge est relevée toutes les 30 s ; une étape ROUGE
# pendant laquelle la charge a dépassé 2 × SEUIL (une autre session) n'est PAS un résultat : la porte finit « NON JUGÉE » et n'autorise rien.
# Une installation ne repose que sur une porte VERTE d'un seul tenant — jamais sur un rejeu (s'il le fallait un jour, Tom le lit AVANT).
# ⚑ ARRÊTER UN PROCESSUS (garde-fou 12) : seulement par le numéro noté à son lancement — les serveurs sont lancés dans leur propre groupe
# (`set -m`) et arrêtés par lui ; jamais par un nom, jamais par « ce qui écoute sur un port ».
set -u
SEUIL=8
cd "$(dirname "$0")/.." || exit 2
# ── LE LOT 8 (17 déc.) : les Réglages, Soutenir, Ma Parole ! (leurs preuves au pixel, leurs gestes, les capitales composées) ; leurs voisins :
#    l'Aura (le grain du visage a changé de fichier), l'onboarding entier et le bandeau du compte (le panneau du compte en est sorti), l'accueil
#    (ses portes), la fiche (le visage de « Toi »), une personne, le mode ──
ECRANS="tests/rendu/reglages-lot8.spec.ts tests/rendu/lot8-gestes.spec.ts tests/rendu/presentation.spec.ts tests/rendu/langage.spec.ts tests/rendu/capitales.spec.ts tests/rendu/aura.spec.ts tests/rendu/onboarding.spec.ts tests/rendu/accueil.spec.ts tests/rendu/guide.spec.ts tests/rendu/personne.spec.ts tests/rendu/fiche.spec.ts tests/rendu/mode.spec.ts tests/rendu/cercle-mot.spec.ts tests/rendu/cercle-peaufiner.spec.ts tests/rendu/creation.spec.ts tests/rendu/fiche-membres.spec.ts tests/rendu/fiche-peaufiner-juges.spec.ts tests/rendu/pelote-places.spec.ts tests/rendu/cercle-depliee.spec.ts tests/rendu/page-plus.spec.ts tests/rendu/page-plus-juges.spec.ts tests/rendu/partager.spec.ts tests/rendu/cercle.spec.ts"
# (18 déc. 2026, C-413 : la CI n'a plus de part macOS — les six fichiers de gestes au doigt qui rougissent sous le WebKit de Linux sont jugés ICI ;
# « enchaîner deux écrans », 576 couples, par la porte complète de nuit)
SONDES_DE="reglages-lot8 lot8-gestes presentation langage capitales aura onboarding accueil guide personne fiche mode page-plus partager cercle"
# (19 déc. 2026, C-416 : la page +, Partager et la fiche d'un Cercle, touchés par les barres du bas)
SOCLE="l'inventaire des fonctions de l'accueil|couleurs : chaque écran porté|joignable : chaque élément|écrans : chaque écran porté|flash : rien ne paraît|superposition : deux textes|aspect A : chaque morceau|changements secs : aucun texte|le contrôle qui touche|aucun bouton n’attend"
D=porte-resultats
mkdir -p "$D"
J="$D/porte-rapide-$(date +%Y-%m-%d-%H%M).log"
: > "$J"
dire() { echo "$*" | tee -a "$J"; }
charge() { sysctl -n vm.loadavg | awk '{print $2}'; }
attendu=0
while [ "$(charge | awk -v s=$SEUIL '{print ($1 > s)}')" = 1 ]; do
  [ "$attendu" -ge "${PORTE_ATTENTE:-600}" ] && { dire "charge du Mac $(charge) au-delà de $SEUIL depuis $((attendu / 60)) min : porte NON PASSÉE (une autre session charge le Mac)"; exit 3; }
  sleep 30
  attendu=$((attendu + 30))
done
dire "porte rapide · $(git rev-parse --short HEAD)$(git diff --quiet HEAD -- . || echo ' + modifs') · $(date '+%d/%m %H:%M') · charge $(charge)"
# chef de chantier, 18 déc. 2026 : chaque rapport de porte dit qu'aucun simulateur ne tournait au départ (C-392)
dire "$(pgrep -x SimMetalHost >/dev/null 2>&1 && echo "⚠ un simulateur iOS tourne au départ (SimMetalHost)" || echo "aucun simulateur iOS détecté au départ")"
T0=$(date +%s)
rouge=0
nonjugee=""
# la charge la plus haute pendant une étape : relevée toutes les 30 s par un veilleur, arrêté par son numéro noté au lancement
CMAX="$J.cmax"
etape() {
  nom=$1
  shift
  t=$(date +%s)
  echo "── $nom" >> "$J.detail"
  charge > "$CMAX"
  set -m
  ( while :; do c=$(charge); awk -v c="$c" -v m="$(cat "$CMAX")" 'BEGIN{exit !(c > m)}' && echo "$c" > "$CMAX"; sleep 30; done ) &
  VEILLEUR=$!
  set +m
  "$@" >> "$J.detail" 2>&1
  r=$?
  kill -TERM -- -"$VEILLEUR" 2>/dev/null
  wait "$VEILLEUR" 2>/dev/null
  cm=$(cat "$CMAX")
  if [ $r = 0 ]; then v=VERT
  elif awk -v c="$cm" -v s=$SEUIL 'BEGIN{exit !(c > 2 * s)}'; then v="NON JUGÉE (charge $cm pendant l'étape)"; nonjugee="$nom"
  else v=ROUGE; rouge=1; fi
  dire "$nom : $v ($(( ($(date +%s) - t) / 60 )) min $(( ($(date +%s) - t) % 60 )) s, charge la plus haute $cm)"
}
E=src/donnees/etat-embarque.json
[ -f "$E" ] && [ ! -f "$D/.etat-embarque-avant.json" ] && cp "$E" "$D/.etat-embarque-avant.json"
etape "vérifier (jetons, types, lint, format, unitaires)" npm run verifier
node outils/embarquer-etat.ts ../banc-etats/etat-25.json >> "$J.detail" 2>&1
etape "construire" npm run construire
# shellcheck disable=SC2086
etape "les écrans touchés et leurs voisins, au pixel et au geste, 2 ouvriers" npx playwright test $ECRANS --grep-invert "@duree" --workers=2 --retries=0
# shellcheck disable=SC2086
etape "leurs durées (@duree), seules, 1 ouvrier" npx playwright test $ECRANS --grep "@duree" --workers=1 --retries=0 --pass-with-no-tests
etape "l'échantillon écrit du socle, 2 ouvriers" npx playwright test tests/rendu/socle-1.spec.ts tests/rendu/socle-2.spec.ts --grep "$SOCLE" --workers=2 --retries=0
t=$(date +%s)
charge > "$CMAX"
set -m
( while :; do c=$(charge); awk -v c="$c" -v m="$(cat "$CMAX")" 'BEGIN{exit !(c > m)}' && echo "$c" > "$CMAX"; sleep 30; done ) &
VEILLEUR=$!
set +m
# chaque serveur dans son propre groupe de processus (`set -m`) : npx laisse son enfant, le groupe l'emporte avec lui
set -m
npx vite preview --port 5180 --strictPort >> "$J.detail" 2>&1 &
SV1=$!
python3 -m http.server 8753 --bind 127.0.0.1 --directory .. >> "$J.detail" 2>&1 &
SV2=$!
set +m
n=0
until curl -s -o /dev/null http://127.0.0.1:5180/ && curl -s -o /dev/null http://127.0.0.1:8753/app.html; do sleep 1; n=$((n + 1)); [ $n -ge 60 ] && break; done
NOMS=$(for f in $SONDES_DE; do node -e "for (const s of require('./tests/rendu/sondes/$f.json')) console.log(s.nom)"; done)
P=""
for k in 1 2 3 4; do
  # shellcheck disable=SC2086
  PROMI_ETAT=banc-etats/etat-25.json node outils/sondes.ts --part=$k/4 $NOMS > "$J.sondes-$k" 2>&1 &
  P="$P $!"
done
s=0
for p in $P; do wait "$p" || s=1; done
for k in 1 2 3 4; do tail -1 "$J.sondes-$k" >> "$J.detail"; done
kill -TERM -- -"$SV1" -"$SV2" 2>/dev/null
kill -TERM -- -"$VEILLEUR" 2>/dev/null
wait "$VEILLEUR" 2>/dev/null
cm=$(cat "$CMAX")
if [ $s = 0 ]; then v=VERT
elif awk -v c="$cm" -v s=$SEUIL 'BEGIN{exit !(c > 2 * s)}'; then v="NON JUGÉE (charge $cm)"; nonjugee="les sondes"
else v=ROUGE; rouge=1; fi
dire "les sondes de ces écrans (4 parts) : $v ($(( ($(date +%s) - t) / 60 )) min, $(cat "$J".sondes-* | grep -c '^PRISE') prises, $(cat "$J".sondes-* | grep -cE 'RATÉE') ratées, $(cat "$J".sondes-* | grep -c '^NON JUGÉE') non jugées, $(cat "$J".sondes-* | grep -c '^HORS-TEMPS') hors temps$(cat "$J".sondes-* | grep '^HORS-TEMPS' | awk '{printf " : %s", $2}'))"
[ -f "$D/.etat-embarque-avant.json" ] && mv "$D/.etat-embarque-avant.json" "$E"
M=$(( ($(date +%s) - T0) / 60 ))
[ "$M" -gt 45 ] && dire "⚠ au-delà de 45 min ($M min)"
/usr/bin/trash "$CMAX" 2>/dev/null
if [ $rouge = 0 ] && [ -n "$nonjugee" ]; then
  dire "PORTE RAPIDE NON JUGÉE — $M min : « $nonjugee » rouge sous une charge plus de deux fois au-dessus du seuil ($SEUIL) ; à relancer, elle n'autorise rien"
  exit 3
fi
dire "PORTE RAPIDE $([ $rouge = 0 ] && echo VERTE || echo ROUGE) — $M min"
exit $rouge
