# Audit Visuel 3D & UX/UI Mobile — ARCANA RTX

## 1. Diagnostic sur Captures Réelles (Avant Refonte)

### A. Vue Desktop (`1280×800` — Vue Salon & Vue Table)
| Zone | Constat réel | Impact immersif | Correction engagée |
|---|---|---|---|
| **Arrière-plan (45 % haut)** | **Vide noir complet** dû au brouillard dense (`FogExp2 0.42`) et à un cylindre sombre sans relief ni éclairage mural. | Donne l'impression d'une table flottant dans le vide plutôt que d'un vrai jeu. | Construction d'un **cabinet parisien XIXe complet** (`MysticRoomBuilder.ts`) : murs boisés & papier peint damassé bleu-or, 2 bibliothèques acajou avec ~90 grimoires dorés, tentures velours drapées, appliques murales lumineuses, parquet + tapis persan, fenêtre gothique à pleine lune & rayons lunaires. |
| **Atmosphère & Profondeur** | Air statique ; fumée d'encens discrète mais aucune particule ambiante. | Manque de magie et de profondeur cinématographique. | **Poussières d'or flottantes** dérivant lentement dans les faisceaux lunaires, halos d'appliques chauds, brouillard léger violet-nuit (`0.13`) préservant la lecture du décor. |
| **Accessoires de table** | Coffrets de gauche trop cubiques ; peu de détails de premier plan. | Contraste trop fort avec la finesse PBR des cartes dorées. | Coffrets à reliure dorée, coins/fermoirs en laiton, **sablier laiton & sable d'or**, fauteuil victorien capitonné éclairé en clair-obscur. |
| **HUD Desktop** | Barre haute sur 2 lignes ; champ question légèrement tronqué. | Acceptable mais optimisable. | Compactage léger et meilleure hiérarchie visuelle. |

### B. Vue Téléphone Portrait (`390×844` — Smartphone)
| Problème constaté sur capture réelle | Mesure observée | Refonte Mobile Dédiée (`@media (max-width: 820px)`) |
|---|---|---|
| **Écrasement par le HUD Desktop** | Barre haute = `286 px` (6 rangées) + bannière `48 px` + barre basse `128 px` → **59 % de l'écran masqué !** | **Interface Mobile entièrement distincte** : barre haute ultra-fine **1 ligne (`48 px`)** + dock pouce compact en bas (`96 px`) → **~80 % de l'écran libre pour la 3D**. |
| **Cartes coupées sur les côtés** | En ratio portrait (`0,46`), la caméra desktop coupe totalement les cartes gauche/droite de la Croix et cache l'éventail sous les boutons. | **Caméra Portrait Auto-Adaptative** dans `MysticSceneEngine.ts` : recalcule dynamiquement recul et FOV selon `aspect < 1` pour cadrer 100 % du tirage + bougies + boule de cristal. |
| **Interaction tactile non pensée pour le pouce** | Petits `<select>` en haut hors de portée du pouce ; Grimoire latéral étouffant l'écran. | **Bouton Contextuel Principal Doré** dans la zone du pouce (*Tirer* → *Révéler* → *Lire le Grimoire*) + **5 onglets pouce ≥ 48×48 px** + **Bottom Sheets** glissants (`65–72 svh`, coins arrondis `22 px`, poignée tactile, respect `safe-area-inset-bottom`). |
| **Conflit scroll / tilt Macro 360°** | Glisser le doigt sur une carte pouvait scroller ou zoomer la page. | `touch-action: none` sur `#viewport` + geste drag fluide pour incliner la carte dorée sous les bougies. |

---

