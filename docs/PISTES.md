# Pistes à explorer — rendu, Squiky, son, lectures

Carnet de pistes, pas une liste d'ordres. L'ordre de production reste dans [ROADMAP.md](../ROADMAP.md).
Rédigé le 27/12/2026 sur `55e295e`. Avant de démarrer une piste, vérifier qu'elle n'est pas déjà faite.

**Pour l'IA qui reprend :** une piste à la fois, en prototype isolé, avec capture avant/après et mesures. Ne rien fusionner sans l'accord de Novelastre.

## 1. Où en est le rendu

Accueil, 1280×720, profil Équilibré, Chrome sans carte graphique (rendu logiciel, WebGL2). Les FPS n'ont pas pu être mesurés : à faire sur un vrai PC et un vrai téléphone.

| Par image | Cabane modélisée (`d344c63`) | Décor peint (`55e295e`) |
| --- | ---: | ---: |
| Draw calls | 554 | 55 |
| Triangles | 1 161 782 | 295 121 |
| Objets visibles (meshes) | 308 | 37 |
| Réseau au chargement | 78,6 Mo | 1,6 Mo |

Le décor peint a réglé l'essentiel du poids. Ce qu'on voit encore sur la capture :

- Squiky ressort du décor : trop claire, contour crénelé, ombre au sol trop faible.
- Les ailes ressemblent à des volumes rapportés sur le corps.
- La tranche du paquet a une trame visible.
- **Gain facile :** `Squiky.undealt` (le paquet non distribué) compte 82 680 triangles, soit environ 65 % des triangles de la scène hors passes répétées. Quelques cartes et un bloc texturé suffiraient quand le paquet est au repos.

## 2. Piste prioritaire : Squiky

### 2a. Continuer le modèle actuel
`PlumageCoat.ts` pose déjà de vraies petites plumes. Comparer aux photos avec `/tools/studio/index.html`.
Reste noté dans HANDOFF : bec un peu long, tête un peu ronde, peau claire autour de l'œil, queue peu visible.
À ajouter : poitrail rond, port droit, pointe de queue sombre, ailes fondues dans le corps, lumière accordée au décor.

