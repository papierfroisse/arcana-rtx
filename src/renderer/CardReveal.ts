import * as THREE from 'three';
import type {CardMetrics} from './TableLayout.ts';

export const CARD_REVEAL_DURATION=.64;
/** Turned by Squiky's wings: the paper really takes off before it lands. */
export const GUST_LIFT=.05;
/** Seconds between the beat and the moment the air reaches a card. */
export const gustDelay=(card:{x:number;z:number},bird:{x:number;z:number})=>
  Math.min(.5,Math.max(0,Math.hypot(card.x-bird.x,card.z-bird.z)-.27)*1.05);
export interface RevealOrigin {position:THREE.Vector3;rotation:THREE.Quaternion}
export interface RevealPose {position:THREE.Vector3;rotation:THREE.Quaternion;bend:number;done:boolean}
const LONG_AXIS=new THREE.Vector3(0,0,1);
const ease=(t:number)=>t*t*t*(t*(t*6-15)+10);

/** Exact oriented-box support height, including a scaled cardstock edge.
 * An actual corner, not an arbitrary sine height, determines clearance. */
export function cardSupportHeight(rotation:THREE.Quaternion,m:CardMetrics,scale=1):number{
  const {x:a,y:b,z:c,w:d}=rotation;
  const x=2*(a*b+d*c),y=1-2*(a*a+c*c),z=2*(b*c-d*a);
  return (Math.abs(x)*m.width+Math.abs(y)*m.thickness+Math.abs(z)*m.height)*scale*.5;
}

/** One continuous turn from the actual current transform, followed by a
 * precise landing. Every card, reversed or not, rolls around its long axis
 * and to the same side: the way it turns must not announce what it shows.
 * No spring or second interpolation is applied to this curve at runtime. */
export function sampleCardReveal(
  origin:RevealOrigin,target:RevealOrigin,m:CardMetrics,scale:number,progress:number,gust=false,
):RevealPose{
  const t=THREE.MathUtils.clamp(progress,0,1),q=ease(t);
  if(t===1)return {position:target.position.clone(),rotation:target.rotation.clone(),bend:0,done:true};
  const roll=(angle:number)=>target.rotation.clone().multiply(new THREE.Quaternion().setFromAxisAngle(LONG_AXIS,angle));
  // Whatever the paper was doing at the start (hover, late landing) fades out.
  const offset=roll(Math.PI).invert().multiply(origin.rotation);
  if(offset.w<0)offset.set(-offset.x,-offset.y,-offset.z,-offset.w);
  const rotation=roll(Math.PI*(1-q)).multiply(offset.slerp(new THREE.Quaternion(),q));
  const position=origin.position.clone().lerp(target.position,q);
  const arch=Math.sin(Math.PI*q)**2,bend=(gust?.0042:.0014)*arch;
  const clothY=target.position.y-m.thickness*scale*.5;
  // The short extra lift protects the flexing paper and gives a gentle
  // free-air arc rather than scraping its entire edge across the linen.
  position.y=Math.max(position.y,clothY+cardSupportHeight(rotation,m,scale))+(gust?GUST_LIFT:.009)*scale*arch;
  return {position,rotation,bend,done:false};
}
