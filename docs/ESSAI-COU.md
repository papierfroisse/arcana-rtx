# Squiky au contact de la carte

Essai isolé du 27 décembre 2026 à partir de b02c706. En haut, le modèle de départ. En bas, la nouvelle déformation. De gauche à droite, la prise à 1,55 s, le retournement à 2,10 s et la pose à 2,55 s.

![Comparaison des trois poses de Squiky](squiky-cou-comparatif.jpg)

Ces vues utilisent le tampon de profondeur logiciel du projet sur la géométrie Three.js. Elles servent à examiner la silhouette et le raccord du poitrail. Le plumage instancié, les ombres et la lumière de la cabane restent à examiner sur GPU.

La peau se repliait sur elle-même à la base du cou. Pendant la flexion, une courbe de Bézier relie chaque méridien du cou au poitrail, en conservant la direction aux deux extrémités. Le recul supplémentaire des hanches atteint 10 mm en coordonnées du modèle. La partie avant des ailes rentre de 4 mm au maximum.

Le test de continuité dans tests/squiky-model.test.mjs échantillonne les trois variantes de la carte du jour à 60 Hz. Il compare les normales de deux rangées successives sur le tour du cou. Une inversion ou une valeur non finie fait échouer le test. Cette fréquence est celle de l’échantillonnage, elle ne mesure pas les performances du jeu.

Avant intégration, vérifier sur téléphone et PC la silhouette à pleine extension, les plumes de gorge en lumière rasante et la position des pattes au retour. Vérifier également la prise sur les neuf cartes du carré et le portrait étroit.
