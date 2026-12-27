# Squiky sur petit écran

Captures locales de Chromium en WebGL2 logiciel, avec les animations réduites. La référence est le commit eb904bc, dont la compilation correspond au site vérifié (c898983a85f3dcea). Les tirages sont aléatoires. Comparer les commandes et la place du texte.

## Accueil en paysage · 568 × 280

Avant

![Noms des jeux superposés](accueil-avant.png)

Après

![Les trois noms sont séparés](accueil.png)

## Poser une question

![Les trois suggestions et les deux actions sont accessibles](question.png)

## Tirage en portrait · 320 × 568

![Les trois actions restent dans la largeur de la table](revelation.png)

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
- Contrôler le cadrage de Squiky au-dessus des neuf cartes en portrait serré. Le gros plan peut encore couper le personnage.
- Mesurer les temps par image en lecture immobile, au zoom et pendant la distribution. Le chronométrage du rendu logiciel ne permet pas de prédire les performances du GPU mobile.
- Références de conception [W3C, redistribution du texte](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) et [dimensions des cibles tactiles](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html).
