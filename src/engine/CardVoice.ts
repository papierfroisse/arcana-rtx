/** What a card says here: its side, its place in the spread and the question. */
import type {DrawnCard,OfficialCardEntry} from '../data/schema.ts';
import type {FaceTuple} from '../data/readings/types.ts';

export type Theme='love'|'work'|'money'|'health';
export const THEME_TITLE:Record<Theme,string>={love:'Amour',work:'Travail',money:'Argent',health:'Santé'};
export interface Face {
  /** From -2 (hard) to 2 (favourable), side of the card included. */
  tone:number;
  sense:string;love:string;work:string;money:string;health:string;advice:string;
  past:string;now:string;next:string;
  /** The danger of this side, and the facts the card shows up as. */
  trap?:string;signs?:string;
}
const NAMES=['tone','sense','love','work','money','health','advice','past','now','next'] as const;
const open=(t:FaceTuple)=>Object.fromEntries(NAMES.map((name,i)=>[name,t[i]])) as unknown as Face;
type Readings=typeof import('../data/readings/index.ts');
let readings:Readings|null=null;
/** To await before the first draw. Without it, cards keep their short deck text. */
export async function loadReadings():Promise<void> {
  readings??=await import('../data/readings/index.ts');
}
/** Enough to know which side speaks. */
type Side=Pick<DrawnCard,'card'|'orientation'>&Partial<Pick<DrawnCard,'slotLabel'>>;
/** Label of the only place in a one-card draw. */
export const SINGLE='Conseil';
/** A card drawn alone has no neighbours to look at. */
export const alone=(text:string)=>text.split(/(?<=[.!?…])\s+/).filter(s=>!/voisines?/i.test(s)).join(' ');
export const isReversed=(d:Side)=>d.orientation==='reversed'&&d.card.meanings.reversedOrIllDignified.applicableAsReversed;

const TONE={'très_favorable':2,favorable:1,neutre:0,'défi':-1,difficile:-2} as const;
const firstSentence=(text:string)=>text.match(/^.+?[.!?](?=\s|$)/)?.[0]??text;
/** Decks not rewritten yet: never show upright advice on love or work under a
 * reversed card, it would contradict it. Empty texts are left out on screen. */
function fromEntry(card:OfficialCardEntry,reversed:boolean):Face {
  const u=card.meanings.upright,r=card.meanings.reversedOrIllDignified,tone=TONE[card.correspondences.polarity];
  if(reversed){
    const line=firstSentence(r.generalEssence);
    return {tone:tone>1?0:-1,sense:[r.generalEssence,r.blockedOrShadowExpression].join(' '),
      love:'',work:'',money:'',health:'',advice:r.correctiveAdvice,past:line,now:line,next:line};
  }
  const line=firstSentence(u.generalEssence);
  return {tone,sense:u.generalEssence,love:u.love,work:u.work,money:u.finances,health:u.energyWellbeing,
    advice:[u.advice,u.warning].join(' '),past:line,now:line,next:line};
}
export function faceOf(d:Side):Face {
  const face=fullFace(d);
  if(d.slotLabel!==SINGLE)return face;
  return Object.fromEntries(Object.entries(face).map(([k,v])=>[k,typeof v==='string'?alone(v):v])) as unknown as Face;
}
function fullFace(d:Side):Face {
  const reversed=isReversed(d),entry=readings?.WRITTEN[d.card.id];
  if(!readings||!entry)return fromEntry(d.card,reversed);
  const [trap,worst,signs]=readings.DEPTH[d.card.id]!;
  return {...open(reversed&&entry[1]?entry[1]:entry[0]),trap:reversed?worst:trap,
    // Written for the upright side only: under a reversed card they would contradict it.
    signs:reversed?undefined:signs};
}
/** Frank meaning of two upright cards of the spread, when one is written. */
export function pairOf(a:DrawnCard,b:DrawnCard):string|null {
  if(isReversed(a)||isReversed(b))return null;
  return readings?.PAIRS[a.card.deckId]?.[[a,b].map(d=>String(d.card.number??0).padStart(2,'0')).sort().join('-')]??null;
}
/** Lenormand reads in chains: the first card sets the subject, the next acts on it. */
export function chainOf(a:DrawnCard,b:DrawnCard):string|null {
  const subject=readings?.LINKS[a.card.id],effect=readings?.LINKS[b.card.id];
  return pairOf(a,b)??(subject&&effect?`${subject[0]}. ${effect[1]}`:null);
}

