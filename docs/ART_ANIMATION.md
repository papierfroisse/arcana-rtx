# Squiky · première révélation du carré de neuf

**Fiche de production proposée · validation sur appareil requise**

Objectif de la prochaine scène jouable — depuis la table Belline, toucher la carte du milieu de la rangée proche de Squiky. Elle s’approche, la retourne, recule et réagit. Le joueur peut agrandir l’illustration, revenir à la table et poursuivre le même tirage. Les huit autres cartes restent à leur place.

## Ce que l’on doit reconnaître immédiatement

Reprendre le cadre de [la révélation](concept-squiky-revelation.png) et [du tirage caché](concept-squiky-cartes-cachees.png). À hauteur de joueur assis, fenêtre bleue à gauche, foyer à droite, lin olive sous les cartes. En portrait, resserrer sur la table en gardant les deux sources de lumière et la tête entière. Garder la grille légèrement irrégulière de `TableLayout.ts` et les cartes Belline de 58 × 98 mm. Les visuels du concept guident la composition. Les valeurs et les noms viennent du jeu.

Les photos de Squiky distinguent trois silhouettes. En alerte, le cou se dégage nettement des épaules. Au repos, le poitrail remonte sous le bec et une patte se replie. De trois quarts, l’aile suit le flanc jusqu’à la queue. Dans la capture de l’alpha, la tête paraît enfoncée entre les épaules et les plumes de l’aile dessinent des rangées trop régulières. Réserver la silhouette en boule au repos. Garder les photos originales hors des fichiers distribués.

## Livrables par métier, dans l’ordre

| Responsable | Travail à produire | Revue avant intégration |
|---|---|---|
| Personnage 3D | Une planche face, profil et trois quarts en pose attentive, penchée et au repos. Ajuster le cou, adoucir la jonction des épaules, varier les extrémités des plumes. | Comparer les silhouettes sans texture. Distinguer les trois poses à la taille du téléphone. |
| Animation | Prototyper avec le modèle articulé existant. Préparer ensuite un fichier Blender et un GLB avec bassin, cou, tête, mandibule, ailes, queue, pattes et repère `Squiky.billGrip`. | Superposer le repère au coin du papier au ralenti. Conserver un œil visible en prise de trois quarts. |
| Décor et lumière | Deux cadrages de référence, une table et un paquet en volume, lin mat, bougie et verre. Réutiliser les fonds du refuge pour la caméra fixe. | Vérifier sur fond clair et sombre que ni les plumes blanches ni le papier ne perdent leur texture. Contrôler l’ombre sous chaque patte. |
| Son | Isoler pas sur lin, contact du bec, froissement, retombée et roucoulement. Conserver les sons temporaires jusqu’à réception des prises autorisées. | Un seul départ par contact, même si une image est sautée. Squiky communique sans voix humaine. |

## Animation et contrainte à résoudre

La démo `?scene=squiky` pivote autour d’un bord fixe. Elle déplace donc le centre du papier de **58 mm**. L’espace entre deux cartes du carré est de **18 mm** avant les décalages de pose. Copier cette rotation ferait chevaucher la voisine. Dans `SquikyTurn.ts`, calculer la prise dans le repère de la carte choisie. Faire glisser légèrement le bord d’appui pendant la rotation, puis ramener la carte dans son empreinte initiale. Garder le coin saisi lié au bec jusqu’au lâcher. Conserver la distribution existante de `SquikyDeal.ts`.

| Temps indicatif | Geste et son |
|---|---|
| 0 à 1,55 s | Approche oblique, arrêt, inspection d’un œil. Pas au contact des doigts, puis petit toc du bec. |
| 1,55 à 2,55 s | Fermeture du bec, début de levée à 1,68 s. Froissement puis retombée sur le lin. |
| 2,55 à 4,95 s | Recul, regard vers le joueur. Poitrail gonflé et roucoulement pour une carte très favorable, immobilité puis clignement pour une carte difficile, tête inclinée sinon. |

## Feu vert pour étendre aux huit autres positions

- Tester les quatre coins de la carte à chaque phase. Aucun chevauchement avec les voisines, écart bec–coin inférieur à 1 mm pendant la prise, centre et angle finaux identiques à la pose prévue.
- Vérifier le retour de lecture, le double toucher et la rotation de l’écran en pleine animation. Une seule carte révélée et aucune nouvelle pioche. Prévoir une révélation courte si les animations sont réduites.
- Capturer le même geste sur Android en portrait et paysage puis sur ordinateur. Joindre modèle, navigateur, moteur actif, durée des images au mélange et au retournement. Conserver séparément les captures du rendu logiciel et celles du GPU.
- Comparer les images au repos, au contact et après recul. Si la pose force le cou ou les pieds à traverser la table, reprendre la trajectoire avant de détailler les plumes.
