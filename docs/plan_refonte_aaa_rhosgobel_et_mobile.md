# Plan de Refonte Complète AAA — « Sanctuaire de Rhosgobel » (Vraie 3D WebGPU/TSL + Refonte Mobile-First)

> **Point de production du 26 décembre 2026 :** voir [la roadmap actuelle](../ROADMAP.md) pour les priorités, les quantités et les validations restantes. Ce document conserve le contexte et les décisions des itérations précédentes.

> [!CAUTION]
> **Autopsie honnête — Pourquoi la version précédente n'était pas au niveau attendu**
> Avant de coder une seule ligne supplémentaire, voici le diagnostic lucide de tout ce qui clochait sur les captures réelles Desktop et Téléphone :

---

## 1. Analyse complète des défauts constatés

### A. Rendu 3D & Environnement (Desktop & Mobile)
| Défaut constaté | Cause technique réelle | Ce qu'il FAUT faire à la place |
|---|---|---|
| **Fond plat et pixelisé** | Un simple `.jpg` 2D étiré sur un cylindre derrière la table (`MeshBasicMaterial`). En Full HD, les pixels se voient immédiatement et il n'y a aucune profondeur ni parallaxe réelle. | **Suppression totale des fonds `.jpg` plats.** Construction d'un **vrai décor 100 % 3D** avec géométrie sculptée (`.glb` PBR / photogrammétrie + architecture 3D réelle), vraies normal/roughness/AO maps 2K–4K et vraies ombres portées. |
| **Le feu de cheminée est figé !** | Le feu faisait partie de l'image `.jpg` statique. | **Vrai Foyer 3D avec bûches carbonisées + Shader TSL WebGPU de feu volumétrique animé** (bruit FBM turbulent 3D, flammes multicouches mobiles, braises rouges pulsantes, étincelles montantes, fumée chaude et `PointLight` dynamique projetant de vraies ombres dansantes sur toute la table). |
| **Objets 3D « primitifs / plastiques »** | Bougies = simples cylindres + cônes ; fioles = sphères basiques ; table = cylindre lisse ; boule de cristal = sphère grise plate. | **Vrais modèles 3D haute définition (`.glb` PBR)** via **Tripo 3D** et/ou **scans photogrammétriques CC0 (Poly Haven)** : table rustique en chêne massif & racines, bougeoirs en fer forgé & cire fondue dégoulinante, foyer en pierres sèches 3D, grimoire relié cuir, bols en terre cuite, branches/mousses/fougères 3D. |
| **Style trop « sorcière cliché »** | Fioles violettes/vertes fluo, ambiance trop artificielle. | **Direction artistique Radagast le Brun / Rhosgobel (Le Seigneur des Anneaux)** : refuge forestier organique, bois brut vieilli, racines vivantes entrelacées, pierres moussues, lin/laine tissée, herbes séchées sobres, oiseaux/feuillage filtrant la lumière dorée du jour, foyer chaleureux. **Zéro cliché Halloween.** |
| **Lumière plate & trop de reflets uniformes** | Trop de lumières d'appoint (`PointLight` partout) écrasant les ombres et le relief. | **Éclairage cinématographique réaliste (3 sources clés)** : 1) Rayon de soleil forestier filtré à travers un **gobo de feuillage animé** (ombres de feuilles bougeant doucement sur le bois !), 2) **Foyer 3D crépitant** en contre-jour chaud, 3) **HDRI `.exr` réel de forêt/intérieur** + **SSR + GTAO + Bloom sélectif + AgX**. |

