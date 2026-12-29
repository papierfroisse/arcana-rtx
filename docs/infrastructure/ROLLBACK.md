# Retour arrière

Chaque version garde son image Docker et le réglage d'avant sa mise en ligne. Sur le serveur, dans le dossier du jeu :

```bash
cp .env.avant-<commit> .env   # réglage d'avant la mise en ligne de <commit>
docker compose up -d
docker compose ps             # attendre « healthy »
```

Puis, depuis le dépôt : `node tools/check_deployment.mjs https://squiky.chapeaugris.cloud`.

Le jeu n'a pas de base de données : revenir en arrière ne perd rien, et le journal des joueurs reste dans leur navigateur.
