# HANDOFF — SQUIKY VOYANCE / ARCANA RTX

> **Point de production du 26 décembre 2026 :** voir [la roadmap actuelle](ROADMAP.md) pour les priorités, les quantités et les validations restantes. Ce document conserve le contexte et les décisions des itérations précédentes.

> Document de passation pour la prochaine IA / le prochain développeur.
> Écrit le 25/12/2026. Lis-le en entier avant de toucher au code.
> Dépôt : https://github.com/papierfroisse/arcana-rtx

## État actuel — à lire en premier

**Décor unique et démarche continue (27/12/2026, branche `feat/decor-peint-carre-9`) :** tous les tirages utilisent le décor peint (`PaintedRefuge.ts`), plus seulement la carte du jour. La cabane modélisée n'est plus chargée ; elle reste accessible avec `?decor=libre`. Les flammes sont animées dans l'image, Squiky et les cartes reçoivent la lumière et projettent une ombre sur une table invisible. La caméra est fixe : ne pas remettre de parallaxe, l'image a un seul point de vue. `SquikyDeal.ts` suit des trajets courbes (`Route`) avec un seul départ et un seul arrêt. Pose des neuf cartes : 46 s au lieu de 80 s (Chrome, PC). Reste : illustrations manquantes, cartes petites dans les tirages à trois cartes, téléphone réel.

**Plumage de Squiky refait d'après photos (27/12/2026, branche `feat/plumage-squiky`) :** `PlumageCoat.ts` pose de petites plumes souples, chacune accrochée par sa racine à la peau déformée et dirigée vers le point de peau situé sous sa pointe (sinon elles se dressent en collerette quand le cou se plie). `PlumageMaterial` fait « tourner » la lumière autour du blanc et la laisse traverser les barbes au contour ; le plumage ne reçoit pas d'ombre portée, l'ombrage doux est dans la teinte des plumes. Comparaison photos / modèle : `npx vite` puis `/tools/studio/index.html` (`?zoom=2`, `?gl`). Reste : queue peu visible, avant des ailes un peu bombé.

**Tête et posture (27/12/2026, branche `feat/tete-squiky`) :** crâne réduit (`HEAD_SIZE`), bec plus court, large à la base et tombant (`BILL_DROOP`), cire fondue dans le bec, œil presque noir cerné de rose. `tipInHead` donne la pointe du bec dans le repère de la tête : ne plus écrire l'échelle du visage en dur. Pour picorer, le corps bascule depuis les hanches et le cou passe par-dessus la poitrine ; avant, la peau se retournait comme un bol. Studio : `?tete`, `?penche=<hauteur>&av=<distance>`, `?nu`. Reste : léger pli de plumes sur la poitrine, un court instant, dans la carte du jour.

**Une seule table pour tous les tirages (27/12/2026, branche `feat/table-commune`) :** jusqu'à 12 cartes, tous les tirages et tous les jeux ont la même pile, la même pose au bec et le même retournement par Squiky, en paysage comme en portrait. `tablePlan` (`TableLayout.ts`) calcule places, pile et allée à partir de la vraie taille des cartes ; `tableFrame` règle la caméra pour que tout tienne dans la partie libre. Exception : la carte couchée de la croix celtique se retourne seule. Après chaque carte, Squiky rentre derrière le tirage (`SquikyHome`). L'éventail et le carrousel ne servent plus qu'à la table libre. `placePlate` (`RefugePlate.ts`) cale l'image peinte pour que la nappe passe toujours derrière les pattes de Squiky, quelle que soit la fenêtre. Synthèse : mode caméra `synthesis`, vue du dessus de toutes les cartes à côté du texte (`freeArea` mesure la place laissée par le panneau). Tests : `tests/shared-table.test.mjs` (16 fenêtres, 3 jeux). Reste : sur téléphone étroit, Squiky sort un peu du cadre à gauche quand il va à la pile ; téléphone réel jamais essayé.

