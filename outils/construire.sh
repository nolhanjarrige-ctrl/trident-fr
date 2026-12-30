#!/bin/sh
# Construit dist/trident-fr.sh (le seul fichier à lancer sur le serveur).
set -eu
cd "$(dirname "$0")/.."; mkdir -p .construit dist
[ -f .amont/Tab.cpp ] || sh outils/telecharger.sh
for f in 1-textes 2-onglets 3-regles; do node outils/$f.mjs; done
node outils/4-assembler.mjs
V=$(sha256sum dist/trident-fr.js | cut -c1-8)
sed "s/__VER__/$V/" src/install.sh > dist/trident-fr.sh
gzip -9nc dist/trident-fr.js | base64 >> dist/trident-fr.sh
rm dist/trident-fr.js.tmp 2>/dev/null || true
echo "dist/trident-fr.sh prêt (version $V)"
