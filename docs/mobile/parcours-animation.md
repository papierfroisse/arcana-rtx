# Squiky sur téléphone — quand montrer un geste ?

**Étude préalable du prototype c8632f8.** Décision proposée, sans changement du jeu. Avant de financer un mouvement en temps de rendu, vérifier que le joueur peut voir son début, son contact et son résultat, et que le geste l’aide dans l’action en cours.

## Vérification de « Tout révéler » sur 996e382

La [capture archivée](revelation.png) montre le bouton à 320 × 568 après la première carte. Elle ne montre pas le battement. Sur le carré Belline, le plan rapproché peut cacher Squiky avant l’appui. Le moteur crée ensuite la rafale, réaffiche Squiky et élargit le cadre. Conserver ce geste. La visibilité avant l’appui ne permet pas de décider de le supprimer.

Le test `node --test tests/phone-gust.test.mjs` vérifie 18 dimensions, une position de départ fixe et une carte déjà révélée. Il contrôle la projection d’un point de référence, les commandes d’animation et de son, les huit retournements demandés et le retour au plan serré. Les appels au modèle, au son et aux cartes sont simulés. Il ne prouve ni la visibilité des ailes entières ni la fluidité sur téléphone. Le Grand Tableau reste à vérifier séparément.

Le scénario tactile `tools/phone-check.mjs` contrôle les limites du bouton et son centre en portrait, en paysage et après la lecture. Les captures 07 à 09 couvrent l’état avant appui, un instant après et la disponibilité de la synthèse. Vérifier la phase exacte sur les images avant de conclure.

## Le carré de neuf cartes

| Moment | Ce que regarde le joueur | Mise en scène à essayer |
| --- | --- | --- |
| Arrivée dans la cabane | Squiky, la pièce et le choix du jeu | Regard et respiration discrets. Graines sur demande. Retirer le départ automatique vers le nid après cinq secondes. |
| Choix du tirage et question | Exemples, texte, clavier | Caméra stable. Suspendre les gestes si le clavier ou un panneau recouvre l’oiseau. Aucune action différée ne doit surgir à la fermeture. |
| Mélange et coupe | Paquet et boutons | Le papier et son bruit suffisent. Au plus un regard vers la pile si la tête est déjà visible. Éviter les ailes pendant le pic de charge. |
| « Tirer une carte » | Carte choisie et emplacement vide | Action immédiate. Garder la main au joueur, sans le faire attendre ni recadrer sur l’oiseau. |
| « Laisser Squiky tirer » | Trajet du paquet vers le tapis | Garder le même angle. Une première prise au bec bien visible, puis une distribution plus courte avec glissement des autres cartes. Tester face à la version longue. Conserver « Passer l’animation » dès la première prise. |
| Première révélation guidée | Coin de la carte, bec et illustration | Moment fort. Une prise, une bascule et un bref regard. Le titre reste lisible et la lecture est accessible dès que la face est visible. |
| Toucher une carte ou « Suivante » | Carte précise, comparaison entre voisines | Retournement court sur place. Garder la grille stable. Ne pas faire neuf allers-retours entre deux cadrages. |
| « Tout révéler » | Ensemble du tirage | Si les ailes tiennent déjà dans la zone libre et si le profil le permet, un seul geste puis une cascade. Sinon, cascade seule. Aucun bruit d’ailes orphelin. |
| « Lire la carte », carte suivante/précédente | Face agrandie et texte | Aucun geste de Squiky, pas de pas ni de roucoulement. Priorité au défilement, au zoom et à la voix demandée. Suspendre les effets couverts. |
| « Reposer » | Carte qu’on vient de lire | Restaurer la même grille, le même emplacement et la progression. Ne pas rejouer le geste. |
| Synthèse et journal | Sens du tirage, historique | Laisser la vue au repos, sans calcul de plumage ni d’ombre de l’oiseau. Conserver le défilement et l’audio choisi. |
| Retour volontaire dans la cabane | Squiky | Petit signe d’accueil. Réserver le vol au bouton du nid, après fermeture du journal et cadrage confirmé. |

**Carte du jour.** Une seule prise et un retournement dans le même plan si le bec et la carte tiennent ensemble. Enchaîner vers la lecture sans ajouter de pause. **Grand Tableau.** Garder les 36 cartes et leurs positions en vue. Afficher « Distribuer » ou « Tout révéler » si Squiky est absente. Ne pas promettre un geste invisible.

