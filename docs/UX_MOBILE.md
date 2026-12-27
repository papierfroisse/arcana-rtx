# Squiky Voyance — expérience mobile

## Jalon M1 · Une consultation complète au pouce

**Objectif de conception** — Depuis la cabane, lancer le carré de neuf Belline en deux gestes au plus, observer Squiky, lire une carte et retrouver sa place sans perdre son tirage. Portrait et paysage partagent la même partie. Le plein écran reste facultatif.

Cette fiche fixe des objectifs de recette. Les captures historiques du téléphone montrent une synthèse doublée par le grimoire et une illustration de La Justice sans rapport avec le texte. Les styles actuels masquent déjà le panneau de synthèse lorsque le grimoire est ouvert. Vérifier ce correctif sur appareil avant de rouvrir le ticket. Aucun chiffre de performance sur téléphone n’a été mesuré ici.

## Parcours cible

| État | Action du joueur | Comportement attendu |
| --- | --- | --- |
| Cabane | **Tirage de 9 cartes** | Belline présélectionné. **Changer de jeu** donne accès aux autres oracles et dispositions. **Carte du jour** ouvre le rituel daté. |
| Intention | **Laisser Squiky tirer** | Question facultative dans un champ repliable. Le mélange commence une fois. Le choix manuel et la coupe restent disponibles en option. |
| Distribution | **Passer l’animation** | La même série de neuf cartes occupe les mêmes cases. L’animation cède la main immédiatement. Aucune carte supplémentaire sur double toucher. |
| Table | Toucher un dos, puis la face | Premier toucher pour retourner, deuxième pour agrandir. Afficher « 3 sur 9 » et **Tout révéler**. Conserver l’angle de la table, la tête de Squiky et les neuf zones tactiles dégagées. |
| Lecture | **Retour à la table** | Une illustration, un titre et une interprétation courte. Déplier les symboles à la demande. Retrouver la même case et le même nombre de cartes retournées. |
| Synthèse | **Voir mon tirage** | Un seul espace de lecture. Climat, deux liens significatifs au maximum et une piste concrète. Les détails du grimoire remplacent ce contenu. Un nouveau tirage exige une action distincte. |

La carte datée de l’accueil utilise les 24 Belline illustrées. L’entrée libre `daily_single` doit s’appeler **Tirage à une carte** dans le choix rapide, le catalogue et le journal. Rejouer le rituel daté conserve la même carte pendant la journée locale.

## Ordre de réalisation

- **P0 · Interface et état** — Équipe UX et développement. Dans `src/main.ts`, séparer les transitions de consultation des commandes de caméra. Préserver la sélection, la question et l’ordre des cartes en rotation, au retour d’arrière-plan et en changement de qualité. Retour Android ferme d’abord le clavier ou la fiche active. Restaurer le focus sur la commande d’origine. Un seul dialogue actif, sans commande cliquable derrière.
- **P0 · Lisibilité** — Équipe UI. Dans `src/styles/main.css`, réserver les bords aux encoches et aux barres système. En portrait, illustration en haut et texte dessous. En paysage, illustration à gauche et texte à droite. Une seule zone de texte défilante avec retour toujours visible. Corps de lecture de 16 px CSS minimum, interligne de 1,5, contraste texte de 4,5 pour 1 et cibles de 48 × 48 px CSS. Les cases tactiles restent distinctes même en perspective.
- **P0 · Qualité réelle** — Équipe rendu. Dans les réglages, afficher le profil effectivement appliqué, le moteur actif et une explication si une option est indisponible. Garder ces détails hors de la table. Tester le jeu principal et la scène datée séparément, car cette dernière masque la barre de réglages. Une option doit agir ou expliquer sa limite.
- **P1 · Présence de Squiky** — Équipe animation et son. Synchroniser le geste, le papier et la réaction. Squiky communique sans paroles. La lecture audio facultative est une aide d’accessibilité indépendante. En mouvements réduits, conserver les cartes, leurs sens et la progression.

## Recette bloquante avant diffusion externe

1. Vérifier les formats 360 × 640, 390 × 844, 667 × 375 et 844 × 390, barres visibles puis masquées. À 125 % de texte, valider la dernière ligne et le retour, sans défilement horizontal. Refaire avec le clavier ouvert sur une question longue.
2. Sur un Android modeste et un Android intermédiaire, exécuter trois consultations de neuf cartes, dont une manuelle. Tourner l’appareil au quatrième emplacement, ouvrir puis fermer la lecture et suspendre le jeu avant la synthèse. Comparer les neuf identifiants, leurs orientations et les cases révélées avant et après. Vérifier une seule entrée dans le journal.
3. Enregistrer 30 secondes comprenant mélange et distribution, à froid puis après dix minutes. Cible proposée sur appareil intermédiaire en profil par défaut, au moins 30 images/s en moyenne et 95 % des intervalles entre images sous 50 ms. Isoler les pauses de plus de 100 ms. Reporter modèle, OS, moteur actif, profil, résolution interne et version testée. Mesurer séparément le chargement réseau.
4. Capturer l’accueil, le carré, la fiche et la synthèse dans les deux orientations. Rejouer sans GPU pour la voie de secours. Vérifier le retour depuis le rituel daté et l’absence de double panneau. Pour chaque anomalie, joindre étapes, résultat attendu, résultat vu et capture expurgée des questions personnelles.
