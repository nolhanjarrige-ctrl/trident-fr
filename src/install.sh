#!/bin/sh
# Traduction française de Trident Studio.
#   sh trident-fr.sh                  installe (ou réinstalle) dans le conteneur Docker trouvé tout seul
#   sh trident-fr.sh --remove         revient à l'anglais
#   TRIDENT=nom sh trident-fr.sh      force le nom du conteneur
#   TRIDENT_STATIC=/chemin sh ...     si Trident tourne sans Docker : dossier qui contient index.html
# Ne touche ni aux profils, ni aux modèles, ni au tranchage : seulement à 3 fichiers de l'interface web.
set -eu
VER=__VER__
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
DIR=/opt/api/static
if [ -n "${TRIDENT_STATIC:-}" ]; then
  get() { cp "$TRIDENT_STATIC/$1" "$2"; }
  put() { cat "$1" > "$TRIDENT_STATIC/$2"; }
  WHERE=$TRIDENT_STATIC
else
  command -v docker >/dev/null || { echo "ERREUR : pas de Docker ici. Lance ce script sur la machine où tourne Trident."; exit 1; }
  C=${TRIDENT:-$(docker ps --format '{{.Names}} {{.Image}}' | grep -i trident | head -n 1 | cut -d' ' -f1 || true)}
  [ -n "$C" ] || { echo "ERREUR : aucun conteneur Trident en marche. Regarde avec : docker ps"; exit 1; }
  get() { docker cp "$C:$DIR/$1" "$2" >/dev/null; }
  put() { chmod 644 "$1"; docker cp "$1" "$C:$DIR/$2" >/dev/null; }
  WHERE="conteneur $C"
fi
get index.html "$T/index.html"; get sw.js "$T/sw.js"
grep -q '<head>' "$T/index.html" || { echo "ERREUR : index.html inattendu, rien n'a été modifié."; exit 1; }
# Enlève d'abord une éventuelle ancienne installation
sed -i 's#<script src="/trident-fr.js[^>]*></script>##' "$T/index.html"
sed -i 's#\(url:"index.html",revision:"[0-9a-f]*\)-fr[0-9a-z]*"#\1"#' "$T/sw.js"
if [ "${1:-}" = "--remove" ]; then
  # Autre révision, pour que les navigateurs relisent la page
  sed -i 's#\(url:"index.html",revision:"[0-9a-f]*\)"#\1-fr0"#' "$T/sw.js"
  put "$T/index.html" index.html; put "$T/sw.js" sw.js
  echo "OK : interface d'origine remise ($WHERE)."; exit 0
fi
sed -i "s#<head>#<head><script src=\"/trident-fr.js?v=$VER\"></script>#" "$T/index.html"
sed -i "s#\(url:\"index.html\",revision:\"[0-9a-f]*\)\"#\1-fr$VER\"#" "$T/sw.js"
sed '1,/^__DATA__$/d' "$0" | base64 -d | gzip -dc > "$T/trident-fr.js"
grep -q __TRIDENT_FR__ "$T/trident-fr.js" || { echo "ERREUR : fichier abîmé pendant la copie, rien n'a été modifié."; exit 1; }
put "$T/trident-fr.js" trident-fr.js; put "$T/index.html" index.html; put "$T/sw.js" sw.js
echo "OK : traduction installée ($WHERE). Recharge la page deux fois."
exit 0
__DATA__
