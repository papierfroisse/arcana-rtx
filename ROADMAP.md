# Squiky Voyance — Roadmap de production

**État au 29 décembre 2026 · alpha**

## Plan actuel (après l'audit du 29 décembre)

Cette partie donne l'ordre. Le reste du document est gardé pour l'historique ; en cas de contradiction, c'est ici qui compte. État des dessins : Belline 45 sur 53, Marseille 22 sur 22, Lenormand 0 sur 36.

1. **Justesse** (en ligne le 31 décembre)
   - [x] Une crainte ne reçoit plus « Oui » avec de bonnes cartes ; aucun oui ou non sur la santé (`CardVoice.ts`, `closedQuestion`). Les questions de l'audit deviennent un test.
   - [x] Huit cartes Belline renversées qui annoncent un mieux ne comptent plus comme mauvaises ; ensuite, le carillon et la joie de Squiky suivent le sens de la carte.
   - [x] Couper puis tirer aussitôt ne déplace plus les cartes (`MysticSceneEngine.ts`).
   - [x] Aucun son en attente avant le premier toucher ; pause quand le jeu passe en arrière-plan (`MysticAudioEngine.ts`).
   - [x] « Lire la carte » commence par la première carte.
   - [x] Phrases fausses ou contradictoires corrigées ; gabarits d'autres jeux retirés du site.
2. **Plaisir**
   - [ ] Une phrase et une réaction de Squiky à chaque carte.
   - [ ] Distribution plus rapide après la première carte.
   - [ ] Une ligne pour présenter chaque jeu ; nom lisible sur les cartes Lenormand.
3. **Vrai téléphone**
   - [ ] Séance de 20 minutes avec `?perf=1` : au moins 30 images par seconde, p95 sous 50 ms, veille puis retour sans perte.
   - [ ] Tirage repris après un rechargement ; bouton retour géré.
4. **Avant de le montrer** : noms empruntés à remplacer, origine des dessins indiquée, documents à jour.
5. **Selon les retours** : une seule mesure pour l'ambiance et la réponse, lecture plus courte, Grand Tableau, charte commune sur PC, journal relisible, hors ligne.

Taille à surveiller : la construction échoue au-delà de 1 800 Ko de programmes, on est à 1 710.

Pistes de rendu, d’animation, de son et de lecture à explorer : [docs/PISTES.md](docs/PISTES.md).

La fenêtre et la lumière extérieure suivent l’heure locale en 3D. [Comparer les ambiances en portrait et paysage](docs/mobile/heures.md). [La pluie sur les vitres](docs/mobile/pluie.md) se règle indépendamment de l’heure. [Le nid de Squiky](docs/mobile/nid.md) accueille cinq oiseaux en papier. Squiky emporte le pliage au bec vers son nid. Validation visuelle et mesure sur téléphone à faire.

La carte du jour partage maintenant la table du jeu, depuis l’accueil comme via `?scene=jour`. Une seule action lance la pose et le retournement. La date locale détermine la même carte droite parmi les 24 illustrations du cycle. Sa fiche commence par la question du jour. Rejouer ne crée pas de doublon dans le journal. Le tirage ordinaire à une carte reste indépendant. La scène de test `?scene=squiky` conserve sa propre mise en scène.

Les roucoulements de Squiky et ses battements enregistrés sont intégrés. Le feu garde les petits craquements sans souffle grave continu. Pendant « Tout révéler », une deuxième pression ne relance plus le coup d’aile et le retour au perchoir attend la fin du geste.

