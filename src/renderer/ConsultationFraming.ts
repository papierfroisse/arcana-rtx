import {Vector3} from 'three';
import type {CardMetrics,TablePlan,TableSlot} from './TableLayout.ts';

/** Portrait-safe variants are still managed by the renderer. Landscape camera
 * stays seated: perspective changes apparent size, not actual card dimensions. */
export function nineConsultationFrame(aspect:number,metrics:CardMetrics): {position:readonly [number,number,number];look:readonly [number,number,number];fov:number} {
  if(aspect<1){
    const lens=Math.max(.70, (metrics.width*1.5+.027)/(.46*aspect*.53));
    return {position:[-.131,.40,.58] as const,look:[-.033,0,.068] as const,
      fov:2*Math.atan(lens)*180/Math.PI};
  }
  const narrow=Math.max(0,1.72-aspect);
  return {
    position:[-.005-narrow*.08,.235,.44+narrow*.075] as const,
    look:[-.005-narrow*.08,.033,-.12] as const,
    fov:51+Math.max(0,metrics.height-.098)*400+narrow*17,
  };
}

/** Macro card and reading panel occupy separate parts of the same view. The
 * world-space card remains an object, not a second screenshot of the face. */
export function macroComposition(aspect:number,metrics:CardMetrics) {
  const landscape=aspect>=1;
  const widthFraction=landscape?.42:.82;
  const heightFraction=Math.min(landscape?.73:.40,widthFraction*aspect/(metrics.width/metrics.height));
  return {x:landscape?-.5:0,y:landscape?0:.48,heightFraction, distance:.29};
}

/** Portrait view over the painted room: the square fills the width, Squiky
 * stands above it at the back of the cloth and the dock stays clear below. */
export function paintedPortraitFrame(aspect:number,metrics:CardMetrics): ReturnType<typeof nineConsultationFrame> {
  const x=-.045,y=.40,z=.62;
  const reach=Math.hypot(y,z-.09);
  const lens=Math.max(.55,(metrics.width*1.5+.069)/(aspect*reach));
  return {position:[x,y,z],look:[x,0,-.02],fov:2*Math.atan(lens)*180/Math.PI};
}