### 2b. Tester une base d'oiseau existante
[three.js Procedural Animals](https://github.com/majidmanzarpour/threejs-procedural-animals), licence MIT. Corbeau, poule et aigle, pas de pigeon.
Lu dans la doc et le code, **pas vu tourner** :

- squelette, chaque grande plume (ailes et queue) sur son propre os
- marche alternée, mouvement de tête, coup de bec
- au repos : tête penchée, lissage des plumes, ébrouement, étirement
- sommeil en boule, plumes gonflées
- niveaux de détail : `medium` 25 à 32 k sommets (téléphone), `high` 65 à 80 k

**Obstacle :** ses matières utilisent `onBeforeCompile` et `ShaderMaterial`, prévus pour `WebGLRenderer`. Le jeu utilise `WebGPURenderer` et TSL. Il faut porter les matières ou changer de moteur : chiffrer avant de décider.

Même sans l'adopter, ses réglages de marche et de repos (`src/core/motion/bird.js`, `birdActions.js`) sont une bonne référence.

<details><summary>Prompt prêt à coller</summary>

```
Prototype isolé, sans toucher au jeu.
Base : github.com/majidmanzarpour/threejs-procedural-animals
Lis llms.txt et docs/AUTHORING.md (section oiseau).
Crée l'espèce "pigeon" en partant du corbeau, d'après
docs/references : blanche, poitrail rond, port droit, bec rose
court, œil sombre, pattes rouges, pointe de queue sombre.
Scène : fond neutre, lumière douce, WebGLRenderer.
Montre d'abord la forme en gris, de face, de profil et de
trois quarts, à côté des photos. Attends mon accord.
Ensuite : plumage, marche, tête penchée, coup de bec, sommeil.
Compare au modèle actuel (PlumageCoat.ts), même angle, même
lumière. Donne les FPS, les draw calls et le coût du passage
de WebGPU à WebGL.
```
</details>

### 2c. Modèle Blender avec squelette
Le plus de contrôle artistique, le plus de travail. À garder si 2a et 2b plafonnent.

### Comportement
- Elle ne parle pas : gestes et roucoulements seulement. Elle se comporte comme un pigeon, elle ne joue pas la comédie.
- Retournement : elle approche, regarde d'un œil, tire le coin, recule, regarde le joueur. La carte suit vraiment le bec.
- Belle carte : plumes gonflées, roucoulement. Carte dure : immobile, cou tendu, clignement.
- Réactions intermittentes, 3 ou 4 variantes par geste. Coup d'ailes rare.
- Humeurs : câline ou picoreuse. Caresse et graine. Plus familière quand on revient.
- Nid : aiguilles de pin et vrais origamis de Novelastre. Elle trouve les papiers dans la cabane et le nid grandit à chaque visite.

## 3. Le décor

### 3a. Garder le décor peint (choix actuel)
Pousser l'intégration : même direction et même couleur de lumière sur Squiky et les cartes, ombres de contact, léger grain commun, objets de premier plan qui passent devant elle.
Rappel : une première version en fond JPG figé et pixelisé avait été rejetée. Garder du mouvement (feu, bougie, poussière) et une définition suffisante.

### 3b. Cabane 3D à lumière précalculée
Seulement si on veut bouger la caméra. Décor refait dans Blender, lumière calculée une fois avec Cycles et stockée en lightmaps, objets fixes fusionnés, GLB Meshopt, textures KTX2. En direct : Squiky, cartes, flammes, une seule ombre.
Budget proposé : moins de 150 draw calls, 400 000 triangles et 15 Mo au chargement.
L'ancienne cabane reste visible avec `?decor=libre`.

## 4. Le son
- Vrais roucoulements de Squiky, nettoyés, 3 ou 4 variantes. Fichiers d'origine, pas des versions passées par une messagerie.
- Pattes sur le lin, « toc » du bec, ailes, vrai papier pour les cartes.
- Feu et vent discrets.

## 5. Les lectures
Relevé sur l'alpha en ligne le 26/12. Le calcul du climat est inchangé dans `55e295e` ; revérifier le reste.

- **Grand Tableau :** climat toujours « lumineux », puisque les 36 cartes sont toujours présentes. Le tirage testé affichait 90 associations, sans tenir compte de la distance. Se limiter aux cartes proches.
- **Fait le 28/12 :** 139 associations Belline de plus (257), sens du tirage (passé, présent, suite), réponse directe aux questions fermées. Jamais de oui ou non sur la santé ou la mort.
- **Climat trop optimiste :** `EsotericAnalyzer.ts` ignore les cartes renversées. Simulation sur 3 cartes : « lumineux » 76 % du temps en Belline, 84 % en Marseille.
- **Renversées contradictoires :** amour, travail et spiritualité gardent le sens droit.
- Textes plus courts, qui répondent à la question. Choisir entre « tu » et « vous ».

## 6. Méthode de travail
Tirée d'[Afterlight](https://developers.openai.com/blog/building-afterlight-with-astra) (OpenAI) et de [STRADA](https://github.com/Leonxlnx/Strada) (MIT, code et fichiers Blender).

1. Une image cible : [concept-squiky-revelation.png](concept-squiky-revelation.png).
2. La forme en gris d'abord, les matières ensuite.
3. Même caméra, capture, comparaison, les 5 défauts les plus visibles, correction, reprise.
4. Mesures réelles à chaque passe. Si c'est moins beau, revenir en arrière.
5. Un script de contrôle par élément important, comme dans `tools/` de STRADA.
6. Signaler un défaut avec l'endroit, l'angle et une capture.

**À garder en tête :** beaucoup de rendus Astra spectaculaires sont des vidéos calculées image par image, pas des jeux. Le film de lancement en fait partie. Dans le [recensement consulté](https://github.com/flowith-ai/awesome-gpt-6.3-astra), 907 créations sur 2 896 sont classées vidéo, son et multimodal, contre 343 jeux.

## 7. Petites envies
Fenêtre à l'heure et à la météo du lieu, plume souvenir dans le journal, image à partager. Remplacer « Rhosgobel » (Tolkien) avant toute commercialisation.

## 8. Non vérifié
- Vidéo de lancement d'Astra et fils Reddit : inaccessibles, donc non consultés.
- FPS, chauffe et mémoire sur de vrais appareils.
- Rendu réel de la bibliothèque d'animaux.

## 9. Ordre conseillé
1. Alléger le paquet et mieux fondre Squiky dans le décor (2a, 3a).
2. Prototype pigeon (2b), comparé au modèle actuel.
3. Vrais sons (4).
4. Lectures (5), en parallèle si besoin.
5. Nid et humeurs.
