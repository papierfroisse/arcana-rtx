# Squiky Voyance — audit UX/UI et direction artistique

> **Point de production du 26 décembre 2026 :** voir [la roadmap actuelle](../ROADMAP.md) pour les priorités, les quantités et les validations restantes. Ce document conserve le contexte et les décisions des itérations précédentes.

25 décembre 2026 — audit de référence avant recette sur téléphone physique.

## Sources et limites

Agent UX/UI et game design mandaté par Novelastre : examen des quatre captures réelles
`squiky-compatibilite-tirage-844x390.jpg`, `squiky-compatibilite-zoom-667x375.jpg`,
`squiky-cabane-mobile.png`, `screenshot_desktop.png`, du HTML, CSS et de
`src/main.ts`. Les deux premières captures sont en mode compatibilité 2D et
les autres correspondent à des itérations antérieures du rendu 3D ; aucune
ne mesure les FPS d'un téléphone physique. Dimensions mesurées à l'œil sur les
captures, sauf valeurs explicites du CSS.

## Diagnostic

- Le concept est bon : conserver l'angle en perspective, Squiky, la fenêtre, le foyer, la table et le carré de neuf. Le problème est la concurrence entre le jeu et la lecture, pas la caméra.
- À 844×390, le panneau bas-droit mesure environ 270×132 px, avec un texte de 13 px. Les trois outils circulaires en en-tête occupent de la place et leurs zones tactiles sont trop petites (~28–30 px).
- À 667×375, la macro isole la lame mais masque toute interprétation ; la barre centrale recouvre le dernier rang de cartes. La hiérarchie titre, texte, paramètres et actions est trop dense.
- CSS : règles de paysage contradictoires (notamment autour des lignes 1161–1554), largeur clamp(210px,30vw,310px), variantes à 0,77rem, hauteur de lecture parfois limitée à 58 px. Les cinq micro-onglets et les actions partagent une hauteur déjà faible.
- Dans main.ts, renderStoryStage recrée la rangée de domaines et de boutons après chaque révélation. onCardInspected masque le dialogue : le zoom ne permet pas de lire simultanément la carte et son sens.
- La 3D manque encore de naturel : paquet trop épais, feu trop blanc, plumage et visage mécaniques, alignement rigide, cartes provisoires géométriques. La 2D de secours est un visuel fixe, pas un niveau de photoréalisme acquis dans le moteur.

## P0 — ergonomie, avant refonte artistique

Séparer trois états de jeu (pas simplement réduire la police du même panneau).

| Moment | Interface cible |
| --- | --- |
| Tirer / révéler | Dock bref, une instruction et un CTA tactile ; en 667×375 environ 220–240×100 px maximum. Les neuf cartes et Squiky restent visibles. |
| Lire une carte | Mode temporaire : carte agrandie, interprétation à côté, idéalement largeur utile 280–330 px en 667×375. Police 16 px minimum, interligne 1,5, titre 20 px. Une seule zone défilante, pas de troncature. Retour à la table 44 px. |
| Synthèse | Véritable espace de lecture intégrale, arrière-plan de la cabane toujours présent, 16–18 px, une action retour. Climat, relations et conseils hiérarchisés en sections. |

Réunir son, qualité, caméra, historique et nouveau tirage dans le menu unique
de réglages. Retirer avatar, kicker, outils redondants et cinq onglets de
domaines du panneau de jeu ; garder les domaines dans une fiche accessible sur
demande. L'indication du secours 2D doit rester explicite, mais sans masquer
les cartes, abréger les autres métriques techniques. Premier tap : révéler ;
second tap : lecture / zoom ; retour restaure la carte sélectionnée et le focus.
Préserver l'état en tournant le téléphone.

Critères d'acceptation : 844×390 et 667×375 à 100 %, corps de texte ≥16 px,
cibles interactives ≥44×44 px, contraste texte ≥4,5:1, toutes les neuf cartes
accessibles au toucher, aucun panneau permanent sur cartes/colombe,
aucun défilement horizontal, lecture intégrale en 3D et en mode de secours.
Tester Chrome Android et Safari iOS réels sur HTTPS.