### B. Version Téléphone (`390×844`) — Pourquoi l'approche précédente ne marchait pas
| Défaut mobile constaté | Pourquoi c'était injouable | Nouvelle Architecture Mobile-First dédiée |
|---|---|---|
| **Cartes minuscules (`30×48 px`)** | On a gardé la même grande table ronde Desktop et simplement reculé la caméra pour tout faire rentrer en `390 px` de large. | **Recadrage gros plan Mobile-First** : on ne montre PAS le pied de table ni toute la pièce en plan large pendant le tirage. La caméra cadre **serré sur le bois/tissu de la table** pour que les cartes occupent **2,5× plus d'espace** et soient lisibles du premier coup d'œil. |
| **Éventail de 53 lamelles de `3 px`** | Impossible de viser une carte précise avec un pouce sur 53 cartes compressées dans `350 px`. | **Sélecteur Tactile 3D en Carrousel / Ruban Zoomé** : pendant la phase *Choisir une carte*, un ruban tactile 3D grand format défile fluidement au doigt en bas de l'écran (cartes larges, physiques, son de papier, aimantation haptique visuelle). Dès que le tirage est posé, le ruban se range pour libérer **85 % de l'écran** aux cartes tirées ! |
| **Table flottante + socle beige flou en bas** | La caméra portrait voyait sous le rebord de la table et le pied central flou mangeait le bas de l'écran. | **Plan de table continu & cadrage immersif sans rebord coupé** : sur mobile, le champ de vision reste ancré sur la surface texturée de la table de chêne, éclairée par la cheminée et le feuillage, avec **0 pied de table visible**. |
| **Dispositions de tirage pensées pour 16:9** | La Croix ou les 3 cartes s'étalent en largeur (paysage) au lieu d'exploiter la hauteur (portrait `9:19,5`). | **Coordonnées 3D Portrait dédiées (`portraitSlots`)** : chaque tirage adapte son espacement à l'axe vertical du téléphone (Croix bien espacée en hauteur, 3 cartes en diagonale ou pile lisible, zoom fluide sur n'importe quelle carte au tap). |
| **HUD Mobile encore trop encombré** | Barre haute + bannière texte + gros CTA + barre 5 onglets = 4 couches d'UI superposées. | **UI Mobile épurée inspirée des grands jeux de cartes mobiles** : 1 seule mini-barre translucide en haut (Jeu/Tirage + icône Menu) et en bas **un seul dock minimaliste compact** (ou bouton contextuel flottant discret). |

---

## 2. Nouvelle Direction Artistique — « Le Refuge de Rhosgobel »

- **Référence visuelle exacte** : L'atelier forestier de **Radagast le Brun (Rhosgobel)** — un abri bâti *avec* la forêt plutôt que *contre* elle :
  - **Architecture** : Poutres et troncs de chêne brut avec écorce réelle, murs en torchis terre/paille et pierres de forêt moussues, racines entrelacées grimpant le long de la charpente, fenêtres à petits bois irréguliers laissant entrer la lumière filtrée des sous-bois.
  - **Palette chromatique** : Chêne vieilli (`#4B3624`), écorce sombre (`#2A1E15`), mousse fraîche (`#3B5228`), lin écru & laine brute (`#C8B99B`), pierre grise humide (`#6A665E`), braise ambrée (`#FF7B24`), soleil doré de clairière (`#FFE09C`).
  - **Table de tirage** : Véritable **table en planches de chêne ancien massif** (avec veines creusées, fissures, bord vivant et nœuds du bois en relief normal/roughness) recouverte en partie d'un **chemin de table en lin brut / velours mousse froissé** (pas un disque vert en plastique !).
  - **Objets sobres & authentiques** : Vraies bougies en **cire d'abeille coulée** (coulures de cire sculptées, flammes TSL vivantes), **boule de cristal** posée dans un berceau de racines de bois tressées, **fagot de sauge/romarin sec** (pas de potions néon fluo), **bol en terre cuite** pour l'encens, **foyer en pierres sèches** à l'arrière-plan avec un **vrai feu 3D qui crépite et danse**.

---

## 3. Pipeline 3D Photoréaliste (Zéro compromis)