- **Code à déployer :** branche `feat/squiky-heure-bleue`, et non `main` (ancienne base). Release d'aperçu `squiky-vps-v0.1.1`.
- **Installation :** lire [DEPLOY.md](DEPLOY.md) ; utiliser `npm ci && npm run build:deploy` ou Docker Compose. Les ressources d'exécution CC0, HD et compactes, sont livrées via le pack release GitHub vérifié par SHA-256. Les autres assets, le code et les jeux sont versionnés dans Git.
- **Direction actuelle :** Squiky, la pigeonne blanche de Nicolas, une cabane originale en forêt à l'heure bleue, feu chaud, caméra basse assise. Mobile **paysage**, même angle qu'en ordinateur. Tirage **carré de 9** par défaut.
- **Contrôle 26/12/2026 :** 74/74 tests, build de déploiement réussi, 111 cartes validées, 150 ressources de cabane vérifiées. La branche inclut désormais distribution au bec, appuis alternés, expression, plumage PBR et ombres de contact. Voir le journal des itérations dans [ALPHA.md](ALPHA.md). Les captures précédemment obtenues en 2D de secours ne prouvent pas le nouveau rendu 3D. Le workflow `Squiky — recette navigateur 3D` produit, lorsqu'il aboutit, des captures du vrai moteur dans Chromium avec rendu logiciel, à lire dans les artefacts GitHub Actions. Un vrai GPU et les appareils iOS/Android restent à tester.
- **Encore à améliorer :** rendu trop synthétique, plumage et anatomie du pigeon, ombres de contact, cristal, illustrations, lisibilité de l'interface et vrais benchmarks mobile / WebGPU. Ne pas traiter la release comme une version finale.
- **Consigne à l'agent VPS :** déployer l'aperçu sans redessiner le jeu ni remplacer les autres services. Garder les secrets hors du dépôt. Demander le domaine/sous-domaine si absent et vérifier le HTTPS avec le propriétaire.

**Itération artistique post-release :** ailes de Squiky composées de fines rémiges et couvertures courbes, texture duveteuse plus fine, bec en deux volumes, queue visible ; ombres de contact instanciées des cartes ; cire fondue et mèche de bougie ; matériau et caustique du cristal ajustés. Même cadrage et tirage 3×3. Capture réelle : `docs/squiky-heure-bleue-mobile.png`. Charge réseau initiale mobile mesurée à 18,6 Mo. La préversion VPS taguée est inchangée et le pack CC0 reste compatible. Le rendu est encore stylisé, notamment la tête et les pattes de Squiky, les matériaux et la lumière de la cabane ; viser une prochaine passe plus détaillée.

**Itération architecture et ambiance post-release :** `src/renderer/CabinArtDetails.ts` produit les pierres et claveaux de la cheminée, leur grain et normal map, les poutres courbes, les flacons, les herbes et les franges. `RhosgobelCabin3D.ts` positionne l'arche et le foyer pour rendre visibles le feu et les bûches au-dessus de la table, sans modifier la caméra. Le matériau des bûches conserve des fissures incandescentes fines sur du charbon sombre ; le meuble d'herboriste présente de la profondeur et le lin est teinté olive après neutralisation du scan bleu. Aucun nouvel asset externe : même pack release, 150 fichiers vérifiés. Capture réelle : `docs/squiky-cabane-mobile.png`. Le rendu reste stylisé ; améliorer la richesse des matières, la qualité des éclairages et leur adaptation au matériel réel.

**Itération personnage post-release :** `SquikyMotion.ts` pilote une performance découplée du moteur de tirage et testable indépendamment. Squiky conserve ses deux pieds sur le perchoir, suit la trajectoire réelle des cartes, observe les cartes sélectionnées et le joueur, effectue des mouvements de tête, une respiration douce, des clignements complets et un petit lissage du plumage au repos. Une carte favorable déclenche une réponse asymétrique des ailes, même si une réaction ordinaire était déjà en cours. Les tirages rapides ne relancent plus un saut à chaque carte. La géométrie des yeux est enchâssée dans le crâne, les paupières épousent la cornée, les doigts et les griffes sont courbes, le plumage du crâne au poitrail forme une seule surface déformée par les mouvements du cou, avec des plumes progressivement plus fines vers la tête. Aucun nouveau téléchargement de ressources, pas de modification de la caméra ni du carré de neuf. **23/23 tests** (16 historiques + 6 tests de mouvement + 1 test de géométrie et appuis fixes), compilation et 150 ressources vérifiées. Un contrôle hors ligne de la vraie géométrie exportée vers Blender (matières et éclairages simplifiés, sans les textures du moteur) est disponible dans `docs/squiky-modele-geometrie.png`. La capture cabane ci-dessus reste celle de l'itération précédente : la validation du rendu interactif de cette nouvelle animation dans le navigateur, puis sur téléphone physique, reste à faire. Pour la valider : en paysage, choisir Belline puis Carré de 9, lancer la pioche automatique et confirmer que les pattes restent ancrées ; révéler individuellement puis tout révéler et recommencer. Comparer les yeux et la tête à `docs/references/`. La version VPS taguée reste inchangée.

