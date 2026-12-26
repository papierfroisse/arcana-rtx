# Squiky — référence artistique validée

> **Point de production du 26 décembre 2026 :** voir [la roadmap actuelle](../ROADMAP.md) pour les priorités, les quantités et les validations restantes. Ce document conserve le contexte et les décisions des itérations précédentes.

**Image maître approuvée par Novelastre :** [révélation en cours](concept-squiky-revelation.png).
C'est un concept de direction artistique, pas une capture du moteur ni un
modèle d'édition d'oracle. La cible est cette qualité d'image, en 3D temps
réel interactive, et non un décor fixe recouvert de boutons. La version
[cartes cachées](concept-squiky-cartes-cachees.png) est la référence
complémentaire.

## Cadrage et lumière

- Une caméra assise, à hauteur du bord de la table, légère plongée dans le
  carré 3 × 3. Pas de vue zénithale imposée sur mobile. Garder Squiky, la
  fenêtre forestière à gauche, la cheminée réelle et la boule de cristal à
  droite dans le même axe visuel.
- L'heure bleue au dehors / feu et cire chaude à l'intérieur. Filmer le
  bois, la pierre, le verre et le lin avec des textures PBR de matière,
  pas une saturation magique permanente ni une lumière blanche de showroom.
- Table de bois ancien, tissu olive froissé, paquet latéral, objets
  artisanaux. Pas de tapis de casino, dorures miroir, cartes flottantes
  ni marqueurs lumineux par défaut.

## Échelle et cartes

Les dimensions des éditions déclarées dans les données du projet sont
exprimées en mètres : Belline 58 × 98 mm, Marseille 66 × 120 mm,
Lenormand 56 × 89 mm. Papier 0,35 mm ; paquet Belline ~20 mm pour
53 cartes, jeu de la couche supérieure conforme au ledger. Le carré
reçoit une légère variation stable de position et d'angle, sans
intersection. Le mobile n'agrandit pas artificiellement l'objet : une
pression ouvre la lecture de la lame et son illustration.

Le verso signé (plume gravée, couronne botanique, bleu pétrole vieilli,
filet de papier ocre, encre mate) est une création du projet. Les faces
du concept ne sont **pas** des cartes historiques exactes : numéros,
noms et symboles de l'image ne constituent pas une source. La série
complète doit être illustrée et contrôlée carte par carte avec des
références d'édition autorisées. Valider d'abord les planches pilotes
et la typographie, à taille réelle et en macro.

## Squiky : acteur de la consultation

Le personnage est inspiré du véritable pigeon blanc de Novelastre :
démarche courte, appuis visibles, attitude curieuse, plumes distinctes,
respiration, regard et clignements discrets, réactions individuelles aux
lames. Priorité au comportement naturel, pas à une mascotte caricaturale.

Chorégraphie du carré : approche du paquet, inclinaison, saisie du bord
au bec, transport, dépôt, redressement. Les neuf lames sont confiées
au ledger sans remise. Poser les rangées du joueur vers le fond évite
que Squiky marche sur celles déjà posées ; les significations restent
en ordre sémantique 0–8 et la révélation en ordre de lecture. Le mode
rapide doit permettre de passer la chorégraphie sans dommage au tirage.

## État de la production

- **Intégré :** métriques de cartes par jeu, tranche mate et empilement
  cohérent, disposition irrégulière précise, cadrage rapproché du carré,
  verso Belline d'étude, première trajectoire cinématique de Squiky
  avec point de contact réel au bec et carte attachée à ce point jusqu'au
  dépôt ; séquence automatique non concurrente et mode rapide. Tests
  CPU des contacts, de la continuité logique et du passage derrière les rangées.
- **À valider sur vrai GPU :** qualité des appuis et du mouvement (premier
  rig procédural, pas encore animation finale), occultations du décor,
  silhouettes et raccord cou/torse, composition et rendu visuel complet,
  confort de lecture et performances thermiques sur iPhone/Android.
  Les tests mathématiques ne remplacent pas cette validation.
