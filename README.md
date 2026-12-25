# ARCANA RTX — La Colombe de Rhosgobel

> **Reprise du projet → lire [HANDOFF.md](HANDOFF.md) en premier.**

Simulateur 3D de tarots & oracles dans le navigateur (Three.js 0.180 WebGPU/TSL).

![Desktop](docs/screenshot_desktop.png)

## Démarrer
```powershell
npm install
node tools/fetch_polyhaven_assets.mjs   # retélécharge les assets CC0 Poly Haven (non versionnés)
node tools/build_mobile_assets.mjs    # ImageMagick 7 requis (profil mobile optionnel)
npm run dev                             # http://localhost:5173/
npm run build ; npm test                # 16 tests (données, tirage sans remise, entropie)
```

## Profil mobile
Le jeu conserve la caméra en perspective du salon et le carré de neuf cartes en paysage. Sur les appareils tactiles, les textures compactes de la cabane sont sélectionnées automatiquement si leur manifeste existe ; sinon les textures d’origine sont utilisées. Le profil de rendu Performance est activé au démarrage sur mobile. Les illustrations PBR des cartes sont chargées à la demande lors de la pioche.

Les assets CC0 haute définition restent disponibles pour le mode ordinateur. Exécuter le générateur avant `npm run build` sur la machine de déploiement. Le dossier `dist/` peut ensuite être servi par Nginx en HTTPS (WebGPU nécessite un contexte sécurisé).

## Structure
- `src/main.ts` — parcours de jeu guidé par le pigeon (accueil → jeu → tirage → question → mélange → pioche → révélation → synthèse)
- `src/engine/PigeonStoryGuide.ts` — textes du pigeon + lecture vocale FR
- `src/engine/divination/` — CSPRNG + SHA-256 + GSR + Fisher-Yates, tirages, analyseur
- `src/renderer/MysticSceneEngine.ts` — moteur 3D, physique des cartes, caméras
- `src/renderer/RhosgobelCabin3D.ts`, `RhosgobelShadersTSL.ts`, `WhitePigeonOracle.ts` — décor, feu TSL, pigeon
- `src/data/decks/*.json` — Belline (53), Marseille (22), Lenormand (36)
- `assets/pbr_pilots/` — cartes générées (Nano Banana) + maps PBR

## À reprendre (état au 25/12/2026)
- [ ] **Animation des cartes buguée** (signalée, pas encore diagnostiquée) — vérifier pioche/vol/retournement dans `MysticSceneEngine.tick()`
- [ ] Vérifier en direct la nouvelle fiche carte compacte (onglets Essentiel/Amour/Travail/Conseil/Symboles, étiquette flottante, double-clic = Macro 360°)
- [ ] Ajouter Rider-Waite, Thoth, Oracle Gé
- [ ] Générer plus d'illustrations de cartes