**Itération lumière et contrôle navigateur :** `CabinLighting.ts` décrit exactement l'ouverture et les panneaux de la paroi arrière, ainsi que l'axe du projecteur froid qui traverse celle-ci. Les murs arrière, les montants et le vitrage à losanges participent à l'unique passe d'ombres. Le foyer combine une petite lumière locale et une lumière dirigée vers la table, liées par la même variation temporelle ; la densité de la flamme et son énergie HDR sont réduites pour préserver les oranges. Le remplissage global est adouci, les particules se limitent au faisceau. Aucun changement de caméra, de tirage ou de pack release. **27/27 tests**, compilation OK, 111 cartes validées, 150 ressources vérifiées. `GraphicsSupport.ts` distingue le contexte graphique indisponible des erreurs de scène ; le jeu affiche un diagnostic et un bouton de relance. Test navigateur réel : le serveur de QA répond, mais l'environnement distant renvoie un contexte WebGL2 nul et ne propose pas WebGPU ; le diagnostic a été vu dans le navigateur. Impossible de valider le nouveau rendu visuel ou les performances dans cet environnement. **Prochaine vérification :** lancer `tools/capture_game.mjs` via `npm run capture:game` (voir README) dans un Chrome/Edge avec GPU, ou pointer vers le déploiement VPS. Cette séquence automatique capture 3 formats, attend les cartes effectivement posées et révélées, et teste le redémarrage. N'annoncer aucune nouvelle capture de la scène tant que le backend graphique n'a pas rendu les images. La release `squiky-vps-v0.1.1` est toujours figée.

**Itération compatibilité, game design et paysage :** Le moteur WebGPU/WebGL2 demeure la version de référence; le navigateur de contrôle sans GPU échouait donc un véritable moteur HTML interactif de secours a été ajouté (`AccessibleTableEngine.ts`). Il n’est utilisé qu’en cas d’échec graphique ; son décor statique généré reprend la composition précédente et est clairement signalé, pas présenté comme du rendu 3D. Les deux moteurs partagent leur ledger sans remise, les données cartes, les événements narratifs, l’interprétation et le journal. Le mode 2D récupère les lames déjà posées/révélées si un contexte graphique est perdu et réutilise les albedos procéduraux ou disque, sans calculer inutilement leurs maps PBR. Le dos Belline prend la plume simplifiée commune. Les surfaces 2D projetées au sol sont découplées de leurs cibles tactiles de 44px. Le game designer recommande premier toucher = révélation, toucher suivant = inspection, bouton Agrandir et retour Reposer la lame ; le clic canvas ne ferme plus silencieusement le mode macro 3D. Le portrait sur petit écran ouvre un dialogue de rotation sans recharger le jeu. Contrôle navigateur effectué en cadres réels 844×390 et 667×375 : 9 cartes, révélation, zoom, retour et rotation conservant les 9 lames et la carte révélée, puis synthèse. Cela valide le comportement du mode 2D, **pas** le nouveau rendu WebGPU, ni les performances/touch sur un téléphone physique. La recette suivante est de tester la 3D sur appareils réels, puis établir les références historiques autorisées des 3 jeux et créer les textures fidèles à leur vraie iconographie, en prenant 3 cartes étalons avant de produire les 111 lames. Squiky réagit également par un regard latéral curieux lorsqu’une carte difficile est révélée ou lorsqu’une autre lame est consultée ; aucun mouvement des pieds sur le tirage. Voir README, Direction artistique des cartes. La release stable reste inchangée.

Les sections historiques ci-dessous donnent le contexte et les choix techniques initiaux ; en cas de divergence, appliquer l'état actuel ci-dessus.

---

## 1. Le projet en une phrase

Jeu de tirage de tarot/oracle **dans le navigateur**, en **3D photoréaliste** (Three.js 0.180 **WebGPU/TSL**). Un **pigeon blanc animé** guide le joueur étape par étape dans une **cabane forestière façon Radagast (Seigneur des Anneaux)**. Version **desktop ET téléphone**.

## 2. Ce que veut l'utilisateur (à respecter absolument)

