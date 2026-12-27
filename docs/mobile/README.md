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

| Avant | Après |
|---|---|
| ![Synthèse sur une demi-hauteur](lecture-avant.png) | ![Zone de lecture agrandie](lecture.png) |

Le retour aux cartes puis au texte conservait 0 des 121 pixels parcourus. Le nouveau parcours en conserve 121. Le test de navigateur vérifie la position et le nombre de cartes révélées.

## Contrôles sur téléphone physique

- Essayer le clavier ouvert, la rotation et les barres du navigateur sur Android et iOS.
- Contrôler le cadrage de Squiky au-dessus des neuf cartes en portrait serré. Le gros plan peut encore couper le personnage.
- Mesurer les temps par image en lecture immobile, au zoom et pendant la distribution. Le chronométrage du rendu logiciel ne permet pas de prédire les performances du GPU mobile.
- Références de conception [W3C, redistribution du texte](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) et [dimensions des cibles tactiles](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html).