### Voie 1 (Recommandée — Qualité Studio) : Vrais Modèles 3D `.glb` PBR (Tripo 3D + Scans CC0 Poly Haven)
Pour éliminer définitivement tous les cylindres/sphères moches :
1. **Actifs 3D héros sculptés `.glb` avec textures PBR (Albedo + Normal + Roughness + Metalness)** :
   - `rhosgobel_oak_table.glb` : Table rustique en planches de chêne ancien & racines entrelacées (géométrie réelle sculptée).
   - `stone_hearth_fireplace.glb` : Cheminée de chaumière en pierres sèches irrégulières, linteau de chêne brut et bûches empilées.
   - `melted_beeswax_candles.glb` : Groupe de bougies en cire d'abeille avec coulures organiques sur chandeliers en fer forgé patiné.
   - `root_crystal_stand.glb` : Berceau en racines de bois torsadées pour la sphère de quartz/cristal.
   - `herbalist_props.glb` : Mortier en pierre, bol d'encens en terre cuite, petits fagots d'herbes séchées et coffret en bois sculpté.
   - `gnarled_cabin_pillars.glb` : Piliers de tronc d'arbre noueux, racines et fougères forestières 3D encadrant la cabane.
2. **En complément gratuit & instantané (CC0 Photogrammétrie Poly Haven)** :
   - Vrai **HDRI `.exr` de sous-bois doré / intérieur boisé** (reflets authentiques dans la boule de cristal, les dorures des cartes et le bois huilé).
   - Vraies **textures PBR scannées 2K** (écorce de chêne, pierre moussue, planches anciennes, tissu lin/laine, sol de forêt moussu) avec **Albedo + Normal + Roughness + AO**.

### Voie 2 : Shaders WebGPU / TSL Temps Réel (Ce qui rend la scène VIVANTE !)
1. **Vrai Feu de Cheminée 3D TSL (`VolumetricFireMaterial.ts`)** :
   - Plusieurs nappes 3D croisées + volume interne animés en TSL (`time`, bruit simplex/FBM multi-octaves ascendant, distorsion thermique, gradient corps noir : blanc-jaune `#FFF4C8` → orange ardent `#FF6A10` → rouge braise `#8A1200` → transparence douce).
   - Bûches 3D carbonisées avec **shader de braises pulsantes** dans les fissures du bois.
   - Particules GPU d'étincelles incandescentes + volutes de fumée montant dans le conduit.
   - `PointLight` avec **ombres dynamiques** (`castShadow = true`) synchronisée sur l'intensité exacte du feu !
2. **Vraies Flammes de Bougies TSL (`CandleFlameMaterial.ts`)** :
   - Géométrie goutte d'eau sculptée avec vertex sway TSL + gradient bleu translucide à la base, cœur doré HDR déclenchant le Bloom sélectif + subsurface scattering sur la cire d'abeille autour de la mèche.
3. **Lumière Forestière Filtrée (Shadow Gobo Animé)** :
   - `SpotLight` solaire traversant la fenêtre 3D à petits bois avec une texture *cookie/gobo* de feuillage qui ondule lentement — projetant des **ombres douces de branches et de feuilles mouvantes** directement sur la table en chêne et les cartes !
4. **Physique des Cartes Conservée & Raffinée** :
   - Garde notre **physique d'éventail sans traversée** (tuilage réaliste, écartement en accordéon, vol parabolique, entropie cryptographique SHA-256 + GSR).

---

## 4. Nouveaux Prompts Détaillés (Prêts à Lancer)

### Prompt 1 — Modèles 3D Héros (Tripo 3D `pbr: true`, format `.glb`, unités métriques)
> - **Table de Rhosgobel** : `Ancient rustic woodland herbalist tarot table crafted from thick weathered rough-hewn oak planks with live bark edges, organic gnarled oak tree roots curving down as sturdy legs, subtle forest moss tucked in wood crevices, handcrafted medieval forest sanctuary style inspired by Radagast's Rhosgobel cottage, realistic weathered timber grain, game-ready clean topology, no cloth, no props on top.`
> - **Cheminée en pierres sèches** : `Rustic fairy-tale forest cottage stone fireplace hearth made of irregular stacked mossy grey fieldstones, heavy rough-hewn aged oak timber mantel beam supported by timber corbels, arched dark firebox with charred stacked oak firewood logs inside, realistic weathered stone mortar and woodland moss, inspired by Rhosgobel forest cottage, grounded realistic photorealistic craftsmanship, no fire flames.`
> - **Chandeliers fer forgé & cire d'abeille fondue** : `Cluster of three uneven antique hand-dipped honey beeswax pillar candles with realistic organic melted wax drips, seated on hand-forged dark iron rustic woodland candle holders with small oak leaves forged into the base, photorealistic weathered wax and dark iron, no flame mesh.`
> - **Berceau de racines pour boule de cristal** : `Intricate organic tripod stand made of twisted weathered dark oak tree roots and small mossy twigs curving upward to cradle a crystal sphere, natural woodland artisan craft inspired by Rhosgobel, photorealistic bark texture, empty cradle top.`
> - **Bols & Accessoires d'Herboriste** : `Rustic hand-thrown dark stoneware incense bowl with carved leaf rim, small weathered oak keepsake box with iron clasps, and a neat twine-tied bundle of dried woodland sage and rosemary sprigs, grounded natural herbalist craft, no neon fantasy colors.`

