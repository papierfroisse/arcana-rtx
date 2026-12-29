# Mesure sur un téléphone physique

Après publication de cette branche, ouvrir `https://squiky.chapeaugris.cloud/?perf=1` dans le navigateur du téléphone. Dans Réglages, vérifier la présence de « Fluidité du tirage · test local ». Sans ce bloc, vérifier la version publiée et que le jeu est en 3D. Le lien ordinaire n’active pas cet outil.

1. Garder la même orientation. Choisir la qualité et la pluie dans Réglages puis remettre le relevé à zéro.
2. Faire un carré Belline sans question. Attendre la fin du mélange, distribuer les neuf cartes avec Squiky sans passer, laisser Squiky retourner la première, lire quelques secondes, reposer puis tout révéler. Attendre la fin du mouvement.
3. Dans Réglages, consulter le relevé et le partager volontairement. Indiquer séparément le modèle, le navigateur, la version du système et si l’économie d’énergie est active. Aucun contenu de la consultation ne figure dans le relevé.
4. Répéter trois fois avec les mêmes réglages puis refaire la série avec la pluie désactivée. Comparer les médianes par geste. Pour les gestes courts, cumuler plusieurs tirages avant le partage. Refaire une série après dix minutes pour repérer les baisses de cadence.

Les intervalles sont calculés entre deux retours de rendu du moteur. Le temps est attribué au geste actif au début de la nouvelle image. Les temps calmes sont exclus, sauf la lecture en gros plan qui inclut les moments immobiles et peut être plafonnée à 30 FPS. La distribution mesure les prises guidées, pas la durée totale du tirage. Les pauses de plus de 100 ms et le p95 complètent la moyenne. La fourchette en kpx correspond au nombre de milliers de pixels du tampon de rendu. La météo indique le réglage demandé, qui peut être allégé automatiquement.

Les mesures ne représentent ni le temps GPU seul ni les images effectivement présentées par l’écran. Un passage en arrière-plan, les réglages et un redimensionnement coupent l’intervalle en cours. Les intervalles restent en mémoire, avec une limite de 18 000. Recharger efface les données. Ne pas utiliser les valeurs de la simulation GitHub comme résultats de téléphones.
