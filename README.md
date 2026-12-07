# SimuOTDR

Réflectomètre optique (OTDR) virtuel pour apprendre à lire une trace de fibre optique en Bac Pro CIEL :
mesurer des distances avec les curseurs **C** et **D**, des pertes avec les curseurs **A** et **B**.

Site statique en HTML/CSS/JavaScript (modules ES), sans construction ni dépendance.
Les fichiers doivent être servis par un serveur web (les modules ne se chargent pas en `file://`) :

```bash
cd html
python -m http.server 8765
```

puis http://localhost:8765/ — ajouter `?prof` à l'adresse affiche le tableau des événements et les
valeurs attendues des exercices.

## Ce que l'appareil simule

Les traces ne sont pas des images : elles sont **calculées** pour chaque réglage à partir de la liaison.

- Rétrodiffusion de Rayleigh affichée en 5·log (la pente est l'affaiblissement linéique, en dB/km).
- Hauteur des pics calculée à partir de la réflectance et de la largeur d'impulsion, saturation du
  récepteur et traîne après une forte réflexion (zones mortes).
- Largeur d'impulsion : événements proches confondus, transitions étalées sur la longueur de l'impulsion.
- Bruit : il diminue avec l'impulsion et le temps de moyennage (dynamique) ; mode temps réel bruité.
- OTDR quadruple : 850 / 1300 nm (port multimode) et 1310 / 1550 nm (port monomode). Les liaisons 1, 2, 5, 7
  et 9 existent dans les deux types de fibre : la longueur d'onde choisie décide de la fibre mesurée. Les courbures
  perdent beaucoup plus aux grandes longueurs d'onde.
- Indice de groupe (IOR) : un indice mal réglé fausse les distances.
- Gain apparent entre deux fibres de rétrodiffusion différente ; mesure dans les deux sens.
- Réflexions fantômes (échos) entre événements très réfléchissants.
- Points de mesure (pas d'échantillonnage) visibles quand on zoome ; les curseurs s'y accrochent.

## Bibliothèque

1. Liaison du cours (BA 500 m + liaison 200 m + BF 500 m)
2. Liaison inter-bâtiments monomode (épissure, courbure)
3. FTTH depuis la PTO (connecteurs APC, coupleur 1:8)
4. Liaison longue distance 41 km (épissures tous les 4 km, gain apparent)
5. Recherche de coupure
6. Réseau multimode OM3 (deux connecteurs à 3 m : zone morte)
7. Réflexion fantôme
8. Gain apparent : mesure dans les deux sens
9. Exercice : liaison tirée au hasard

Ajouter une liaison : `html/js/bibliotheque.js` (le format est décrit en tête du fichier).

## Organisation

Le dépôt reprend la structure de `/var/www/simuotdr/` sur SRV-WEB-CIEL (7.22.0.20, Apache) :

```
html/    ->  /var/www/simuotdr/html/   DocumentRoot du vhost simuotdr.eetaae.fr (contenu copié tel quel)
logs/    ->  /var/www/simuotdr/logs/   error.log et access.log d'Apache (vide dans le dépôt)
```

Mettre à jour le serveur = remplacer le contenu de `html/` par celui du dépôt (propriétaire `www-data`).

- `html/index.html`, `html/css/style.css`, `html/icons/` — page, apparence, icône.
- `html/js/modele.js` — physique de l'OTDR (sans DOM) : calcul de la trace, bruit, bilan des événements, corrections.
- `html/js/bibliotheque.js` — liaisons et questions.
- `html/js/ecran.js` — dessin de l'écran de l'appareil (canvas 800 × 600 logique).
- `html/js/schema.js` — schéma de la liaison.
- `html/js/app.js` — façade, molette, zoom, curseurs, acquisition, exercices.
- `deploiement/deployer.sh` — mise à jour sur le serveur nginx du labo (comme SimuOscillo).
- `deploiement/deployer-ciel.sh` — copie de `html/` sur SRV-WEB-CIEL (à lancer seulement sur demande).
