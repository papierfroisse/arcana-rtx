export type Reaction='delight'|'study'|'alert';
const prompts=[
  'Si tu pouvais tourner une seule clé aujourd’hui, quelle porte choisirais-tu ? Fais un premier pas dans cette direction.',
  'Qui te donne le courage de prendre une initiative ? Pense à un geste que tu pourrais lui emprunter.',
  'Quelle personne t’aide à entendre ta propre voix ? Prends le temps de lui donner de tes nouvelles.',
  'Une idée encore fragile mérite un peu de place. Accorde-lui dix minutes avant de la juger.',
  'Repense à une chose que tu sais faire aujourd’hui et qui te semblait impossible il y a un an. Qu’est-ce qui a changé ?',
  'Prends de la hauteur sur un souci du moment. Quel détail aura encore de l’importance dans un mois ?',
  'Quel travail as-tu tendance à minimiser ? Montre à quelqu’un ce que tu as accompli.',
  'Écris à la personne qui vient de te traverser l’esprit. Un souvenir précis suffit.',
  'Va quelques minutes dehors. Choisis un endroit où tu peux entendre autre chose que tes notifications.',
  'Quel petit cadeau as-tu reçu sans le remarquer ? Un service, du temps, une attention… Dis merci à ta façon.',
  'Si quelque chose te fait douter, sépare les faits de tes suppositions. Quelle question pourrais-tu poser calmement ?',
  'Qu’aimerais-tu laisser derrière toi en quittant la maison aujourd’hui ?',
  'Si ton avis change souvent, note ce qui reste vrai dans les deux cas. Appuie-toi là-dessus pour décider.',
  'Regarde un lieu familier comme si tu y entrais pour la première fois. Quel détail te surprend ?',
  'Quelle émotion revient par vagues ? Donne-lui un nom avant de répondre à un message délicat.',
  'Choisis un coin de chez toi où tu aimerais te poser ce soir. Que peux-tu y changer en cinq minutes ?',
  'Cette carte invite à écouter ta fatigue. Quelle tâche peux-tu alléger aujourd’hui ?',
  'Change un seul geste dans ta routine. Ce soir, demande-toi si tu as envie de le garder.',
  'Repense à une petite dépense qui t’a vraiment fait plaisir. Qu’est-ce qui lui donnait sa valeur ?',
  'Explique à voix haute le problème qui te préoccupe. À quel endroit te manque-t-il une information ?',
  'Qu’est-ce qui te prend du temps sans que tu t’en aperçoives ? Protège un quart d’heure pour toi.',
  'Choisis un projet en attente. Écris la première action assez petite pour la terminer aujourd’hui.',
  'Dans un échange en cours, qu’offres-tu et qu’attends-tu en retour ? Essaie de le dire simplement.',
  'Quel message aimerais-tu recevoir ? Tu peux peut-être ouvrir la conversation toi-même.'
];
export function dailyCard(date:Date){
  // Use local calendar fields so daylight saving never shifts a draw.
  const day=Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000;
  const index=((day*7)%prompts.length+prompts.length)%prompts.length;
  return {id:'belline_'+String(index+1).padStart(2,'0'),prompt:prompts[index]!};
}
/** Squiky reacts to the side she sees: a reversed Union does not please her. */
export function reactionToTone(tone:number):Reaction{
  return tone<0?'alert':tone>=2?'delight':'study';
}
export function reactionFor(polarity:string):Reaction{
  if(polarity==='difficile'||polarity==='défi')return 'alert';
  return polarity==='très_favorable'?'delight':'study';
}
