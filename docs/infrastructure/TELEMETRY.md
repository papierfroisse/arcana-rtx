# Diagnostic volontaire : proposition (rien n'est actif)

Contrat pour l'équipe du jeu. À n'activer qu'après validation fonctionnelle et juridique.

## Principe
- Désactivé par défaut. Le joueur accepte dans les réglages, voit le rapport et peut arrêter à tout moment.
- Un seul envoi, en fin de mesure, avec `fetch(..., { keepalive: true })`. Jamais pendant une animation, jamais de nouvel essai. Un échec reste silencieux.
- Jamais : question, tirage, cartes, lecture, journal, texte libre, identifiant de joueur.

## `POST /api/telemetry/performance`
`Content-Type: application/json`, même domaine, 4 Ko au plus, 6 rapports par heure et par adresse. L'adresse sert seulement à cette limite, en mémoire.

```json
{
  "schema": 1,
  "consent": true,
  "build": "7b970a1",
  "device": { "kind": "phone", "os": "android", "browser": "firefox", "browserMajor": 162, "width": 390, "height": 840, "dpr": 3, "orientation": "portrait" },
  "engine": { "backend": "webgpu", "quality": "balanced", "renderScale": 0.8, "rain": true },
  "load": { "initialMs": 4200, "interactiveMs": 5100 },
  "errors": { "contextLost": 0, "initFailed": 0, "textureFailed": 0 },
  "scenes": [{ "id": "deal", "durationMs": 9000, "frames": 430, "fpsAvg": 47.8, "fpsMin1s": 31, "frameMs": { "avg": 20.9, "p50": 18, "p95": 34, "p99": 58 }, "over50": 6, "over100": 1 }]
}
```

Les valeurs ci-dessus sont un exemple, pas une mesure.

| Champ | Valeurs acceptées |
|---|---|
| `build` | `^[0-9a-f]{7,40}$` |
| `device.kind` | `phone`, `tablet`, `desktop` |
| `device.os` | `android`, `ios`, `windows`, `macos`, `linux`, `other` |
| `device.browser` | `chrome`, `firefox`, `safari`, `edge`, `samsung`, `other` |
| `width`, `height` | entiers de 200 à 8000, arrondis à la dizaine |
| `dpr` / `renderScale` | 0,5 à 5 / 0,1 à 2 |
| `engine.backend` | `webgpu`, `webgl2`, `compat` |
| `engine.quality` | noms des profils du jeu, liste fermée |
| `scenes[].id` | `load`, `home`, `squiky`, `shuffle`, `deal`, `flip`, `nine`, `grand_tableau`, `zoom`, `reading`, `rotate` ; 12 scènes au plus |
| durées en ms | 0 à 600000 ; `p50 ≤ p95 ≤ p99` |

Tout champ inconnu fait refuser le rapport. Le modèle du téléphone n'est pas demandé dans la version 1.

Réponses, toujours sans contenu : `204` reçu, `400` refusé, `413` trop gros, `429` trop d'envois, `503` coupé côté serveur.

## Côté serveur
Petit service séparé du jeu, sans accès à internet. Rapports bruts effacés après 30 jours. Moyennes par type d'appareil et par version gardées 13 mois, seulement à partir de 5 rapports. Interrupteur général.

Les FPS se mesurent chez le joueur : les temps de réponse du serveur ne disent rien de la fluidité.
