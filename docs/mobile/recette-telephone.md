# Vérifier Squiky sur téléphone

## Contrôle de chaque version

Dans GitHub Actions, consulter **Squiky mobile - simulation tactile**. Le workflow vise les changements du jeu sur main et les branches feat/squiky-*. Les quatre profils Playwright utilisent Chromium avec rendu logiciel, y compris les formats iPhone. Ils simulent le tactile, la densité et les dimensions. Ils ne mesurent ni Safari ni un processeur graphique de téléphone.

Pour reproduire une simulation, depuis la racine avec Node 24, après la construction du jeu, exécuter les commandes suivantes. Remplacer pixel par galaxy, se ou iphone pour changer de profil.

```sh
npm install --no-save --package-lock=false playwright@1.58.2
npx playwright install chromium --only-shell
node tools/phone-check.mjs pixel
```

Ouvrir les captures et report.json dans qa-mobile ou les artefacts GitHub. Examiner les cartes du fond, la lisibilité du panneau et les boutons. Le script contrôle le rendu WebGL2, les erreurs, une zone presque noire à l’accueil, le défilement horizontal de la page, les commandes météo et la conservation des neuf cartes dont une révélée après rotation. Un contrôle automatique réussi ne garantit pas la qualité visuelle.

## Mesure sur ton Android par USB, sans VPS

Sur Windows, installer Node 24 et [Android Platform Tools](https://developer.android.com/tools/releases/platform-tools). Ouvrir PowerShell à la racine de la branche. Activer temporairement le débogage USB du téléphone, le connecter au PC de confiance puis accepter sa clé. Avec un seul téléphone connecté, vérifier que la ligne indique device.

```powershell
adb devices
npm ci
npm run build:deploy
adb reverse tcp:4187 tcp:4187
node tools/serve-phone-bench.mjs
```

Ouvrir **http://127.0.0.1:4187/bench.html** dans Chrome sur le téléphone connecté. Le câble transfère le trafic vers le serveur du PC. Ce serveur écoute uniquement en local. Utiliser une session de test. Garder la même orientation, couper l’économiseur de batterie et fermer les autres applications lourdes. Lancer les six mesures et garder l’écran allumé environ quatre minutes. Enregistrer le JSON à la fin. Refaire le test en paysage après refroidissement.

Arrêter le serveur avec Ctrl+C puis enlever le transfert et désactiver le débogage USB.

```powershell
adb reverse --remove tcp:4187
```

## Décider si la pluie reste activée

Chaque série utilise le compteur interne des images rendues, en qualité Équilibrée, avec six mélanges espacés de cinq secondes. L’ordre sec, pluie, pluie, sec, sec, pluie répartit les passages. La pluie peut se figer automatiquement. On évalue donc le comportement livré, y compris son adaptation. Les cartes sont tirées au hasard. Le test ne mesure ni le démarrage ni la fluidité de la distribution. Vérifier ces deux points ensuite sur la page du jeu, ainsi que l’audio et la reprise après mise en veille.

Comparer les médianes de chaque trio sur le même appareil et le même build. Relever modèle, OS, navigateur, orientation, FPS, p95 en millisecondes et pauses de plus de 100 ms. Le p95 est le temps sous lequel se situent 95 % des images. Une valeur plus basse est préférable. Seuils de travail proposés pour l’alpha, à recalibrer après les premières mesures :

- Viser au moins 30 FPS, un p95 sous 50 ms et au plus une pause de plus de 100 ms par série.
- Revoir l’effet si la pluie dégrade le p95 médian de plus de 10 % ou ajoute des pauses répétées. Contrôler aussi le niveau de détail et la résolution indiqués dans le rapport.
- Invalider une série interrompue, en 2D ou avec un changement d’orientation. Comparer à réglage d’animations réduites identique.
- Avant publication, valider au minimum un Android modeste, un Android intermédiaire et Safari sur un iPhone réel. Un test de dix minutes permet de vérifier si la chauffe entraîne une baisse durable. Aucun modèle n’est certifié par la seule simulation.

Le banc de mesure ne fait pas partie du jeu distribué. Les résultats restent sur l’appareil.
