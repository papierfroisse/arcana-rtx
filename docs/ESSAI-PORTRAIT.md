# Distribution guidée en portrait

![Avant à gauche et après à droite au départ de la pile](squiky-portrait-comparatif.jpg)

Même instant de la première carte Belline, format 390 × 844 par vue. Projection Three.js et rendu logiciel de la géométrie sur le décor du jeu. Les cartes sont représentées par leurs volumes, sans texture. L’interface, le plumage instancié et les effets GPU restent à examiner sur appareil.

Le plan large se déclenche au premier tirage guidé sur la table peinte en portrait. Il reste fixe entre deux cartes et prend fin au changement d’étape. La lecture retrouve son cadrage rapproché. Le mode manuel seul, le paysage et la table de compatibilité restent inchangés.

Le test de projection dans tests/shared-table.test.mjs parcourt chaque trajet à 30 échantillons par seconde sur cinq proportions d’écran, trois jeux et les sept tirages courts. Il contrôle la pile, les cartes posées, les coins du papier tenu au bec et un point représentant la queue en marche. Ce contrôle géométrique ne mesure pas les performances sur téléphone.

À vérifier sur appareil avec le carré de neuf de Belline, puis la croix celtique de Marseille. Observer la prise à gauche, le retour depuis la dernière carte, le passage à la lecture, puis refaire le parcours avec une rotation du téléphone. Sur écran très étroit, surveiller la proximité de la queue et de la bougie.