/** Free part of the screen, in fractions from the top left. */
export interface FreeArea {left:number;right:number;top:number;bottom:number}
export type Frame=ReturnType<typeof nineConsultationFrame>;
type Point=readonly [number,number,number];
/** Closest camera, for one tilt and one lens, keeping every point in the area. */
export function fitFrame(points:readonly Point[],aspect:number,pitch:number,fov:number,area:FreeArea,nearest=0):Frame {
  const forward=new Vector3(0,-Math.sin(pitch),-Math.cos(pitch)),up=new Vector3(0,Math.cos(pitch),-Math.sin(pitch));
  const tan=Math.tan(fov*Math.PI/360),P=points.map(p=>new Vector3(...p));
  const look=P.reduce((sum,p)=>sum.add(p),new Vector3()).divideScalar(P.length);
  const wide=2*(area.right-area.left),high=2*(area.bottom-area.top);
  let distance=1;
  for(let i=0;i<60;i++){
    const x:number[]=[],y:number[]=[];
    for(const p of P){
      const v=p.clone().sub(look),depth=Math.max(.02,v.dot(forward)+distance);
      x.push(v.x/(depth*tan*aspect));y.push(v.dot(up)/(depth*tan));
    }
    const l=Math.min(...x),r=Math.max(...x),b=Math.min(...y),t=Math.max(...y);
    distance=Math.max(nearest,distance*Math.max((r-l)/wide,(t-b)/high)**.8);
    // Slide so the subject is centred in the free area, not in the window.
    look.x+=((l+r)/2-(area.left+area.right-1))*distance*tan*aspect*.9;
    look.addScaledVector(up,((b+t)/2-(1-area.top-area.bottom))*distance*tan*.9);
  }
  const position=look.clone().addScaledVector(forward,-distance);
  return {position:position.toArray(),look:look.toArray(),fov};
}
export function cardCorners(slots:readonly TableSlot[],m:CardMetrics):Point[] {
  return slots.flatMap(s=>[-1,1].flatMap(a=>[-1,1].map(b=>{
    const x=a*m.width/2,z=b*m.height/2,c=Math.cos(s.yaw),n=Math.sin(s.yaw);
    return [s.x+x*c+z*n,s.y,s.z-x*n+z*c] as const;
  })));
}
/** Seated view shared by every spread: cards, pile and the whole pigeon. */
export function tableFrame(aspect:number,m:CardMetrics,plan:TablePlan):Frame {
  const portrait=aspect<1,cards=cardCorners(plan.slots,m);
  const depth=Math.max(...cards.map(p=>p[2]))-Math.min(...cards.map(p=>p[2]));
  const steep=Math.min(1,Math.max(0,(depth-.25)/.25));
  const pigeon:Point[]=[[-.134,.215,-.326],[-.215,.09,-.326],[-.055,.09,-.326]];
  // Fetching a card brings her nearer: she must stay whole there too.
  if(!portrait)pigeon.push([plan.stack.x-.06,.19,plan.stack.z-.21]);
  const pile:Point[]=portrait?[[plan.stack.x,.01,plan.stack.z]]
    :cardCorners([{...plan.stack,y:.02}],m);
  return fitFrame([...cards,...pigeon,...pile],aspect,(portrait?.56:.36)+steep*(portrait?.10:.16),portrait?50:46,
    portrait?{left:.03,right:.97,top:.11,bottom:.70}:{left:.04,right:.76,top:.09,bottom:.95},portrait?.62:.60);
}
/** From above, every card of the spread as large as the free area allows. */
export function synthesisFrame(aspect:number,m:CardMetrics,slots:readonly TableSlot[],area:FreeArea):Frame {
  return fitFrame(cardCorners(slots,m),aspect,1.36,34,area,.18);
}

/** One fixed portrait shot for the whole deal. On the way out the tail
 * swings past the pile, then past the outer slots on the way home. */
export function portraitDealFrame(aspect:number,m:CardMetrics,plan:TablePlan):Frame {
  const points=cardCorners([...plan.slots,{...plan.stack,y:.022}],m);
  const reach=.165+m.height/2;
  const left=Math.min(plan.stack.x-reach*Math.sin(plan.stack.yaw),plan.lane,-.134,...plan.slots.map(s=>s.x));
  const right=Math.max(plan.lane,-.134,...plan.slots.map(s=>s.x));
  const near=Math.max(plan.stack.z,...plan.slots.map(s=>s.z))-reach;
  points.push([left-.19,.092,plan.stack.z-reach],[plan.lane-.19,.092,near],
    [right+.202,.092,near],[-.134,.25,-.326],[-.134,.22,near]);
  if(plan.slots.some(s=>Math.abs(s.yaw)>1))points.push([right+.305,.11,near]);
  const lens=2*Math.atan(.425/aspect)*180/Math.PI;
  // Below the painted candle on tall phones, clear of the action dock.
  const offset=Math.min(.073,Math.max(0,(.72-aspect)*.29));
  return fitFrame(points,aspect,.56,lens,{left:.032,right:.968,top:.115+offset,bottom:.71+offset},.62);
}

/** Phones, once every card is laid: the spread grows into the part of the
 * screen left by the dock, and Squiky always keeps her whole head in view. */
export function phoneRevealFrame(aspect:number,m:CardMetrics,plan:TablePlan):Frame {
  const portrait=aspect<1;
  const head:Point[]=[[-.134,.235,-.326],[-.134,.16,-.29]];
  return fitFrame([...cardCorners(plan.slots,m),...head],aspect,portrait?.72:.52,portrait?34:38,
    portrait?{left:.03,right:.97,top:.075,bottom:aspect>.52?.75:.80}:{left:.05,right:.66,top:.05,bottom:.975},.30);
}
