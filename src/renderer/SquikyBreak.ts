import {Vector3,MathUtils} from 'three';
import {SQUIKY_PERCH as home} from './SquikyMotion.ts';
import {CLOTH_SURFACE} from './TableLayout.ts';
import type {DealPose} from './SquikyDeal.ts';

const ease=(t:number,a:number,b:number)=>MathUtils.smoothstep(t,a,b);
export const kernels=[
  {yaw:-.11,reach:.158,hit:.86},
  {yaw:.09,reach:.171,hit:1.55},
  {yaw:.01,reach:.145,hit:2.35},
] as const;
export const mealDuration=3.14;
const height=CLOTH_SURFACE+.0024;
export function seedPosition(i:number,t:number){
  const k=kernels[i]!,a=home.yaw+k.yaw;
  const drop=ease(t,i*.065,.32+i*.065);
  return new Vector3(home.x+k.reach*Math.sin(a)+.045*(1-drop),
    height+.075*(1-drop)+.007*Math.sin(Math.PI*ease(t,.32+i*.065,.46+i*.065)),
    home.z+k.reach*Math.cos(a)+.085*(1-drop));
}

/** The beak reaches a different kernel on each stroke. Between strokes the
 * head lifts before changing direction, with a longer final swallow. */
export function peckPose(t:number):DealPose {
  const i=t<1.17?0:t<1.91?1:2;
  const k=kernels[i]!,hit=k.hit;
  const dip=ease(t,hit-.25,hit)*(1-ease(t,hit+.055,hit+.30));
  const inspect=ease(t,.2,.48)*(1-ease(t,2.52,2.97));
  const turn=kernels[0].yaw+(kernels[1].yaw-kernels[0].yaw)*ease(t,.98,1.31)
    +(kernels[2].yaw-kernels[1].yaw)*ease(t,1.69,2.09);
  const mid=.155-.060*inspect;
  return {phase:'inspect',root:new Vector3(home.x,home.y,home.z),yaw:home.yaw,
    forward:.128+(k.reach-.128)*dip,gripY:mid+(height-mid)*dip,
    jaw:.17*ease(t,hit-.18,hit-.04)*(1-ease(t,hit-.04,hit+.035)),
    lookYaw:turn*inspect,lookRoll:.21*ease(t,.16,.41)*(1-ease(t,.45,.69)),
    entryBlend:ease(t,0,.33),blink:ease(t,2.68,2.76)*(1-ease(t,2.76,2.86)),
    walk:0,distance:0,attached:false,placed:false,done:t>=mealDuration};
}

/** Signed weight transfer. Change supporting foot only between naps. */
export function napAt(seconds:number){
  const t=seconds%45;
  return (Math.floor(seconds/45)%2?-1:1)*ease(t,20,21.6)*(1-ease(t,34,35.6));
}
