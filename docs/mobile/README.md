# Squiky sur petit écran

Captures locales de Chromium en WebGL2 logiciel, avec les animations réduites sauf pour le geste de Squiky. La référence est le commit eb904bc, dont la compilation correspond au site vérifié (c898983a85f3dcea). Les tirages sont aléatoires. Comparer les commandes et la place du texte.

## Accueil en paysage · 568 × 280

Avant

![Noms des jeux superposés](accueil-avant.png)

Après

![Les trois noms sont séparés](accueil.png)

## Poser une question

![Les trois suggestions et les deux actions sont accessibles](question.png)

## Tirage en portrait · 320 × 568

| Approche | Geste | Retour à la table |
|---|---|---|
| ![Squiky dans la cabane](squiky-approche.png) | ![Squiky penchée sur la première carte](squiky-geste.png) | ![Neuf cartes en gros plan](table.png) |

Le plan large laisse de la place à Squiky pendant son déplacement. Après sa réaction, la caméra se rapproche des cartes en 420 ms. Le dernier plan de Squiky se fond dans la nouvelle vue pendant les 135 premières millisecondes. Toucher « Lire la carte » interrompt le mouvement immédiatement. Avec les animations réduites, on arrive directement au gros plan. La troisième capture vient d’un autre tirage.

[Première carte en portrait](solo-portrait.png) · [Même carte après rotation](solo-paysage.png). Les Pénates sont renversées dans ce tirage.

Le test de cadrage dans `tests/shared-table.test.mjs` projette les coins des neuf cartes et les repères de hauteur de Squiky pour les trois jeux, les neuf positions et cinq formats d’écran. Un second contrôle suit les coins des cartes toutes les 35 ms pendant le mouvement.

## Lecture en portrait

| Ancienne version | Lecture compacte | Lecture agrandie |
|---|---|---|
| ![Ancienne synthèse](lecture-avant.png) | ![Cartes et texte](lecture.png) | ![Lecture agrandie](lecture-grande.png) |

Sur 320 × 568, la synthèse compacte occupe 196 px en bas de l’écran, contre 284 px sur la première capture. Le texte défile indépendamment des commandes. « Agrandir » passe de 16 à 18 px et donne plus de hauteur au texte. « Voir les cartes » libère la table et redonne accès au bouton « Nouveau tirage ».

[Voir le résultat sur 390 × 844](lecture-390.png)

Le test de navigateur contrôle la position de lecture après un aller-retour vers les cartes, les deux hauteurs et le nombre de cartes révélées.

## Lire une carte sans quitter la synthèse

Toucher une carte révélée ouvre son interprétation. Les flèches et le balayage horizontal naviguent entre les cartes déjà retournées. Le compteur indique la position dans cet ensemble. Quand une seule carte est disponible, les flèches et le compteur disparaissent.

« Reposer » revient au tirage ou à la synthèse selon le point de départ. Le navigateur conserve séparément la position dans chaque texte pendant le tirage.

![Fiche en portrait](carte-portrait.png)

| Rotation avant | Rotation après |
|---|---|
| ![Carte coupée à gauche](carte-rotation-avant.png) | ![Carte et lecture sur 568 × 280](carte-paysage.png) |

Contrôle tactile simulé sur 320 × 568. Après avoir défilé de 80 px dans la synthèse, ouvrir la carte du milieu, faire défiler sa fiche de 80 px puis passer à la suivante. Vérifier que la suivante commence en haut, que la précédente retrouve ses 80 px et que « Reposer » rétablit les 80 px de la synthèse.

## Contrôles sur téléphone physique

- Essayer le clavier ouvert, la rotation et les barres du navigateur sur Android et iOS.
- Retourner une carte de chaque rangée, ouvrir sa fiche puis la reposer. Vérifier que Squiky revient au geste suivant, y compris après rotation.
- Mesurer les temps par image en lecture immobile, au zoom et pendant la distribution. Le chronométrage du rendu logiciel ne permet pas de prédire les performances du GPU mobile.
- Références de conception [W3C, redistribution du texte](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) et [dimensions des cibles tactiles](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html).

## Carte du jour dans la cabane

| Départ | Après le retournement | Fiche de lecture |
|---|---|---|
| ![La carte sur la table](jour-table.png) | ![Squiky se redresse](jour-retour.png) | ![Question du jour et interprétation](jour-lecture.png) |

Chromium en WebGL2 logiciel. Les deux premiers écrans viennent du parcours animé en 320 × 640. La fiche est prise avec les animations réduites en 360 × 740. Le bouton d’accueil conserve la page et la surface de rendu. « Rejouer » relit la date locale, sans ajouter de consultation au journal.

En 2D, vérifier aussi le lien direct `?scene=jour&decor=illustre`, puis « Rejouer » et « Accueil ». Le tirage classique à une carte doit à nouveau proposer la question.

## Une pause avec Squiky

| Sur une patte | Trois graines | Premier coup de bec |
|---|---|---|
| ![Repos sur la table](sieste.png) | ![Graines sur la nappe](graines.png) | ![Squiky picore](picorage.png) |

Accueil 3D, Chromium WebGL2 logiciel, 360 × 740. Après 20 secondes à l’accueil, Squiky déplace son poids puis replie une patte. Elle se redresse vers la 35e seconde et change d’appui à la sieste suivante. Elle reste sur la table. Le bouton « Graines » lance trois coups de bec et réveille Squiky. Choisir un tirage pendant le repas doit retirer toutes les graines immédiatement.

## La bougie et le souffle des ailes

| Au repos | Premier battement | Deuxième battement |
|---|---|---|
| ![Flamme droite](bougie-repos.png) | ![Flamme inclinée](bougie-souffle.png) | ![Seconde oscillation](bougie-reprise.png) |

Détails du décor peint rendus dans Chromium en WebGL2 logiciel. Pour isoler le mouvement, la lumière ambiante est fixée au même instant dans les trois captures. La réaction est échantillonnée à 0, 175 et 505 ms après le premier battement. La mèche reste en place et la lumière de la bougie faiblit brièvement. Les trois petits battements quand on choisit un jeu produisent une réaction plus discrète.

Sur téléphone, vérifier la bougie à gauche de la table lors du choix de Belline puis lors de « Tout révéler ». Les animations réduites conservent le scintillement habituel.
