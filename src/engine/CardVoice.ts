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
  return {...open(reversed&&entry[1]?entry[1]:entry[0]),trap:reversed?worst:trap,signs};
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
    case 'others':return 'Cela vient de ton entourage. '+f.now;
    case 'hope':return (bad?'C’est ce que tu redoutes. ':'C’est ce que tu espères. ')+f.next;
    default:return f.now;
  }
}

const plain=(text:string)=>text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
const ASKED:readonly [Theme,RegExp][]=[
  ['health',/\b(sante|malad\w*|medecin|docteur|hopital|operation|douleur\w*|mal au|grossesse|enceinte|guerir\w*|guerison|cancer|fatigue\w*|depression|deprime\w*|corps|traitement|examens? medica\w*)\b/],
  ['love',/\b(amour\w*|aime\w*|sentiment\w*|couple|mari|femme|copain|copine|ex|rupture|relation\w*|celibataire|rencontre\w*|mariage|divorce\w*|tromp\w*|infide\w*|coeur)\b/],
  ['money',/\b(argent|finance\w*|financier\w*|dette\w*|salaire|credit|loyer|banque|heritage|acheter|vendre|gagner|payer|euros?)\b/],
  ['work',/\b(travail\w*|boulot|job|emploi|metier|carriere|patron|chef|collegue\w*|entretien|embauche\w*|entreprise|projets?|etudes?|examen|concours|diplome|client\w*|graphis\w*|voie|vocation|freelance|clientele|boutique|commandes?|contrat|cdi|cdd|interim|formation|permis|reconversion|site|jeu|creation)\b/],
];
export function themeOf(question:string):Theme|null {
  const text=plain(question);
  return ASKED.find(([,test])=>test.test(text))?.[0]??null;
}
const YES_NO=/^(est ce|vais je|va t|vas t|vont|ai je|as t|a t|dois je|puis je|peut on|peut il|peut elle|suis je|serai je|aurai je|il va|elle va|je vais|on va|est il|est elle|sera t|aura t|y a t|(\S+ ){1,3}t (il|elle|on)\b|\S+ (il|elle|je)\b)/;
const FEARED=/\b(tromp\w*|ment|mentir|menti|trahi\w*|perdre|perd|quitt\w*|rupture|separ\w*|echou\w*|echec|rater|virer|vire|licenci\w*|voler|vole|contre moi|probleme\w*|peur)\b/;
const OPEN=/^(comment|pourquoi|quand|ou|que|quoi|qui|quel\w*|combien)\b/;
/** « Dois-je le quitter ? » is a choice to make, neither a wish nor a fear. */
const CHOICE=/\b(quitter|separer|rompre|divorcer|demissionner)\b/;
const NEVER=/\b(mort\w*|mourir|meurs|meurt|deces|deced\w*|tuer|suicid\w*|en finir|accident|poids|maigrir)\b/;
/** A closed question expects a yes or a no. Fears are answered the other way
 * round. Life and health never get one: chance must not settle them. */
export function closedQuestion(question:string):'wish'|'fear'|null {
  const text=plain(question).replace(/[-’']/g,' ').replace(/\s+/g,' ').trim();
  if(!YES_NO.test(text)||OPEN.test(text)||(CHOICE.test(text)&&/\b(je|on|faut il)\b/.test(text))||NEVER.test(text)||themeOf(question)==='health')return null;
  return FEARED.test(text)?'fear':'wish';
}
/** Life domain of an astrological house, when the label names one. */
export function houseTheme(label:string):Theme|null {
  if(/— (amours|couple)/i.test(label))return 'love';
  if(/— (finances|transformations)/i.test(label))return 'money';
  if(/— carrière/i.test(label))return 'work';
  if(/— quotidien/i.test(label))return 'health';
  return null;
}
