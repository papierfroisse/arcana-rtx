# ARCANA RTX — La Colombe de Rhosgobel

> **Reprise du projet → lire [HANDOFF.md](HANDOFF.md) en premier.**

Simulateur 3D de tarots & oracles dans le navigateur (Three.js 0.180 WebGPU/TSL).

![Squiky Voyance, capture réelle de l’itération cabane en paysage (844 × 390)](docs/squiky-cabane-mobile.png)

## Déploiement et développement

**Branche de travail :** `feat/squiky-heure-bleue`. L'ensemble du code est dans Git ; le pack des 150 ressources CC0 HD + mobile est conservé dans la [release GitHub de référence](https://github.com/papierfroisse/arcana-rtx/releases/tag/squiky-vps-v0.1.1), avec empreintes SHA-256 dans `tools/runtime-assets-v1.json`.

Pour construire et lancer le jeu (Node.js 22+, npm, tar) :

```bash
npm ci
npm run assets:restore   # récupère et vérifie le pack GitHub, sans ImageMagick
npm run dev              # http://localhost:5173/
npm run build:deploy     # compilation et contrôle des 150 ressources dans dist/
npm test
npm run validate:decks
```

Le VPS peut servir `dist/` comme site statique. **[Guide VPS complet et consignes pour l'autre agent](DEPLOY.md)**. Configuration Docker Compose fournie ; le serveur ne calcule pas la 3D, elle s'exécute sur l'appareil du joueur. Aucun abonnement IA ni clé d'API requis pour jouer.

## Profil mobile
Le jeu conserve la caméra en perspective du salon et le carré de neuf cartes en paysage. Sur les appareils tactiles, les textures compactes de la cabane sont sélectionnées automatiquement si leur manifeste existe ; sinon les textures d’origine sont utilisées. Le profil de rendu Performance est activé au démarrage sur mobile. Les illustrations PBR des cartes sont chargées à la demande lors de la pioche.

Les assets CC0 haute définition restent disponibles pour le mode ordinateur. Le pack de la release contient les deux profils complets. Le générateur `tools/build_mobile_assets.mjs` (ImageMagick 7) reste utile si l'équipe modifie les ressources à l'avenir. Le dossier `dist/` doit être servi en HTTPS pour WebGPU.

## Structure
- `src/main.ts` — parcours de jeu guidé par le pigeon (accueil → jeu → tirage → question → mélange → pioche → révélation → synthèse)
- `src/engine/PigeonStoryGuide.ts` — textes du pigeon + lecture vocale FR
- `src/engine/divination/` — CSPRNG + SHA-256 + GSR + Fisher-Yates, tirages, analyseur
- `src/renderer/MysticSceneEngine.ts` — moteur 3D, physique des cartes, caméras
- `src/renderer/RhosgobelCabin3D.ts`, `RhosgobelShadersTSL.ts`, `WhitePigeonOracle.ts` — décor, feu TSL, pigeon
- `src/data/decks/*.json` — Belline (53), Marseille (22), Lenormand (36)
- `assets/pbr_pilots/` — cartes générées (Nano Banana) + maps PBR

## Développement artistique en cours
La branche de développement est plus récente que la préversion VPS figée. Le modèle de Squiky utilise maintenant des ailes à plumes de couverture et rémiges sculptées, une queue effilée, un bec courbé et des matières spécifiques. Les cartes ont des ombres de contact instanciées, utilisables sans post-traitement sur mobile. La bougie a une géométrie de cire fondue et le verre du cristal a été recalibré. La cabane possède désormais une cheminée à claveaux sculptés et foyer maçonné, des bûches de charbon avec fissures incandescentes, des étagères en retrait bordées de bois courbe, des poteries et des bouquets d'herbes, ainsi qu'un tapis olive frangé. Les détails sont générés avec des géométries regroupées et de petites textures locales. La capture ci-dessus vient du jeu (WebGL2 simulé), pas d'une image de concept.

Squiky possède désormais un contrôleur de mouvement indépendant (`SquikyMotion.ts`) : appuis fixes, regard vers les cartes, respiration, clignements complets, lissage des plumes et réponse des ailes aux révélations. Yeux moins proéminents, paupières articulées, plumage continu du crâne au poitrail, déformation du cou et duvet plus fin vers la tête, doigts et griffes courbes. Les sept nouveaux tests couvrent les réactions rapides, le clignement, les changements de cible, la stabilité temporelle et la géométrie réelle du personnage. **23 tests passent.** [Contrôle de géométrie dans Blender](docs/squiky-modele-geometrie.png) (maillage réel exporté, éclairage et matières de diagnostic simplifiés, pas le rendu du navigateur). La capture ci-dessus date de la passe architecture précédente ; le nouveau rendu interactif devra être revalidé avant la prochaine préversion VPS.

### Lumière du refuge

La fenêtre et ses murs partagent une ouverture géométrique exacte ; le projecteur froid traverse désormais cette ouverture, les montants et les losanges peuvent projeter des ombres. Le feu possède un éclairage court dans le foyer et une lumière dirigée vers la table, synchronisés sans nouvelle passe d'ombres. Les flammes sont moins saturées en blanc, les particules sont confinées au rayon de la fenêtre. La caméra et le profil mobile restent les mêmes. Ces modifications sont compilées et testées structurellement ; leur aspect final nécessite encore un navigateur disposant d'un contexte GPU.

## Captures réelles et contrôle navigateur

Pour ouvrir Chrome sur un PC Windows et effectuer les captures du jeu (ou utiliser Edge avec `--channel=msedge`) :

```powershell
npm ci
npm run build:deploy
npm install --no-save --package-lock=false playwright
npm run capture:game -- --keep-open
```

Le script démarre un serveur **uniquement pour le contrôle local**, ouvre le navigateur installé avec son accélération graphique et capture l'accueil, le carré de 9, la première révélation, les 9 cartes révélées et la synthèse, en 1365×768, 844×390 et 667×375. Le rapport et les PNG se trouvent dans `screenshots/` (ignoré par Git). Le test utilise les compteurs d'animation réels ; si WebGPU/WebGL2 ne fonctionne pas, il produit un diagnostic plutôt qu'une fausse capture de la scène. Les ressources et Playwright ne sont pas ajoutés à l'exécution du jeu.

Pour vérifier la version **déjà déployée sur le VPS**, utiliser son URL HTTPS réelle (branche de développement à jour) :

```powershell
npm run capture:game -- --url=https://adresse-de-ton-vps --keep-open
```

Le navigateur de contrôle distant de cette session n'a exposé aucun contexte WebGPU ni WebGL2 utilisable. Le nouveau message explicite et le bouton Réessayer ont été vérifiés dans ce navigateur, mais aucune capture du nouveau rendu 3D n'a pu être faite. Les captures existantes restent celles des étapes précédentes.

## À reprendre après le déploiement de l’aperçu
- [ ] Affiner l’animation et le contact des cartes avec le tapis ; le parcours 9 cartes est passé jusqu’à la synthèse et au redémarrage en émulation mobile WebGL2.
- [ ] Tester sur téléphones physiques / WebGPU et affiner les onglets, les libellés tronqués sur petits écrans et le mode Macro 360°.
- [ ] Ajouter Rider-Waite, Thoth, Oracle Gé
- [ ] Générer plus d'illustrations de cartes
