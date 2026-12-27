# ARCANA RTX — La Colombe de Rhosgobel

> **État actuel et prochaines priorités → [ROADMAP.md](ROADMAP.md).**
> [Passation technique](HANDOFF.md) · [Journal des itérations](ALPHA.md) · [Déploiement VPS](DEPLOY.md).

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
Le jeu conserve la caméra en perspective du salon et le carré de neuf cartes. **Le paysage est le format du jeu sur téléphone** : en portrait (écrans jusqu’à 820 px de large), une invitation bloquante demande de tourner l’appareil ; sur retour en paysage la consultation en cours est préservée. La rotation physique ne peut pas être verrouillée de façon fiable dans tous les navigateurs mobiles. Sur les appareils tactiles, les textures compactes de la cabane sont sélectionnées automatiquement si leur manifeste existe ; sinon les textures d’origine sont utilisées. Le profil de rendu Performance est activé au démarrage sur mobile. Les illustrations PBR des cartes sont chargées à la demande lors de la pioche.

Sur téléphone, toucher une carte cachée la retourne ; toucher une carte révélée ouvre son agrandissement. Le bouton Agrandir reste disponible, et Reposer la lame revient au tirage. Les cibles tactiles du mode compatibilité sont distinctes des surfaces dessinées. WebGPU reste le moteur prioritaire ; WebGL2 sert de repli 3D. Si aucun contexte graphique utilisable n’existe, le mode **compatibilité 2D** utilise le même mélange, les mêmes données, illustrations disponibles, interprétations et journal ; son décor fixe est explicitement signalé. Il ne remplace jamais la scène 3D sur un appareil compatible.

Le moteur 3D est chargé séparément ; le code du parcours et les illustrations Canvas2D sont indépendants du GPU. Les faces pilotes et la forêt ont aussi un dérivé WebP mobile (les originaux sont préservés). Le script tools/build_mobile_art.mjs régénère ces dérivés avec ImageMagick 7 si nécessaire ; le build VPS ne nécessite pas ImageMagick. Les assets CC0 haute définition restent disponibles pour le mode ordinateur. Le pack de la release contient les deux profils complets. Le générateur `tools/build_mobile_assets.mjs` (ImageMagick 7) reste utile si l'équipe modifie les ressources à l'avenir. Le dossier `dist/` doit être servi en HTTPS pour WebGPU.

## Structure
- `src/main.ts` — parcours de jeu guidé par le pigeon (accueil → jeu → tirage → question → mélange → pioche → révélation → synthèse)
- `src/engine/PigeonStoryGuide.ts` — textes du pigeon + lecture vocale FR
- `src/engine/divination/` — CSPRNG + SHA-256 + GSR + Fisher-Yates, tirages, analyseur
- `src/renderer/MysticSceneEngine.ts` — moteur 3D, physique des cartes, caméras
- `src/renderer/AccessibleTableEngine.ts` — table interactive de secours sans GPU, mêmes cartes et moteur de consultation
- `src/renderer/RhosgobelCabin3D.ts`, `RhosgobelShadersTSL.ts`, `WhitePigeonOracle.ts` — décor, feu TSL, pigeon
- `src/data/decks/*.json` — Belline (53), Marseille (22), Lenormand (36)
- `assets/pbr_pilots/` — cartes générées (Nano Banana) + maps PBR

## Développement artistique en cours — historique des itérations

Les chiffres et captures ci-dessous datent des itérations décrites. Le bilan à jour des tests, ressources, illustrations et validations manquantes est dans [ROADMAP.md](ROADMAP.md).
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

Le script démarre un serveur **uniquement pour le contrôle local**, ouvre le navigateur installé avec son accélération graphique et capture l'accueil, le carré de 9, la première révélation, les 9 cartes révélées et la synthèse, en 1365×768, 844×390 et 667×375. Le rapport et les PNG se trouvent dans `screenshots/` (ignoré par Git). Le test utilise les compteurs d'animation réels ; si WebGPU/WebGL2 ne fonctionne pas, le mode compatibilité est distingué du rendu 3D. Pour permettre les captures 2D, ajouter `--allow-compatibility`. Le parcours inclut aussi l’agrandissement et la rotation en portrait sans perte de tirage. Les ressources et Playwright ne sont pas ajoutés à l'exécution du jeu.

Pour vérifier la version **déjà déployée sur le VPS**, utiliser son URL HTTPS réelle (branche de développement à jour) :

```powershell
npm run capture:game -- --url=https://adresse-de-ton-vps --keep-open
```

Le navigateur de contrôle distant de cette session n'a exposé aucun contexte WebGPU ni WebGL2 utilisable. Le nouveau mode compatibilité a été réellement joué jusqu’à la synthèse, dans les deux cadres paysage 844×390 et 667×375 : neuf lames posées, choix tactile simulé, agrandissement, retour, rotation portrait/paysage conservant l’état. Le fond WebP de secours (187 Kio environ) est illustré à partir du cadrage précédent ; il n’est pas une capture du rendu 3D. **La nouvelle lumière et les performances réelles 3D restent à vérifier sur un ordinateur et un téléphone physique.**