### Prompt 2 — Architecture 3D Complète du Refuge (`RhosgobelCabin3D.ts`, 100 % vraie 3D)
> - **Zéro image JPEG étirée en fond.** Construire une véritable pièce 3D fermée de `4,8 m × 4,8 m` :
>   - **Murs 3D** en pierre/torchis avec vraies textures PBR 2K (albedo + normal + roughness + AO) et ossature en **poutres de chêne 3D réelles** (`CylinderGeometry` déformées organiquement par bruit 3D pour l'écorce et les nœuds).
>   - **Vraie fenêtre 3D ouverte** (encadrement bois massif + petits bois irréguliers projetant de vraies ombres) donnant sur un **vrai sous-bois 3D multicouche** à l'extérieur (troncs d'arbres 3D, feuillage, rayons de soleil volumétriques traversant la vitre).
>   - **Cheminée 3D** réelle placée en biais arrière-droit (`z = -1.9 m`, `x = +0.95 m`) intégrant le **shader TSL de feu volumétrique animé**, braises 3D et étincelles.
>   - **Sol 3D** en dalles de pierre moussues et planches rustiques avec tapis de fougères et racines 3D.
>   - **Éclairage 3 points réaliste** : Soleil forestier à travers la fenêtre (avec gobo feuillage animé), feu de cheminée dynamique à ombres portées, bougies de table à flammes TSL vivantes, et HDRI réel filtré PMREM.