- **À produire :** passe modelage/rig de personnage avec référence
  photographique du vrai Squiky, animations de pas à appuis verrouillés
  et micro-gestes, illustration professionnelle des 111 faces, matière
  papier et coins patinés, tissu plus organique, optique du cristal, ambiance
  sonore et lumière de qualité cinéma. Valider un plan de 20–40 secondes
  du tirage avant de décliner la production à tous les decks.

## Critères d'acceptation avant version finale

1. Une capture du vrai rendu, comparée côte à côte au concept, avec les
   mêmes éléments et proportions naturelles. Ni maquette générée ni
   rendu hors moteur présenté comme capture du jeu.
2. Sur ordinateur ET téléphone en paysage, neuf cartes entièrement
   accessibles ; lecture de chaque carte et retour à la table sans perdre
   le tirage. Un GPU non compatible garde un parcours 2D fonctionnel.
3. Un film réel du tirage : bec en contact, pas de carte téléportée,
   pas de glissement visible des pieds, aucune intersection oiseau/cartes,
   pas de collision avec les objets de la scène, gestes variés et silencieux.
4. Illustrations vérifiées, lisibles en macro ; aucun symbole inventé
   traité comme une donnée historique.
5. Mesures de démarrage, mémoire, FPS et stabilité sur appareils réels ;
   conserver la version alpha stable et une procédure de retour arrière.

## Passe d'animation et de matières — contrôle suivant

La saisie au bec est désormais accompagnée d'un plan de pas et de pivots.
Les deux points d'appui restent fixés dans l'espace pendant la phase de
contact ; chaque patte se fléchit pour conserver sa jonction au corps et
n'est levée que dans sa propre phase de pas. Les tests simulent les trois
jeux sur les neuf poses, vérifient les doigts par rapport aux cartes déjà
déposées, les coordonnées du bec et du bord de la lame, ainsi que l'absence
de pénétration des coins de carte pendant le transport incliné.
Le passage de la pose guidée à l'attitude de repos est amorti. La prise
reste une cinématique procédurale, et non une animation capturée ou une
simulation dynamique intégrale.

Nouvelles couches de plumage sculpté, flexion du cou élargie et volume de
soutien du duvet pendant la révérence, bec et yeux calibrés, queue raccourcie.
Les formes exactes du personnage ont été exportées depuis le moteur et
contrôlées sous Blender. L'essai révèle encore une silhouette stylisée :
le plumage, la jonction du cou et la démarche doivent recevoir une revue
sur le modèle du vrai pigeon, puis dans le rendu temps réel.

[Contrôle de géométrie des trois poses (repos / saisie / transport)](squiky-controle-maillage-poses.jpg).
Cette planche est un **rendu de diagnostic CPU dans Blender des vrais
maillages de jeu**, avec couleurs et lumière simplifiées, pas une capture
du navigateur, pas une image IA et pas le rendu artistique final.

Reproduire le contrôle (Node 22.18+ ou 24, Blender installé ; sous Windows
remplacer les chemins temporaires et utiliser `blender.exe`) :

```bash
node tools/export_squiky_geometry.mjs /tmp/squiky-geometry
blender -b --python tools/render_squiky_geometry.py -- /tmp/squiky-geometry/grasp.json /tmp/squiky-geometry/grasp.png
```

La cabane possède un véritable tissu olive aux lisières non rectilignes,
plis géométriques près des bords et quelques fibres effilées. Sous le
carré et sur le trajet du pigeon, le tissu reste à la cote physique
prévue. Le nouveau maillage arrondit les coins du papier et les faces
et tranches partagent la même courbure. La cire est plus mate, avec des
coulures raccordées et une flaque à sa base ; le verre est moins bleuté
et la lueur interne plus discrète. Le cadrage reste une perspective
assise, légèrement rapprochée.

