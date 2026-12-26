# Squiky Voyance — priorité alpha

> **Point de production du 26 décembre 2026 :** voir [la roadmap actuelle](ROADMAP.md) pour les priorités, les quantités et les validations restantes. Ce document conserve le contexte et les décisions des itérations précédentes.

## Objectif

Livrer d'abord une alpha jouable sur navigateur récent et téléphone en paysage, hébergée sur le VPS en HTTPS. La scène de référence reste une **vraie cabane forestière en 3D**, avec Squiky visible, le carré de neuf cartes en perspective sur le tapis et le paquet à gauche. Le mode statique 2D de compatibilité est un secours clairement signalé, non la direction finale.

## Recette obligatoire avant une version alpha candidate

- WebGPU et repli WebGL2 : lancer la scène en Chrome/Edge Windows, vérifier la lumière, les ombres, le feu, la stabilité de la caméra et les gestes de Squiky. Vérifier également l'absence d'erreur fatale.
- Téléphones réels : Safari iOS et Chrome Android en HTTPS ; mesurer chargement et fluidité en paysage. Contrôler 844×390 et 667×375, ainsi que l'invitation à tourner en portrait sans perdre le tirage.
- Parcours : choix du jeu, carré de neuf par défaut, question facultative, mélange/coupe, sélection manuelle et automatique sans doublon ; révélation individuelle et globale, interprétation, carte agrandie, retour au tapis, synthèse, journal et nouveau tirage.
- Vérifier les trois jeux (53 Belline, 22 Marseille, 36 Lenormand) et leurs autres tirages. Le mode de secours doit partager les mêmes données et le même ledger.
- Vérifier le build reproductible, le pack de 150 ressources et les tests. Déployer une candidate sur le VPS avant de promouvoir la version stable. Le tag actuel `squiky-vps-v0.1.1` reste figé.

État de fin de cette itération : recette du mode compatibilité vérifiée en navigateur aux dimensions mobiles ; compilation et tests de mouvement réussis. La recette de la 3D **sur GPU réel**, les téléphones physiques et le déploiement VPS restent à faire. Aucune affirmation de rendu final photoréaliste avant ces vérifications.

### Fiabilisation des consultations (25 décembre 2026)

- Catalogue : sélectionner un autre jeu est une intention provisoire, pas un nouveau tirage. Fermer sans choisir préserve les cartes, la question et la progression. Les tirages incompatibles ne sont plus proposés.
- Les moteurs 3D et 2D respectent les phases de pioche et de révélation ; les révélations différées d'un tirage précédent ne doivent pas toucher le suivant.
- Journal : identifiant stable par tirage, sauvegarde asynchrone (y compris Table libre), repli local et fusion des entrées en cas de retour d'IndexedDB. Le stockage n'est jamais un prérequis à la synthèse. Les questions restent sur l'appareil du joueur ; aucun journal serveur ni synchronisation inter-appareils.
- Recette réellement passée dans le navigateur en mode compatibilité : Belline carré de 9, coupe, révélation, changement de deck annulé, synthèse/journal ; Marseille carte du jour ; Lenormand table libre de 3 cartes, mélange, synthèse/journal. 32 tests automatisés réussis, build et 150 ressources vérifiés. Le script de capture couvre également ces régressions ; son exécution sur GPU reste à faire.
- Le chantier suivant a réduit les ressources de démarrage (voir ci-dessous). Le vrai rendu sur matériel reste à valider.

### Optimisation mobile — deuxième passe (25 décembre 2026)

