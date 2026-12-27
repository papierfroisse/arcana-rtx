/** Une face, dans cet ordre : ton (-2 dur … 2 favorable), sens, amour, travail,
 * argent, santé, conseil, puis la phrase dite quand la carte tombe dans le
 * passé, le présent ou l’avenir du tirage. */
export type FaceTuple=[tone:number,sense:string,love:string,work:string,money:string,health:string,advice:string,past:string,now:string,next:string];
/** Endroit, puis renversé (absent quand la carte ne se renverse jamais). */
export type Entry=[up:FaceTuple,down?:FaceTuple];