L'utilisateur est francophone, exigeant sur le **rendu visuel**, et réagit mal aux raccourcis. Il a explicitement :

- ✅ **Veut** : rendu 3D spectaculaire et réaliste, vraie lumière, **feu qui bouge**, vrais objets 3D, cartes fidèles aux vrais jeux, symbolique et interprétations **conformes aux livres officiels**, aléatoire **mathématiquement honnête** (pas deux fois la même carte, tirage sans remise), plusieurs tirages au choix (pas seulement la croix), une **vraie expérience de jeu** guidée (pas un tableau de bord rempli de boutons), une version **mobile pensée pour le mobile**.
- ❌ **A rejeté** :
  - les **fonds `.jpg` plats et pixelisés** derrière la scène (« jpg en fond pixelisé, objets 3D dégueu ») ;
  - un **feu figé** (« le feu bouge même pas ») ;
  - le **cliché sorcière** (nez crochu, balai, néons violets) → direction **Radagast/Rhosgobel**, bois brut, mousse, pierre, sobre ;
  - une **voyante humaine** → remplacée par un **pigeon blanc** (photos de référence de SON pigeon dans `docs/references/`) ;
  - **Tripo 3D** (payant / rendu jugé moche) → on utilise des **assets CC0 Poly Haven** gratuits ;
  - les **cartes qui se traversent** quand on les survole ;
  - les **panneaux d'info qui prennent tout l'écran** (dernière demande, voir §5).
- Il veut **voir** le résultat : toujours vérifier dans le navigateur avec des captures, ne pas juste affirmer « c'est beau ».

## 3. Lancer le projet

```powershell
npm install
node tools/fetch_polyhaven_assets.mjs   # télécharge assets/rhosgobel/ (HDRI, textures 2K, 10 modèles glTF) — NON versionné
npm run dev                             # http://localhost:5173/
npm run build                           # tsc --noEmit && vite build
npm test                                # 16 tests node:test (données + aléatoire)
```

Navigateur requis : Chrome/Edge récent (WebGPU ; repli automatique WebGL2).

## 4. Architecture

| Fichier | Rôle |
|---|---|
| `index.html` | Interface minimale : pastille `✦ ARCANA` + points de progression, `🔊`, `⚙` (réglages), boîte de dialogue du pigeon, dialogs natifs (réglages, catalogue de tirages, journal, grimoire en popover) |
| `src/main.ts` | **Machine à états du jeu** : `welcome → choose_spread → ask_question → ritual_shuffle → draw_cards → reveal_guide → synthesis`. Branche l'UI au moteur 3D. ~1200 lignes |
| `src/engine/PigeonStoryGuide.ts` | Textes du pigeon pour chaque étape + synthèse vocale FR (Web Speech API) |
| `src/engine/divination/RitualEntropyEngine.ts` | Pool d'entropie SHA-256 (CSPRNG OS + gestes souris/clavier), `DeckDealLedger` (registre de tirage **sans remise**) |
| `src/engine/divination/CryptoShuffler.ts` | Battage Gilbert-Shannon-Reeds (Bayer-Diaconis, 7+ passes) + Fisher-Yates, coupe, renversements (jamais pour la Carte Bleue) |
| `src/engine/divination/SpreadDefinitions.ts` | 10 tirages (1 carte, 3 cartes, croix, 6, fer à cheval, carré 9, croix celtique, roue astro 13, Grand Tableau 36, table libre) |
| `src/engine/divination/EsotericAnalyzer.ts` | Analyse : dominante planétaire Belline, réduction théosophique Marseille, dignités élémentaires, maisons/miroirs Lenormand… |
| `src/engine/SeerNarratorLocal.ts` | Compose la lecture en 4 actes (climat, cartes, synergies, synthèse) — 100 % local, pas d'API |
| `src/data/schema.ts` + `src/data/decks/*.json` | Encyclopédie : **Belline 53**, **Marseille 22 majeurs**, **Lenormand 36**. Les `*_part*.json` et `marseille_majors.json` sont des sources de fusion, **non importées** |
| `src/renderer/MysticSceneEngine.ts` | **Moteur 3D principal** (~1700 lignes) : renderer WebGPU, post-process TSL (bloom ; SSR+GTAO en « Ultra »), cartes, éventail, vol, retournement, macro 360°, caméras, carrousel mobile, étiquette flottante |
| `src/renderer/RhosgobelCabin3D.ts` | Cabane 3D : murs pierre moussue, poutres, fenêtre ouverte sur forêt, cheminée, table en chêne, tapis, props Poly Haven |
| `src/renderer/RhosgobelShadersTSL.ts` | Feu volumétrique animé TSL, flammes de bougies, verre optique (boule de cristal) + caustiques, gobo de feuillage |
| `src/renderer/WhitePigeonOracle.ts` | Pigeon blanc procédural (sculpté en code) : regard qui suit le curseur, sautille, picore, bat des ailes |
| `src/renderer/ProceduralHDRI.ts` | Construit une sonde HDR intérieure métrique (fenêtre, cheminée, bougie) en demi-flottants → PMREM ; mêmes sources desktop et mobile |
| `src/renderer/CardTextureFactory.ts` | Génère les faces de cartes en canvas (albedo + normal + ORM) ou charge les PNG de `assets/pbr_pilots/` |
| `src/audio/MysticAudioEngine.ts` | Audio procédural WebAudio : feu qui crépite, battage, retournement, roucoulement du pigeon |
| `src/storage/ReadingJournal.ts` | Sauvegarde des tirages (IndexedDB) |
| `src/renderer/WitchCabinBuilder.ts`, `MysticRoomBuilder.ts` | ⚠️ **Code mort** (anciennes versions rejetées). Non importés. Peuvent être supprimés |
| `tools/` | Scripts : téléchargement Poly Haven, génération de gabarits/cartes PBR, validation des jeux |
| `assets/pbr_pilots/` | 4 cartes Belline illustrées (Nano Banana) + dos de carte, avec maps PBR. Anciens essais, remplacés par `assets/oracle-art/` (44 Belline + Marseille VIII) |
| `docs/` | Étude complète tarot + tech, prompt maître, plan de refonte, audit UX, captures, photos de référence (cabane + pigeon) |