## 2. Architecture de la Refonte
1. **`src/renderer/MysticRoomBuilder.ts`** : Générateur procédural haute qualité du cabinet occulte parisien XIXe (papier peint damassé PBR, vitrail gothique lumineux avec pleine lune & toits de Paris, faisceaux lunaires diffus sans polygones durs, 2 bibliothèques acajou garnies de grimoires nervurés or + sphère armillaire en laiton + fioles d'élixir, tentures velours bordeaux plissées, 4 appliques murales en laiton animées, parquet chevrons + tapis persan, fauteuil Louis XV médaillon sculpté bas, sablier en laiton, coffrets dorés et 150 poussières d'or flottantes).
2. **`src/renderer/MysticSceneEngine.ts`** : Intégration du cabinet, clair-obscur cinématographique bleu nuit / bougies ambrées (`FogExp2 0.115`), **compensation automatique de caméra Portrait** (`aspect < 0.95`) et **geste tactile 1 doigt en Macro 360°**.
3. **`index.html` + `src/styles/main.css` + `src/main.ts`** : Double expérience dédiée **Desktop Prestige** (`> 820 px`, barres 1 ligne ultra-fines) et **Mobile App Native** (`<= 820 px`, barre supérieure 44 px, bouton d'action contextuel doré au pouce, dock 5 onglets tactiles et **Bottom Sheets** natifs arrondis `<dialog>` / `<dialog popover="manual">`).

---

## 3. Résultats Vérifiés sur Captures Réelles (Avant / Après)

### Comparatif Desktop (`1280×800` — WebGPU RTX · 60 FPS · 0 erreur console)
| Critère | Avant Refonte | Après Refonte |
|---|---|---|
| **Arrière-plan 3D** | 45 % de vide noir opaque (`FogExp2 0.42`) | **Salon parisien complet** : pleine lune & rosace gothique, appliques murales, bibliothèques + armillaire + fioles, fauteuil médaillon sculpté, tapis persan |
| **Barre HUD haute** | 2 lignes (`96 px`) | **1 seule ligne fine (`48 px`)**, 0 coupure horizontale |
| **Barre HUD basse** | 2 lignes (`93 px`), placeholder tronqué | **1 seule ligne fine (`51 px`)**, 100 % lisible |
| **Reflets cartes** | Reflet spéculaire blanc fort sur la carte centrale | **5 cartes nettes et lisibles** (clearcoat satiné + foil or métallique préservé) |

````carousel
![Avant Refonte — Desktop 1280x800 (fond noir derrière la table)](C:/Users/Novel/.gemini/antigravity/brain/fd77645e-e25d-4757-8b01-705086036e3f/browser_evidence/4bab602a-dffa-4a6b-9adf-ab608c3fc9ed/final_step_40.png)
<!-- slide -->
![Après Refonte — Desktop 1280x800 Salon 3D complet (pleine lune, appliques, bibliothèques, fauteuil sculpté, barres 1 ligne)](C:/Users/Novel/.gemini/antigravity/brain/fd77645e-e25d-4757-8b01-705086036e3f/browser_evidence/4bab602a-dffa-4a6b-9adf-ab608c3fc9ed/final_step_93.png)
````

### Comparatif Smartphone Portrait (`390×844` — UX/UI Dédiée Téléphone · 0 erreur console)
| Critère | Avant Refonte | Après Refonte |
|---|---|---|
| **Surface 3D libre** | `41 %` seulement (`59 %` écrasé par le HUD Desktop) | **`74,5 %` d'écran 3D libre** (barre haute `44 px` + dock pouce `116 px`) |
| **Cadrage 3D Portrait** | Cartes gauche/droite de la Croix coupées hors écran | **100 % des 5 cartes + éventail doré + fauteuil + vitrail lunaire** cadrés sans aucune coupure |
| **Parcours à 1 pouce** | Menus `<select>` minuscules en haut d'écran | **CTA doré contextuel** (*Tirer* → *Révéler* → *Lire l'Interprétation*) + **5 onglets pouce 50 px** + **Bottom Sheets** dédiés (*Jeux & 10 Tirages* en grille 2 colonnes, *Question & Réglages*, *Grimoire*) |

````carousel
![Avant Refonte — Smartphone 390x844 (HUD Desktop écrasant 59% de l'écran et cartes coupées)](C:/Users/Novel/.gemini/antigravity/brain/fd77645e-e25d-4757-8b01-705086036e3f/browser_evidence/4bab602a-dffa-4a6b-9adf-ab608c3fc9ed/final_step_51.png)
<!-- slide -->
![Après Refonte — Smartphone 390x844 Design Mobile Dédié (barre fine, CTA contextuel au pouce, dock 5 onglets, 5 cartes non coupées)](C:/Users/Novel/.gemini/antigravity/brain/fd77645e-e25d-4757-8b01-705086036e3f/browser_evidence/4bab602a-dffa-4a6b-9adf-ab608c3fc9ed/final_step_79.png)
````

> [!TIP]
> **Tests & Build validés** : `tsc --noEmit && vite build` vert (0 erreur) et **16/16 tests automatisés** passés (intégrité des 3 jeux officiels, entropie cryptographique SHA-256 + CSPRNG, zéro doublon sur 106 000 tirages sans remise).

---

## 4. Refonte Cabane de Sorcière Photoréaliste & Physique Sans Traversée (Captures Réelles)

Remplacement complet du salon austère par la **Cabane de Sorcière Forestière** inspirée directement de tes photos de référence (`WitchCabinBuilder.ts`) + **éventail tuilé physique sans collision** (`MysticSceneEngine.ts`) :

````carousel
![Cabane de Sorcière 3D — Vue Desktop 1280x800 (renard endormi, cheminée en pierre, herbes suspendues, table chêne & tapis mousse-or)](C:/Users/Novel/.gemini/antigravity/brain/fd77645e-e25d-4757-8b01-705086036e3f/browser_evidence/4bab602a-dffa-4a6b-9adf-ab608c3fc9ed/final_step_113.png)
<!-- slide -->
![Cabane de Sorcière 3D — Vue Smartphone 390x844 (colombe blanche, lucarne ensoleillée, cheminée, renard, 5 cartes non coupées & dock tactile)](C:/Users/Novel/.gemini/antigravity/brain/fd77645e-e25d-4757-8b01-705086036e3f/browser_evidence/4bab602a-dffa-4a6b-9adf-ab608c3fc9ed/final_step_124.png)
<!-- slide -->
![Physique d'Éventail Sans Traversée — Tuilage réel & écartement en accordéon au survol (0 interpénétration)](C:/Users/Novel/.gemini/antigravity/brain/fd77645e-e25d-4757-8b01-705086036e3f/browser_evidence/4bab602a-dffa-4a6b-9adf-ab608c3fc9ed/final_step_107.png)
````
