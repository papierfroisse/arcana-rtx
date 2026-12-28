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
    portrait?{left:.03,right:.97,top:.11,bottom:.70}:{left:.04,right:.76,top:.09,bottom:.95},portrait?.62:.40);
}
/** From above, every card of the spread as large as the free area allows. */
export function synthesisFrame(aspect:number,m:CardMetrics,slots:readonly TableSlot[],area:FreeArea):Frame {
  return fitFrame(cardCorners(slots,m),aspect,1.36,34,area,.18);
}

/** One fixed shot for the whole deal, as close as the paper allows: cards and
 * pile fill the window, Squiky's head stays in view behind them. Her tail and
 * the sheet in flight may leave it for a moment: a screen shows cards, not cloth. */
export function dealFrame(aspect:number,m:CardMetrics,plan:TablePlan,right=.97):Frame {
  const portrait=aspect<1,cards=cardCorners(plan.slots,m);
  const pile=cardCorners([{...plan.stack,y:.022}],m);
  if(portrait){
    // Half the pile is enough to see where the cards come from.
    const points:Point[]=[...cards,[plan.stack.x,.02,plan.stack.z],[-.134,.235,-.326]];
    // A single card leaves no left-hand column to frame her folded tail.
    if(plan.slots.length===1){
      points.push([-.29,.16,-.35],[-.04,.245,-.31]);
      return fitFrame(points,aspect,.61,40,{left:.035,right:.965,top:.10,bottom:.735},.31);
    }
    return fitFrame(points,aspect,.66,38,{left:.015,right:.985,top:.08,bottom:aspect>.52?.76:.81},.31);
  }
  // Top of her head when she stands straight, not only the bill.
  return fitFrame([...cards,...pile,[-.134,.245,-.326]],aspect,.66,38,{left:.02,right,top:.03,bottom:.915},.42);
}

/** Cards laid, to be turned and read: the spread itself fills the free part of
 * the window, seen from high enough that the far row is as readable as the
 * near one. The animated turn has its own wider composition. */
export function readingFrame(aspect:number,m:CardMetrics,plan:TablePlan,right=.74):Frame {
  const cards=cardCorners(plan.slots,m);
  // A phone lying down has no height left for Squiky; a desktop does.
  const portrait=aspect<1,low=right<.7,bottom=portrait?(aspect>.52?.76:.82):.98;
  // A steeper view fills the gap above the nine without shrinking the far row.
  if(portrait&&plan.slots.length===9){
    return fitFrame(cards,aspect,.96,34,{left:.025,right:.975,top:.12,bottom:bottom-.015},.27);
  }
  const rows=Math.max(...cards.map(p=>p[2]))-Math.min(...cards.map(p=>p[2]))>.2;
  const at=(top:number)=>portrait
    ?fitFrame(cards,aspect,.72,34,{left:.016,right:.984,top,bottom},.27)
    :low?fitFrame(cards,aspect,.86,34,{left:.04,right,top,bottom},.36)
    :fitFrame(cards,aspect,rows?.74:.64,40,{left:.04,right,top,bottom},rows?.33:.44);
  const away=(f:Frame)=>Math.hypot(...f.position.map((v,i)=>v-f.look[i]!));
  // Rest the spread as low as it goes without shrinking: what is left above
  // belongs to Squiky.
  const least=portrait?.14:low?.10:.18,largest=at(least);
  for(let top=.66;top>least;top-=.04){
    const frame=at(top);
    if(away(frame)<away(largest)*1.015)return frame;
  }
  return largest;
}

/** One stable composition from approach through release. Use the actual
 * start and the perch behind the chosen corner, not an idle pose estimate. */
export function turnReadingFrame(aspect:number,m:CardMetrics,plan:TablePlan,
  start:{x:number;z:number},target:{x:number;z:number},right:number,wings=false):Frame {
  const portrait=aspect<1;
  const points=cardCorners(plan.slots,m);
  const reachZ=target.z-m.height/2-.142;
  for(const [x,z] of [[start.x,start.z],[target.x-.08,reachZ],[target.x-.098,reachZ-.041]] as const){
    for(const dx of [-.065,.085])for(const dz of [-.07,.08])points.push([x+dx,.258,z+dz]);
  }
  // Open wings reach higher and wider than the bird at work.
  if(wings)for(const dx of [-.13,.17])points.push([start.x+dx,.335,start.z]);
  return fitFrame(points,aspect,portrait?.58:.57,44,
    portrait?{left:.025,right:.975,top:.09,bottom:aspect>.52?.74:.80}
      :{left:.035,right,top:.105,bottom:.955},.38);
}

/** One shared clock for the perspective change and the outgoing shot.
 * The old image clears early, while the two card grids still coincide. */
export function readingTransition(ms:number){
  const u=Math.max(0,Math.min(1,ms/420));
  const f=Math.max(0,Math.min(1,ms/135));
  return {travel:u*u*u*(10+u*(-15+6*u)),opacity:1-f*f*(3-2*f)};
}
