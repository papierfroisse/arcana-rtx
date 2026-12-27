# Lumière de la cabane et appuis de Squiky

![Avant en haut et après en bas, sur le même cadre](squiky-lumiere.webp)

Comparatif logiciel du modèle à sa place de départ, au format paysage. Le haut reprend la version 3867797. Le bas ajoute les couleurs du tissu, les masques de contact et l’ombre douce sur la peau sous les ailes. Ce contrôle hors ligne utilise la géométrie du jeu et reproduit la composition sur le décor. Il exclut les cartes, l’interface, les plumes instanciées et les effets GPU.

## Ce qui change

- La lumière de la fenêtre traverse le milieu de la nappe. Une lumière plus chaude fait ressortir les plis côté cheminée. Un calque de faible résolution par orientation est calculé à la première utilisation et réutilisé lors du recadrage.
- Une ombre plus dense reste sous le poitrail. Les doigts ont chacun un cœur marqué et un bord diffus. La levée d’une patte atténue son ombre.
- En 3D, la lumière de la bougie se place au-dessus de sa coupelle. Son intensité et le halo du décor évoluent ensemble. Seule la fenêtre utilise une caméra d’ombre.

## Vérification restante

Sur téléphone et PC, comparer la prise au bec près de la bougie et le retour côté feu. Vérifier la lisibilité des cartes claires, les blancs du plumage et le temps par image au mélange. Sur l’écran étroit, contrôler la proximité de la queue et de la flamme. Le comparatif logiciel ne permet pas de juger les reflets et l’exposition finale du rendu accéléré.
