# Squiky Voyance sur Android

## Décision de production

La première alpha utilise Capacitor 8 et les mêmes règles et scènes que le web. Le paquet contient les ressources compactes, sans dépendance au site ChatGPT. Le rendu utilise le WebView de l’appareil. Vérifier WebGL2 et WebGPU à l’exécution. Aucune promesse de gain de FPS lié à l’emballage Android. Les données du navigateur, du VPS et de l’application sont séparées. Ne pas désinstaller une version contenant un journal à conserver sans sauvegarde.

Identifiant provisoire de test `fr.papierfroisse.squiky.alpha`. Choisir l’identifiant public définitif avant le premier envoi sur Play. La configuration générée cible API 36. Les icônes de développement, la signature debug et le numéro de version par défaut ne conviennent pas à la boutique.

## Générer l’alpha depuis la racine du dépôt

Node 24, JDK 21, Android Studio avec SDK 36. Utiliser un checkout propre. La génération laisse le projet Android local hors Git. Appliquer les changements natifs reproductibles dans `prepare.mjs` ou versionner le projet natif avant toute personnalisation manuelle durable.

```powershell
npm ci
npm run build:deploy
npm --prefix mobile ci
npm --prefix mobile run prepareAndroid
Set-Location mobile/android
.\gradlew.bat assembleDebug
```

Sous Linux, exécuter `sh gradlew assembleDebug` dans le même répertoire. Sortie attendue dans `mobile/android/app/build/outputs/apk/debug/app-debug.apk`. Le workflow GitHub Actions **Squiky Android alpha** produit un artefact debug par commit en cas de succès. Une clé de test temporaire peut changer entre deux compilations. Utiliser le canal interne Play pour les mises à jour stables.

## Critères de passage en bêta

- Sur deux téléphones physiques, tester hors connexion après arrêt complet, rotation, retour Android, son, reprise, stockage du journal et cadrage sous les barres système. Comparer les mêmes parcours dans Chrome et l’application.
- Exécuter le protocole de [recette mobile](../docs/UX_MOBILE.md). Si les objectifs échouent, profiler le coût du mélange, des appels de dessin et des textures avant d’envisager une migration de moteur. Si nécessaire comparer une scène équivalente native à qualité égale.
- Pour Play, valider l’identité visuelle, les droits des médias, le public, la fiche, la politique de confidentialité et la déclaration de sécurité des données, y compris les sauvegardes Android et la synthèse vocale. Ne jamais déposer une clé de signature dans Git. Générer un AAB signé, tester en interne, puis demander l’accès production après la phase de test applicable au compte.

Documentation officielle — [Capacitor](https://capacitorjs.com/docs/getting-started), [signature](https://developer.android.com/studio/publish/app-signing), [exigences de test](https://support.google.com/googleplay/android-developer/answer/14151465), [API cible](https://support.google.com/googleplay/android-developer/answer/11926878).
