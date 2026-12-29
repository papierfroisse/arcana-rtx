# Vol au nid — décision de préproduction

**Réserver le vol à un moment volontaire dans la cabane.** Ne pas déclencher un envol lors de la distribution ou du déchiffrage des cartes. Les ailes occupent précisément la zone dont le joueur a besoin. Voir le [parcours de lecture](parcours-animation.md).

Étude croisée animation, composition, ergonomie et performances du prototype [c8632f8](https://github.com/papierfroisse/arcana-rtx/commit/c8632f8e2251ccf7cd478ce9740766b193c1f1f6). Le vol existe à titre expérimental. Les solutions ci-dessous ne sont pas implémentées.

## Où les ailes quittent l’écran

![Marge aux bords pendant le vol](vol-cadrage.svg)

| Surface CSS | Ailes hors champ sur 112 poses | Dépassement maximal | Centre d’un œil hors champ, poses | Papier à la dépose |
| --- | ---: | ---: | ---: | ---: |
| 320 × 568 | 54 | 95 px | 0 | 11 × 10 px |
| 360 × 740 | 42 | 117 px | 0 | 15 × 13 px |
| 390 × 844 | 43 | 134 px | 0 | 17 × 14 px |
| 844 × 390 | 35 | 148 px | 3 | 13 × 8 px |
| 802 × 293 | 52 | 118 px | 15 | 11 × 7 px |
| 667 × 375 | 32 | 141 px | 2 | 12 × 8 px |

Le pire dépassement survient à 2,30 s dans les six cas, quand les ailes montent près de la caméra. En 768 × 1024, le point de dépôt est indisponible avec ce cadrage. Les boutons et panneaux peuvent cacher encore davantage la scène. L’objet devient très petit au dépôt. Sa reconnaissance doit se faire au départ, sur la table.

### Refaire le calcul

Avec les dépendances du projet installées et Node 24, lancer depuis la racine :

```sh
node docs/mobile/mesure-vol.mjs --svg
```

Le script anime le modèle compact par pas de 1/30 s. Il utilise la caméra de consultation, Belline 58 × 98 et le carré de neuf cartes. Entre 1,80 et 5,50 s incluses, il projette les sommets des deux maillages de plumes et les centres des yeux. Une marge négative indique qu’au moins un sommet dépasse un bord. Le papier est mesuré à 1 s puis à 3,33 s. Colonnes de sortie dans l’ordre : largeur, hauteur, largeur initiale du papier, largeur et hauteur à l’arrivée, poses coupées, poses avec œil hors champ, marge minimale et instant du minimum.

Le canevas est simulé. Ces valeurs ne décrivent ni la visibilité après occultation, ni les performances du GPU, ni un essai Safari ou Android. Le script utilise des méthodes internes du prototype. Refaire la mesure après toute modification de caméra ou de modèle.

## Direction d’animation à tester

- **Prise.** Garder un seul oiseau de papier pour régler la taille et la silhouette. Inclinaison de la tête, immobilisation du regard, contact du bec puis soulèvement, sans glissement. L’objet ne doit pas traverser la nappe.
- **Départ.** Conserver l’angle, essayer un cadrage plus large uniquement pendant la scène volontaire. Fléchir les pattes, pousser sur la table et prendre de la distance avant la grande extension des ailes. Vérifier la marge sur le battement le plus haut. Une caméra plus large ne doit pas révéler les limites du décor peint.
- **Trajet.** Le prototype répète trois battements par seconde. Varier rythme, amplitude et inclinaison du corps entre propulsion et freinage. Guider le thorax et laisser le cou finir le geste. Synchroniser les sons sur les descentes accentuées. Vérifier la lisibilité à vitesse normale avant le ralenti.
- **Arrivée.** Aujourd’hui le bec vise une coordonnée du fond à une distance arbitraire de 2,25 fois la distance caméra–perchoir. Il reste sur cette cible environ 410 ms. Le nid est déjà complet et le papier disparaît. Essayer une petite tablette 3D invisible pour les appuis et un bord avant pour masquer la base du papier. Redresser le poitrail, ouvrir la queue, avancer les pattes, amortir, déposer puis relâcher. Montrer le nid avant et après le dépôt sans doubler le pliage. Prévoir une impulsion distincte au retour.
- **Si le vol ne tient pas dans le cadre**, garder la prise visible et proposer une courte transition vers un détail du nid. Comparer les deux versions sans imposer de mouvement de caméra pendant une consultation.
- **Autres objets.** Après validation seulement, essayer une brindille courte, lisible par sa silhouette. Réserver la plume à un deuxième essai de souplesse. Une fleur séchée impose un réglage supplémentaire de la prise et de l’occultation. Aucun de ces objets ne doit ajouter un passage obligatoire.

## Coût à contrôler

Le pliage compte 12 triangles. Sur le modèle compact, les ailes totalisent 11 372 sommets. Quand elles sont déployées, WingRig met à jour positions et normales. À six valeurs Float32 par sommet, cela représente 272 928 octets potentiellement transférés par image active, soit 7,8 Mio/s à 30 images/s. Estimation de volume, pas une preuve de ralentissement. Le moteur classe actuellement le vol seul comme repos. Une ombre actualisée toutes les cinq images donnerait seulement six états par seconde à 30 images/s. Essayer une ombre de contact au départ et à la pose, puis une ombre diffuse légère en transit.

Comparer repos, premier vol et cinq relectures sur téléphone. Mesurer par phase les intervalles entre images, p95, pauses de plus de 100 ms et baisse de résolution. Refaire après dix minutes. Le banc de mélange ne suffit pas. Rejeter une variante qui coupe une aile, masque le contact, double un objet ou retarde une action du joueur. Conserver l’alternative sans vol tant que l’essai sur appareil manque.

## Références

- [Berg et Biewener, 2010, Journal of Experimental Biology](https://pubmed.ncbi.nlm.nih.gov/20435815/) et [manuscrit, figures 4 et 7](https://scispace.com/pdf/wing-and-body-kinematics-of-takeoff-and-landing-flight-in-5dukqeachg.pdf). La poussée et la posture changent au cours du vol entre perchoirs. La distance et la scène du jeu diffèrent du protocole. Les durées proposées restent à tester.
- [Chrome DevTools, diagnostic Android](https://developer.chrome.com/docs/devtools/remote-debugging/). Désactiver la retransmission de l’écran pendant la mesure.
- [WebKit, analyse des images](https://webkit.org/blog/3996/introducing-the-rendering-frames-timeline/). Examiner le coût des tâches image par image sur Safari.