Le raccourci de neuf cartes passe par la question. Le cadrage en paysage et la lecture d’une carte seule ont été ajustés. La bougie réagit désormais au salut de Squiky et au retournement groupé. [Comparer les trois instants du mouvement](docs/mobile/README.md#la-bougie-et-le-souffle-des-ailes).

Les anomalies encore signalées le 29 décembre restent à reproduire lors de la prochaine passe de correction. Pour chaque cas, relever le jeu, le tirage, l’orientation, la dernière action et la version affichée par le serveur.

À vérifier sur téléphone avec `?diagnostic=1` — carte du jour puis retour au carré de neuf, rotation pendant la lecture, son sur haut-parleur et écouteurs. Pour les ailes, filmer le passage de la prise au bec au retournement groupé, vérifier le contact des pattes et la synchronisation entre le second battement, le son et les cartes. Tester aussi les animations réduites.


## Plan de production actuel

Le jalon M1 est une consultation Belline de neuf cartes complète sur téléphone. Le même tirage doit survivre à la rotation et aux changements de qualité. Le périmètre est gelé jusqu’à validation de cette boucle. Les travaux suivants sont classés par priorité.

| Priorité | Responsable | Livrable | Critère de sortie |
|---|---|---|---|
| P0 | Rendu et QA | Profils réels, reprise 3D, chronométrage | Trois mélanges sur deux téléphones, moyenne ≥ 30 FPS et P95 ≤ 50 ms sur le modèle intermédiaire |
| P0 | Infrastructure | [VPS HTTPS](DEPLOY.md) et [alpha Android](mobile/README.md) | Même révision Git, contrôle de la distribution, APK installé, démarrage hors ligne vérifié |
| P0 | Game design et UX | [Consultation au pouce](docs/UX_MOBILE.md) | Deux gestes pour lancer, neuf positions accessibles, une fiche à la fois, retour sans perte |
| P1 | Direction artistique et animation | [Première révélation au bec](docs/ART_ANIMATION.md) | Une carte du carré revient dans sa case sans chevauchement, ombre et contact synchronisés |
| P1 | Son et personnage | Bruitage du papier et vrais roucoulements autorisés | Comparaison vidéo de la scène en portrait et paysage, puis extension aux autres cases |
| M2 | Production | Bêta Play | AAB signé, conformité, test interne, retours et corrections avant ouverture publique |

À chaque livraison, consigner le SHA, l’identifiant du build par cible, l’appareil, le moteur, le profil, les mesures et la capture du problème. Ne marquer une tâche terminée qu’avec sa preuve. Les tests de logique ne remplacent pas une validation physique. Le reste de ce document conserve le backlog et l’historique.

## Ordre de production convenu après la coupure

Cette séquence est conservée pour le suivi des intentions initiales.

1. Sauvegarder la branche et rétablir son accès GitHub. Vérifier la visibilité et les droits des photos avant tout nouvel envoi. Ne jamais copier les originaux dans le site. Le chemin Windows signalé est absent des tests de cette branche.
2. Essai isolé en 3D avec `?scene=squiky` sur Belline 05. Vérifier de profil et de face le pas, l’œil, la prise du coin, le recul, le regard et le roucoulement. Le contact est testé sur le modèle. Valider visuellement sur Android en portrait et paysage puis sur ordinateur. Mesurer aussi les ralentissements au mélange. Conserver la partie normale jusqu’à validation.
3. Nettoyer les vrais sons de Squiky avec accord, varier les prises et synchroniser le bec, les pattes sur lin, le papier et les ailes. Garder feu et vent discrets. Le son actuel est synthétique.
4. Refaire le modèle avec squelette d’après les photos, poitrail rond, tenue droite, bec rose, extrémité de queue sombre. Féminin partout, communication gestuelle et sonore. Sur grand tirage, réserver le coup d’ailes à quelques occasions après plusieurs prises, avec retournements successifs et vacillement de la bougie.
5. Trois ou quatre variantes intermittentes par réaction. Plumes gonflées et roucoulement sur belle carte, immobilité, cou tendu et clignement sur carte difficile. Toilettage, picorage, contemplation du feu, sommeil sur une patte, humeurs, graines, caresses et familiarité au retour.
6. Cabane à l’heure et à la météo du lieu. Nid évolutif en aiguilles de pin et vrais origamis de Novelastre. Plume au journal, carte du jour et souvenir partageable. Revoir le nom Rhosgobel avant commercialisation.
7. Grand Tableau pondéré par distance, associations limitées et climat nuancé par les renversements. Sens inversés par domaine, réponses courtes liées à la question, choix tu/vous. Aligner trois cartes en 2D et égaliser la première rangée du tableau. Améliorer la lecture du Lenormand miniature puis étendre la qualité des Belline illustrées.
Cette feuille de route remplace les anciennes intentions dispersées. Elle ne modifie pas les décisions artistiques déjà validées. Les journaux détaillés restent dans [ALPHA.md](ALPHA.md) et les documents historiques ; les prochaines priorités sont définies ici.

## 1. La vision

Un oracle interactif en 3D temps réel, dans une cabane de sorcière chaleureuse au milieu des bois. Squiky, inspirée du véritable pigeon blanc de Novelastre, est l'actrice de la consultation : elle saisit les lames, les transporte, les pose puis réagit à leur révélation. Le jeu est accessible par un lien HTTPS sur ordinateur et téléphone, sans installation ni service IA requis.

**Direction artistique verrouillée** : caméra assise légèrement plongeante, même angle en paysage sur téléphone ; fenêtre forestière à gauche, foyer à droite, bougie, vieille boule de cristal, tissu olive froissé, paquet latéral et carré de neuf cartes au premier plan. Matériaux vécus, lumière chaude du foyer et froide de la forêt, pas de casino, pas de décor fixe présenté comme du rendu 3D. Ne pas modifier artificiellement l'échelle physique des cartes pour rendre le texte lisible.

![Évolution du jeu et référence artistique](docs/squiky-evolution-2026-12-26.jpg)

Les trois premières images sont de vraies captures d'anciennes itérations du moteur, la dernière est **le concept artistique souhaité**, non une capture. Les récentes améliorations de lumière, de Squiky et de cartes ne sont pas toutes visibles dans ces captures ; aucune comparaison de FPS ou de photoréalisme actuel ne peut en être déduite.

## 2. Bilan de la production

| Chantier | État constaté | Reste à faire |
| --- | --- | --- |
| Moteur de consultation | Trois jeux, 111 cartes validées, tirage sans remise, carré de neuf par défaut, mélange/coupe, lecture, synthèse et journal. Tests automatisés et parcours de compatibilité déjà effectués. | Refaire le parcours sur le build actuel, sur matériel réel. |
| Moteur 3D | Three.js WebGPU/TSL, repli WebGL2 et secours 2D clairement indiqué, chargeur progressif, ressources locales. | Recette 3D actuelle, capture du vrai rendu, récupération stable lors d'une perte de contexte. |
| Cabane | Modèles CC0, lumière intérieure HDR approximative, cheminée animée, fenêtre, mobilier, lin irrégulier, bougie et ombres de contact. | Composition plus proche du concept, matières crédibles, échelle apparente, éclairage, feu et verre sur GPU. |
| Squiky | Modèle procédural articulé, tête, cou, ailes, queue, appuis fixés, prise au bec, transport et dépôt cinématiques, réactions, regard, respiration, clignements. | Anatomie et expression moins stylisées ; vidéo de neuf distributions réelles, animation plus naturelle, vitesse et transitions. |
| Interface | Paysage et conservation de l'état lors d'une rotation, révélation tactile, macro/zoom, réglages, lecture et synthèse. | Refonte de la lecture compacte et de la macro ; texte, zones tactiles et absence de recouvrement sur petits écrans. |
| Illustrations | Herbier des astres : 24 faces Belline originales intégrées, texturées et documentées. Les 3 jeux sont jouables grâce aux anciennes faces. | 29 faces Belline, 22 Marseille, 36 Lenormand ; revue iconographique et visuelle. |
| Production VPS | Pack runtime, Docker/Nginx, build contrôlé et empreinte de version. | Publier le dernier lot, déployer et obtenir le lien HTTPS réel. |

### Indicateurs vérifiables

Dernier build applicatif connu : commit `a01d706093548d3d00f8078431b04b8737c4d8f2` ; empreinte de production `e795aebf5aea0da3`, dans `/build-info.json`. Les changements de documentation ultérieurs n'en modifient pas le contenu applicatif.

| Indicateur | Valeur |
| --- | --- |
| Tests Node (dernière exécution) | 75/75 réussis |
| Données canoniques contrôlées | 111/111 cartes des 3 jeux |
| Ressources runtime de cabane | 150/150 contrôlées |
| JavaScript minifié total | Environ 1,42 Mo, contre 3,45 Mo avant optimisation |
| Entrée de démarrage (gzip) | Environ 113 ko |
| Pack de 24 faces illustrées | 3,43 Mo au total, chargement à la demande ; jusqu'à 1,40 Mo pour 9 faces du pack |
| Couverture artistique originale | 24/53 Belline (45 %), 24/111 global (22 %) |
| Recette physique Android/iOS | Non réalisée sur le dernier build |
| FPS, mémoire, chauffe et délai de démarrage réels | Non mesurés |
| Version publique | Tag de secours `squiky-vps-v0.1.1` existant ; version effectivement hébergée non confirmée |

Les tests CPU de contact, de trajectoire et de géométrie établissent les propriétés contrôlées, pas la qualité du rendu en situation. Les images Blender sont des diagnostics de vrais maillages avec éclairage simplifié et non des captures du moteur.

### Évolution visuelle

- **Premier prototype** : table et croix ; carte et pigeon minuscules, éventail envahissant, feu blanc, éclairage plat, panneau dense.
- **Heure bleue** : le carré de neuf et le cadrage paysage apparaissent ; fenêtre, foyer, bougie et cristal donnent une identité plus nette. Cartes encore trop petites à l'écran, matériau de table trop uniforme, paquet sombre, oiseau stylisé.
- **Cabane remodelée** : foyer voûté, livres, herboristerie, volumes supplémentaires ; meilleure mise en scène, mais les captures antérieures restent loin de la texture organique et de l'échelle apparente du concept.
- **Développement récent** : le modèle et les contacts sont beaucoup plus détaillés, la lumière intérieure a été retravaillée et les cartes ont enfin une illustration narrative. Cela doit être vu ensemble dans le moteur, pas évalué uniquement à partir de diagnostics isolés.

Preuves distinctes :
- [Visage et plumage avant/après — diagnostic Blender](docs/squiky-visage-avant-apres.jpg).
- [Prise, transport, dépôt, inspection — diagnostic Blender](docs/squiky-choregraphie-contact.jpg).
- [Édition illustrée compilée — 24 textures réelles](docs/oracle-herbier-des-astres.jpg).
- [Contrôle des ombres d'appui — projection CPU](docs/squiky-ombres-contact.jpg).
- [Jeu en mode secours 2D, paysage 844 × 390](docs/squiky-compatibilite-tirage-844x390.jpg).

## 3. Roadmap ordonnée par livrables

Les versions ci-dessous sont des **jalons proposés**, non les versions actuellement publiées ni des dates promises. Deux pistes peuvent avancer ensemble : production artistique et recette de l'alpha. On ne bloque pas la création de contenu sur une longue investigation GitHub.

| Jalon | But concret | État |
| --- | --- | --- |
| A — Alpha partageable | Le joueur peut ouvrir un lien et terminer un tirage sur ordinateur et téléphone. | Code prêt pour recette ; publication bloquée |
| B — Scène étalon jouable | Une consultation de neuf lames au rendu naturel, caméra et lecture mobile validées. | Priorité artistique / UX |
| C — Belline complet | Les 53 lames originales cohérentes, vérifiées et jouables en macro. | 24/53 intégrées |
| D — Squiky et ambiance abouties | Animation convaincante en temps réel et ambiance comparable au concept. | Base animée ; finition en cours |
| E — Bêta complète | Marseille et Lenormand illustrés, tests réels étendus, optimisation. | À produire |
| F — Publication stable | Version publique documentée, stable, sauvegarde et retour arrière. | Après validation de la bêta |

### A — Alpha partageable (bloque la recette utilisateur)

- [x] Build local de production, intégrité des données et ressources.
- [x] Empreinte de version publique `/build-info.json` et garde-fou de validation du deck dès la compilation.
- [ ] **A1** : débloquer l'accès du connecteur à `papierfroisse/arcana-rtx` ; publier les commits locaux sur la branche `feat/squiky-heure-bleue`. L'intégration GitHub ne liste encore que `party_erp` au moment de ce point. L'accès public en lecture et les droits du compte ne suffisent pas à autoriser l'application.
- [ ] **A2** : l'agent VPS déploie la branche en HTTPS, sans écraser d'autres services ; conserve un retour arrière. Si nécessaire, utiliser le paquet de reprise vérifié de la version applicative.
- [ ] **A3** : comparer l'empreinte publique à celle du build livré. Faire un tirage Belline de 9, pioche manuelle puis automatique, révélation, lecture, rotation et retour, synthèse, journal et nouveau tirage.
- [ ] **A4** : consigner URL, appareil, navigateur, backend (WebGPU/WebGL2/DOM), capture réelle et erreurs rencontrées.

**Sortie :** véritable lien partagé sur ordinateur et téléphone. Ce n'est pas encore la validation artistique finale. La branche de travail et le tag de secours restent séparés.

### B — Scène étalon jouable (prochain lot de développement recommandé)

But : une vraie scène du jeu avec le carré 3 × 3, Squiky, les cartes illustrées et une lecture mobile lisible. Utiliser les 24 faces présentes avant de produire le reste.

- [ ] **B1 — Cadrage et échelle apparente** : comparer au concept sur desktop et paysage 844×390 / 667×375. Rapprocher la composition visuelle du tapis, sans déformer les dimensions en mètres ; obtenir un premier rang de cartes visible, une fenêtre et un foyer reconnaissables, et le pigeon entièrement dans la scène. Ne pas remettre un éventail permanent ou une vue zénithale.
- [ ] **B2 — Direction du papier et de la table** : texture de lin mate froissée aux bords, bois sombre ancien, tranches fines et paquet crédible. Tester les illustrations déjà présentes sur la table et en macro ; régler les reflets sans vernir le papier. Préserver la disposition stable légèrement irrégulière et l'absence d'intersections.
- [ ] **B3 — UX de consultation** : trois états distincts (tirer/révéler, lire, synthétiser). Dock de jeu court, lecture dédiée temporaire côte à côte avec la carte agrandie, interprétation entière sans troncature, retour clair. Réglages techniques regroupés. Cibles tactiles ≥44×44 px lorsque possible, corps de lecture ≥16 px, interligne confortable, contraste ≥4,5:1. Utiliser l'espace temporaire de lecture plutôt que recouvrir constamment la table.
- [ ] **B4 — Capture de validation** : réaliser et comparer une capture du moteur à la référence et un enregistrement du parcours (1 prise de carte + 1 retournement + lecture + retour). Tester à la taille réelle, pas seulement sur une capture agrandie.

**Sortie :** Novelastre peut juger une scène étalon réelle sur téléphone et PC. Sans accès GPU, indiquer explicitement le blocage et ne pas ajouter d'effets au hasard. La production de cartes peut avancer en parallèle avec les retours du joueur.

### C — Production de l'Herbier des astres

| Groupe | Intégrées | Reste |
| --- | ---: | ---: |
| Hors-série numérotées | 3/3 | 0 |
| Soleil | 7/7 | 0 |
| Lune | 7/7 | 0 |
| Mercure | 7/7 | 0 |
| Vénus | 0/7 | 7 |
| Mars | 0/7 | 7 |
| Jupiter | 0/7 | 7 |
| Saturne | 0/7 | 7 |
| Carte Bleue, hors numérotation | 0/1 | 1 |
| **Total Belline** | **24/53** | **29** |

- [ ] **C1** : Vénus (25–31), lot de sept illustrations.
- [ ] **C2** : Mars (32–38), motifs difficiles lisibles sans caricature.
- [ ] **C3** : Jupiter (39–45).
- [ ] **C4** : Saturne (46–52).
- [ ] **C5** : Carte Bleue, identité distincte, sans titre, numéro ou glyphe planétaire ; revue de l'ensemble, incluant la lisibilité et la cohérence des 24 premières lames.

**Procédé** : référentiel iconographique par carte (motifs documentés et statut des références), illustration originale sans texte, cadrage cohérent, titres / numéros / glyphes composés par script, WebP 580×980, papier mat partagé, métadonnées et manifeste synchronisés. Garder au moins quatre symboles documentés dans le jeu, sans inventer des correspondances comme si elles étaient historiques. Contrôler chaque famille avant de passer à la suivante. L'utilisateur avait choisi ImageGen en remplacement de Nano Banana 3 non connecté pour les premières planches.

**Sortie :** 53/53 faces visuellement cohérentes, provenance tracée, 53 textures présentes dans le manifeste et jouables en macro ; aucune confusion entre illustration originale et reproduction d'une édition historique. Un échantillon de chaque famille validé dans la scène.

### D — Photoréalisme et chorégraphie

- [ ] **D1 — Lumière** : vérifier le vrai rendu de la sonde, contraste feu/forêt et ombres sur le bois, limiter l'aspect de plastique et éviter la surexposition des plumes. Donner du relief aux matériaux par rugosité, normales, éclairage et occlusion cohérents ; éviter de compter sur le post-traitement.
- [ ] **D2 — Squiky** : utiliser les photos du véritable pigeon comme référence anatomique (tête, bec, cire, yeux, volume des ailes, plumes, pattes). Choisir après comparaison réelle entre amélioration du modèle actuel et un véritable modèle sculpté/riggé. Conserver les interfaces d'animation et les tests de contacts.
- [ ] **D3 — Action** : filmer la distribution guidée complète, du paquet au carré, appuis sans glissade, bec accroché au bord, dépôt au tissu, pas de traversée ni téléportation. Le retournement actuel est cinématique, pas piloté par le bec ; produire une variante où Squiky aide à retourner la carte seulement si le contact est crédible. Ajouter des pauses, des regards, des variations naturelles, des réactions distinctes et un mode rapide. La durée nominale actuelle de la distribution guidée est ~70–71 s ; ajuster après essai utilisateur, sans allonger l'attente de façon arbitraire.
- [ ] **D4 — Matières et ambiance** : foyer et braises crédibles, verre transparent sans sphère opaque, objets patinés, petits désordres de cabane. Ambiance sonore discrète et contrôle du volume ; aucune obligation d'attendre un son ni une animation pour jouer.
- [ ] **D5 — Recette performance** : profils mobile/desktop et WebGL2 comparés sur matériel réel. Cibles de départ à valider : 30 FPS stables sur mobile milieu de gamme en profil Performance, 60 FPS souhaitables sur PC compatible ; pas de crash/échauffement anormal ni de perte de tirage lors d'une consultation prolongée. Mesurer délai de premier affichage, FPS, mémoire si disponible et température ressentie sur des appareils identifiés. Le budget JS et l'art sur demande déjà en place restent des garde-fous.

**Sortie :** une vidéo du vrai moteur et deux captures (tirage caché et révélé) côte à côte avec la cible. Aucune revendication de photoréalisme uniquement à partir de tests CPU.

### E — Les deux autres oracles et la bêta

- [ ] **E1** : Tarot de Marseille (22 majeurs), direction graphique distincte, édition historique autorisée et symboles documentés. 22/22 nouvelles faces.
- [ ] **E2** : Petit Lenormand (36 lames), symboles immédiatement lisibles et miniatures de cartes à jouer correctes ; références et provenance. 36/36 nouvelles faces.
- [ ] **E3** : rejouer l'ensemble des tirages, notamment ceux de tailles différentes, les cas d'interruption, la lecture longue sur téléphone, les sauvegardes locales et le secours 2D. Préserver l'oracle comme expérience symbolique et ludique, pas garantie de prédiction.
- [ ] **E4** : mesures de performance, compatibilité Safari iOS et Chrome Android / Windows, ergonomie et accessibilité ; textures et modèles optimisés suivant les mesures, sans sacrifier la DA.

**Sortie :** 111/111 faces de la nouvelle direction artistique, tous les parcours de consultation jouables.

### F — Mise en ligne stable

- [ ] Version datée avec SHA, build-info, guide de déploiement, rapport de recette et captures.
- [ ] Sauvegarde/version précédente, HTTPS et test du lien de partage depuis un appareil indépendant.
- [ ] Aucun blocage critique de consultation, de chargement, de rotation, de retour ou de stockage.
- [ ] Validation visuelle finale par Novelastre ; corriger les défauts observés plutôt qu'ajouter sans fin des fonctionnalités.

## 4. Méthode de production

- **Un livrable visible par lot** : code + ressources + capture réelle si possible + synthèse courte des défauts qui restent. Un lot ne doit pas se réduire à une passation ou à des vérifications Git.
- Préserver l'architecture existante et le travail validé ; ne pas refaire le moteur entier sans nécessité démontrée.
- Mesurer avant d'augmenter le coût GPU. Les tests de données et de géométrie protègent la base ; ne pas les confondre avec un contrôle visuel.
- Les jalons A (publication) et B/C (production) peuvent avancer en parallèle ; l'impossibilité temporaire de publier n'empêche pas de créer. Ne pas présenter une contribution locale comme disponible sur le VPS.
- Mettre à jour cette roadmap à la fin de chaque lot, pas à chaque petite correction. Les décisions utilisateur priment sur les objectifs proposés ici.
- **Prochain livrable recommandé : B1–B3** : rapprocher le carré et rendre la lecture intégrale confortable sur téléphone, puis C1 (Vénus). Le choix corrige le défaut visuel et ergonomique principal avant de multiplier les faces.

