import * as THREE from 'three';
import {SQUIKY_PERCH} from './SquikyMotion.ts';

const PI=Math.PI, reach=.19, carryReach=.14, carryY=.155, lane=-.22;
export type DealPhase='approach'|'lower'|'grasp'|'lift'|'carry'|'place'|'release'|'recover';
export interface DealPose {
  phase:DealPhase; root:THREE.Vector3; yaw:number; forward:number; gripY:number;
  jaw:number; walk:number; distance:number; attached:boolean; placed:boolean; done:boolean;
}
interface Key {root:THREE.Vector3;yaw:number;forward:number;gripY:number;jaw:number}
interface Segment {phase:DealPhase;from:Key;to:Key;duration:number;moving:boolean;distance:number;attached:boolean;placed:boolean}
const smooth=(t:number)=>t*t*(3-2*t);
const angle=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const direction=(yaw:number)=>new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw));
export const cardGripLocal=(height:number)=>new THREE.Vector3(0,0,-height*.5);
export function gripForCard(center:THREE.Vector3,rotation:THREE.Quaternion,height:number){
  return cardGripLocal(height).applyQuaternion(rotation).add(center);
}
export function cardRotationForYaw(yaw:number):THREE.Quaternion {
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(0,yaw,PI));
}
function contactRoot(grip:THREE.Vector3,yaw:number) {
  const pos=grip.clone().addScaledVector(direction(yaw),-reach);pos.y=SQUIKY_PERCH.y;return pos;
}
/**
 * One continuous performed deal. The edge grip is the same local point from
 * pickup to release. Behind-row staging keeps feet off earlier rows.
 * Movement is kinematic, not a rigid-body or obstacle simulation.
 */
export class SquikyDeal {
  private segments:Segment[]=[];
  readonly duration:number;
  private at:Key;
  private distance=0;
  constructor(start:THREE.Vector3,startYaw:number,sourceGrip:THREE.Vector3,sourceYaw:number,
    targetGrip:THREE.Vector3,targetYaw:number,last:boolean) {
    this.at={root:start.clone(),yaw:startYaw,forward:carryReach,gripY:carryY,jaw:0};
    const pickupYaw=sourceYaw,dropYaw=targetYaw;
    const pick=contactRoot(sourceGrip,pickupYaw),drop=contactRoot(targetGrip,dropYaw);
    // A lateral aisle between pile and spread. No need to traverse any laid row.
    const waypoint=(x:number,z:number)=>new THREE.Vector3(x,SQUIKY_PERCH.y,z);
    this.walkTo(waypoint(lane,start.z),'approach',false,false);
    this.walkTo(waypoint(lane,pick.z),'approach',false,false);
    this.walkTo(pick,'approach',false,false);
    this.add('approach',{yaw:pickupYaw},.20,false,false,false);
    this.add('lower',{forward:reach,gripY:sourceGrip.y,jaw:.20},.36,false,false,false);
    this.add('grasp',{jaw:0},.12,false,true,false);
    this.add('lift',{forward:carryReach,gripY:carryY},.34,false,true,false);
    this.walkTo(waypoint(lane,pick.z),'carry',true,false);
    this.walkTo(waypoint(lane,drop.z),'carry',true,false);
    this.walkTo(drop,'carry',true,false);
    this.add('carry',{yaw:dropYaw},.24,false,true,false);
    this.add('place',{forward:reach,gripY:targetGrip.y},.38,false,true,false);
    this.add('release',{jaw:.24},.14,false,false,true);
    this.add('recover',{forward:carryReach,gripY:carryY,jaw:0},.30,false,false,true);
    if(last){
      // Retreat behind the completed spread and return to the original perch.
      this.walkTo(waypoint(lane,drop.z),'recover',false,true);
      this.walkTo(waypoint(lane,SQUIKY_PERCH.z),'recover',false,true);
      this.walkTo(waypoint(SQUIKY_PERCH.x,SQUIKY_PERCH.z),'recover',false,true);
      this.add('recover',{yaw:SQUIKY_PERCH.yaw},.30,false,false,true);
    }
    this.duration=this.segments.reduce((sum,s)=>sum+s.duration,0);
  }
  private add(phase:DealPhase,patch:Partial<Key>,duration:number,moving:boolean,attached:boolean,placed:boolean) {
    const next={...this.at,...patch};
    this.segments.push({phase,from:this.at,to:next,duration,moving,distance:this.distance,attached,placed});
    this.distance+=this.at.root.distanceTo(next.root);this.at=next;
  }
  private walkTo(root:THREE.Vector3,phase:DealPhase,attached:boolean,placed:boolean) {
    const delta=root.clone().sub(this.at.root),dist=delta.length();
    if(dist<.004)return;
    const yaw=Math.atan2(delta.x,delta.z);
    const turn=Math.abs(angle(this.at.yaw,yaw));
    if(turn>.12)this.add(phase,{yaw},.10+turn*.065,false,attached,placed);
    this.add(phase,{root,yaw},Math.max(.18,dist/.52),true,attached,placed);
  }
  sample(time:number):DealPose {
    let elapsed=Math.max(0,time);
    for(let i=0;i<this.segments.length;i++){
      const s=this.segments[i]!,last=i===this.segments.length-1;
      if(elapsed<s.duration||last){
        const t=Math.min(1,elapsed/s.duration),q=smooth(t);
        const lerp=(a:number,b:number)=>a+(b-a)*q;
        return {phase:s.phase,root:s.from.root.clone().lerp(s.to.root,q),
          yaw:s.from.yaw+angle(s.from.yaw,s.to.yaw)*q,
          forward:lerp(s.from.forward,s.to.forward),gripY:lerp(s.from.gripY,s.to.gripY),
          jaw:lerp(s.from.jaw,s.to.jaw),walk:s.moving?Math.min(1,Math.sin(t*PI)*3):0,
          distance:s.distance+s.from.root.distanceTo(s.to.root)*q,
          attached:s.attached,placed:s.placed,done:last&&time>=this.duration-1e-8};
      }
      elapsed-=s.duration;
    }
    throw new Error('Empty Squiky deal');
  }
}