- Le solveur Rapier n'influençait jamais les transformations visibles : les cartes transmettaient leurs positions au solveur mais ne lisaient aucun résultat. Il a été retiré ; trajectoires, ressorts, retournements et disposition restent pilotés par le moteur cinématique existant.
- Le cœur de consultation et l'art Canvas2D n'importent plus Three.js. Le moteur 3D est un module chargé à la demande ; un navigateur ne présentant ni WebGPU ni un contexte WebGL2 peut démarrer directement en 2D. Le build bloque toute régression au-delà de 500 kB pour l'entrée et 1,8 Mo pour l'ensemble des scripts.
- Mesure du build minifié : **3 446 kB → 1 390 kB** pour l'ensemble des scripts ; entrée 408 kB / 114 kB gzip, scène 3D séparée 982 kB / 278 kB gzip. Le module 3D reste conséquent ; aucune mesure FPS réelle n'est disponible ici.
- Les cartes procédurales conservent leurs couleurs et leur albedo ; les cartes normales/ORM sont générées à demi-résolution en profil mobile. Les dos sont construits lorsqu'un jeu est utilisé, les textures de face d'un ancien tirage sont libérées et les chargements tardifs invalidés.
- Variantes de transport WebP pour les quatre faces pilotes et la forêt : 24,52 Mo → 3,59 Mo (−85,3 %, fichiers concernés seulement, hors autres ressources). Les PNG/JPEG originaux restent en place. Ne pas confondre ces fichiers optimisés et la future refonte des illustrations.
- L'environnement de lumière, la cabane et les catalogues s'initialisent en parallèle ; profil mobile appliqué dès la création du renderer. Le script de vérification contrôle les fichiers du build et le budget JavaScript.
- 37 tests passent ; build npm run build:deploy validé (150 ressources + pack mobile). Le build de production a été réellement joué en paysage 844×390 et 667×375 en mode compatibilité : pioche, neuf révélations, zoom, synthèse ; une face pilote WebP a bien été résolue. Le GPU physique, Safari/Android réels et le VPS restent à confirmer.

## Audit UX et nouvelle direction visuelle

Voir [audit UX/UI alpha, concepts et séquence de pioche par Squiky](docs/audit-ux-alpha.md). Ce sont des objectifs à implémenter après la recette sur téléphone, pas des fonctionnalités déclarées terminées.

## Direction artistique originale — après alpha

Un refuge de sorcière bienveillante dans les bois, habité par Squiky. Bois usé, pierre irrégulière, lumière chaude du foyer opposée à la forêt nocturne, objets patinés, petits désordres intentionnels. Pas de casino luxueux, de brillances uniformes, d'accessoires impeccablement alignés ni d'empilement d'ornements décoratifs. La composition du tirage reste lisible et volontaire, mais les matériaux et accessoires doivent paraître vécus.

Squiky doit respirer, cligner, suivre chaque carte des yeux, pencher la tête en l'examinant et réagir discrètement à ses révélations. Les gestes doivent rester naturels et liés aux événements réels plutôt qu'aux répétitions mécaniques. La version sans GPU reste un secours fonctionnel.

### Refonte iconographique des 111 cartes

1. Créer un référentiel par deck : édition historique/autorisation, numéro, titre, symboles obligatoires, placement, couleurs et correspondances. Ne pas altérer la symbolique attestée ; ne pas recopier une édition moderne non autorisée.
2. Choisir quelques cartes pilotes représentatives, par exemple La Carte Bleue, L'Amour, Le Cloître / Vol-Perte, puis une lame de Marseille et une de Lenormand. Comparer les sources autorisées et définir une bible stylistique : illustrations expressives, pigments, gravure/papier, symboles sans ambiguïté.
3. Écrire un prompt précis **par carte**, puis envisager Nano Banana 3 pour générer les nouvelles illustrations, comme souhaité par Novelastre. Le modèle sert à restituer les motifs de référence autorisés ou à produire une illustration originale fidèle au sens ; ne pas lui confier les numéros ni la typographie.
4. Composer les titres, numéros, médaillons et dimensions de façon déterministe ; faire relire chaque illustration par rapport au référentiel. Ne pas produire toute la série avant validation des pilotes en macro et dans le tirage.
5. Textures albedo/normal/ORM cohérentes : matière papier mate, dorure discrète seulement si justifiée, tranches légèrement patinées, ombres de contact naturelles. Variantes mobiles compactes et chargement progressif.
6. Renseigner provenance, édition, autorisation et statut de chaque image dans le manifeste. Remplacer les cartes procédurales provisoires progressivement, garder les tests et interprétations existants.