## P1 — échelle, matières et disposition naturelle

Les métadonnées des jeux indiquent Belline 58×98 mm, Marseille 66×120 mm,
Lenormand 56×89 mm ; pourtant le moteur utilise une boîte commune de
68×115 mm, encore multipliée par 1,10 dans le carré. Le Belline visible mesure
donc actuellement environ 75×127 mm dans l'espace 3D. Ces dimensions sont
des données du projet, à vérifier avec les éditions choisies.

Le modèle de Squiky mesure ~26 cm en hauteur (mesure du maillage dans son
état initial sans compter le plan d'ombre). Une échelle commune en mètres,
référence au vrai pigeon de Novelastre, permet d'éviter les compensations
de taille arbitraires. La profondeur et la perspective doivent rester naturelles.
Créer un encombrement différent pour chaque deck, en gardant un carré 3×3
avec quelques mm d'irrégularité et +/-1–3° de rotation stables, pas d'intersection.
Épaisseur crédible du papier ~0,3 mm et paquet = nombre de lames × épaisseur.
Ne pas grossir physiquement les cartes pour compenser une interface illisible :
améliorer la lecture dédiée, les zones tactiles et la projection perspective.

Deux objectifs visuels (concepts générés avec le générateur ChatGPT, non Nano
Banana 3 et non rendus du jeu) :
[cartes cachées](concept-squiky-cartes-cachees.png) et
[révélation en cours](concept-squiky-revelation.png). La seconde propose un
Squiky attentif et une vraie scène illustrée par lame. Les textes, numéros et
motifs générés ne sont PAS des cartes historiques validées. Les faces finales
devront suivre les références autorisées et le plan ALPHA.md.

## P2 — Squiky tire vraiment les cartes

Objectif demandé par Novelastre : en mode automatique, l'oiseau devient
l'acteur du tirage, au lieu d'une carte qui vole pendant qu'il regarde.

- Conserver les appuis du pigeon au repos ; introduire une locomotion légère
avec pas alternés, balancement tête/corps et trajectoire le long des bords
du tapis. Réserver un couloir libre, déplacer le paquet à sa portée si nécessaire.
- Béquer une carte à son bord, petite ouverture du bec ; la lame est attachée
à un point de préhension sur le bec, pas flottante. Cou, ailes et queue compensent
le poids. Transport vers un emplacement, relâchement à quelques mm du tapis,
pose avec ressort amorti et contact réaliste. Respecter l'ordre du tirage et le
ledger : une carte réelle, une seule attribution, pas de doublon.
- Séquence type : regarde paquet → pas → saisie → transport → relâchement →
étude de la carte. Faire varier la réaction subtilement, jamais une boucle
mécanique identique. Pour le carré, ordre de pose compatible avec le chemin
physique afin de ne pas marcher sur les autres cartes.
- Joueur peut choisir les cartes lui-même, ou lancer « Avec Squiky ». Mode
rapide/réduire animations : accélère et termine sans perdre d'étapes ni
dupliquer, sans attendre une longue cinématique. Les actions reset/rotation/
repli 2D doivent interrompre proprement la chorégraphie.
- Tests : contacts pieds au sol, carte suit le point de bec entre saisie et
libération, 9 cartes terminées sans collision, interrupteurs et reprise
de consultation, validation visuelle sur GPU. Aucun gameplay bloquant
sur une animation optionnelle.

## P3 — finalisation de la DA

Vraie illustration symbolique de chaque oracle et contrôle de la symbolique,
plumage, lumière du foyer, pierre, verre, tissu et bois réellement patinés.
Ne pas rajouter d'effets en augmentant le poids sans mesure mobile.
L'audit propose une cible ; il ne prétend pas que ces modifications sont déjà
implémentées. Déployer d'abord le build optimisé et recueillir l'avis sur téléphone,
puis appliquer P0 et valider avant la production des 111 cartes.