## 5. État : ce qui marche / ce qui ne marche pas

### ✅ Vérifié et fonctionnel (captures dans `docs/screenshot_*.png`)
- Build TypeScript + Vite **OK**, **16/16 tests OK** (0 doublon sur 106 000 tirages, χ² uniforme, entropie 7,997 bits/octet).
- Cabane 3D complète, feu animé, bougies, lanterne, boule de cristal, pigeon blanc : **0 erreur console** desktop 1280×800 et mobile 390×844.
- Parcours guidé en 7 étapes complet de bout en bout (desktop + mobile).
- Éventail sans interpénétration (desktop) ; carrousel tactile 7 cartes (mobile).
- Caméra qui se recadre à l'étape de révélation pour que les 5 cartes restent visibles au-dessus de la boîte de dialogue.

### ⚠️ Codé mais PAS vérifié dans le navigateur (dernières modifications)
Demande utilisateur : *« trouver un meilleur moyen d'afficher les infos de la carte, ça prend tout l'écran »*. Implémenté :
- Clic sur une carte révélée = **sélection légère** (la carte se soulève + étiquette flottante 3D `#card-float-tag` au-dessus d'elle). **Double-clic** = macro 360°.
- La boîte du pigeon en révélation a des **mini-onglets** (Essentiel / Amour / Travail / Conseil / Symboles) au lieu d'un gros pavé de texte ; boutons `‹ ›` pour naviguer entre cartes révélées.
- Le Grimoire est devenu une **petite carte flottante** à 4 onglets (max ~335 px de haut) au lieu d'un panneau pleine hauteur.
- Le mode macro ne rouvre plus automatiquement le Grimoire.
→ **À tester en priorité** (desktop + mobile), surtout la position de l'étiquette flottante et la hauteur réelle de la boîte sur mobile.

### ❌ Bug connu, NON diagnostiqué
- **« L'animation des cartes est buguée »** (signalé par l'utilisateur juste avant la passation, sans détail). Pistes :
  - `MysticSceneEngine.tick()` §8 : les cartes `placed` utilisent un `lerp` simple, les cartes `fan` un ressort ; le passage `flying → placed` peut sauter.
  - `setCameraPreset()` repositionne les cartes depuis `slot.position3D` **sans** passer par `getSlotWorldTransform()` (ignore le recalage portrait) → saut de position au changement de caméra.
  - `revealNextPlacedCard()` appelle `whitePigeon.triggerCardPick(pos, pos)` puis `revealCard()` le même frame.
  - Le nouveau soulèvement de la carte sélectionnée (`selectedCard`, +4,5 mm) peut se combiner avec `flipping` et le survol.
  - `revealAllPlaced()` + `onCardRevealed` → `renderStoryStage()` est rappelé à chaque carte (re-render de l'UI pendant l'animation).
  - **Demander d'abord à l'utilisateur ce qu'il voit** (saut, traversée, retournement raté, cartes qui tremblent ?).

