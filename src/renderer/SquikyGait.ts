import * as THREE from 'three';
import {SQUIKY_PERCH} from './SquikyMotion.ts';

const PI=Math.PI, SCALE=SQUIKY_PERCH.scale;
const REST=[
  {x:-.022,y:.056,z:.005,yaw:-.12},
  {x:.022,y:.056,z:-.004,yaw:.10},
] as const;
export type FootIndex=0|1;
export interface FootContact {position:THREE.Vector3; yaw:number; planted:boolean}
export interface GaitPose {
  feet:[FootContact,FootContact]; phase:number; activity:number;
}
export interface GaitKey {root:THREE.Vector3; yaw:number}
const ease=(t:number)=>t*t*(3-2*t);
const arc=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const axis=new THREE.Vector3(0,1,0);

export function restFoot(key:GaitKey,index:FootIndex):FootContact {
  const b=REST[index];
  return {position:new THREE.Vector3(b.x,b.y,b.z).multiplyScalar(SCALE)
    .applyAxisAngle(axis,key.yaw).add(key.root),yaw:key.yaw+b.yaw,planted:true};
}
export function localRestFoot(index:FootIndex){return REST[index]}

/** A deterministic footfall plan. Stance anchors are world-space constants,
 * including during in-place turns. The swing phase alone moves a toe.
 * Each movement starts and ends on the same neutral foot offsets so adjacent
 * segments connect without teleporting an ankle. */
export interface GaitRoute {keyAt:(progress:number)=>GaitKey;cycles:number}
export function sampleGait(from:GaitKey,to:GaitKey,progress:number,route?:GaitRoute):GaitPose {
  const q=THREE.MathUtils.clamp(progress,0,1);
  const dist=from.root.distanceTo(to.root),turn=arc(from.yaw,to.yaw);
  const cycles=route?.cycles??Math.max(1,Math.ceil(dist/.078),Math.ceil(Math.abs(turn)/.48));
  const moving=!!route||dist>.001||Math.abs(turn)>.018;
  const keyAt=route?.keyAt??((p:number):GaitKey=>({
    root:from.root.clone().lerp(to.root,p),
    yaw:from.yaw+turn*p,
  }));
  const result=(index:FootIndex):FootContact=>{
    if(!moving)return restFoot(from,index);
    const atEnd=restFoot(to,index);
    if(q>=1)return atEnd;
    // Alternating half-strides, with a small double-support interval at
    // both ends of each swing. Last swing lands on exact end stance.
    let anchor=restFoot(from,index);
    const stepWidth=1/(cycles*2);
    for(let i=0;i<cycles;i++){
      const segmentStart=(2*i+index)*stepWidth;
      const start=segmentStart+.06*stepWidth;
      const end=segmentStart+.93*stepWidth;
      const target=i===cycles-1?atEnd:restFoot(keyAt(Math.min(1,end+stepWidth*.5)),index);
      if(q<start)return anchor;
      if(q<end){
        const t=(q-start)/(end-start),p=ease(t);
        const point=anchor.position.clone().lerp(target.position,p);
        point.y+=.014*Math.pow(Math.sin(PI*t),1.25);
        return {position:point,yaw:anchor.yaw+arc(anchor.yaw,target.yaw)*p,planted:false};
      }
      anchor=target;
    }
    return anchor;
  };
  return {feet:[result(0),result(1)],phase:q*cycles*2*PI,
    activity:moving?Math.min(1,Math.sin(PI*q)*4):0};
}