### Prompt 3 — Refonte Complète Mobile-First (`MobileTarotExperience.ts` + CSS Portrait)
> - **Conception native smartphone (`<= 820 px`), totalement distincte du Desktop** :
>   1. **Cadrage Portrait Gros Plan sur la Table** : caméra dédiée (`fov: 48`, inclinée à ~52° sur le plateau de chêne/lin) — on ne voit JAMAIS le pied de table ni de vide dessous ; la texture bois/lin + reflets du feu de cheminée + ombres de feuillage occupent 100 % du fond.
>   2. **Coordonnées Portrait pour chaque Tirage** : les 5 cartes de la Croix (ou 3 cartes, etc.) sont disposées en proportion portrait et mises à l'échelle **×2,2** pour que chaque illustration soit immédiatement lisible sur un écran `390×844`.
>   3. **Ruban Tactile 3D de Pioche au Pouce (Phase 1)** : quand il reste des cartes à tirer, un **carrousel 3D incurvé grand format** (seulement 7–9 cartes visibles simultanément à grande taille, défilables d'un glissement de pouce gauche/droite à travers tout le paquet cryptographique sans remise !) remplace l'éventail miniature de 53 lamelles. Un tap vers le haut tire la carte avec son arc 3D ! Dès que toutes les cartes du tirage sont posées, le carrousel se rétracte complètement.
>   4. **Interface Minimaliste Épurée** : 1 fine barre supérieure (`44 px`, nom du jeu/tirage + menu), 1 seule pilule contextuelle flottante en bas quand nécessaire (*Révéler* / *Lire l'interprétation*), et tiroirs Bottom Sheet propres à la demande.

---

## 5. Le Pigeon Blanc Oracle 3D Animé (à partir de tes 3 photos réelles !)

Tes **3 photos multi-vues** (face, profil sur une patte, trois-quarts) sont un jeu d'entrée idéal pour reconstruire **ton vrai pigeon blanc** en **modèle 3D `.glb` haute qualité** avec **Tripo 3D** :
- **Pipeline Tripo 3D prévu** *(chaque étape payante te sera soumise pour confirmation avec son coût avant exécution)* :
  1. `tripo_multiview_to_3d` (à partir de tes 3 photos face / profil / 3-4, avec `pbr: true` si confirmé) → vrai plumage blanc nuancé, bec rose, yeux noirs brillants, pattes roses.
  2. `rig` avec le squelette officiel **oiseau / aviaire (`v2.5`)** → cou, tête, bec, ailes gauche/droite, queue et pattes articulés proprement.
- **Animations propres & vivantes dans Three.js WebGPU** :
  - **Idle organique** : perché face à toi au bord de la table en chêne, **suivi doux du regard** vers ton curseur (petits coups de tête réalistes de pigeon), respiration subtile de la poitrine, battement de paupières et léger ajustement des ailes.
  - **Tirage au bec** : quand une carte est tirée, le pigeon **sautille / s'avance proprement** vers l'éventail, penche la tête, **attrape le bord de la carte dans son bec** (contrainte d'attache exacte sur l'os du bec — zéro traversée !), la transporte en l'air avec un léger battement d'ailes et la dépose sur l'emplacement du tirage.
  - **Révélation & Réaction** : petit coup de bec précis pour retourner la lame + doux **roucoulement spatial 3D** et battement d'ailes joyeux sur les cartes majeures / *La Carte Bleue*.

---

## 6. Implémentation 100 % Gratuite CC0 & Vérification Visuelle Réelle (Terminé)

Sans aucun crédit payant Tripo, l'intégralité du **Refuge de Rhosgobel** a été reconstruite en **100 % vraie 3D WebGPU/TSL** avec :
- **10 modèles 3D `.gltf` laser-scannés CC0 Poly Haven** (`brass_candleholders`, `Lantern_01`, `fern_02`, `moss_01`, `dead_tree_trunk_02`, `dry_branches_medium_01`, `antique_ceramic_vase_01`, `carved_wooden_plate`, `book_encyclopedia_set_01`, `wooden_stool_01`),
- **6 jeux de textures PBR 2K photogrammétriques (Diffuse + Normal_GL + ARM)** (`mossy_stone_wall`, `oak_wood_planks`, `rough_linen`, `bark_brown_02`, `forest_ground_04`, `clay_plaster`) + **vrai HDRI 32-bit forêt** (`autumn_forest_02.hdr`),
- **Vrais Shaders WebGPU/TSL** (`RhosgobelShadersTSL.ts`) : **vrai feu de cheminée 3D volumétrique animé** + bûches à braises pulsantes + 64 étincelles montantes + flammes de bougies TSL alignées sur les mèches réelles + **boule de cristal optique 4K** (`transmission: 1.0`, `ior: 1.52`, `dispersion: 0.48` + caustiques animées) + gobo de feuillage mouvant,
- **Pigeon Blanc Oracle 3D animé** (`WhitePigeonOracle.ts`) fidèle à tes 3 photos (plumage blanc PBR, bec et cire roses, yeux brillants, pattes roses, suivi du regard, saut + tirage au bec + battement d'ailes + roucoulement spatial 3D et crépitement du foyer),
- **Refonte Mobile-First (`390×844`)** : **88,15 % d'écran 3D libre** (barre haute `44 px` + pilule flottante `56 px`), zéro pied de table, grandes cartes lisibles bien espacées, cheminée 3D animée et Pigeon Blanc cadrés ensemble.

````carousel
![Refuge de Rhosgobel 100 % Vraie 3D — Desktop 1280x800 (vrai feu TSL, fenêtre forêt 3D, bougeoirs laiton, lanterne, verre optique 4K + caustiques, Pigeon Blanc)](C:/Users/Novel/.gemini/antigravity/brain/fd77645e-e25d-4757-8b01-705086036e3f/browser_evidence/4bab602a-dffa-4a6b-9adf-ab608c3fc9ed/final_step_143.png)
<!-- slide -->
![Refonte Mobile-First — Smartphone 390x844 (88% d'écran 3D libre, 5 grandes cartes lisibles, Pigeon Blanc + feu de cheminée 3D animé, 0 erreur console)](C:/Users/Novel/.gemini/antigravity/brain/fd77645e-e25d-4757-8b01-705086036e3f/browser_evidence/4bab602a-dffa-4a6b-9adf-ab608c3fc9ed/final_step_157.png)
````

> [!TIP]
> **Qualité technique validée** : `tsc --noEmit && vite build` vert, **16/16 tests automatisés** passés et **0 erreur console** sur Desktop et Smartphone.

---

## 7. Refonte Jeu Narratif Guidé par la Colombe de Rhosgobel (Validé Desktop & Smartphone)

L'ancienne barre chargée de paramètres techniques a été entièrement remplacée par une **vraie expérience de jeu vidéo guidée pas à pas** par le **Pigeon Blanc Oracle** (`src/engine/PigeonStoryGuide.ts`) :
- **Interface ultra-épurée** : uniquement `✦ ARCANA` + 5 points de progression en haut à gauche et `🔊` / `⚙` en haut à droite (tous les réglages techniques `Caméra`, `Qualité RTX`, `Journal`, `Catalogue 10 tirages` et `Immersion` sont rangés proprement dans le tiroir `⚙`).
- **Parcours narratif interactif en 7 étapes** :
  1. **Accueil près du feu** : la Colombe te salue et te propose de choisir ton jeu (*Oracle de Belline*, *Tarot de Marseille*, *Petit Lenormand*).
  2. **Choix du tirage** : cartes visuelles directes (1 lame, 3 lames, Croix 5 lames, ou catalogue complet des 10 tirages).
  3. **Intention / Question** : saisie libre ou pastilles rapides (*Amour*, *Travail & Projets*, *Conseil du moment*) ou silence.
  4. **Rituel du Mélange & Coupe** : battage 3D physique + coupe cryptographique sans remise.
  5. **Pioche libre (`> 86 %` d'écran 3D ouvert)** : la boîte de dialogue se replie en pilule compacte `60 px` ; tu pioches sur l'éventail/carrousel tactile centré ou tu laisses la Colombe sautiller chercher les cartes au bec.
  6. **Dévoilement & Explication lame par lame** : la caméra s'adapte dynamiquement pour laisser **toutes les cartes tirées + la Colombe + le feu 3D 100 % visibles**, pendant que le Pigeon raconte chaque carte et son conseil (avec bouton `🔈` de lecture vocale française, `🔍 Macro 360°`, et `⌄` pour replier le dialogue en 1 tap).
  7. **Synthèse finale & Grimoire complet** : conclusion globale de la Colombe + accès à la fiche encyclopédique complète et sauvegarde automatique dans le Journal.

````carousel
![Mode Histoire Guidé — Desktop 1280x800 (boîte La Colombe ancrée bas-droite, 5 lames Belline gravées 100% visibles, Pigeon Blanc, feu TSL animé, bougeoirs laiton, lanterne & boule de cristal 4K)](C:/Users/Novel/.gemini/antigravity/brain/fd77645e-e25d-4757-8b01-705086036e3f/browser_evidence/4bab602a-dffa-4a6b-9adf-ab608c3fc9ed/final_step_191.png)
<!-- slide -->
![Mode Histoire Guidé — Smartphone 390x844 (cadrage Révélation Portrait : Pigeon Blanc + feu 3D + 5 lames Belline 100% dégagées au-dessus de la boîte compacte La Colombe de Rhosgobel)](C:/Users/Novel/.gemini/antigravity/brain/fd77645e-e25d-4757-8b01-705086036e3f/browser_evidence/4bab602a-dffa-4a6b-9adf-ab608c3fc9ed/final_step_180.png)
````