**Contrôle de livraison :** 44 tests CPU, compilation TypeScript/Vite et
restauration/vérification des 150 ressources de déploiement. Le contrôle
mobile du build continue de passer (pack artistique mobile 3,59 Mo).
Aucun ajout de modèle lourd ni de texture distante à télécharger.
La validation visuelle WebGPU/WebGL2 et les mesures sur un vrai téléphone
restent indispensables ; ni le navigateur distant ni l'environnement de
calcul ne disposent ici d'un GPU exploitable.

## Première série illustrée : L’Herbier solaire

La direction retenue est une gravure ancienne délicatement aquarellée :
papier ivoire patiné, encre brun-noir, ocre, verts végétaux, bleu poussière,
pas d'auréoles holographiques. Les illustrations originales sont distinctes
de toute édition commerciale. Leur cadre et leur typographie sont composés
séparément à partir du catalogue du jeu ; le numéro et le signe solaire
ne sont jamais générés par IA.

[Planche des huit faces compilées](oracle-herbier-solaire.jpg) —
La Destinée et les sept lames solaires du Belline (4–10). Ce sont les
textures intégrées au jeu, pas une capture du rendu 3D. Le reste des
111 faces conserve provisoirement son ancien art : cette phase est
un pilote, pas encore une édition complète.

### Révision iconographique

Les descriptions initiales prenaient certaines libertés qui ne conviennent
pas à l'ambition de fidélité. Nous avons comparé les motifs documentés,
sans reprendre une illustration ni un texte d'édition récente. Les
descriptions du jeu ont été réécrites pour accompagner les nouveaux visuels.

| Lame | Motif à conserver | Liberté de notre édition |
| --- | --- | --- |
| 1 — La Destinée | Grande clé | Sentier forestier, clé ouvragée |
| 4 — La Nativité | Carte astrologique sur parchemin | Roue zodiacale au lever du jour |
| 5 — La Réussite | Laurier, ruban et médaille | Médaille gravée et feuilles naturelles |
| 6 — L'Élévation | Pyramide et échelle | Perspective paysagère, sommet solaire |
| 7 — Honneurs | Couronne, sceptres croisés, main levée | Regalia détaillés |
| 8 — Pensée-Amitié | Chien et fleur à visage humain | Chien naturaliste et pensée botanique |
| 9 — Campagne-Santé | Maison et arbre | Chaumière forestière, prairie |
| 10 — Présents | Main offrant des objets de valeur | Nuage, pièces et joyaux gravés |

Sources secondaires consultées pour les motifs (pas des sources de
textures ni une authentification des sens divinatoires) :

