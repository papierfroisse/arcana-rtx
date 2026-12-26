import type { DrawnCard } from '../data/schema.ts';

export interface ReadingSection { title:string; paragraphs:string[] }

/** Full, non-truncated content; used by both graphic backends. */
export function cardReadingSections(drawn:DrawnCard):ReadingSection[] {
  const c=drawn.card,u=c.meanings.upright,r=c.meanings.reversedOrIllDignified;
  const reversed=drawn.orientation==='reversed'&&r.applicableAsReversed;
  return [
    {title:reversed?'Sens renversé':'Essentiel',paragraphs:[reversed?r.generalEssence:u.generalEssence,
      ...(reversed?[r.blockedOrShadowExpression]:[])]},
    {title:'Conseil',paragraphs:[reversed?r.correctiveAdvice:u.advice,u.warning]},
    {title:'Amour',paragraphs:[u.love]},
    {title:'Travail et finances',paragraphs:[u.work,u.finances]},
    {title:'Bien-être et spiritualité',paragraphs:[u.energyWellbeing,u.spirituality]},
    {title:'Symboles',paragraphs:[c.visualSymbolism.summary,...c.visualSymbolism.keySymbols.map(s=>s.symbol+' — '+s.meaning)]},
    {title:'Correspondances',paragraphs:[c.correspondences.planetOrSign??'Hors planète',c.correspondences.numerology,c.correspondences.timingIndication]},
  ].map(section=>({...section,paragraphs:section.paragraphs.filter(Boolean)}));
}
