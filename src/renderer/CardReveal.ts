import * as THREE from 'three';
import type {CardMetrics} from './TableLayout.ts';

export const CARD_REVEAL_DURATION=.64;
export interface RevealOrigin {position:THREE.Vector3;rotation:THREE.Quaternion}
export interface RevealPose {position:THREE.Vector3;rotation:THREE.Quaternion;bend:number;done:boolean}
const ease=(t:number)=>t*t*t*(t*(t*6-15)+10);

/** Exact oriented-box support height, including a scaled cardstock edge.
 * An actual corner, not an arbitrary sine height, determines clearance. */
export function cardSupportHeight(rotation:THREE.Quaternion,m:CardMetrics,scale=1):number{
  const {x:a,y:b,z:c,w:d}=rotation;
  const x=2*(a*b+d*c),y=1-2*(a*a+c*c),z=2*(b*c-d*a);
  return (Math.abs(x)*m.width+Math.abs(y)*m.thickness+Math.abs(z)*m.height)*scale*.5;
}

/** One continuous turn from the actual current transform, followed by a
 * precise landing. A reversed card naturally rolls over its short edge.
 * No spring or second interpolation is applied to this curve at runtime. */
export function sampleCardReveal(
  origin:RevealOrigin,target:RevealOrigin,m:CardMetrics,scale:number,progress:number,
):RevealPose{
  const t=THREE.MathUtils.clamp(progress,0,1),q=ease(t);
  if(t===1)return {position:target.position.clone(),rotation:target.rotation.clone(),bend:0,done:true};
  const rotation=origin.rotation.clone().slerp(target.rotation,q);
  const position=origin.position.clone().lerp(target.position,q);
  const arch=Math.sin(Math.PI*q)**2,bend=.0014*arch;
  const clothY=target.position.y-m.thickness*scale*.5;
  // The short extra lift protects the flexing paper and gives a gentle
  // free-air arc rather than scraping its entire edge across the linen.
  position.y=Math.max(position.y,clothY+cardSupportHeight(rotation,m,scale))+.009*scale*arch;
  return {position,rotation,bend,done:false};
}