Sources à examiner avant import : [Mucem — oracle du mage Edmond](https://mucem.org/notice/c/268488/), [BnF — tarot de Jean Dodal, 1701–1715](https://catalogue.bnf.fr/ark:/12148/cb40918567t), une édition historique du Petit Lenormand avec ses 36 symboles. Contrôler les conditions de réutilisation des numérisations.

### Bible de style des illustrations (à valider avec Novelastre)

Donner à chaque famille son langage visuel, tout en réconciliant les matériaux physiques avec la cabane. Pas de médaillon générique répété, de vignette de stock, de bleu saturé/chrome façon casino, de texte généré dans l'image ni de cadre géométrique occupant la moitié de la lame.

- **Belline :** grimoire divinatoire français du XIXe siècle, gouache/gravure délicatement encrée sur papier crème chaud, représentation centrale réellement narrative. Palette de pigments sourds et différences subtiles par famille planétaire. Les symboles, glyphes, numéros et exceptions (notamment La Carte Bleue) sont vérifiés dans la source autorisée.
- **Marseille :** esthétique de gravure sur bois et couleurs au pochoir, anatomie et attributs de l'arcane selon l'édition historique retenue ; ne pas transformer les arcanes en illustrations fantastiques déconnectées de leur iconographie.
- **Lenormand :** illustration de petit objet ou scène très identifiable, gravure colorée/biedermeier compatible avec le tirage rapide, miniature de carte à jouer exacte.
- **Unité du studio :** papier fibreux mat, encre légèrement irrégulière, rayons des coins et épaisseur plausibles, traces physiques légères, couleurs lisibles à la bougie. Le matériau ne transforme pas le dessin historique en objet de casino.

Exemple de prompt à construire après vérification : **Découverte (Belline 14)**. Le référentiel actuel décrit une longue-vue orientée vers la voûte céleste et le signe de la Lune : ces motifs doivent former une scène lisible, pas être remplacés par un disque bleu générique. Illustration sans texte, cadrage vertical, marges prévues pour cartouches typographiques, palette nocturne sourde et trait artisanal. Vérifier ces motifs dans l'édition retenue avant génération. Pour **Le Cloître (52)**, le référentiel décrit des arcades anciennes et un jardin clos : la composition doit raconter le retrait et le recueillement, non simplement afficher le glyphe de Saturne. Ces exemples ne prétendent pas reproduire une planche historique avant vérification.

## Direction artistique confirmée

Le concept maître est [Squiky, révélation en cours](docs/concept-squiky-revelation.png),
approuvé par Novelastre. Voir [la bible de production et les critères
d'acceptation](docs/direction-artistique-squiky.md).

### Éclairage intérieur — passe cinéma (25 décembre 2026)

- Remplacement de la sphère HDRI extérieure et des lampes de studio fictives par une sonde HDR intérieure linéaire et déterministe, construite à partir de la fenêtre à croisillons, de l'ouverture réelle du foyer et de la bougie. Le bois et la pierre ne reçoivent plus des reflets de ciel dans toutes les directions. Cette sonde est statique et approximative : ni capture dynamique de toute la pièce, ni ray tracing.
- Sonde préfiltrée par PMREM (512×256 desktop, 256×128 mobile) sans requête HDRI supplémentaire. Les ressources d'origine restent dans le pack de déploiement ; la géométrie et les textures de la cabane sont inchangées.
- Éclairage direct : foyer plus présent, bougie rapprochée de la flamme, variation lumineuse bornée, suppression du second projecteur directionnel de studio. Une seule lumière avec carte d'ombres, comme précédemment. Exposition et rebonds ajustés pour conserver la lisibilité du papier.
- Chêne et lin mat rééquilibrés ; cristal plus transparent et moins verni. À chaque révélation, brève lueur chaude sans information de polarité, retour au verre clair en deux secondes.
- Diagnostic reproductible hors GPU : `node tools/inspect_cabin_probe.mjs /tmp/cabin-probe.png` exporte la **sonde**, pas une capture du jeu. Contrôles automatisés : couleurs et directions des trois sources, ombres de croisillons, échantillonnage et continuité de la sonde, stabilité des variations.
- Le look final doit encore être étalonné sur un GPU réel et vérifié sur Safari iOS et Chrome Android en paysage. Ne pas considérer les tests CPU comme une validation des shaders ou du rendu photoréaliste.
- Validation de cette passe : 52 tests réussis, `npm run build:deploy` réussi, 150 ressources de cabane vérifiées ; entrée 409 kB, total JavaScript 1 408 kB (minifié). Aucun nouveau fichier réseau pour la sonde.

### Chorégraphie et révélation physique (25 décembre 2026)

- Treize étapes de pose, depuis le raccord à l'attitude réelle de Squiky jusqu'au contrôle du dépôt. Le regard anticipe les changements de direction et examine la tranche de profil. La carte ne quitte pas le paquet avant fermeture des mandibules.
- Décollement par le bord et dépôt inverse : le mouvement de la tête et l'angle de la carte se calculent avec sa hauteur réelle. Le bord opposé reste strictement fixe sur la pile puis sur le tapis durant les phases de bascule. Le bec ne relâche qu'après remise à plat. Les appuis alternés et le parcours évitant les cartes déjà posées sont conservés.
- Les neuf distributions guidées représentent environ 70–71 secondes d'animation nominale (selon le deck) ; l'option pour passer l'animation reste disponible. La vitesse effective dépend du navigateur. Les rotations sont cinématiques, non simulées par un solveur.
- Révélation : courbe déterministe de 640 ms depuis la transformation actuelle, hauteur calculée à partir des dimensions orientées du papier, fin exacte sur le tapis. Les cartes du carré ne flottent plus lorsqu'elles sont sélectionnées. Le texte et la réaction arrivent après le contact ; en rafale, Squiky suit les cartes encore en mouvement et réagit à la fin. Les cartes ne sont pas physiquement retournées par son bec : elle les regarde et réagit. Le mode mouvements réduits retourne immédiatement la carte.
- [Contrôle des quatre poses réelles exportées dans Blender](docs/squiky-choregraphie-contact.jpg) : prise, transport, dépôt, examen. Ce diagnostic CPU montre le véritable modèle et ses transformations, réorientés pour comparer le profil, avec matériaux simplifiés, sans les shaders WebGPU ni la cabane.
- Reproduction : `node tools/export_squiky_geometry.mjs /tmp/squiky-deal-stage --deal`, puis `blender -b --python tools/render_squiky_geometry.py -- /tmp/squiky-deal-stage/deal-peel.json /tmp/peel.png`. Les autres échantillons sont deal-transport, deal-settle et deal-check.
- Le niveau de détail du plumage et des transitions du cou reste à améliorer pour atteindre la référence photoréaliste. La vérification GPU en situation et les tests physiques de téléphone restent indispensables.
- Recette de cette passe : 58 tests réussis, `npm run build:deploy` réussi, 150 ressources de cabane vérifiées. Total JavaScript 1 412 kB minifié, entrée 409 kB ; pas de nouvelle ressource à charger en jeu.

### Anatomie et microstructure du plumage

- Suppression du volume indépendant de la nuque : un seul maillage relie le poitrail, le cou et la tête. La section du cou se comprime progressivement dans le plan du repli, tandis que le crâne conserve ses dimensions. Les normales de la surface sont recalculées et réconciliées aux coutures UV et aux pôles. Aucun changement de la trajectoire, des appuis ou de la prise exacte du papier par le bec.
- Les petites plumes de tête et de cou sont représentées par le matériau, plutôt que des écailles épaisses qui se soulevaient pendant la flexion. Les grandes plumes gardent leur volume et les rectrices sont légèrement étagées.
- Trois cartes procédurales de 128×256 (albédo sRGB, relief tangent et rugosité linéaires) décrivent les barbes obliques et le rachis des plumes. Mipmaps, filtrage anisotrope et pixels déterministes ; 384 Kio de pixels de base pour les trois cartes, générés localement, sans téléchargement. Pas de modification des oracles ou de la caméra.
- [Comparaison des quatre poses](docs/squiky-col-plumes-contact.jpg) : diagnostic Blender de la véritable géométrie et des trois nouvelles cartes de plumes, avec éclairage et matériaux approximatifs. Reproduction : `node tools/export_squiky_geometry.mjs /tmp/squiky-anatomie --deal --maps`, puis le script Blender déjà indiqué. Les textures Canvas du corps ne sont pas incluses. Ce n'est pas une capture WebGPU.
- Les 60 tests passent, dont les contrôles de couture du maillage dans dix attitudes et de la cohérence des cartes de texture. Le modèle reste procédural ; la silhouette de la nuque est plus propre, mais le plumage du poitrail et les détails de la tête doivent encore être travaillés pour rejoindre la photo de référence. Rendu GPU et budget mobile réel à vérifier.
- Compilation de déploiement réussie : 150 ressources de cabane vérifiées, entrée 409 kB / 114 kB gzip, JavaScript total 1 412 kB minifié. Le chunk 3D dépasse le seuil d’avertissement de Vite (comme auparavant) ; aucun téléchargement additionnel de texture.

### Expressivité et attention de Squiky (26 décembre 2026)

- Le regard suit en priorité une carte qui se retourne ou est rapprochée pour inspection. Sur une carte immobile (sélection ou survol), Squiky observe environ trois secondes, puis revient au joueur et vérifie parfois la carte de nouveau. Un nouveau choix réoriente immédiatement le regard. Les gestes de curiosité, de salut et de joie ont des phases distinctes de montée, d’observation et de récupération.
- Les réactions sont interrompues en douceur par un nouveau retournement : le battement précédent ne redémarre pas tant que le papier n'est pas posé. Le son distinctif d'une carte favorable est émis à l'atterrissage, et le roucoulement utilise la position courante de Squiky.
- Respiration irrégulière localisée dans les sommets du poitrail, au repos comme pendant la distribution : plus de dilatation globale du corps et des yeux. Les coordonnées du bec et des appuis restent inchangées. Petits ébouriffements du manteau, toilettage alterné des deux ailes et clignements indépendants avec un léger décalage. Le bec s'approche d'un sommet réel des couvertures de l'aile en mouvement pendant la toilette (contrainte de proximité, pas simulation de collisions). Ces gestes se désengagent lorsqu'une nouvelle carte réclame l'attention.
- Le réglage système de réduction des mouvements supprime les gestes spontanés de toilette et d'ébouriffement et atténue les réactions, en conservant le suivi du regard. Il n'ajoute pas de nouveau modèle ni de fichier réseau.
- [Planche de contrôle des quatre expressions](docs/squiky-expressions-contact.jpg) : repos, étude, réaction et toilette de l'aile opposée, obtenus via `node tools/export_squiky_geometry.mjs /tmp/squiky-expressions --expressions --maps` et le script Blender déjà indiqué. Instantanés de la géométrie réellement animée et des cartes de plumes, sous éclairage simplifié. Ce n'est pas une capture du jeu WebGPU ni un contrôle vidéo sur téléphone.
- Recette : 66 tests réussis, build de déploiement réussi, 150 ressources de cabane vérifiées. Le rendu GPU, les FPS et les gestes tactiles sur appareil physique restent à contrôler. La version stable du VPS n’est pas modifiée.

### Visage, plumage et correction du matériau (26 décembre 2026)

- Diagnostic : la copie du `MeshPhysicalNodeMaterial` du corps perdait ses textures d'albédo, de normales et de rugosité, ainsi que plusieurs paramètres physiques. Le matériau du corps est désormais construit explicitement, avec ses couleurs de sommets et les mêmes textures que les ailes. Ce correctif est couvert par un test sur le véritable modèle.
- Atlas PBR déterministe de 512×512 : plumes superposées irrégulièrement, microrelief doux, fines plumes sur le front, variation de rugosité corrélée à la matière. Continuité horizontale et atténuation aux pôles, mipmaps, filtrage anisotrope. Les trois cartes partagent les mêmes objets de texture entre le corps et les ailes (3 Mio de pixels de base), sans ressource téléchargée supplémentaire.
- D'après les photos de Squiky : bordure des yeux moins saillante et plus chaude, iris brun sombre, disparition de la fausse brillance fixe, bec rose gradué, cire plus continue et narines discrètes. Couvertures des ailes affinées pour mieux relier les grandes plumes au corps ; les points d'appui et de prise du papier sont conservés.
- [Avant/après du visage](docs/squiky-visage-avant-apres.jpg) et [pose réelle de prise](docs/squiky-plumage-prise.jpg). Diagnostics Blender/Cycles du modèle exporté, avec UV, couleurs et textures réelles mais matériaux et éclairage approximatifs. Les deux portraits utilisent la même caméra et le même éclairage ; le portrait avant a été exporté avant le correctif. Reproduction : `node tools/export_squiky_geometry.mjs /tmp/squiky-visage --portrait --maps`, puis `blender -b --python tools/render_squiky_geometry.py -- /tmp/squiky-visage/portrait.json /tmp/portrait.png --detail`. Pour la prise, exporter avec `--deal --maps` et rendre `deal-peel.json` sans `--detail`.
- Recette : 69 tests réussis, `npm run build:deploy` réussi, 150 ressources de cabane vérifiées. JavaScript total 1 419 kB minifié, entrée 409 kB / 114 kB gzip. Le chunk 3D dépasse le seuil d'avertissement de Vite. Aucun nouveau fichier réseau pour le plumage ; le coût GPU et le rendu sur téléphone doivent cependant être mesurés. Le modèle reste procédural, et le niveau photoréaliste de la référence n'est pas encore atteint. La version stable du VPS n'est pas modifiée.

### Intégration de Squiky et de la table dans la lumière (26 décembre 2026)

- Le grand disque d'ombre indépendant des appuis a été remplacé par trois zones d'occlusion douce, générées localement : une sous le centre du torse réellement animé, une sous chaque pied avec les quatre rayons des vrais doigts. Pendant la marche, le centre suit le pied en coordonnées monde, y compris lors des rotations ; l'intensité décroît et la pénombre s'élargit lorsque le pied se lève. Les deux cartes de 96×96 partagent 72 Kio de pixels de base. Deux petites surfaces de plus qu'avant, aucune nouvelle lumière ni passe d'ombres.
- Correction de hauteur des ombres des cartes : la couche est maintenant au-dessus du lin (1,5 mm) mais en dessous de la face inférieure des cartes (1,75 mm), plutôt qu'au-dessus du papier. Occlusion réduite progressivement pendant le lever du papier ; ajout d'une empreinte unique sous la pile compacte à partir de la carte la plus basse. Les ombres directionnelles proviennent toujours de la fenêtre.
- Sonde HDR intérieure : les rayons qui descendent vers la table rencontrent désormais le lin olive ou le chêne avant le sol de la pièce, et portent une légère variation chaude près de la bougie. Le gobo neutre de 128×128 remplace la texture peinte qui doublait les croisillons et filtrait la lumière bleue en jaune/brun ; les véritables montants projettent leurs ombres. Résolution de l'unique carte d'ombres 2 048 px en profil desktop, 1 024 px inchangés en profil mobile. Coût desktop à vérifier (pas de mesure GPU locale).
- [Contrôle de l'occlusion des pieds](docs/squiky-ombres-contact.jpg), à gauche appuis simultanés, à droite un pied levé de 14 mm. Projection CPU de la vraie géométrie des doigts et des textures des ombres, sans la silhouette du torse ni les ombres directionnelles, pour contrôler leur calage ; ce n'est pas une capture du jeu. Reproduction : `node tools/inspect_table_contact.mjs /tmp/contacts.png`.
- Recette locale : 74 tests réussis, build de déploiement réussi, 150 ressources de cabane et 111 cartes validées ; JavaScript 1 422 kB minifié, entrée 409 kB / 114 kB gzip. Le chunk 3D conserve l'avertissement de taille de Vite. Aucun nouvel asset réseau. La release stable du VPS reste inchangée.
- Pour débloquer la validation de la scène, le workflow `.github/workflows/squiky-browser.yml` exécute le parcours de lecture dans Chromium headless avec le pilote logiciel SwANGLE (documenté par Chromium), uniquement sur le build local ; on n'autorise pas le secours DOM. Les captures desktop, 844×390 et 667×375 et le rapport de résultats sont archivés par SHA. Le mode mouvements réduits accélère la recette. Ce contrôle doit encore être exécuté et contrôlé sur GitHub ; il ne remplace ni les tests du GPU, ni la prise en main d'un téléphone, ni la vérification des 9 distributions guidées.