## Ce que le code fait déjà et ce qui reste à corriger

- `src/main.ts` distingue tirage manuel, guidé et passage rapide. La distribution guidée redemande une prise à chaque carte. La raccourcir est une proposition à comparer.
- Dans `MysticSceneEngine.syncShotVisibility`, la cabane peinte masque déjà l’oiseau en macro, en synthèse, dans les grands tirages et dans certains plans rapprochés. `WhitePigeonOracle.update` quitte immédiatement si la racine est invisible. Il serait inexact de compter toute l’animation au repos comme une dépense permanente.
- Un toucher direct appelle déjà `revealCard(c,false)`. Le bouton « Suivante » rappelle la voie guidée via `revealNextPlacedCard`. Réserver ce geste à une demande explicite « Avec Squiky ». Le bouton de synthèse demande actuellement un salut juste avant le changement de plan. Retirer cette demande si le salut ne peut pas être vu.
- La visibilité du modèle ne garantit ni le cadrage ni l’absence d’un panneau devant lui. Les chemins `homeWalk`, `advanceMeal`, `advanceFlight` et les poses guidées peuvent appeler le squelette en dehors de la mise à jour ordinaire. `revealAllPlaced` autorise un coup d’ailes quand l’objet existe, même si sa racine est cachée. `advanceGust` déclenche le son et les cartes ensemble. Ce constat sur le déclenchement seul ne décrit pas le cadrage pendant la rafale. Vérifier le Grand Tableau séparément.
- Le test de dialogue ouvert à l’accueil évite certains départs. Il ne suspend pas à lui seul un vol déjà lancé. Le banc de performances actuel mesure le mélange, pas le coût de la lecture ni du vol.

## Règles à valider avant développement

1. **L’état du tirage fait foi.** Séparer progression des cartes, gestes optionnels et sons de contact. Si le joueur passe, ouvre la lecture ou tourne son téléphone, terminer une seule fois la carte en cours et libérer le geste. Ne jamais bloquer la file de cartes en arrêtant simplement la boucle graphique.
2. **Tester la zone vraiment libre.** Déduire de la surface visible les barres, marges de sécurité, panneaux, clavier et dialogues. Avant un geste, vérifier les points indispensables projetés sur toute sa durée. Tête, bec et coin de carte pour une prise, ailes et appuis pour un envol. Recalculer lors d’un changement de vue ou de taille, sans inspection du DOM ni parcours de tous les sommets à chaque image sur le téléphone.
3. **Si la vue est couverte**, couper les intentions décoratives et les sons associés, terminer proprement le nécessaire et viser zéro mise à jour du squelette caché. Si le décor reste visible, conserver seulement ce qu’on voit. Si la vue est entièrement opaque, essayer le rendu à la demande. Préserver les commandes, la narration, la restauration après rotation et la logique des cartes.
4. **Animations réduites et mode Éco.** Prévoir une distribution directe et un retournement court ou instantané. Le contenu du nid doit rester accessible sans vol. Au retour d’un onglet masqué, remettre l’horloge à jour sans rejouer les événements manqués.

## Recette sur téléphone

Comparer le même appareil, la même version et la même orientation. Faire une prise vidéo pour juger l’image puis une série sans diffusion d’écran pour les temps. Tester Android modeste et intermédiaire, puis Safari sur iPhone. Vérifier les deux orientations, clavier ouvert, barres visibles, économie d’énergie et chauffe après dix minutes.

- Comparer lecture inactive, défilement du texte et geste sur la carte. Compter séparément mises à jour du squelette, déformations des ailes, ombres de Squiky, sons et images rendues. En lecture immobile, moins d’images peut être souhaitable. Mesurer les délais au toucher et les saccades pendant les gestes.
- Sur neuf cartes, mesurer le temps jusqu’à la première carte lisible, le délai de passage et le nombre de recadrages. Interrompre pendant la prise, le transport et la dépose. Attendre neuf emplacements distincts, aucune carte en double et aucune perte de position.
- Demander aux testeurs sans explication « Qui a retourné cette carte ? », « Peux-tu lire la suivante ? », « Comment passer directement au résultat ? ». Si le geste ne se comprend pas à vitesse normale ou retarde la lecture, préférer la variante simple.
- Contrôler que le coup d’ailes reste silencieux quand l’oiseau est absent, que la voix demandée continue et que les réglages de son sont respectés.

[Étude du vol, mesures et sources](vol-etude.md)
