# Déployer Squiky Voyance sur le VPS

**Alpha de développement optimisée** — 27 décembre 2026
Dépôt public : https://github.com/papierfroisse/arcana-rtx  
Branche : `feat/squiky-heure-bleue`  
Release immuable de référence : `squiky-vps-v0.1.1`

Ce jeu de tarot/oracle est une application statique Three.js. Le GPU du téléphone/PC du joueur réalise le rendu (WebGPU, repli WebGL2) ; le VPS héberge uniquement HTML, CSS, JS, textures et modèles. Les lectures, le journal et l'aléatoire fonctionnent dans le navigateur, sans clé API, base de données ni abonnement ChatGPT pour les joueurs.

## Livraison actuelle

Utiliser le build complet `npm run build:deploy` ou le Dockerfile, jamais `mobile/www`. Le PC peut charger les textures originales et le téléphone conserve les variantes compactes. Le site ChatGPT reste un aperçu. Une archive statique est aussi prévue dans le job GitHub Actions Squiky Android alpha. Vérifier son empreinte avec `sha256sum -c squiky-web.tar.gz.sha256`, extraire dans un nouveau dossier et ne publier que le contenu décompressé. Exclure les fichiers .map. Le changement de domaine ne transfère pas les journaux locaux.

Après installation, contrôler le déploiement depuis le dépôt avec `node tools/check_deployment.mjs https://votre-sous-domaine` suivi, si disponible, de l’identifiant du build attendu. Vérifier ensuite le réglage Haute et revenir à Équilibré sans perdre une carte. Aucune clé de serveur n’est requise par le jeu.

## 1. Avant de modifier le serveur

- Confirmer le domaine/sous-domaine avec Nicolas et vérifier DNS, ports, services actifs et reverse proxy existant.
- Installer dans un nouveau répertoire dédié ; ne pas écraser le site web ou les services déjà présents.
- Ne pas publier de secrets SSH, de fichier `.env` ou de certificat dans Git.
- Prévoir environ 1 Go de disque libre pour le build natif (plus pour Docker). Node.js 22+ et npm + tar pour un build natif ; Docker Engine et plugin Compose pour le déploiement conteneurisé.
- Servir le jeu à la **racine d'un sous-domaine** (ex. `squiky.example.fr` à remplacer). Les URL d'assets sont absolues et un sous-chemin n'est pas supporté.

## 2. Récupérer le projet

Pour installer l’alpha de développement actuelle (recommandé pour la prochaine recette utilisateur) :

```bash
git clone --branch feat/squiky-heure-bleue --depth 1 https://github.com/papierfroisse/arcana-rtx.git squiky-voyance
cd squiky-voyance
```

Relever le SHA exact déployé. Le tag `squiky-vps-v0.1.1` est une ancienne version immuable de secours, pas la version de recette actuelle. Ne pas utiliser `main` tant que la branche n'a pas été fusionnée.

### Ressources intégrées au déploiement

La release GitHub contient `squiky-rhosgobel-runtime-v1.tar.gz` (environ 107 Mo), pack des **150 fichiers CC0** Poly Haven : modèles glTF, textures 2K, HDRI et profil tactile compact. Les autres illustrations et données sont déjà dans Git. Le script `tools/restore_runtime_assets.mjs` télécharge le pack depuis la release, vérifie sa taille et son SHA-256 avant extraction, puis vérifie chaque fichier par empreinte. Il n'exécute aucun fichier téléchargé et conserve une sauvegarde si un ancien dossier d'assets doit être remplacé. ImageMagick et l'API Poly Haven ne sont pas requis en production.

Si le VPS ne peut pas télécharger la release, télécharger le pack sur une machine autorisée, le transférer par SCP/SFTP, puis lancer :

```bash
npm run assets:restore -- --archive /chemin/vers/squiky-rhosgobel-runtime-v1.tar.gz
```

## 3. Option recommandée : Docker Compose

Depuis le dépôt, sur le VPS :

```bash
docker compose config
docker compose build
docker compose up -d
docker compose ps
curl -fI http://127.0.0.1:8088/
```

Le conteneur Nginx sert le build en boucle locale (port 8088). Si ce port est occupé, choisir un port libre via `SQUIKY_BIND_PORT` à chaque commande Compose, et ajuster le proxy. Le port du conteneur ne doit pas être ouvert au public. Le Dockerfile compile et vérifie les assets avant de les copier dans l'image Nginx finale.