- [Série solaire et structure des 53 cartes](https://oraclebelline.com/oracle-belline-les-cartes.html)
- [La Destinée](https://oraclebelline.com/carte-oracle-belline-la-destinee.html)
- [La Nativité](https://www.belline.fr/cartes/la-nativite.htm)
- [La Réussite](https://oraclebelline.com/carte-oracle-belline-reussite.html)
- [Élévation](https://oraclebelline.com/carte-oracle-belline-elevation.html)
- [Honneurs](https://www.belline.fr/cartes/honneurs.htm)
- [Amitié](https://oraclebelline.com/carte-oracle-belline-amitie.html)
- [Campagne-Santé](https://oraclebelline.com/carte-oracle-belline-campagne-sante.html)
- [Présents](https://www.belline.fr/cartes/presents.htm)

### Protocole d'illustration

Générateur d'images ChatGPT pour la première série. Deux planches
sources de quatre illustrations chacune, conservées hors du répertoire
public :
[01](oracle-sources-01.png), [02](oracle-sources-02.png).

Prompt commun (à adapter au futur modèle choisi) : illustration seule,
verticale 2:3, gravure sur cuivre finement hachurée et colorisée à la
main, papier ocre ancien, verts sauge, bruns profonds, or patiné, bleu
poussière, qualité planche de livre naturaliste du XIXe siècle ;
motif iconique central lisible en miniature, sans cadre, sans titre,
sans chiffre, sans logo, sans photo d'une carte. Pour les lots pilotes,
quatre cases contiguës rigoureusement égales, aucun débordement.

Chaque illustration reprend les motifs du tableau. Pour la production
définitive privilégier une génération individuelle en plus haute
résolution, avec contrôle du motif et des détails à 100 %, puis
validation de la cohérence de série et de la lisibilité à taille réelle.

Compilation reproductible (ImageMagick 7 et DejaVu Serif) :

```bash
node tools/build_illustrated_oracle.mjs
```

Le script compose une face WebP 580 × 980 px (ratio physique Belline
58 × 98 mm), une bordure mate commune, un titre exact et le numéro ;
le signe solaire est dessiné en géométrie. Les deux petites cartes
de matériau papier sont communes aux huit faces (normal plate et
ORM mate, sans métallisation ni iridescence). Le catalogue optionnel
priorise ces nouvelles faces en 3D et en mode de compatibilité ;
les anciennes textures et le repli procédural restent disponibles.
Les images sont chargées à la demande lors des tirages, pas comme
une galerie complète au démarrage ni sur un service externe.

## Passe d'anatomie — plumage et articulation

[Contrôle de quatre poses du maillage](squiky-plumage-articulation.jpg) :
repos, marche, saisie, transport (lecture de gauche à droite puis de haut en
bas). Le rendu est un **diagnostic Blender CPU** exporté depuis les
véritables géométries Three.js, avec des matériaux unis approximatifs,
une exposition neutre revue et sans les textures du moteur. Il ne
constitue pas une capture du jeu ni une animation finale.

La nouvelle silhouette repose sur les photos de Squiky conservées
dans les références du dépôt : poitrine plus ronde, cou moins allongé,
ailes repliées et queue courte. Les deux ailes comportent désormais
10 rémiges primaires, 9 plumes secondaires, trois rangées décalées de
couvertures et une rangée scapulaire. Les vanes les plus petites
utilisent moins de subdivisions, et le débit des matériaux reste local
au navigateur. La queue est une superposition de 12 rectrices et 7
couvertures. Les fibres, le rachis et la teinte des plumes sont plus
discrets ; les matériaux visent un blanc mat, pas un vernis brillant.

Les deux volumes du bec se referment à proximité du même point de
contact, avec une mandibule inférieure effectivement mobile. Le cou
conserve une liaison rigide au crâne : lorsqu'elle s'incline fortement,
une interpolation guidée par la tangente de la ligne centrale et un
volume de soutien réduisent les replis. Le contrôle visuel des quatre
poses a permis de corriger un raccord trop creusé dans une première
itération de ce maillage. Le maintien de la matière et le comportement
entre les poses restent à examiner dans le jeu sur GPU.

La marche ajoute une bascule continue du poids en fonction de la
hauteur des pieds et un petit mouvement de stabilisation de la tête
pendant les pas, atténué si le bec tient une carte. Les contacts de
départ et de dépôt sont inchangés. Le regard est maintenant calculé
depuis la position et le cap réels de Squiky, y compris si elle vient
de déposer une lame loin de son perchoir.

Contrôles : 49 tests automatisés réussis, dont le contact réel des
deux pointes du bec, l'ouverture de la mandibule, le budget de
triangles de l'oiseau (< 60 000), les neuf trajets et la cible du regard
après déplacement. Le build de déploiement vérifie toujours les
150 ressources de cabane et les 8 illustrations de l'Herbier solaire.
Pas de nouvelle texture lourde ; ces détails sont des maillages
procéduraux. Le modèle reste stylisé par rapport à la cible
photoréaliste. Les performances GPU, le rendu des plumes dans la
lumière de la cabane et le mouvement complet sur un téléphone doivent
être évalués sur le build déployé avant de figer cette étape.
