# Étude Technique, IA & Ésotérique — Simulateur de Tarot & Oracles 3D Photoréaliste (Browser / Three.js)

> [!IMPORTANT]
> Ce document synthétise les recherches sur l'état de l'art 2025–2026 du rendu 3D navigateur photoréaliste (« RTX-like » en Full HD 60 FPS), les pipelines IA de création de jeux vidéo et de cartes PBR, ainsi que l'étude rigoureuse de **6 tarots et oracles majeurs** (384 cartes uniques au total, + 1 oracle bonus) basés sur leurs ouvrages de référence.

---

## 1. État de l'Art 3D Web Photoréaliste (Three.js 2025–2026)

### 1.1 Le saut générationnel : `WebGPURenderer` + TSL (`Three.js Shading Language`)
Depuis les versions récentes de Three.js (`r180+`), le rendu navigateur haute fidélité a dépassé les limites historiques de WebGL 2 et de `EffectComposer` :
- **`WebGPURenderer`** (`import * as THREE from 'three/webgpu'`) : accès direct aux architectures GPU modernes (compute shaders natifs, storage buffers, réduction drastique de l'overhead CPU), avec **fallback automatique WebGL 2** si le navigateur ne supporte pas encore WebGPU.
- **TSL (Three.js Shading Language)** : système de shaders nodaux écrits en TypeScript/JavaScript qui transpiles automatiquement vers **WGSL** (WebGPU) ou **GLSL** (WebGL 2). Plus besoin de maintenir deux bases de shaders.
- **Architecture `RenderPipeline` + MRT (Multi-Render Targets)** : remplace la chaîne linéaire `EffectComposer` (qui forçait plusieurs rendus complets de la scène). Une seule passe géométrique produit simultanément la couleur HDR, la profondeur (`depth`), les normales (`normalView`), la rugosité/métallicité (`metalness/roughness`) et la vélocité.

### 1.2 Obtenir un rendu « RTX-like » en Full HD (1920×1080) à 60 FPS
Dans un navigateur, un vrai ray tracing brut image par image à 60 FPS reste trop coûteux pour un jeu interactif animé. L'état de l'art combine un **pipeline hybride temps réel WebGPU/TSL** pour le jeu fluide + un **mode Studio Path-Traced optionnel** :

| Effet Visuel | Technologie Three.js (2025–2026) | Impact dans le Simulateur de Tarot |
|---|---|---|
| **Reflets réalistes** | **SSR** (`ssr()` via `three/addons/tsl/display`) + **IBL HDRI/EXR** (`PMREMGenerator`) | Reflets dynamiques des bougies et des cartes sur le bois verni, les dorures à chaud, les bagues de la voyante et la boule de cristal. |
| **Illumination Globale (rebonds)** | **SSGI** (`ssgi()` TSL) | La lueur ambrée des bougies et la teinte pourpre/émeraude du tapis en velours rebondissent naturellement sur les mains et le dos des cartes. |
| **Ombres de contact fines** | **GTAO** (`ao()` Ground Truth Ambient Occlusion) | Ancrage physique parfait : chaque carte posée sur le velours crée une micro-ombre de contact réaliste. |
| **Stabilité anti-scintillement** | **TRAA** (Temporal Reprojection Anti-Aliasing) | Supprime l'aliasing et le bruit temporel sur les fines gravures dorées des cartes et stabilise SSGI/SSR en Full HD. |
| **Gestion HDR & Couleurs** | **`AgXToneMapping`** + Selective HDR **Bloom** | Préserve les flammes chaudes des bougies et les reflets or sans brûler les hautes lumières ni dériver les teintes (supérieur à ACESFilmic sur les tons chauds). |
| **Atmosphère & Optique** | **Volumetric Lighting** (TSL ray-marching) + **DoF Bokeh** | Volutes de fumée d'encens éclairées par la lune/bougies ; flou d'arrière-plan cinématographique lors du gros plan sur une carte tirée. |
| **Vrai Ray Tracing (Mode Photo / Inspection)** | **`three-gpu-pathtracer` + `three-mesh-bvh`** (backend WebGPU) | Quand la caméra s'arrête sur un tirage terminé, accumulation progressive Monte Carlo pour un rendu de niveau Blender Cycles directement dans l'onglet. |

### 1.3 Matériaux PBR & Physique Tactile des Cartes
Pour que les cartes paraissent **réellement physiques** et jamais comme de simples rectangles plats :
- **Géométrie réelle** : maillage biseauté d'épaisseur physique (`~0.35 mm`), coins arrondis selon les proportions réelles de chaque jeu (ex. format allongé Marseille/Belline vs format tarot standard RWS vs format compact Petit Lenormand), avec **tranche dorée / argentée (`gilded edges`)** ayant son propre matériau métallique anisotrope.
- **Shader `MeshPhysicalNodeMaterial` (TSL)** avec 5 couches :
  1. `map` (Albedo 2K/4K compressé KTX2),
  2. `normalMap` (micro-grain toile de lin / papier cartonné 350 g/m² + relief de gaufrage *embossing*),
  3. `roughnessMap` (papier satiné-mat `~0.75` contrastant avec les lignes d'encre brillante `~0.30` et la dorure à chaud `~0.10`),
  4. `metalnessMap` (masque pur `1.0` sur les dorures/filigranes or, `0.0` sur le carton),
  5. `clearcoat` (vernis protecteur UV sélectif) + **`iridescence`** (`iridescenceIOR` & `iridescenceThickness`) pour les reflets nacrés/or changeants selon l'angle de vue.
- **Physique + Déformation souple** : **`@dimforge/rapier3d`** (Rust compilé en WebAssembly) gère les collisions rigides, la friction réaliste sur le tapis en velours (`sheen` PBR), le battage, la coupe et l'empilement, couplé à un **vertex shader TSL de courbure souple (spline bend)** quand la voyante ou le joueur courbe la carte en la soulevant ou en la retournant.

### 1.4 La Voyante 3D Photoréaliste & le Cabinet Mystique
- **Peau & Cheveux crédibles** : Approximation **Subsurface Scattering (SSS)** via `MeshPhysicalNodeMaterial` (`thickness`, `attenuationColor` rouge-orangé, diffusion lumineuse dans les oreilles et les doigts rétro-éclairés par les bougies), cheveux en *alpha-hashed hair cards* avec spéculaire anisotrope, tenue velours/dentelle (`sheen` + simulation cloth légère sur les manches et foulards).
- **Mains articulées par IK (Cinématique Inverse)** : Solveur **FABRIK / `three-ik`** contrôlant épaules, coudes, poignets et phalanges pour que la voyante **saisisse physiquement chaque carte du paquet**, la fasse glisser sur le velours, la retourne d'un geste fluide et désigne du doigt la carte qu'elle commente.
- **Visage vivant & Lip-Sync temps réel** : 52 Blendshapes standard **ARKit + 15 visèmes Oculus/Meta**, animés via une architecture type **TalkingHead** synchronisée aux horodatages phonétiques du TTS/voix IA. Ajout de micro-animations procédurales anti-*uncanny valley* : respiration subtile, clignements asymétriques, saccades oculaires qui alternent entre le tirage et le regard du consultant.
- **Décor hybride ultra-performant** :
  - **Zone interactive (1er plan — Maillages PBR dynamiques)** : table en chêne/noyer sculpté, nappe de velours brodé, bougies animées avec cire translucide, boule de cristal (`transmission: 1`, `ior: 1.52`, dispersion chromatique), encensoir, boîtes/étuis des 6 jeux.
  - **Arrière-plan du cabinet (2e plan)** : soit scène `glTF` optimisée (`Meshopt` + `KTX2` + lumières partiellement bakées), soit **3D Gaussian Splatting (3DGS)** rendu nativement via TSL/WebGPU pour un photoréalisme de décor quasi photographique à faible coût géométrique.

---

## 2. Enseignements IA & Workflows Dev Jeu 3D (Reddit `r/threejs`, `r/aigamedev`, `r/StableDiffusion`, `r/GaussianSplatting`)

Les retours terrain des développeurs Web 3D et studios indés (2025–2026) convergent sur 4 piliers décisifs :

1. **Pipeline Assets 3D IA + Nettoyage Obligatoire** :
   - **Meshy** (excellentes textures PBR natives : albedo/normal/roughness), **Hunyuan3D** (géométrie *hard-surface* très propre et textures jusqu'en 8K, mais UVs parfois fragmentés), et **Tripo 3D** (génération très rapide et UVs faciles à retoucher).
   - *Règle d'or Reddit* : ne **jamais** charger des modèles IA bruts dans Three.js. Passer systématiquement par décimation/retopologie + **`gltf-transform` (compression Meshopt/Draco + textures KTX2 / Basis Universal)** afin de maintenir le poids total sous contrôle et éviter les freezes VRAM dans le navigateur.
2. **Pipeline de Génération Cohérente de Jeux de Cartes Complets (384 cartes + 4 Maps PBR)** :
   - Les prompts simples produisent des styles incohérents et « peignent » un faux or jaune plat.
   - **Solution pro** : verrouiller l'identité visuelle de chaque jeu via **un gabarit structurel ControlNet (Canny/Depth/Lineart)** (cadre, cartouche titre, numérotation identiques sur 100 % du deck) + **Style Anchor / LoRA dédiée par jeu** (ex. gravure sur bois XVIIe pour Marseille, aquarelle Art Déco/géométrique pour Thoth, lithographie romantique dorée XIXe pour Belline) + exécution **en batch CSV/JSON**.
   - **Extraction automatique des 4 maps PBR** : séparation du masque dorure/encre brillante (`metallic.png`), dérivation du contraste papier mat vs or brillant (`roughness.png`), et passage Depth/Normal extractor pour créer un vrai relief de dorure pressée à chaud (`normal.png`).
3. **Développement Assisté par Agents IA (« Strict-Context Engineering »)** :
   - Les devs sur `r/threejs` insistent : sans documentation explicite sur **Three.js WebGPU / TSL (`r180+`)**, les LLM retombent sur de vieux patterns WebGL (`EffectComposer`, `ShaderMaterial` GLSL hérité). Le Prompt Maître doit donc verrouiller les APIs modernes et l'architecture modulaire.
4. **Cerveau IA de la Voyante : Hybride Déterministe + LLM RAG** :
   - Ne **jamais** laisser un LLM inventer les cartes tirées ou improviser des règles de tirage fausses.
   - **Couche 1 (Déterministe)** : Tirage aléatoire cryptographique (`crypto.getRandomValues`), base de données JSON encyclopédique vérifiée sur les ouvrages officiels, et moteur de règles propres à chaque jeu (dominantes planétaires, Carte Bleue, calcul théosophique, maisons du Grand Tableau, saisons).
   - **Couche 2 (Narrative & Vocale)** : Le LLM reçoit **uniquement** le JSON structuré du tirage calculé + les définitions officielles des cartes tirées + la question du consultant, et tisse une interprétation cohérente, nuancée, fidèle à la tradition, vocalisée en temps réel avec lip-sync sur la Voyante.

---

## 3. Grande Étude des Tarots, Oracles & Ouvrages Officiels de Référence

Pour dépasser l'exigence « au moins 5 jeux », le simulateur intègre **6 jeux emblématiques** couvrant l'ensemble des grandes écoles divinatoires (**384 cartes uniques**), plus **1 jeu bonus extensible** (L'Oracle de la Triade, 57 cartes).

### 3.1 Tableau Comparatif des 6 Jeux Officiels du Simulateur

| # | Jeu | Cartes | École / Origine | Mécanique Distincte | Ouvrages Officiels / de Référence |
|---|---|---:|---|---|---|
| **1** | **Tarot de Marseille** | **78** | France/Italie (XVIIe–XVIIIe : Noblet, Dodal, Conver ; restaurations Marteau/Grimaud, Camoin-Jodorowsky) | 22 Arcanes Majeurs + 56 Mineurs non figuratifs ; **VIII Justice / XI Force**, **Le Mat sans n°**, **XIII sans nom** ; lecture des regards, axes, couleurs, droit/renversé | *La Voie du Tarot* (A. Jodorowsky & M. Costa) ; *Le Tarot de Marseille* (Paul Marteau) ; *Le Tarot des imagiers du Moyen Âge* (Oswald Wirth) ; *Ma Bible du Tarot de Marseille* (Nathaëlh Remy) |
| **2** | **Rider-Waite-Smith (RWS)** | **78** | Royaume-Uni, 1909 (Arthur Edward Waite & Pamela Colman Smith, Golden Dawn) | 56 Mineurs entièrement illustrés en scènes narratives ; **0 Le Fou**, **VIII Force / XI Justice** ; correspondances Kabbale, éléments & décans | *The Pictorial Key to the Tarot* (A.E. Waite) ; *Les 78 Degrés de Sagesse* (Rachel Pollack) ; *Tarot for Your Self* (Mary K. Greer) ; *Lire le Tarot avec le Rider-Waite* (Emmanuelle Iger) |
| **3** | **Oracle de Belline** | **53** | France (~1845 Mage Edmond, édité par Marcel Belline années 1960) | **3 cartes hors-série** + **49 cartes en 7 séries planétaires (×7)** + **La Carte Bleue** (sans n°, talisman qui atténue le négatif et amplifie le positif) | *Livret original de Marcel Belline* ; *ABC de l'Oracle de Belline*, *Les 2652 combinaisons dévoilées* et *Les 12 Portes de l'Oracle de Belline* (Colette Silvestre) |
| **4** | **Petit Lenormand** | **36** | Europe XIXe (tradition Mlle Lenormand / *Das Spiel der Hoffnung*) | Symboles concrets + **médaillons des 36 cartes à jouer (6 à As)** ; lecture purement **combinatoire** (paires, trios, miroirs, cavalier, maisons du Grand Tableau) ; pas de cartes renversées | *The Essential Lenormand* (Rana George) ; *The Complete Lenormand Oracle Handbook* (Caitlin Matthews) ; *Lenormand Thirty Six Cards* (Andy Boroveshengra) ; guides d'Alexandre Musruck |
| **5** | **Tarot de Thoth** | **78** | Royaume-Uni (peint 1938–1943, Aleister Crowley & Lady Frieda Harris) | Haute synthèse hermétique (Thelema, Arbre de Vie, astrologie, alchimie) ; **VIII Ajustement, XI Luxure, XIV Art, XX L'Éon, XXI L'Univers** ; Cour : Chevalier, Reine, Prince, Princesse ; Mineurs titrés | *Le Livre de Thoth* (*The Book of Thoth*, Aleister Crowley) ; *Understanding Aleister Crowley's Thoth Tarot* (Lon Milo DuQuette) ; *Tarot, Miroir de l'Âme* (Gerd Ziegler) |
| **6** | **Oracle Gé** | **61** | France, 1991 (Gérard Barbier, Éditions Trajectoire) | Illustrations psychologiques directes + **4 cartes de Saisons** (Printemps, Été, Automne, Hiver) pour **dater précisément** + **8 cartes Personnages** | *Le Grand Livre de l'Oracle Gé* ; *Nouvelles méthodes de tirages* et *250 nouvelles associations* (Gérard Barbier, Éditions Trajectoire) |
| *(Bonus)* | *Oracle de la Triade* | *57* | France (Dominike Duplaa, Éditions du Gange) | D'*Alpha* (1) à *Oméga* (57), syncrétisme kabbalistique, alchimique, numérologique et datation | *L'Oracle de la Triade* — Manuel officiel de Dominike Duplaa (Éditions du Gange) |

---

### 3.2 Anatomie Détaillée & Règles Authentiques par Jeu

#### 1. Tarot de Marseille (78 cartes)
- **22 Arcanes Majeurs** : Le Mat *(sans numéro)*, I Le Bateleur, II La Papesse, III L'Impératrice, IV L'Empereur, V Le Pape, VI L'Amoureux, VII Le Chariot, **VIII La Justice**, IX L'Ermite, X La Roue de Fortune, **XI La Force**, XII Le Pendu, **XIII *(Arcane Sans Nom)***, XIV Tempérance, XV Le Diable, XVI La Maison Dieu, XVII L'Étoile, XVIII La Lune, XIX Le Soleil, XX Le Jugement, XXI Le Monde.
- **56 Arcanes Mineurs** : 4 enseignes — **Bâtons** (Feu / énergie, création, action), **Coupes** (Eau / émotions, amour, réceptivité), **Épées** (Air / intellect, parole, conflits), **Deniers** (Terre / matière, argent, santé). As à 10 + 4 Honneurs (**Valet, Cavalier, Reine, Roi**).
- **Mécaniques authentiques à coder** :
  - Option tirage *Arcanes Majeurs seuls (22)* ou *Jeu complet (78)*.
  - Analyse de la **direction des regards** (qui regarde vers le passé à gauche ou l'avenir à droite), de la **numérologie évolutive** (cycles 1–10 et 11–21), du **sens droit / renversé** (blocage, intériorisation ou excès) et du **calcul de la lame de synthèse** par réduction théosophique ($\sum \text{numéros} \le 22$).

#### 2. Tarot Rider-Waite-Smith (78 cartes)
- **Différences canoniques** : **0 The Fool**, permutation hermétique **VIII Strength (La Force)** et **XI Justice (La Justice)** pour respecter l'ordre zodiacal (Lion avant Balance), XIII Death, XVI The Tower, XXI The World. Enseignes : **Wands, Cups, Swords, Pentacles** ; Honneurs : **Page, Knight, Queen, King**.
- **Richesse narrative** : Chaque carte Mineure du 2 au 10 illustre une scène complète (ex. 3 d'Épées = cœur transpercé, 10 de Coupes = arc-en-ciel familial), enrichie de correspondances Golden Dawn (éléments, signes, décans, lettres hébraïques, Sephiroth).
- **Mécaniques authentiques à coder** : Dignités élémentaires (cartes voisines qui se renforcent : Feu+Air / Eau+Terre, ou s'affaiblissent : Feu+Eau / Air+Terre), lectures droit/renversé, Croix Celtique complète (10 cartes).

#### 3. Oracle de Belline (53 cartes — Structure Exacte)
- **3 cartes hors-planète** : **1.** La Destinée (La Clé), **2.** L'Étoile de l'Homme, **3.** L'Étoile de la Femme.
- **49 cartes réparties en 7 séries planétaires (7 cartes chacune)** :
  - **Soleil (4–10)** *(vitalité, réussite, rayonnement)* : 4 Nativité, 5 Réussite, 6 Élévation, 7 Honneurs, 8 Pensée-Amitié, 9 Campagne-Santé, 10 Présents.
  - **Lune (11–17)** *(inconscient, foyer, fluctuations)* : 11 Trahison, 12 Départ, 13 Inconstance, 14 Découverte, 15 Eau, 16 Pénates, 17 Maladie.
  - **Mercure (18–24)** *(échanges, mouvement, commerce)* : 18 Changement, 19 Argent, 20 Intelligence, 21 Vol-Perte, 22 Entreprise, 23 Trafic, 24 Nouvelle.
  - **Vénus (25–31)** *(amour, harmonie, plaisirs)* : 25 Plaisirs, 26 Paix, 27 Union, 28 Famille, 29 Amour, 30 La Table, 31 Passions.
  - **Mars (32–38)** *(lutte, énergie brute, conflits)* : 32 Méchanceté, 33 Procès, 34 Despotisme, 35 Ennemis, 36 Pourparlers, 37 Feu, 38 Accident.
  - **Jupiter (39–45)** *(chance, expansion, protection)* : 39 Appui, 40 Beauté, 41 Héritage, 42 Sagesse, 43 Renommée, 44 Hasard, 45 Bonheur.
  - **Saturne (46–52)** *(temps long, épreuves, karma)* : 46 Infortune, 47 Stérilité, 48 Fatalité, 49 Grâce, 50 Ruine, 51 Retard, 52 Le Cloître.
- **Carte Maîtresse hors-numéro : La Carte Bleue** *(aucun numéro, aucune planète)* — toujours lue à l'endroit ; protège le consultant, neutralise en grande partie l'impact des cartes lourdes voisines (Saturne/Mars) et amplifie les cartes favorables.
- **Mécaniques authentiques à coder** : Calcul automatique de la **dominante planétaire** du tirage, modificateur talismanique de la Carte Bleue, détection des **associations canoniques** (référentiel inspiré des 2652 paires de Colette Silvestre), domaines (affectif, professionnel, financier, santé/énergie, spirituel).

#### 4. Petit Lenormand (36 cartes — Correspondances Exactes)
1. Le Cavalier *(9♥)*, 2. Le Trèfle *(6♦)*, 3. Le Navire *(10♠)*, 4. La Maison *(R♥)*, 5. L'Arbre *(7♥)*, 6. Les Nuages *(R♣)*, 7. Le Serpent *(D♣)*, 8. Le Cercueil *(9♦)*, 9. Le Bouquet *(D♠)*, 10. La Faux *(V♦)*, 11. Le Fouet *(V♣)*, 12. Les Oiseaux *(7♦)*, 13. L'Enfant *(V♠)*, 14. Le Renard *(9♣)*, 15. L'Ours *(10♣)*, 16. Les Étoiles *(6♥)*, 17. La Cigogne *(D♥)*, 18. Le Chien *(10♥)*, 19. La Tour *(6♠)*, 20. Le Jardin *(8♠)*, 21. La Montagne *(8♣)*, 22. Les Chemins *(D♦)*, 23. Les Souris *(7♣)*, 24. Le Cœur *(V♥)*, 25. L'Anneau *(A♣)*, 26. Le Livre *(10♦)*, 27. La Lettre *(7♠)*, 28. L'Homme *(A♥)*, 29. La Femme *(A♠)*, 30. Les Lys *(R♠)*, 31. Le Soleil *(A♦)*, 32. La Lune *(8♥)*, 33. La Clé *(8♦)*, 34. Les Poissons *(R♦)*, 35. L'Ancre *(9♠)*, 36. La Croix *(6♣)*.
- **Mécaniques authentiques à coder** : Jamais de sens renversé (tradition classique) ; **grammaire Nom + Adjectif** (ex. *Lettre + Anneau* = contrat signé ; *Cœur + Souris* = chagrin/usure amoureuse) ; directionnalité (ex. côté clair vs côté sombre des Nuages, lame de la Faux qui « coupe » la carte vers laquelle elle pointe) ; **Grand Tableau complet** (grilles `4×9` ou `4×8+4`) avec calcul automatique des **Maisons** (ex. carte tombée en Maison 24 = vie amoureuse), **Miroirs** (symétrie horizontale/verticale/diagonale), **Sauts du Cavalier** (comme aux échecs), **Cartes des 4 coins** et **Ligne du Destin**.

#### 5. Tarot de Thoth (78 cartes)
- **Spécificités** : 22 Atouts majeurs renommés selon la philosophie de Thelema et l'Arbre de Vie (notamment **VIII Ajustement**, **XI Luxure**, **XIV Art**, **XX L'Éon**, **XXI L'Univers**), 4 enseignes (**Bâtons, Coupes, Épées, Disques**), 16 cartes de Cour (**Chevalier, Reine, Prince, Princesse**), et 36 Mineurs (2 à 10) portant chacun un **titre ésotérique précis** + son décan astrologique (ex. *2 de Bâtons — Dominion / Mars en Bélier*, *9 de Coupes — Bonheur / Jupiter en Poissons*).
- **Mécaniques authentiques à coder** : Dignités élémentaires strictes de Crowley (Feu/Eau ennemis, Air/Terre ennemis, Feu/Air et Eau/Terre amis) déterminant l'aspect positif ou « mal dignifié » (*ill-dignified*) au lieu du simple retournement, lecture kabbalistique sur les 10 Sephiroth et 22 Sentiers.

#### 6. Oracle Gé (61 cartes)
- **Spécificités** : 61 lames au graphisme clair conçues par Gérard Barbier, intégrant **4 cartes de Saisons** (*Printemps, Été, Automne, Hiver*) pour la **datation des prédictions**, **8 cartes Personnages** (Homme, Femme, Consultant, Jeune fille, Jeune homme, Enfant, Femme âgée, Homme âgé) pour identifier les protagonistes, et des lames très concrètes (Travail, Argent, Justice, Rupture, Mariage, Voyage, etc.).
- **Mécaniques authentiques à coder** : Détection automatique de la **fenêtre temporelle** dès qu'une saison ou carte temps sort, méthodes officielles de Gérard Barbier (*Tirage en Croix*, *Tirage des 6 lames*, *Tirage des 16 lames*, *Tirage du Chiffre Cosmique*, *Tirage Astrologique*).

---

### 3.3 Catalogue des Tirages Officiels Implémentés

1. **Tirage 1 carte — Carte du Jour / Conseil Instantané** *(tous jeux)*
2. **Tirage 3 cartes — Linéaire** *(Passé / Présent / Futur — ou Situation / Défi / Conseil — ou Phrase combinatoire Lenormand)*
3. **Tirage en Croix (5 cartes)** *(Pour / Contre / Conseil / Résultat / Synthèse calculée théosophiquement — standard Marseille, Belline, Gé)*
4. **Croix Celtique (10 cartes)** *(Présent, Croisement/Défi, Racines/Inconscient, Passé récent, Couronne/Objectif, Futur proche, Moi/Attitude, Environnement, Espoirs & Craintes, Issue — standard RWS & Thoth)*
5. **Tirage de la Pyramide / Fer à Cheval (7 cartes)** *(évolution progressive, forces cachées, issue — Marseille, Belline, RWS)*
6. **Carré de 9 (3×3 — 9 cartes)** *(lecture croisée horizontale, verticale, diagonale, carte centrale pivot — Petit Lenormand & Belline)*
7. **Roue Astrologique / 12 Maisons (+ 1 synthèse = 13 cartes)** *(bilan annuel ou panorama des 12 domaines de vie — tous jeux)*
8. **Grand Tableau (36 cartes en `4×9` ou `4×8+4`)** *(méthode reine exclusive du Petit Lenormand avec surbrillance 3D interactive des Maisons, Miroirs, Diagonales et Sauts du Cavalier)*
9. **Tirage Spécifique Oracle Gé (6 lames / 16 lames / Chiffre Cosmique)** *(avec module de datation saisonnière)*
10. **Mode Libre / Table Ouverte** *(le consultant ou la voyante tire autant de cartes qu'il le souhaite et les dispose librement sur la table physique)*.

---

### 3.4 Architecture Technique Globale du Simulateur

```mermaid
flowchart TD
    UI["Interface Diégétique & HUD (Sélection Jeu, Tirage, Question, Caméras)"] --> CORE["Orchestrateur d'État & Machine à États de Séance"]
    CORE --> ENGINE["Moteur Divinatoire Déterministe (RNG Crypto, 6 Jeux, 384 Cartes, 10 Tirages)"]
    ENGINE --> DB["Encyclopédie JSON Officielle (Symbolique, Droit/Renversé, Planètes, Maisons, Associations)"]
    ENGINE --> AI["Cerveau Narratif IA (LLM + RAG strict sur DB officielle) + Voix TTS"]
    CORE --> PHYS["Physique Temps Réel (@dimforge/rapier3d WASM) + Déformation TSL"]
    CORE --> AVATAR["Voyante 3D (glTF + SSS Peau + IK Mains FABRIK + 52 Blendshapes ARKit/Lip-Sync)"]
    AI --> AVATAR
    PHYS --> RENDER["Three.js r180+ WebGPURenderer + TSL RenderPipeline"]
    AVATAR --> RENDER
    RENDER --> MRT["MRT Single-Pass: SSR + SSGI + GTAO + TRAA + Bloom + Volumétrique + AgX"]
    RENDER --> PT["Mode Studio RTX Optionnel (three-gpu-pathtracer WebGPU)"]
    CORE --> AUDIO["Audio Spatial WebAudio (Frottement cartes, feu crépitant, voix 3D, ambiance)"]
```

---

### 3.5 Note Juridique & Stratégie de Contenu (Droits d'Auteur)
- **Domaine public historique** : les structures traditionnelles et gravures historiques du *Tarot de Marseille* (XVIIIe), du *Rider-Waite-Smith* (1909, domaine public US / à vérifier selon éditions restaurées) et du *Petit Lenormand* classique (XIXe) sont dans le patrimoine historique.
- **Jeux modernes protégés** : les illustrations contemporaines éditées et les textes verbatim des livres de *l'Oracle de Belline* (marque/éditions modernes), *l'Oracle Gé* (1991, Gérard Barbier / Éditions Trajectoire) et *le Tarot de Thoth* (O.T.O. / US Games) relèvent de droits d'auteur et de marques.
- **Approche professionnelle recommandée** :
  1. Générer **nos propres visuels 4K PBR originaux**, ultra-fidèles à l'iconographie ésotérique canonique, aux numéros, planètes, saisons et symboles traditionnels (avec dorure à chaud et gravures haute précision).
  2. Rédiger des **fiches encyclopédiques originales** qui synthétisent fidèlement les enseignements traditionnels et les structures des ouvrages de référence (sans aucun copier-coller littéral de textes sous copyright).
  3. Prévoir un **chargeur de packs personnalisés locaux (Custom Deck Loader)** permettant au joueur possédant un jeu physique officiel d'importer ses propres textures en local dans son navigateur.