## 4. Alternative sans Docker

```bash
npm ci
npm test
npm run validate:decks
npm run build:deploy
```

Le dossier `dist/` est autonome. Vérifier `dist/index.html`, `dist/rhosgobel/compact/manifest.json`, `dist/pbr_pilots/manifest_pbr.json`, `dist/mobile-art/manifest.json`. Le servir en lecture seule avec Nginx (adapter le chemin `root` dans `nginx.squiky.conf` et le virtual host au serveur existant) ; ne pas exposer le serveur de développement Vite.

## 5. Reverse proxy et HTTPS

Exemple de virtual host Nginx **pour le conteneur**, à intégrer au serveur existant sans remplacer les autres configurations. Remplacer le domaine fictif :

```nginx
server {
    listen 80;
    server_name squiky.example.fr;
    location / {
        proxy_pass http://127.0.0.1:8088;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

Tester la configuration (`nginx -t`) et la recharger par le mécanisme habituel du VPS ; activer ensuite HTTPS et la redirection HTTP avec le gestionnaire de certificats déjà en place (p. ex. Certbot si Nginx natif). WebGPU et les API cryptographiques du navigateur ont besoin d'un contexte sécurisé. Ne pas retirer les en-têtes COOP/COEP renvoyés par le conteneur. Si le serveur utilise Caddy, Traefik ou un proxy conteneurisé, adapter la configuration à son réseau et à ses règles TLS plutôt que d'installer un second serveur web.

## 6. Vérification avant partage

- `curl -fsSI https://<domaine>/` → 200, certificat valide, en-têtes de sécurité présents.
- Récupérer les URLs `/rhosgobel/compact/manifest.json`, `/rhosgobel/hdri/autumn_forest_02.hdr`, `/env/enchanted_forest_vista.jpg`, `/pbr_pilots/manifest_pbr.json`, `/mobile-art/manifest.json`, `/mobile-art/forest.webp` : 200 et contenu attendu. Une ressource inexistante doit produire 404.
- Ouvrir `https://<domaine>/build-info.json` : le champ `buildId` doit correspondre au nouveau build et `oracleIllustratedCards` doit valoir 25 pour la version Herbier des astres. Un 404 indique une version antérieure ou un mauvais dossier statique. Vérifier également `/oracle-art/manifest.json`.
- Ouvrir le lien en navigation privée sur ordinateur, puis sur un vrai téléphone en portrait et paysage. Faire Belline → carré de 9 → pioche → révélation → synthèse → nouveau tirage. Tester le toucher et vérifier les neuf cartes, la cabane, Squiky, le feu ; vérifier l'absence d'erreurs bloquantes dans la console navigateur.
- Mesurer si possible le temps de démarrage et le framerate sur le téléphone. Consigner le domaine de test, le SHA déployé, les résultats et les éventuelles erreurs ; communiquer l'URL publique au propriétaire.

**Limites connues de l'aperçu :** le modèle procédural de Squiky et les matériaux ne sont pas encore au niveau artistique final ; les illustrations PBR ne couvrent que certaines cartes. Les tests précédents étaient en émulation mobile WebGL2, pas sur un appareil physique. Le déploiement réel, le DNS, le TLS et les performances réelles restent à vérifier par l'agent ayant accès au serveur.

## 7. Mise à jour / retour arrière

Conserver le SHA du tag/commit et l'image ou le dossier statique précédent avant la mise à jour. Construire et vérifier la nouvelle version, puis basculer le déploiement. En cas d'échec, réutiliser l'image ou les fichiers précédemment validés ; ne pas modifier ou supprimer les autres applications du VPS.

## Message à transmettre à l'agent qui gère le VPS

> Déploie Squiky Voyance, dépôt github.com/papierfroisse/arcana-rtx, branche `feat/squiky-heure-bleue` (dernier commit vérifié, pas le tag ancien). Lis `DEPLOY.md` et le début de `HANDOFF.md`. Tous les assets de la version sont restaurables depuis la release GitHub. Vérifie le domaine, privilégie un déploiement isolé et HTTPS derrière le reverse proxy existant. Ne touche pas aux autres services, ne divulgue pas de clés, ne change pas la direction artistique. Donne-moi l'URL publique et le résultat des vérifications. Le projet continue ensuite sur `feat/squiky-heure-bleue`.
