#!/bin/sh
# LA PORTE D'INSTALLATION (Tom, 15 déc. 2026, nuit : « une passe complète sur le Mac, où tu es seul ») — rien ne s'installe sur l'iPhone sans elle verte.
# Dans l'ordre : vérifier (jetons, types, lint, format, unitaires) · construire (avec l'état du banc embarqué, comme la CI) · TOUT le rendu au pixel
# (les tests au geste réel et la dette @dette compris : sur le Mac ils sont jugés ; les tests de durée @duree seuls, à un ouvrier, la charge sous 8) · le banc de rendu · TOUTES les sondes
# (quatre parts à la fois). Aucun rejeu : un rouge est rouge. Sur le Mac, une perte de contexte WebGL est une erreur (socle-2 ne la note que sur la CI).
# La charge du Mac est lue avant : au-delà de 8, la porte attend (10 min au plus), puis s'arrête et le dit.
# Le résultat (chaque étape, sa durée, VERT ou ROUGE) : porte-resultats/porte-<date>.log ; le détail : .detail à côté.
#   npm run porte
set -u
cd "$(dirname "$0")/.." || exit 2
D=porte-resultats
mkdir -p "$D"
J="$D/porte-$(date +%Y-%m-%d-%H%M).log"
: > "$J"
dire() { echo "$*" | tee -a "$J"; }
charge() { sysctl -n vm.loadavg | awk '{print $2}'; }
attendu=0
while [ "$(charge | awk '{print ($1 > 8)}')" = 1 ]; do
  [ "$attendu" -ge "${PORTE_ATTENTE:-600}" ] && { dire "charge du Mac $(charge) au-delà de 8 depuis $((attendu / 60)) min : porte NON PASSÉE"; exit 3; }
  sleep 30
  attendu=$((attendu + 30))
done
# (C-392, 18 déc. 2026) la nuit du 16 au 17, le Mac s'est arrêté à 2 h 26 sur une panique du noyau du pilote graphique Intel (IGGuC.cpp :
# « Submission on work queue 39 failed due to insufficient space ») ; la tâche en faute : le simulateur iOS d'une AUTRE session (SimMetalHost,
# « ENTRE iPhone 17 »), pendant que la porte faisait tourner WebKit sur le même GPU. La porte ne part donc pas tant qu'un simulateur tourne (on ne
# le ferme jamais : il n'est pas à nous) — elle attend, puis s'arrête et le dit ; et le Mac ne se met pas en veille tant qu'elle tourne.
attendu=0
while pgrep -x SimMetalHost >/dev/null 2>&1; do
  [ "$attendu" -ge "${PORTE_ATTENTE:-600}" ] && { dire "un simulateur iOS tourne (SimMetalHost) depuis $((attendu / 60)) min : porte NON PASSÉE (le GPU partagé, C-392)"; exit 3; }
  sleep 30
  attendu=$((attendu + 30))
done
caffeinate -i -w $$ &
dire "porte · $(git rev-parse --short HEAD)$(git diff --quiet HEAD -- . || echo ' + modifs') · $(date '+%d/%m %H:%M') · charge $(charge)"
# chef de chantier, 18 déc. 2026 : chaque rapport de porte dit qu'aucun simulateur ne tournait au départ (C-392)
dire "aucun simulateur iOS détecté au départ (SimMetalHost absent$([ "$attendu" -gt 0 ] && echo ", après $attendu s d'attente"))"
T0=$(date +%s)
rouge=0
etape() {
  nom=$1
  shift
  t=$(date +%s)
  echo "── $nom" >> "$J.detail"
  "$@" >> "$J.detail" 2>&1
  r=$?
  [ $r = 0 ] && v=VERT || { v=ROUGE; rouge=1; }
  dire "$nom : $v ($(( ($(date +%s) - t) / 60 )) min $(( ($(date +%s) - t) % 60 )) s, charge $(charge))"
}
# l'état embarqué : celui du banc (comme la CI), celui d'avant remis à la fin
E=src/donnees/etat-embarque.json
# (une copie déjà faite n'est jamais réécrite : une porte arrêtée en route la laisse, la suivante la rend)
[ -f "$E" ] && [ ! -f "$D/.etat-embarque-avant.json" ] && cp "$E" "$D/.etat-embarque-avant.json"
etape "vérifier (jetons, types, lint, format, unitaires)" npm run verifier
node outils/embarquer-etat.ts ../banc-etats/etat-25.json >> "$J.detail" 2>&1
etape "construire" npm run construire
etape "rendu au pixel, tout sauf les durées (gestes réels et @dette compris), ${PORTE_OUVRIERS:-2} ouvriers" \
  npx playwright test --grep-invert "banc_rendu porté|@duree" --workers=${PORTE_OUVRIERS:-2} --retries=0
