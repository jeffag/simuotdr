#!/usr/bin/env bash
# Met à jour la copie de SimuOTDR sur le serveur nginx du LXC DOCKER-LAB.
#
# À lancer depuis Git Bash, à la racine du projet :
#   bash deploiement/deployer.sh
#
# Ce qui est envoyé : la dernière version validée (commit) du dépôt git, sans le dossier deploiement/
# ni les fichiers .git*. Le script refuse de partir s'il reste des modifications non validées,
# pour que le serveur et GitHub servent toujours la même version.
# (Pas de construction : le site est en HTML/JS/CSS directement servis.)
#
# Organisation sur le serveur (depuis le 2026-11-17) :
#   /srv/docker/nginx/compose.yaml          conteneur « nginx » (géré par l'utilisateur, jamais touché ici)
#   /srv/docker/nginx/nginx.conf            configuration des deux sites (gérée depuis le projet SimuCircuit)
#   /srv/docker/nginx/site/simuotdr/     <- ce script ne touche qu'à ce dossier
#
# Chemin suivi : poste Windows --scp--> nœud Proxmox --pct push--> LXC
# Variables modifiables : NOEUD (nœud Proxmox, SSH root par clé), CTID (n° du LXC), CLE (clé SSH privée)
set -euo pipefail

NOEUD="${NOEUD:-root@172.20.200.141}"
CTID="${CTID:-102}"
CLE="${CLE:-$HOME/.ssh/pve_claude}"
RACINE=/srv/docker/nginx
DEST=$RACINE/site/simuotdr
SSH=(ssh -i "$CLE" -o BatchMode=yes "$NOEUD")

cd "$(dirname "$0")/.."

echo "1/4 Vérification du dépôt…"
if [ -n "$(git status --porcelain)" ]; then
  echo "Des modifications ne sont pas validées (commit) :" >&2
  git status --short >&2
  echo "Validez-les (et poussez-les sur GitHub) avant de déployer." >&2
  exit 1
fi
VERSION=$(git log -1 --format='%h %s')
echo "    version : $VERSION"

echo "2/4 Archive…"
TRAVAIL=$(mktemp -d)
trap 'rm -rf "$TRAVAIL"' EXIT
# git archive : propriétaire root dans l'archive, uniquement les fichiers suivis par git
git archive --format=tar.gz -o "$TRAVAIL/simuotdr.tgz" HEAD -- . ':!deploiement' ':!.gitignore' ':!.gitattributes'

echo "3/4 Envoi vers le nœud puis le LXC $CTID…"
scp -i "$CLE" -o BatchMode=yes -q "$TRAVAIL/simuotdr.tgz" "$NOEUD:/tmp/simuotdr.tgz"
"${SSH[@]}" "pct push $CTID /tmp/simuotdr.tgz /tmp/simuotdr.tgz && rm -f /tmp/simuotdr.tgz"

echo "4/4 Installation…"
"${SSH[@]}" "pct exec $CTID -- bash -s" <<EOF
set -eo pipefail
# Le serveur doit déjà être en place (dossier et conteneur créés par l'utilisateur)
test -f $RACINE/compose.yaml
# Commandes séparées (pas de « && ») : avec set -e, la moindre erreur arrête le script.
# On vide le dossier puis on extrait dedans, sans recréer le dossier (montage Docker par inode).
mkdir -p $DEST
find $DEST -mindepth 1 -delete
tar --no-same-owner -xzf /tmp/simuotdr.tgz -C $DEST
rm /tmp/simuotdr.tgz
chmod -R a+rX $DEST
echo "    \$(find $DEST -type f | wc -l) fichiers en place"
docker ps --filter name=^nginx\$ --format '{{.Names}}  {{.Status}}  {{.Ports}}'
EOF

# Contrôle depuis le poste : la page doit répondre 200
CODE=$(curl -s -o /dev/null -w '%{http_code}' http://172.20.200.5/simuotdr/ || true)
echo "Contrôle : http://172.20.200.5/simuotdr/ -> $CODE"
[ "$CODE" = 200 ] || { echo "La page ne répond pas 200 : à vérifier." >&2; exit 1; }
echo "Terminé ($VERSION)."