export type Place='past'|'now'|'next'|'block'|'help'|'advice'|'self'|'others'|'hope'|'house';
/** From the label of the slot; first match wins. */
const PLACES:readonly [RegExp,Place][]=[
  [/^maison/i,'house'],[/contre|obstacle|croisement|vigilance/i,'block'],[/pour \(|soutien/i,'help'],
  [/attitude/i,'self'],[/environnement|entourage/i,'others'],[/espoirs|couronne/i,'hope'],
  [/issue|réponse|résultat|dénouement|futur|évolution/i,'next'],[/passé|racines|fondations/i,'past'],
  [/conseil|action/i,'advice'],
];
export function placeOf(label:string):Place {
  return PLACES.find(([test])=>test.test(label))?.[1]??'now';
}
/** One or two sentences: what this card says at this very place. */
export function lineAt(d:DrawnCard):string {
  const f=faceOf(d),bad=f.tone<0;
  switch(placeOf(d.slotLabel)){
    case 'past':return f.past;
    case 'next':return f.next;
    case 'block':return (bad?'Voilà ce qui te bloque. ':'Même une bonne carte peut gêner : ici, trop compter dessus te freine. ')+f.now;
    case 'help':return (bad?'Même ton point d’appui est abîmé. ':'Voilà sur quoi t’appuyer. ')+f.now;
    case 'advice':return f.advice;
    case 'self':return 'Ici, il s’agit de toi. '+f.now;
    case 'others':return 'Autour de toi, même climat. '+f.now;
    case 'hope':return (bad?'C’est ce que tu redoutes. ':'C’est ce que tu espères. ')+f.next;
    default:return f.now;
  }
}

/** Lower case, no accent, no punctuation, everyday spellings brought together. */
function plain(question:string):string {
  let text=question.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/œ/g,'oe')
    .replace(/[^a-z0-9]+/g,' ').trim();
  for(const [from,to] of SPELLING)text=text.replace(from,to);
  for(let last='';last!==text;){last=text;text=text.replace(GREETING,'').trim();}
  return text;
}
const SPELLING:readonly [RegExp,string][]=[
  [/\b(esk|eske|esque|estce|es ce|est ce ke|es ce que|estce que|est ce)\b(?: que\b)?/g,'est ce que'],
  [/\best ce que qu\b/g,'est ce que'],[/\b(j ?vai|jvais|j ?ve|je vai)\b/g,'je vais'],[/\bvai je\b/g,'vais je'],
  [/\b(quil|kil)\b/g,'qu il'],[/\bmaime\b/g,'m aime'],[/\bc koi\b/g,'c est quoi'],[/\bkoi\b/g,'quoi'],
  [/\b(cmt|coment)\b/g,'comment'],[/\b(pk|pourkoi|pq)\b/g,'pourquoi'],[/\bkan\b/g,'quand'],
];
/** « Squiky, dis-moi si… » : only what follows is the question. */
const GREETING=/^(squiky|salut|bonjour|bonsoir|coucou|hello|alors|et|s il te plait|stp|dis moi|(je|j) (veux|voudrais|aimerais|souhaite) savoir|(tu )?(crois|penses?)( tu)?|a ton avis)\b(?: que\b)?/;
/** Each word weighs for its subject. A person mentioned weighs less than what is asked about them. */
const ASKED:readonly [Theme,number,RegExp][]=[
  ['health',4,/\b(sante|malad\w*|medecin|docteur|hopital|urgences|operation|operer|douleurs?|grossesse|enceinte|fausse couche|avort\w*|ivg|bebe|(avoir|aurai|attend\w*|faire) (bientot )?un enfant|guerir\w*|guerison|cancer|tumeur|chimio\w*|irm|rechute\w*|depressi\w*|deprime\w*|medicaments?|traitement|examens? medica\w*|resultats? (medica\w*|d analyses?)|analyses|(il|elle) s en sortir\w*|\w+ (va|vont)( t (il|elle|ils))? s en sortir)\b/g],
  ['health',3,/\b((pere|mere|papa|maman|mari|femme|fils|fille|frere|soeur|ami|amie|elle|il|je)( \w+){0,2} (va|aller|vais|ira|irai)( \w+)? mieux)\b/g],
  ['health',2,/\b(corps|fatigue\w*|mal (au|a la|aux))\b/g],
  ['love',3,/\b(amour\w*|amoureu\w*|sentiments?|couple|rupture|celibataire|mariage|(me|se|nous) marier|epouser|divorc\w*|trompe|trompes|trompent|tromper\w*|infidel\w*|maitresse|amant|ame soeur|l aime|m aime\w*|t aime|pense (t )?(il|elle|a moi)|pense a moi|coeur|plai[ts]\w*|relation|mec|m embrasser|se separer|quitter mon (mari|copain|mec|homme|couple)|quitter ma (femme|copine))\b/g],
  ['love',2,/\b(m ecrire|m ecrira|me (repondre|repond|repondra|rappeler|recontacter|quitter|quitte|merite|manque)|aime\w*|copain|copine|(mon|son) ex|rencontre\w*|(rester|marcher) avec|le quitter|la quitter|confiance)\b/g],
  ['love',1,/\b(mari|femme|ex|homme)\b/g],
  ['money',3,/\b(argent|financ\w*|dettes?|credit|loyer|banque|heritage|riches?|loto|euros?|logement|augmente|augmentee|augmentation|rembours\w*|a la rue)\b/g],
  ['money',2,/\b(salaire|acheter|vendre|payer|gagner (?!(mon|ce|le|son) proces))\b/g],
  ['work',3,/\b(travail\w*|boulot|taf|job|emploi|metier|carriere|embauch\w*|etudes?|examens?|concours|diplome|bac|brevet|permis|promotion|vire|viree|licenci\w*|demissionn\w*|freelance|graphis\w*|vocation|reconversion|cdi|cdd|interim)\b/g],
  ['work',2,/\b(patron|patronne|chef|cheffe|collegues?|entretien|entreprise|projets?|clients?|clientele|voie|boutique|commandes?|contrat|formation|site|creation|poste)\b/g],
];
export function themeOf(question:string):Theme|null {
  const text=plain(question),score=new Map<Theme,number>();
  for(const [theme,weight,test] of ASKED)
    score.set(theme,(score.get(theme)??0)+weight*[...text.matchAll(test)].length);
  const [best]=[...score].sort((a,b)=>b[1]-a[1]);
  return best&&best[1]>0?best[0]:null;
}
const YES_NO=/^(si |est ce que|vais je|va t|vas t|vont|ai je|as t|a t|dois je|puis je|faut il|peut on|peut il|peut elle|suis je|serai je|aurai je|il va|elle va|je vais|on va|ca va|est il|est elle|n est|sera t|aura t|y a t|(\S+ ){1,3}t (il|elle|on)\b|\S+ (il|elle|je)\b)/;
/** « Mon ex va revenir ? » is closed, « Mon avenir amoureux ? » is not. */
const SENTENCE=/\b(je|j|il|elle|on|ils|elles|tu|ca|nous|me|m|se|va|vont|est|sont|sera|seront|aura|\w{3,}ra)\b/;
const OPEN=/^(si )?(comment|pourquoi|quand|ou|que|quoi|qui|quel\w*|combien|c est quoi|(a|de|avec|pour|chez|dans) (qui|quoi|quel\w*|combien))\b|\b(comment|pourquoi|combien|quoi)\b/;
/** What the player dreads. A « yes » here would be bad news. */
const FEARED=new RegExp('\\b('+[
  'tromp\\w*','infidel\\w*','maitresse','amant','(quelqu un|une|un) d autre','voit une autre','ment','mentir','menti','mensonges?','cache quelque chose','trahi\\w*','manipul\\w*','se moque','profite de moi',
  'perdre','perd','perdu','perdue','quitter?','rupture','rompre','separ\\w*','divorcer','divorcent','divorcera','divorceront','abandonn\\w*','oubliee?','ignore',
  '(aime|repond|reviendra|voit|parle) plus(?! que?\\b)',
  'echou\\w*','echec','rater?','ratee','viree?','virer','licenci\\w*','voler?','arnaqu\\w*','contre moi','problemes?','ennuis?','peur','danger\\w*','menac\\w*',
  'mal','malheur\\w*','malchance\\w*','maudite?s?','malediction','envoute\\w*','mauvais (sort|oeil)','jalou\\w*','ennemis?','deteste\\w*','hait','haine','disput\\w*','conflits?','guerre','crise',
  '(?<!\\b(?:la|le|une|un) )seule?','celibataire','trop tard','a la rue','pauvre','ruine\\w*','faillite','dettes','prison','condamne\\w*','expuls\\w*','souffrir','pleurer','triste','regretter',
  'largue\\w*','renvoy\\w*','en panne','effondr\\w*','mefier','mefie','inquiet\\w*','bloquee?','coincee?','impasse','toxique','decue?','decu\\w*','foirer','foutre en l air','dans mon dos','drogue\\w*','boit','(autre|une) (femme|homme|fille|mec)','(il|elle) a quelqu un',
  '(est|sera|serait|soit)( \\w+)? (finie?|terminee?|foutue?|cuite?|morte?)','tout est fini',
].join('|')+')\\b');
/** A dread already on its way out is a hope : « vais-je arrêter d’avoir peur ? » */
const RELIEF=/\b(arreter|arretera|cesser|cessera|surmonter|vaincre|regler|resoudre|rembourser|eviter|echapper|debarrasser|oublier (mon|ma|mes)|sortir d\w*|me sortir|depasser|finir avec|plus (peur|mal|seule?|de dettes?|de problemes?)|pas mal|quitter (sa|son|cette|cet|sa) (femme|mari|copine|copain|mec|compagne|compagnon))\b/;
/** « Dois-je le quitter ? » is a choice to make, neither a wish nor a fear. */
const CHOICE=/\b(quitte|quitter|separer|rompre|demissionne|demissionner)\b/;
const NEVER=/\b(mort\w*|mourir|meurs|meurt|deces|deced\w*|tuer|suicid\w*|en finir|accident|poids|maigrir|frapp\w*|violent\w*|violence\w*|violer|medica\w*|traitement|cancer|enceinte|bebe|fausse couche|avort\w*|malad\w*|chimio\w*|rechut\w*|operation|guer\w*|steriles?)\b/;
/** What anyone would wish for. Outside this list, « oui » could be bad news. */
const HOPED=/\b(trouver\w*|retrouver\w*|rencontrer\w*|reuss\w*|gagner\w*|obtenir|decrocher|recuperer|revenir|revien\w*|reviendra|renouer|remettre ensemble|(m|t|l) aime\w*|aime (encore|toujours)|aime vraiment|amoureu\w*|pense(nt)? (encore |toujours )?a moi|m (ecrire|ecrira|epouser|embrasser)|me (repondre|repondra|rappeler|recontacter|marier|pardonner|manque|merite|plaire)|(lui|leur) (plait|plais|pardonner|parler|dire|ecrire|faire confiance)|ame soeur|marier|fidele|sincere|durer|heureu\w*|bonheur|chance|bon|bonne|bien|mieux|marcher\w*|marche|fonctionner|y arriver|m en sortir|avancer|avoir (mon|ma|mes|ce|cette|le|la|de l argent)|promotion|augmentee?|riche|acheter|vendre|signe\w*|changer de|demenager\w*|voyager|rester avec|seule pour|seul pour lui)\b/;
/** Words that turn a hope upside down : « retrouver » but « sans travail ». */
const TWIST=/\b(sans|devoir|son ex|(une|un) autre|marier avec (elle|lui)|pieges?|concurrent\w*|rivale?s?|belle mere|amende|ivre|porte close)\b/;
/** A closed question expects a yes or a no. Fears are answered the other way
 * round. Life and health never get one: chance must not settle them.
 * Unsure: closed, but nobody can tell whether « yes » would be good news. */
