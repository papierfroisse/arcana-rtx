# Message pour l’opérateur du VPS Squiky

Prépare et publie le test mobile de Squiky sur https://squiky.chapeaugris.cloud/ avec l’hébergement existant. Ne souscris à aucun service et ne modifie ni les accès ni les autres sites.

La source du jeu est le dépôt papierfroisse/arcana-rtx, branche feat/squiky-mesures-telephone, commit 69cfe59864680e8a32ccf001d39e642e976610ef.

1. Identifie la version actuellement publiée et sa procédure de déploiement. Si elle contient des changements absents de la branche, conserve-les et signale la divergence avant tout remplacement. Préserve la version précédente pour un retour immédiat.
2. Dans un répertoire séparé, récupère le commit indiqué. Avec Node 24, exécute `npm ci`, `npm test` puis `npm run build:deploy`. Arrête en cas d’erreur. Relève le buildId de dist/build-info.json. Vérifie la présence de dist/assets/PhoneReport-*.js.
3. Publie uniquement les fichiers statiques de dist selon la procédure existante, avec bascule réversible. Garde HTTPS, les protections et les règles de cache existantes. Vérifie que le HTML et build-info.json sont actualisés. N’expose ni le dépôt ni un serveur de développement.
4. Depuis la racine du dépôt, exécute `node tools/check_deployment.mjs https://squiky.chapeaugris.cloud/ ID_DU_BUILD` en remplaçant le dernier argument. Vérifie également que le fichier PhoneReport est servi en JavaScript avec HTTP 200. Sur un navigateur 3D, vérifie que Réglages affiche « Fluidité du tirage » avec /?perf=1 et que ce bloc est absent sur /. Si aucun navigateur 3D n’est accessible, signale ce contrôle comme restant à faire.
5. Si le jeu régresse ou si les contrôles de publication échouent, rétablis la version précédente. Rends-moi le commit, le buildId servi, les résultats des contrôles et les deux liens. Aucun envoi automatique des mesures et aucune collecte de données supplémentaires.