### 🟡 Limites / dette connue
- Cartes : 44 Belline (01 à 44) et La Justice du Marseille ont une vraie illustration (`docs/oracle-herbier-des-astres.md`). Les autres faces sont **générées en canvas** (sceau planétaire + titre) → lisibles mais pas « vraies cartes ». Marseille et Lenormand idem.
- Jeux prévus mais absents : **Rider-Waite-Smith 78, Thoth 78, Oracle Gé 61** (l'analyseur les gère déjà en partie, pas les JSON).
- Bundle JS de 3,4 Mo (pas de code-splitting).
- Le pigeon est sculpté en code (pas un modèle riggé) : correct mais pas photoréaliste.
- Sur la vue desktop de révélation, la fenêtre sur la forêt sort presque du cadre.

## 6. Pièges techniques (déjà rencontrés, ne pas refaire)

- **Three.js 0.180 WebGPU** : `PMREMGenerator` n'a pas `fromEquirectangular` → mapper le HDR sur une sphère inversée puis `fromSceneAsync`. `transmissionResolutionScale` absent des types → garde `'x' in renderer`.
- **Ombres** : `castShadow` uniquement sur le spot soleil principal. Jamais sur les `PointLight` (6 passes chacune → FPS effondrés).
- **Windows + Vite** : copier/télécharger de gros fichiers dans le projet pendant que Vite tourne fait planter le watcher (`EBUSY`). `docs/`, `assets/rhosgobel/` et `dist/` sont désormais ignorés par le watcher (`vite.config.ts`), mais arrêter Vite avant les gros téléchargements reste plus sûr.
- **Sandbox de l'agent (Antigravity)** : les commandes `npm`/`node`/`git` dans `e:\arcana-rtx` échouent en `EPERM`/« Accès refusé » dans le sandbox → les lancer hors sandbox.
- **Mobile** : ne jamais « reculer la caméra » pour faire tenir la table desktop dans 390 px. Caméras portrait dédiées dans `applyCameraPresetGeometry()`, coordonnées de slots recalculées dans `getSlotWorldTransform()`.
- **Géométrie du pigeon** : `Math.pow(négatif, 0.7)` → NaN dans le bounding sphere. Clamper `t` dans `[0,1]`.
- **Cartes renversées et ordre de pose** (demande de Nicolas) : une carte renversée est déjà posée à l'envers. Son dos, son geste et son sens de retournement sont ceux de toutes les autres ; seul le recto est tourné (`buildCardGeometry(m, true)`), jamais l'objet. La pose suit l'ordre 1 2 3 / 4 5 6 / 7 8 9 : Squiky marche sur la première rangée pour poser la dernière (`dealFootLift`).

## 7. Prochaines étapes suggérées (dans l'ordre)

1. Relancer `npm run dev`, **tester la nouvelle fiche carte compacte** (desktop + mobile), capturer.
2. **Diagnostiquer et corriger le bug d'animation des cartes** (après avoir demandé le symptôme exact).
3. Supprimer le code mort (`WitchCabinBuilder.ts`, `MysticRoomBuilder.ts`, JSON `_part`).
4. Générer de vraies illustrations pour les 53 Belline puis Marseille (prompts dans `docs/prompt_maitre_simulateur_tarot_3d.md`, manifest dans `assets/pbr_pilots/manifest_pbr.json`).
5. Ajouter RWS, Thoth, Oracle Gé (données + accueil du pigeon).
6. Polish visuel (fenêtre/forêt mieux cadrée, pigeon plus réaliste).

**Référence de composition fournie ensuite par Novelastre :** la disposition de l’ancienne scène (pigeon au-dessus du carré, paquet à gauche, neuf cartes qui suivent la perspective du tapis) est à préserver. Le mode de secours doit reproduire cette perspective : rang éloigné plus petit et comprimé, rang proche plus large, ombre de contact courte, zone tactile indépendante. Le paquet reste visible du côté gauche après le tirage. Ne pas déplacer la caméra principale pour lire les textes : l’agrandissement sert à cela.