export function closedQuestion(question:string):'wish'|'fear'|'unsure'|null {
  const text=plain(question).replace(/ (oui )?ou (non|pas)$/,'');
  const closed=YES_NO.test(text)||(/\?\s*$/.test(question)&&SENTENCE.test(text));
  // « Lyon ou Paris ? » cannot be answered by yes.
  if(!closed||OPEN.test(text)||/ ou /.test(text)||NEVER.test(text)||themeOf(question)==='health')return null;
  if(CHOICE.test(text)&&/\b(je|on|faut il)\b/.test(text)&&!RELIEF.test(text))return null;
  if(RELIEF.test(text))return 'wish';
  if(FEARED.test(text)||/\b(ne?|n)\b.*\b(plus|jamais)\b/.test(text))return 'fear';
  // « Est-ce qu’il ne vient pas ? » : a yes would not say which way.
  return (!/\bne?\b.*\bpas\b/.test(text)||/^n est/.test(text))&&HOPED.test(text)&&!TWIST.test(text)?'wish':'unsure';
}
/** The question is about a lie or another person. */
export const fearsBetrayal=(question:string)=>
  /\b(tromp\w*|infidel\w*|maitresse|amant|d autre|une autre|ment|mentir|menti|mensonges?|cache|trahi\w*)\b/.test(plain(question));
/** Cards whose own words speak of a lie, a secret or a third person. */
const BETRAYAL=new Set(['belline_03-','belline_11+','belline_35+','marseille_02-','marseille_06-','lenormand_07+','lenormand_23+','lenormand_26+']);
export const tellsBetrayal=(d:Side)=>BETRAYAL.has(d.card.id+(isReversed(d)?'-':'+'));
/** Life domain of an astrological house, when the label names one. */
export function houseTheme(label:string):Theme|null {
  if(/— (amours|couple)/i.test(label))return 'love';
  if(/— (finances|transformations)/i.test(label))return 'money';
  if(/— carrière/i.test(label))return 'work';
  if(/— quotidien/i.test(label))return 'health';
  return null;
}
