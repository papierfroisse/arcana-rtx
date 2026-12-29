# La fenêtre de Squiky

Dans la cabane 3D principale, ouvre **Réglages → À la fenêtre**. La pluie est silencieuse au premier lancement. Tu peux choisir un temps sec ou ajouter de petits impacts sonores. Le jeu garde ton choix sur cet appareil. Le bouton de son général reste prioritaire.

| Temps sec | Pluie |
| --- | --- |
| ![Vitre sèche](pluie-sec.png) | ![Gouttes sur la vitre derrière Squiky](pluie-portrait.png) |

![Cabane en paysage](pluie-paysage.png)

<details>
<summary>Voir les réglages sur téléphone</summary>

![Choix de la pluie](pluie-menu.png)

</details>

## Vérification

Captures de la version initiale avant optimisation, réalisées en local avec Chromium tactile et WebGL2 logiciel, à 18 h simulées, en 360 × 740 et 844 × 390. Le compteur de performances de ce test logiciel ne prédit pas la fluidité sur téléphone.

## Pluie adaptée au téléphone

Une texture unique de 864 × 224 pixels contient les gouttelettes et deux bandes de traînées. Chaque bande glisse à son rythme. Le jeu ne redessine plus la texture à chaque mouvement. Le transfert initial représente 756 Kio en RGBA8, contre 252 Kio par mise à jour auparavant, jusqu’à 4,92 Mio/s théoriques. Ces chiffres décrivent les pixels à fournir au moteur, sans mesurer le trafic matériel ni les FPS.

En mode Éco ou avec les animations réduites, seules les perles fixes restent visibles. En mode Équilibré mobile, deux relevés consécutifs sous 27 images/s suspendent les traînées. Douze relevés consécutifs à 28 images/s ou plus les relancent. Chaque relevé dure environ une demi-seconde. Le son reste indépendant.

Pour comparer sur le téléphone, utiliser **Mesurer la fluidité · 30 s** en mode Équilibré. Comparer trois tirages identiques de neuf cartes en temps sec puis sous la pluie, sans changer l’orientation. Noter les saccades et la durée des images les plus lentes pendant le mélange. Vérifier aussi la reprise de la pluie au repos et le niveau sonore face aux pas de Squiky.