### Recette continue du navigateur

La branche de développement déclenche le workflow [Squiky — recette navigateur 3D](https://github.com/papierfroisse/arcana-rtx/actions/workflows/squiky-browser.yml) lors d'une modification du code ou des outils. Le job compile le projet, installe Chromium et exécute le parcours dans le **vrai moteur 3D** en rendu logiciel (SwANGLE/SwiftShader), sans accepter le secours DOM. Les captures et `report.json` sont téléchargeables dans ses artefacts pendant 14 jours, y compris si un scénario échoue après leur création. Il utilise la préférence mouvements réduits pour tester rapidement les trois formats ; il ne valide ni les performances GPU ni la distribution guidée complète.

Pour le reproduire sur une machine de recette sans GPU, uniquement avec le build local :

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
npm run build:deploy
npm run capture:game -- --channel=chromium --headless --software --reduced-motion --out=qa-browser
```

Sur un PC équipé d'un GPU, conserver la commande sans `--software` ni `--reduced-motion` pour la distribution animée. Aucun réglage du navigateur des joueurs ou du VPS n'est modifié par ce workflow.

## À reprendre après le déploiement de l’aperçu
- [ ] Affiner l’animation et le contact des cartes avec le tapis ; le parcours 9 cartes est passé jusqu’à la synthèse et au redémarrage en émulation mobile WebGL2.
- [ ] Tester sur téléphones physiques / WebGPU et affiner les onglets, les libellés tronqués sur petits écrans et le mode Macro 360°.
- [ ] Ajouter Rider-Waite, Thoth, Oracle Gé
- [ ] Générer plus d'illustrations de cartes

## Direction artistique des cartes

Le contraste entre la cabane et les cartes procédurales est actuellement le point faible : l’illustration doit devenir l’objet principal de la consultation, pas un pictogramme. À petite taille, une silhouette claire et un dos à plume bien identifié sont préférables à une accumulation d’ornements. En gros plan, chaque lame doit avoir une véritable illustration originale et cohérente avec sa symbolique ; les cartes provisoires générées par code ne constituent pas le rendu artistique final.

**L’Herbier des astres — Squiky : 44/53 lames de Belline illustrées (01–44).** Les trois hors-série numérotées, les familles Soleil, Lune, Mercure, Vénus et Mars, et six lames de Jupiter sont intégrées. Les faces originales, d'inspiration gravure ancienne et aquarelle, sont composées à 580 × 980 px : titres, nombres et glyphes planétaires sont ajoutés par le script, sans texte généré dans les illustrations. Le papier reste mat. Les WebP sont servis à la demande sur téléphone comme sur ordinateur ; les autres cartes conservent leurs ressources de secours. La disposition des neuf cartes, les règles de tirage et les animations ne changent pas.

- [Planche de la nouvelle collection](docs/oracle-herbier-des-astres.jpg)
- [Direction artistique, provenance et fabrication](docs/oracle-herbier-des-astres.md)

Priorité suivante : terminer Belline (29 lames restantes, Carte Bleue comprise), avant de décliner une direction spécifique pour chacun des autres jeux. Évaluer les illustrations sur le tapis et en macro sur un téléphone physique ; ne pas augmenter les effets de rendu avant cette validation.

### Fidélité des jeux et sources à vérifier

- Belline : les cartes historiques du mage Edmond (Billaudot), conservées au Mucem, sont le point de départ documentaire : https://mucem.org/notice/c/268488/ . Les éditions contemporaines ont leurs propres adaptations et la Carte Bleue doit être identifiée séparément ; aucune reproduction de planches modernes sans autorisation.
- Tarot de Marseille : jeu lyonnais de Jean Dodal (1701–1715), conservé à la Bibliothèque nationale de France : https://catalogue.bnf.fr/ark:/12148/cb40918567t . Contrôler les conditions de réutilisation des fichiers de numérisation et la correspondance avec les 22 arcanes du jeu.
- Petit Lenormand : jeu historique de 36 cartes ; vérifier une édition ancienne documentée, ses correspondances exactes (symboles, numéros, miniatures de cartes à jouer) et les droits des reproductions avant import.

Pour les trois decks, conserver les motifs et la symbolique documentés ; distinguer explicitement une interprétation illustrée originale d'une reproduction historique autorisée. Les illustrations de Squiky ne prétendent pas reproduire un fac-similé du jeu historique. Les sources et la provenance des planches sont documentées. Squiky suit désormais le vol, la révélation, les lames difficiles et la consultation d'une carte avec des gestuelles distinctes ; vérifier visuellement ces mouvements dans la scène 3D sur GPU.

Captures **réelles du mode compatibilité**, vues aux dimensions d'un téléphone (pas une preuve du rendu 3D) :
- [Tirage 9 cartes · 844×390](docs/squiky-compatibilite-tirage-844x390.jpg)
- [Carte agrandie · 667×375](docs/squiky-compatibilite-zoom-667x375.jpg)
