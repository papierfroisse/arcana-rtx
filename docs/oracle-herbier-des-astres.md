# L’Herbier des astres — Squiky

**État : 45/53 faces définitives candidates pour l'alpha.** L'ensemble est intégré dans le catalogue de textures utilisé par le moteur 3D et le mode de compatibilité. Les autres cartes restent jouables mais provisoires visuellement.

## Direction

Un oracle de cabane forestière : gravure ancienne, aquarelle patinée, tons de laiton, ivoire et indigo, végétation naturelle. Un seul motif symbolique dominant, lisible sur une petite carte, avec des détails à découvrir à l'agrandissement. Le cadre et la hiérarchie typographique restent identiques. Les glyphes du Soleil, de la Lune et de Mercure sont dessinés par le compositeur, pas générés par l'IA. Les trois hors-série restent sans glyphes.

Le dos des cartes, le format physique 58 × 98 mm et les règles de tirage restent inchangés.

## Provenance et iconographie

Illustrations originales créées via ImageGen, coordonnées avec les premières planches solaires de Squiky. Il s’agit d'une interprétation artistique des motifs traditionnels, non d'une reproduction d'une édition commerciale ni d'un fac-similé d'inventaire. Chaque feuille est conservée ici, hors des ressources distribuées aux joueurs. Les quadrants (haut gauche, haut droite, bas gauche, bas droite) sont associés aux identifiants dans le manifeste et le script.

Références documentaires de motifs :
- Mucem, jeu divinatoire de l'époque d'Edmond : https://artsandculture.google.com/asset/oracle-cards/bwF8XUGIo_VrDw
- Motifs de la Lune : https://chris-semet.net/2012/06/25/loracle-de-belline-les-cartes-gouvernees-par-la-lune/
- Motifs de Mercure : https://chris-semet.net/2012/06/25/loracle-de-belline-les-cartes-gouvernees-par-mercure/
- Les deux Étoiles : https://oraclebelline.com/carte-oracle-belline-l-etoile-de-l-homme.html et https://lunemagique.com/letoile-de-la-femme-oracle-belline/

Les motifs de la Lune et de Mercure ont été choisis notamment pour éviter la confusion avec les symboles modernes génériques : rapace/crapaud pour Maladie, chauve-souris/souris pour Vol-Perte, voilier pour Eau, tour pour Les Pénates, système d'astres pour Changement. Ce sont des repères iconographiques et non des conclusions médicales ou prédictions certaines. Une comparaison exhaustive avec chaque lame de l'édition historique n'a pas encore été faite.

## Fabrication

- Sources : `oracle-sources-01.png` à `oracle-sources-11.png`, en quadrants. Planches 1 à 6 : ImageGen (ChatGPT). Planches 7 à 11 : générateur d’images de Canva, avec la planche 6 comme modèle de style (27/12/2026).
- Composition et export : `node tools/build_illustrated_oracle.mjs` (ImageMagick 7 et DejaVu Serif). Utiliser `--from=7` pour ne reconstruire que les planches à partir de la 7. Sans ImageMagick sur le poste : conteneur Debian (imagemagick, fonts-dejavu, nodejs).
- Faces : WebP 580 × 980, qualité 85, matériau de papier mat partagé.
- Catalogue : `assets/oracle-art/manifest.json`. Les faces sont chargées à la demande, pas la collection entière au démarrage.
- Les limites de poids s'appliquent à chaque face et aux neuf faces les plus lourdes, plutôt qu'à la taille de l'ensemble du futur deck.
- La symbolique visuelle et les références d'assets sont synchronisées dans les fragments de données et le jeu compilé.

Restent Bonheur (45) et les sept lames de Saturne (46 à 52). La Carte Bleue est dessinée par `tools/build_carte_bleue.py`. Les validations de rendu sur GPU et téléphone physique restent à effectuer.