# les tests de DURÉE (@duree) : seuls, un ouvrier, la charge du Mac redescendue sous 8 (sous 4 ouvriers elle monte à 25–50 : ils mesureraient la machine)
n=0
while [ "$(charge | awk '{print ($1 > 8)}')" = 1 ] && [ $n -lt 40 ]; do sleep 15; n=$((n + 1)); done
etape "les durées (@duree), seules, 1 ouvrier (charge au départ $(charge))" npx playwright test --grep "@duree" --workers=1 --retries=0
etape "banc de rendu" npx playwright test tests/rendu/banc-rendu.spec.ts --workers=1 --retries=0
# toutes les sondes, en quatre parts à la fois — les deux serveurs démarrés ici, une fois (quatre parts qui les démarrent ensemble se les disputent)
t=$(date +%s)
# chaque serveur dans SON groupe de processus (`set -m`) : on l'arrête par son groupe, enfant de npx compris — jamais par un port ni par un nom (C-394,
# le garde-fou 12 : `kill $(lsof …)` visait ce qui écoute sur un port, y compris ce qui n'est pas à nous)
set -m
npx vite preview --port 5180 --strictPort >> "$J.detail" 2>&1 &
SV1=$!
python3 -m http.server 8753 --bind 127.0.0.1 --directory .. >> "$J.detail" 2>&1 &
SV2=$!
set +m
n=0
until curl -s -o /dev/null http://127.0.0.1:5180/ && curl -s -o /dev/null http://127.0.0.1:8753/app.html; do sleep 1; n=$((n + 1)); [ $n -ge 60 ] && break; done
P=""
for k in 1 2 3 4; do
  # l'état du banc, comme la CI : sur ce Mac les tests lisent sinon ton dernier export (etats/tom-*.json), où un test à trois paroles s'ignore et sa sonde ne peut pas mordre
  PROMI_ETAT=banc-etats/etat-25.json node outils/sondes.ts --part=$k/4 > "$J.sondes-$k" 2>&1 &
  P="$P $!"
done
s=0
for p in $P; do wait "$p" || s=1; done
for k in 1 2 3 4; do tail -1 "$J.sondes-$k" >> "$J.detail"; done
# le groupe entier : npx et son enfant
kill -TERM -- -"$SV1" -"$SV2" 2>/dev/null
[ $s = 0 ] && v=VERT || { v=ROUGE; rouge=1; }
dire "sondes, toutes (4 parts) : $v ($(( ($(date +%s) - t) / 60 )) min, $(cat "$J".sondes-* | grep -c '^PRISE') prises, $(cat "$J".sondes-* | grep -cE 'RATÉE') ratées, $(cat "$J".sondes-* | grep -c '^NON JUGÉE') non jugées, $(cat "$J".sondes-* | grep -c '^HORS-TEMPS') hors temps$(cat "$J".sondes-* | grep '^HORS-TEMPS' | awk '{printf " : %s", $2}'))"
[ -f "$D/.etat-embarque-avant.json" ] && mv "$D/.etat-embarque-avant.json" "$E"
dire "PORTE $([ $rouge = 0 ] && echo VERTE || echo ROUGE) — $(( ($(date +%s) - T0) / 60 )) min"
exit $rouge
