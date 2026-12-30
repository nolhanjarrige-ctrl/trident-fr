#!/bin/sh
# À lancer sur la machine où tourne Trident : récupère la dernière version du dépôt et l'installe.
set -eu
cd "$(dirname "$0")"
git pull --ff-only
sh dist/trident-fr.sh "$@"
