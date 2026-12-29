# Mise en ligne

En place : tests et contrôle de poids → envoi sur GitHub → vérification du commit → image Docker nommée par commit → remplacement → contrôle de santé → comparaison de `build-info.json`.

Coupure : quelques secondes au remplacement du conteneur. Le nom des fichiers JS et CSS contient leur empreinte ; `build-info.json` et les catalogues d'images sont toujours revérifiés par le navigateur.

## Proposition pour la suite
1. GitHub Actions, à la main d'abord : tests, construction, image publiée avec son commit.
2. Préproduction protégée par mot de passe.
3. La même image passe en production après accord. Jamais une branche de travail automatiquement.
4. Compte de déploiement limité à une seule commande, secret dans un environnement GitHub protégé.
