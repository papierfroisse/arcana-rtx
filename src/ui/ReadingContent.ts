import type { DrawnCard } from '../data/schema.ts';
import { SINGLE,alone,THEME_TITLE,faceOf,houseTheme,isReversed,lineAt,themeOf,type Theme } from '../engine/CardVoice.ts';

export interface ReadingSection { title:string; paragraphs:string[] }

/** Full, non-truncated content; used by both graphic backends. */
export function cardReadingSections(drawn:DrawnCard,question=''):ReadingSection[] {
  const c=drawn.card,f=faceOf(drawn);
  // The theme asked about comes first, then the others in a stable order.
  const first=houseTheme(drawn.slotLabel)??themeOf(question);
  const themes=(['love','work','money','health'] as Theme[]).sort((a,b)=>Number(b===first)-Number(a===first));
  const place=drawn.slotLabel===SINGLE?'':lineAt(drawn);
  return [
    {title:'Essentiel',paragraphs:[f.sense]},
    {title:'À cette place : '+drawn.slotLabel,paragraphs:[f.sense.startsWith(place)?'':place]},
    {title:isReversed(drawn)?'Le pire':'Le piège',paragraphs:[f.trap??'']},
    ...themes.map(t=>({title:THEME_TITLE[t],paragraphs:[f[t]]})),
    {title:'Conseil',paragraphs:[f.advice]},
    {title:'À quoi la reconnaître',paragraphs:[f.signs??'']},
    {title:'Symboles',paragraphs:[c.visualSymbolism.summary,...c.visualSymbolism.keySymbols.map(s=>s.symbol+' — '+s.meaning)]},
    {title:'Correspondances',paragraphs:[c.correspondences.planetOrSign??'Hors planète',c.correspondences.numerology]},
  ].map(section=>({...section,paragraphs:section.paragraphs.map(p=>p&&drawn.slotLabel===SINGLE?alone(p):p).filter(Boolean)})).filter(s=>s.paragraphs.length>0);
}
