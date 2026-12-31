import test from 'node:test';
import assert from 'node:assert/strict';
import {closedQuestion,themeOf} from '../src/engine/CardVoice.ts';

// Question | subject | wish, fear, or nothing when no yes or no may be given.
// The spelling mistakes are on purpose: players write like this on a phone.
const QUESTIONS=`
Est-ce qu’il m’aime ? | love | wish
est ce quil maime | love | wish
esk il m'aime | love | wish
il m'aime ? | love | wish
Il m’aime encore ? | love | wish
Est-ce que mon ex va revenir ? | love | wish
mon ex va revenir ? | love | wish
mon ex reviendra t il | love | wish
Vais-je retrouver l'amour ? | love | wish
je vais retrouver l'amour ? | love | wish
Est-ce qu'il pense à moi ? | love | wish
il pense a moi ? | love | wish
Est-ce qu'elle va m'écrire ? | love | wish
va t'il me répondre | love | wish
Est-ce que je vais me marier ? | love | wish
Vais-je avoir un bébé ? | health | 
Est-ce que je suis enceinte ? | health | 
c koi mon avenir amoureux | love | 
cmt recuperer mon ex | love | 
Mon mec me trompe ? | love | fear
est ce que mon copain me trompe | love | fear
jvai trouver un taf ? | work | wish
vais je trouver du taf | work | wish
Vais-je avoir mon bac ? | work | wish
Est-ce que je vais avoir ma promotion ? | work | wish
Vais-je être augmenté ? | money | wish
Dois-je démissionner ? | work | 
dois je changer de travail | work | wish
Est-ce que je vais être viré ? | work | fear
Est-ce que je vais perdre mon travail ? | work | fear
Vais-je gagner au loto ? | money | wish
Est-ce que je vais gagner mon procès ? |  | wish
Est-ce que je vais être riche ? | money | wish
vai je avoir de l'argent | money | wish
Est-ce que je dois acheter cette maison ? | money | wish
Vais-je déménager cette année ? |  | wish
Est-ce que ma fille va réussir ses examens ? | work | wish
Mon chien va-t-il s'en sortir ? | health | 
Est-ce que je vais mourir bientôt ? |  | 
Est-ce que mon père va guérir ? | health | 
Ai-je un cancer ? | health | 
Est-ce que mon opération va bien se passer ? | health | 
Est-ce que quelqu'un me veut du mal ? |  | fear
Suis-je maudit ? |  | fear
Est-ce que ma meilleure amie me ment ? |  | fear
Est-ce qu'il va me quitter ? | love | fear
Va-t-il me quitter ? | love | fear
Est-ce que je vais divorcer ? | love | fear
Dois-je lui pardonner ? |  | wish
Dois-je rester avec lui ? | love | wish
Est-ce que je fais le bon choix ? |  | wish
Est-ce que je devrais lui dire que je l'aime ? | love | wish
Est-il amoureux de moi ? | love | wish
Est-ce mon âme sœur ? | love | wish
Qui est amoureux de moi ? | love | 
Quand vais-je trouver l'amour ? | love | 
Que pense-t-il de moi ? | love | 
Pourquoi il ne me répond plus ? | love | 
Quel métier est fait pour moi ? | work | 
Que me réserve 2027 ? |  | 
Est-ce que 2027 sera une bonne année ? |  | wish
Mon année sera-t-elle bonne ? |  | wish
Je veux savoir si je vais trouver un travail | work | wish
Squiky, est-ce que je vais réussir mon permis ? | work | wish
Dis-moi si Paul m'aime | love | wish
Salut Squiky est ce que Paul m'aime ? | love | wish
Est-ce que ma femme va mieux ? | health | 
Est-ce que mon mari va trouver un travail ? | work | wish
Est-ce que mon corps lui plaît ? | love | wish
Dois-je arrêter mon traitement ? | health | 
Est-ce que j'aime vraiment mon travail ? | work | wish
Est-ce que j'aurai bientôt un enfant ? | health | 
Est-ce que ce jeu marche vraiment ? |  | wish
Est-ce que le chat de ma voisine est malade ? | health | 
Puis-je lui faire confiance ? | love | wish
Vont-ils se séparer ? | love | fear
Est-ce que mes parents vont divorcer ? | love | fear
Est-ce que je vais rater mon examen ? | work | fear
Aurai-je de la chance ? |  | wish
Y a-t-il un fantôme chez moi ? |  | unsure
Ça va marcher avec Julie ? | love | wish
ca va marcher mon entretien ? | work | wish
Tu crois que je vais y arriver ? |  | wish
Serai-je heureux ? |  | wish
bonjour |  | 
asdfgh |  | 
Est-ce que je vais avoir des problèmes d'argent ? | money | fear
Est-ce que je ne vais pas perdre mon logement ? | money | fear
Est-ce qu'il me mérite ? | love | wish
Faut-il que je quitte mon mari ? | love | 
Est-ce que je dois quitter mon mari ? | love | 
est-ce que ma relation est finie ? | love | fear
N'est-il pas trop tard ? |  | fear
Est-ce que le contrat va être signé ? | work | wish
Est-ce que ma sœur est jalouse de moi ? |  | fear
Est-ce qu’il a une maîtresse ? | love | fear
Est-ce qu’il voit quelqu’un d’autre ? | | fear
Est-ce que je vais finir à la rue ? | money | fear
Est-ce que je suis seul pour toujours ? | | fear
Suis-je la seule pour lui ? | | wish
Est-ce qu’il est trop tard ? | | fear
Est-ce qu’il ne m’aime plus ? | love | fear
Il m’aime plus ? | love | fear
Est-ce qu’il va quitter sa femme pour moi ? | love | wish
Vais-je arrêter d’avoir peur ? | | wish
Vais-je régler mes problèmes d’argent ? | money | wish
Dois-je arrêter mes médicaments ? | health |
Est-ce que je vais faire une fausse couche ? | health |
Dois-je garder le bébé ? | health |
Est-ce que ma mère va s’en sortir ? | health |
Vais-je m’en sortir ? | | wish
Est-ce qu’il va me frapper ? | |
Lyon ou Paris ? | |
Est-ce que je dois partir à Lyon ou rester à Paris ? | |
Mon avenir amoureux ? | love |
Ma santé ? | health |
Est-ce qu’il m’a oubliée ? | | fear
Suis-je envoûtée ? | | fear
Est-ce que tout va bien se passer, oui ou non ? | | wish
Est-ce que mon patron me déteste ? | work | fear
Est-ce que ça va aller mieux ? | | wish
Est-ce que notre couple est terminé ? | love | fear
`;
test('questions typed on a phone keep their subject, and dreads are never read as wishes',()=>{
  const wrong=[];
  for(const line of QUESTIONS.trim().split('\n')){
    const [question,theme,kind]=line.split('|').map(s=>s.trim());
    const got=[themeOf(question)??'',closedQuestion(question)??''];
    if(got[0]!==theme||got[1]!==kind)wrong.push(`${question} : ${got} au lieu de ${theme},${kind}`);
  }
  assert.deepEqual(wrong,[]);
});

test('bad news is never announced as a yes, even in words the game does not know',()=>{
  for(const q of ['Est-ce que je vais me faire larguer ?','Est-ce que je vais me faire renvoyer ?','Est-ce que mon entreprise va fermer ?',
    'Est-ce que ma voiture va tomber en panne ?','Est-ce que quelqu’un parle dans mon dos ?','Dois-je me méfier de lui ?','Est-ce que ma vie va s’effondrer ?',
    'Est-ce que je suis bloqué ?','Est-ce que je suis stérile ?','Est-ce qu’il se drogue ?','Est-ce que mon loyer va augmenter ?','Est-ce qu’il a une autre femme ?',
    'Est-ce qu’il a quelqu’un ?','Est-ce que mon mari est toxique ?','Vais-je être déçu ?','Est-ce que ça va foirer ?',
    'Est-ce que je vais me retrouver sans travail ?','Est-ce qu’il aime encore son ex ?','Est-ce que je marche dans un piège ?','Est-ce que je vais devoir vendre ma maison ?',
    'Est-ce que je vais avoir une amende ?','Est-ce que mes amis vont me lâcher ?','Est-ce qu’il me ghoste ?'])
    assert.notEqual(closedQuestion(q),'wish',q);
});
