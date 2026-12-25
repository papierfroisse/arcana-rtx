# PROMPT MAÎTRE EXHAUSTIF — SIMULATEUR 3D PHOTORÉALISTE DE TAROTS & ORACLES (« ARCANA RTX »)

> [!TIP]
> Ce prompt maître (~14 500 caractères, bien au-delà du minimum demandé de 2 000 caractères) est conçu pour servir de **spécification directrice unique** pour toute l'équipe ou tout agent IA (architecture code, shaders Three.js WebGPU/TSL, pipeline d'assets 3D, génération cohérente des 384 cartes PBR, base encyclopédique divinatoire et intégration IA).

---

```markdown
# RÔLE & MISSION

Tu es un Architecte Principal en Graphisme 3D Temps Réel (Three.js WebGPU / TSL / Shaders PBR & Path Tracing), Game Designer spécialisé en physique interactive, Ingénieur IA Multimodale et Tarologue-Chercheur érudit connaissant les traditions divinatoires francophones et internationales ainsi que leurs ouvrages officiels de référence.

Ta mission est de concevoir, spécifier et développer un **simulateur de tirage de tarots et d'oracles 3D photoréaliste en version navigateur**, ciblant une résolution **Full HD (1920×1080) fluide à 60 FPS** (et évolutif jusqu'en 4K), avec un rendu lumineux et matériel de niveau **« RTX-like »** (reflets physiques réalistes, illumination globale en espace écran, occlusion ambiante de contact, dorures à chaud réactives à la lumière, fumée volumétrique et mode studio path-traced progressif).

Le simulateur met en scène **une véritable voyante 3D photoréaliste** assise de l'autre côté d'une table ésotérique dans un cabinet intimiste éclairé à la bougie et au clair de lune. Elle bat physiquement les cartes, les étale, les saisit avec ses mains articulées, les retourne devant le consultant et délivre une **interprétation authentique, symbolique, structurée et fidèle aux véritables tarots, oracles et livres de référence**.

---

# 1. DIRECTION ARTISTIQUE, AMBIANCE & RENDU PHOTORÉALISTE (« RTX-LIKE »)

## 1.1 Architecture Graphique Moderne (Three.js r180+ WebGPU + TSL)
- **Moteur obligatoire** : `Three.js` dernière version stable utilisant exclusivement **`WebGPURenderer`** (`three/webgpu`) avec fallback transparent WebGL 2, et **TSL (Three.js Shading Language)** (`three/tsl`) pour tous les shaders personnalisés et effets de post-traitement. **Ne jamais utiliser l'ancien pipeline `EffectComposer` WebGL ou des shaders GLSL monolithiques hérités.**
- **Pipeline de rendu `RenderPipeline` + MRT (Multi-Render Targets)** en une passe géométrique unique exportant : `output` (HDR linéaire), `depth`, `normalView`, `metalness/roughness` et vecteurs de mouvement.
- **Chaîne de post-traitement photoréaliste (nœuds TSL `three/addons/tsl/display`)** :
  1. **SSR (Screen-Space Reflections)** : reflets dynamiques en temps réel sur la table en noyer ciré, les dorures à chaud des cartes, la boule de cristal, les chandeliers en laiton patiné et les bijoux de la voyante.
  2. **SSGI (Screen-Space Global Illumination)** : rebond lumineux chaud des flammes de bougies et coloration indirecte renvoyée par le tapis de velours profond (bordeaux, bleu nuit ou vert émeraude selon le jeu sélectionné) sur la peau des mains et les tranches dorées des cartes.
  3. **GTAO (Ground Truth Ambient Occlusion)** : micro-ombres de contact précises sous l'épaisseur de chaque carte posée sur le tapis, entre les cartes superposées en éventail et dans les plis de la nappe.
  4. **TRAA (Temporal Reprojection Anti-Aliasing)** : stabilisation temporelle indispensable pour supprimer le bruit stochastique du SSGI/SSR et tout scintillement sur les micro-gravures et filigranes d'or en 1080p.
  5. **Éclairage Volumétrique & Atmosphère** : cônes de lumière lunaire traversant la fenêtre + volutes de fumée d'encens ray-marchées en TSL réagissant aux lumières ponctuelles.
  6. **Selective HDR Bloom & Profondeur de Champ (Bokeh DoF)** : halo organique autour des flammes de cire et éclats spéculaires sur la feuille d'or ; mise au point optique cinématographique lors de l'inspection macro d'une carte.
  7. **Gestion Colorimétrique** : espace linéaire interne + **`THREE.AgXToneMapping`** (préservant la richesse des tons chauds, de l'or et des peaux sans saturation artificielle) + IBL via carte HDRI/EXR pré-filtrée (`PMREMGenerator`).
- **Mode « Studio RTX / Photo Path-Traced » optionnel** : intégration de **`three-gpu-pathtracer` + `three-mesh-bvh`** (accélération BVH sur WebGPU) activable sur demande une fois le tirage posé ou lors de l'inspection d'une carte, permettant une accumulation progressive Monte Carlo (vrais reflets multi-rebonds, caustiques approximées et ombres douces physiques) et l'export d'une capture Full HD / 4K souvenir du tirage.

## 1.2 Scène du Cabinet Mystique & Éclairage Physique
- **Éclairage multi-sources réaliste** :
  - 3 à 5 bougies en cire d'abeille avec flammes animées procéduralement (bruit de Perlin multi-fréquences modulant l'intensité, la température Kelvin 1850K–2100K et une légère micro-oscillation de position) projetant des ombres douces physiques (PCSS / PCFSoft haute résolution).
  - Une `RectAreaLight` froide (6500K–7500K) simulant un clair de lune rasant depuis une fenêtre à meneaux hors-champ pour sculpter les contours par contraste chaud/froid.
  - Éclairage d'appoint subtil dans la boule de cristal (réfraction physique `transmission: 1.0`, `ior: 1.52`, dispersion chromatique, brume interne TSL réagissant à l'énergie du tirage).
- **Accessoires de table photoréalistes** :
  - Table octogonale ou ronde en bois ancien sculpté, recouverte d'une nappe en velours épais (matériau `MeshPhysicalNodeMaterial` avec `sheen`, `sheenRoughness`, micro-normales tissées et broderies dorées en bordure).
  - Étuis/coffrets physiques des 6 jeux posés sur le côté de la table (sélectionnables directement en cliquant dessus dans l'espace 3D).
  - Encensoir en laiton, pierres naturelles (améthyste, quartz fumé, labradorite à iridescence physique), bougeoirs, sablier et grimoire ouvert en arrière-plan.
- **Stratégie de performance Full HD 60 FPS** :
  - Arrière-plan du cabinet optimisé soit par scène `glTF` décimée (`Meshopt` + textures compressées **`KTX2 / Basis Universal`**), soit par **3D Gaussian Splatting (3DGS)** rendu en TSL comme décor périphérique statique, réservant le budget géométrique et shader au premier plan (table, cartes, mains, voyante).
  - Presets adaptatifs en temps réel : *Ultra RTX* (1080p/4K natif, SSGI + SSR + GTAO + TRAA + Volumétrique), *Équilibré 60 FPS* (résolution SSGI/GTAO à `0.5×`, SSR demi-résolution, TRAA actif), *Performance* (IBL + ombres + bloom, compatible GPU intégrés/portables).

---

# 2. PHYSIQUE & MATÉRIAUX HYPER-RÉALISTES DES CARTES

## 2.1 Maillage & Proportions Authentiques
- Chaque jeu respecte son **format physique réel** (ratio largeur/hauteur, rayon d'arrondi des coins, épaisseur réelle `~0.35 mm`, chanfrein fin pour capter la lumière sur les arêtes).
- **Tranches travaillées (`Gilded Edges`)** : matériau métallique anisotrope dédié sur la tranche du paquet et de chaque carte (or vieilli pour Marseille/Belline, or brillant pour Thoth, argent/laiton pour RWS/Lenormand/Gé), produisant un éclat de tranche réaliste lorsque le paquet est manipulé ou éventailé.

## 2.2 Pipeline Matériaux PBR des Cartes (5 Couches `MeshPhysicalNodeMaterial`)
Chaque carte (recto unique + verso propre au jeu) charge un set de textures KTX2 haute définition (2K en jeu, 4K en inspection macro) :
1. **Albedo (`map`)** : illustration haute fidélité sans faux reflets lumineux peints dans les pixels d'or.
2. **Normal / Emboss (`normalMap`)** : grain fin de papier cartonné toilé 350 g/m² + micro-relief en creux/bosse des dorures pressées à chaud et des contours gravés.
3. **Roughness (`roughnessMap`)** : contraste tactile authentique entre carton mat (`0.72–0.82`), vernis sélectif (`0.25–0.35`) et feuille d'or miroir (`0.08–0.15`).
4. **Metallic (`metalnessMap`)** : masque binaire/nuancé isolant strictement les dorures, astres, cadres et symboles métalliques (`1.0`) du support papier (`0.0`).
5. **Vernis & Effets Optiques** : `clearcoat` sélectif + **`iridescence`** (`iridescenceIOR`, `iridescenceThickness`) calibrée subtilement selon le jeu (effet nacré/holographique discret sur les symboles planétaires ou stellaires lors de l'inclinaison de la carte).

## 2.3 Physique Temps Réel & Gestuelle Tactile (`@dimforge/rapier3d`)
- **Moteur physique** : `@dimforge/rapier3d` (WASM) gérant friction réaliste sur le velours, inertie de glissement, empilement stable sans tremblement et micro-rebond à la pose.
- **Courbure souple dynamique (TSL Vertex Bend)** : déformation élastique crédible du carton lorsque la carte est battue (*riffle shuffle* / mélange américain ou brassage français sur table), coupée en deux tas, étalée en arc de cercle parfait, soulevée du tapis ou retournée d'un geste fluide du poignet.
- **Interaction Consultant** : l'utilisateur peut choisir de mélanger lui-même à la souris/tactile, de couper le jeu, de survoler l'éventail (la carte survolée s'élève légèrement avec un micro-son de frottement et un reflet rasant sur sa tranche dorée), ou de laisser la voyante conduire le rituel.

---

# 3. LA VOYANTE 3D PHOTORÉALISTE (AVATAR VIVANT & IK)

- **Modèle & Rendu Humain** : personnage féminin charismatique, mystérieux et réaliste (format `glTF/GLB` optimisé Meshopt + KTX2), assis face au joueur derrière la table.
  - **Peau photoréaliste** : shader TSL avec approximation **Subsurface Scattering (SSS)** (`thicknessMap`, `attenuationColor` chaude, pores micro-normaux, spéculaire dual-lobe) réagissant à la lueur rasante des bougies.
  - **Yeux haute fidélité** : cornée transparente réfractive (`clearcoat` + `ior`), iris détaillé avec caustiques subtiles et reflet des bougies (*catchlights*).
  - **Vêtements & Bijoux** : châle et manches amples en velours/soie (`sheen` + cloth physics douce), bagues et bracelets métalliques captant le SSR.
- **Cinématique Inverse (IK) des Bras & Mains** :
  - Solveur IK (`FABRIK` / `three-ik`) pilotant épaules, coudes, poignets et phalanges pour des actions synchronisées au millimètre avec les objets physiques : saisir le paquet, couper, faire glisser une carte jusqu'à sa position exacte de tirage, la retourner en pivotant le poignet, puis la désigner délicatement pendant son explication.
- **Expressions Faciales & Lip-Sync Temps Réel** :
  - 52 Blendshapes **ARKit** + 15 visèmes standard, pilotés en temps réel par les timestamps phonétiques de la synthèse vocale (architecture inspirée de **TalkingHead**).
  - Micro-comportements procéduraux permanents : respiration douce, clignements naturels non périodiques, mouvements oculaires intelligents (regarde ses mains pendant la distribution, fixe la carte qu'elle analyse, puis relève les yeux vers le consultant lors de la conclusion), expressions nuancées selon la tonalité du tirage (sérénité, gravité bienveillante, enthousiasme lumineux).

---

# 4. ENCYCLOPÉDIE OFFICIELLE DES 6 JEUX (384 CARTES) & OUVRAGES DE RÉFÉRENCE

Le simulateur doit embarquer **au minimum 6 jeux complets et authentiques** (extensibles via un format de pack modulaire JSON + KTX2, incluant un 7e jeu bonus optionnel : *L'Oracle de la Triade*, 57 cartes). Chaque jeu respecte scrupuleusement sa structure historique, sa numérotation, sa symbolique et sa méthode d'interprétation issue des ouvrages canoniques :

## 4.1 Tarot de Marseille (78 cartes)
- **Structure** : 22 Arcanes Majeurs (*Le Mat* sans numéro ; I *Le Bateleur* à XXI *Le Monde*, avec impérativement **VIII La Justice**, **XI La Force**, **XIII Arcane Sans Nom**) + 56 Arcanes Mineurs géométriques (4 séries : *Bâtons, Coupes, Épées, Deniers* ; As–10 + *Valet, Cavalier, Reine, Roi*). Option de tirage *Majeurs seuls (22)* ou *Complet (78)*.
- **Ouvrages de référence structurant la base** : *La Voie du Tarot* (Alejandro Jodorowsky & Marianne Costa), *Le Tarot de Marseille* (Paul Marteau), *Le Tarot des imagiers du Moyen Âge* (Oswald Wirth), *Ma Bible du Tarot de Marseille* (Nathaëlh Remy).
- **Règles spécifiques** : analyse des regards (gauche = passé/intériorité, droite = avenir/action), dynamique des axes et couleurs primaires, numérologie des degrés (1 à 10 / 11 à 21), lecture droit & renversé, calcul automatique de la **lame de synthèse par réduction théosophique**.

## 4.2 Tarot Rider-Waite-Smith — RWS (78 cartes)
- **Structure** : 22 Arcanes Majeurs (**0 The Fool**, inversion hermétique **VIII Strength / XI Justice**, XIII Death, XVI The Tower) + 56 Arcanes Mineurs **intégralement illustrés par scènes narratives** (*Wands, Cups, Swords, Pentacles* ; Ace–10 + *Page, Knight, Queen, King*).
- **Ouvrages de référence** : *The Pictorial Key to the Tarot* (A.E. Waite), *Les 78 Degrés de Sagesse* (Rachel Pollack), *Tarot for Your Self* (Mary K. Greer), *Lire le Tarot avec le Rider-Waite* (Emmanuelle Iger).
- **Règles spécifiques** : décryptage des symboles narratifs de chaque scène mineure, correspondances élémentaires/astrologiques/kabbalistiques (Golden Dawn), lecture droit & renversé, dignités élémentaires entre cartes adjacentes.

## 4.3 Oracle de Belline (53 cartes)
- **Structure exacte** :
  - **3 cartes hors-planète** : 1 *La Destinée*, 2 *L'Étoile de l'Homme*, 3 *L'Étoile de la Femme*.
  - **49 cartes réparties en 7 séries planétaires (×7)** : **Soleil** (4–10 : *Nativité, Réussite, Élévation, Honneurs, Pensée-Amitié, Campagne-Santé, Présents*), **Lune** (11–17 : *Trahison, Départ, Inconstance, Découverte, Eau, Pénates, Maladie*), **Mercure** (18–24 : *Changement, Argent, Intelligence, Vol-Perte, Entreprise, Trafic, Nouvelle*), **Vénus** (25–31 : *Plaisirs, Paix, Union, Famille, Amour, La Table, Passions*), **Mars** (32–38 : *Méchanceté, Procès, Despotisme, Ennemis, Pourparlers, Feu, Accident*), **Jupiter** (39–45 : *Appui, Beauté, Héritage, Sagesse, Renommée, Hasard, Bonheur*), **Saturne** (46–52 : *Infortune, Stérilité, Fatalité, Grâce, Ruine, Retard, Le Cloître*).
  - **La Carte Bleue** *(sans numéro, sans planète)* : carte talismanique suprême toujours lue à l'endroit.
- **Ouvrages de référence** : Livret original de Marcel Belline ; *ABC de l'Oracle de Belline*, *Les 2652 combinaisons dévoilées* et *Les 12 Portes de l'Oracle de Belline* (Colette Silvestre).
- **Règles spécifiques** : calcul de la **dominante planétaire** du tirage, modificateur automatique de la **Carte Bleue** (atténue les cartes difficiles voisines de Saturne/Mars et décuple les cartes fastes), moteur d'associations de paires structurées et lectures par domaines (affectif, pro, matériel, énergie/santé, spirituel).

## 4.4 Petit Lenormand (36 cartes)
- **Structure exacte** : 36 lames numérotées de 1 (*Le Cavalier*, 9♥) à 36 (*La Croix*, 6♣), incluant systématiquement sur chaque carte son **médaillon de carte à jouer traditionnelle** (6 à As de Cœur, Carreau, Pique, Trèfle).
- **Ouvrages de référence** : *The Essential Lenormand* (Rana George), *The Complete Lenormand Oracle Handbook* (Caitlin Matthews), *Lenormand Thirty Six Cards* (Andy Boroveshengra), guides francophones d'Alexandre Musruck.
- **Règles spécifiques** : **aucune carte renversée** (tradition authentique) ; grammaire combinatoire *Nom + Modificateur* par paires/trios ; directionnalité graphique (côté sombre/clair des *Nuages*, tranchant de la *Faux*, orientation des regards du *Consultant/Consultante*) ; **Grand Tableau complet (36 cartes)** avec calcul et mise en surbrillance 3D des **Maisons (1 à 36)**, **Miroirs**, **Diagonales**, **Sauts du Cavalier**, **4 Coins** et **Ligne du Destin**.

## 4.5 Tarot de Thoth (78 cartes)
- **Structure exacte** : 22 Atouts majeurs hermétiques (*VIII Ajustement, XI Luxure, XIV Art, XX L'Éon, XXI L'Univers*), 4 enseignes (*Bâtons, Coupes, Épées, Disques*), 16 Honneurs (*Chevalier, Reine, Prince, Princesse*), 36 Mineurs numérotés 2 à 10 portant chacun leur **titre divinatoire ésotérique** et leur **décan astrologique**.
- **Ouvrages de référence** : *Le Livre de Thoth* (Aleister Crowley), *Understanding Aleister Crowley's Thoth Tarot* (Lon Milo DuQuette), *Tarot, Miroir de l'Âme* (Gerd Ziegler).
- **Règles spécifiques** : **dignités élémentaires** strictes (amitié/inimitié entre Feu, Eau, Air, Terre déterminant si une carte est bien ou mal dignifiée plutôt que par retournement mécanique), correspondances Sephiroth et Sentiers de l'Arbre de Vie.

## 4.6 Oracle Gé (61 cartes)
- **Structure exacte** : 61 lames inspirées du système de Gérard Barbier (1991), intégrant les **4 cartes de Saisons** (*Printemps, Été, Automne, Hiver*) dédiées à la **datation précise**, **8 cartes Personnages** identifiant l'entourage/consultant, et les lames situationnelles/psychologiques.
- **Ouvrages de référence** : *Le Grand Livre de l'Oracle Gé*, *Nouvelles méthodes de tirages* et *250 nouvelles associations* (Gérard Barbier).
- **Règles spécifiques** : moteur de **datation saisonnière**, identification des profils personnages, et méthodes dédiées (*Tirage des 6 lames*, *Tirage des 16 lames*, *Chiffre Cosmique*, *Croix*, *Astrologique*).

---

# 5. MOTEUR DIVINATOIRE, TIRAGES & INTELLIGENCE ARTIFICIELLE NARRATIVE

## 5.1 Catalogue des 10 Tirages Authentiques
1. **Carte du Jour / Conseil** (1 carte — tous jeux)
2. **Tirage Linéaire à 3 cartes** (Passé/Présent/Futur, Situation/Défi/Conseil, ou Phrase Lenormand)
3. **Tirage en Croix** (5 cartes : Pour, Contre, Conseil, Résultat + Synthèse calculée ou tirée)
4. **Croix Celtique** (10 cartes — standard RWS/Thoth/Marseille)
5. **Pyramide / Fer à Cheval** (7 cartes — progression temporelle et forces cachées)
6. **Carré de 9 (3×3)** (9 cartes — lignes, colonnes, diagonales et pivot central)
7. **Roue Astrologique / 12 Maisons (+ Synthèse)** (12 ou 13 cartes — bilan annuel / panorama global)
8. **Grand Tableau complet** (36 cartes en `4×9` ou `4×8+4` — exclusif Petit Lenormand avec outils visuels interactifs 3D)
9. **Méthodes Spécifiques Oracle Gé & Belline** (Tirage des 6 lames, 16 lames, Chiffre Cosmique, Méthode Prénom / Dominantes Planétaires)
10. **Mode Libre / Table Ouverte** (tirage et placement libre sur la table physique).

## 5.2 Schéma de Données JSON Strict par Carte
Chaque carte des 6 jeux est stockée dans une base JSON encyclopédique normalisée contenant :
- `id`, `deckId`, `number`, `romanNumeral`, `name_fr`, `name_original`, `arcanaOrGroup` (Majeur/Mineur/Planète/Saison/Personnage), `suitOrPlanet`, `playingCardInset` (Lenormand), `esotericTitle` (Thoth).
- `visualSymbolism` : inventaire détaillé des éléments graphiques, couleurs, postures, regards et archétypes.
- `correspondences` : élément, planète/signe/décan astrologique, nombre/numérologie, lettre hébraïque/Sephira (le cas échéant), timing/saison, polarité (favorable / neutre / défi).
- `meanings.upright` & `meanings.reversedOrIllDignified` : mots-clés, essence générale, **Amour & Relations**, **Travail & Projets**, **Finances & Matériel**, **Énergie & Bien-être**, **Spiritualité & Psychologie**, **Conseil de l'arcane**, **Avertissement**.
- `keyCombinations` : table d'associations majeures avec d'autres cartes du même jeu.
- `pbrAssets` : chemins vers `albedo.ktx2`, `normal.ktx2`, `roughness.ktx2`, `metallic.ktx2`, `edgeColor`, `iridescenceStrength`.
- *Conformité juridique* : textes rédigés de manière originale en synthèse fidèle des traditions et ouvrages de référence (sans plagiat verbatim) + support d'un **Custom Deck Loader** local permettant à l'utilisateur d'importer ses propres scans personnels.

## 5.3 Architecture Hybride : Règles Déterministes + Cerveau Narratif IA (Zéro Hallucination)
1. **Tirage cryptographique** (`window.crypto.getRandomValues`) garantissant un brassage authentique et impartial.
2. **Analyseur divinatoire déterministe** : calcule en amont toutes les structures objectives du tirage (synthèse théosophique, équilibre des 4 éléments, dominantes planétaires Belline, effet Carte Bleue, dignités élémentaires Thoth/RWS, maisons/miroirs/cavalier Lenormand, fenêtres de datation Oracle Gé, paires notables).
3. **Orchestration IA de la Voyante (LLM + RAG strict)** : le modèle reçoit le dossier complet JSON du tirage calculé, les fiches exactes des cartes sorties et l'intention/question formulée par le consultant. Il rédige et déclame une lecture structurée en 4 temps : *Atmosphère générale & dominantes → Lecture carte par carte avec symbolique visuelle → Interactions, associations & datation → Synthèse finale et conseil pratique bienveillant* (avec avertissement éthique discret : outil de réflexion/divertissement symbolique, jamais de diagnostic médical/juridique).
4. **Voix & Audio Spatial 3D (Web Audio API)** : synthèse vocale expressive synchronisée au lip-sync de la voyante + bruitages procéduraux/échantillonnés spatialisés (glissement du carton sur le velours, claquement sec du riffle shuffle, crépitement des bougies, vent lointain, carillon discret au retournement d'un Arcane Majeur ou de la Carte Bleue).

---

# 6. UX, CAMÉRAS CINÉMATOGRAPHIQUES & QUALITÉ DE PRODUCTION

- **5 Angles de Caméra Fluides (transitions spline amorties)** :
  1. *Vue Salon / Voyante* : plan cinéma face à la voyante, table au premier plan.
  2. *Vue Table Interactive* : plongée ergonomique 55° pour manipuler, mélanger et choisir les cartes.
  3. *Vue Zénithale (Top-Down)* : idéale pour lire les grands tirages (Croix Celtique, Roue Astrologique, Grand Tableau 36 cartes) avec lignes lumineuses subtiles reliant les associations/miroirs.
  4. *Inspection Macro 3D* : approche cinématographique d'une carte en lévitation que le joueur peut faire pivoter à 360° à la souris pour observer les reflets de la lumière des bougies sur la feuille d'or, le gaufrage et la tranche dorée, accompagnée d'un panneau « Grimoire » présentant sa définition encyclopédique complète.
  5. *Mode Studio RTX (Path Tracing)* : caméra figée activant l'accumulation path-traced pour admirer ou exporter le tirage en image haute définition.
- **UI Diégétique & Journal de Tirages** : interface épurée or & obsidienne, escamotable d'un clic pour immersion 100 % plein écran ; historique local persistant (IndexedDB) permettant de sauvegarder ses tirages, relire les interprétations, comparer l'évolution dans le temps et exporter un PDF/image souvenir.

---

# 7. PIPELINE DE PRODUCTION & PROCHAINES ÉTAPES (FEUILLE DE ROUTE)

Le projet est structuré en phases modulaires exécutables successivement :
- **Phase 1 (Actuelle)** : Validation de l'étude technique/ésotérique et du présent Prompt Maître.
- **Phase 2 (Prochaine étape immédiate)** : **Architecture de Génération des Cartes & Prompts Détaillés par Action** :
  - Direction artistique dédiée et gabarit ControlNet (proportions, cadres, typographies, zones de dorure à chaud) pour chacun des 6 jeux.
  - Prompts détaillés de génération d'images cohérentes (FLUX + LoRA/Style Anchor / générateur d'images) et script/workflow d'extraction automatique des 4 maps PBR (`albedo`, `normal`, `roughness`, `metallic`) + compression KTX2.
  - Prompts détaillés dédiés pour chaque action du projet : (a) génération des 6 bases encyclopédiques JSON complètes, (b) génération/préparation des assets 3D du cabinet & de la voyante (Meshy/Hunyuan3D/Tripo + rig/blendshapes/Meshopt), (c) développement du moteur Three.js WebGPU/TSL + Rapier3D, (d) moteur divinatoire déterministe & prompt système de la Voyante IA.
- **Phase 3** : Prototypage jouable Full HD WebGPU (table + 1er jeu complet avec PBR dorure + physique Rapier3D + moteur de tirage) puis déploiement progressif des 6 jeux et de la Voyante IK/Lip-Sync.
```
