import * as THREE from 'three';
import {SQUIKY_PERCH} from './SquikyMotion.ts';
import {sampleGait,type FootContact} from './SquikyGait.ts';

const PI=Math.PI, reach=.147, carryReach=.128, carryY=.155, lane=-.262;
export type DealPhase='prepare'|'approach'|'inspect'|'lower'|'grasp'|'peel'|'lift'|'carry'|'place'|'settle'|'release'|'check'|'recover';
export interface DealPose {
  phase:DealPhase; root:THREE.Vector3; yaw:number; forward:number; gripY:number;
  jaw:number; walk:number; distance:number; attached:boolean; placed:boolean; done:boolean;
  feet?:[FootContact,FootContact]; gaitPhase?:number; blink?:number; cardPitch?:number;
  entryBlend?:number; lookYaw?:number; lookRoll?:number; breath?:number; ruffle?:number;
}
interface Key {root:THREE.Vector3;yaw:number;forward:number;gripY:number;jaw:number;pitch:number;lookYaw:number;lookRoll:number}
interface Segment {phase:DealPhase;from:Key;to:Key;duration:number;distance:number;attached:boolean;placed:boolean}
const smooth=(t:number)=>t*t*(3-2*t);
const angle=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const direction=(yaw:number)=>new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw));
export const cardGripLocal=(height:number)=>new THREE.Vector3(0,0,-height*.5);
export function gripForCard(center:THREE.Vector3,rotation:THREE.Quaternion,height:number){
  return cardGripLocal(height).applyQuaternion(rotation).add(center);
}
export function cardRotationForYaw(yaw:number,pitch=0):THREE.Quaternion {
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch,yaw,PI,'YXZ'));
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
  private readonly cardHeight:number;
  constructor(start:THREE.Vector3,startYaw:number,sourceGrip:THREE.Vector3,sourceYaw:number,
    targetGrip:THREE.Vector3,targetYaw:number,last:boolean,cardHeight=.098) {
    this.cardHeight=cardHeight;
    this.at={root:start.clone(),yaw:startYaw,forward:carryReach,gripY:carryY,jaw:0,pitch:0,lookYaw:0,lookRoll:0};
    const pickupYaw=sourceYaw,dropYaw=targetYaw;
    const pick=contactRoot(sourceGrip,pickupYaw),drop=contactRoot(targetGrip,dropYaw);
    const edgeLift=.010;
    const edgePitch=Math.asin(edgeLift/cardHeight);
    const edgeReach=reach+cardHeight*(1-Math.cos(edgePitch));
    const side=targetGrip.x<-.045?-1:1;
    // The first stationary beat also blends from the actual idle pose.
    this.add('prepare',{},.18,false,false,false);
    // A lateral aisle between pile and spread. No need to traverse any laid row.
    const waypoint=(x:number,z:number)=>new THREE.Vector3(x,SQUIKY_PERCH.y,z);
    this.walkTo(waypoint(lane,start.z),'approach',false,false);
    this.walkTo(waypoint(lane,pick.z),'approach',false,false);
    this.walkTo(pick,'approach',false,false);
    this.turnTo(pickupYaw,'approach',false,false);
    // A lateral-eyed bird first studies the edge, then aligns the bill.
    this.add('inspect',{forward:.145,gripY:sourceGrip.y+.103,lookYaw:side*.16,lookRoll:side*.18},.19,false,false,false);
    this.add('lower',{forward:reach,gripY:sourceGrip.y,jaw:.20,lookYaw:0,lookRoll:0},.32,false,false,false);
    // The card remains on the pile while the mandibles close.
    this.add('grasp',{jaw:0},.11,false,false,false);
    // Lift just the gripped edge; the far edge stays on the pile.
    this.add('peel',{forward:edgeReach,gripY:sourceGrip.y+edgeLift,pitch:edgePitch},.14,false,true,false);
    this.add('lift',{forward:carryReach,gripY:carryY,pitch:.19},.27,false,true,false);
    this.walkTo(waypoint(lane,pick.z),'carry',true,false);
    this.walkTo(waypoint(lane,drop.z),'carry',true,false);
    this.walkTo(drop,'carry',true,false);
    this.turnTo(dropYaw,'carry',true,false);
    // Lower onto the far edge, flatten the last centimetre, then release.
    this.add('place',{forward:edgeReach,gripY:targetGrip.y+edgeLift,pitch:edgePitch},.28,false,true,false);
    this.add('settle',{forward:reach,gripY:targetGrip.y,pitch:0},.15,false,true,false);
    this.add('release',{jaw:.24},.11,false,false,true);
    this.add('check',{forward:.150,gripY:targetGrip.y+.130,jaw:0,lookYaw:-side*.12,lookRoll:-side*.16},.22,false,false,true);
    this.add('recover',{forward:carryReach,gripY:carryY,lookYaw:0,lookRoll:0},.18,false,false,true);
    if(last){
      // Retreat behind the completed spread and return to the original perch.
      this.walkTo(waypoint(lane,drop.z),'recover',false,true);
      this.walkTo(waypoint(lane,SQUIKY_PERCH.z),'recover',false,true);
      this.walkTo(waypoint(SQUIKY_PERCH.x,SQUIKY_PERCH.z),'recover',false,true);
      this.turnTo(SQUIKY_PERCH.yaw,'recover',false,true);
    }
    this.duration=this.segments.reduce((sum,s)=>sum+s.duration,0);
  }
  private add(phase:DealPhase,patch:Partial<Key>,duration:number,_moving:boolean,attached:boolean,placed:boolean) {
    const next={...this.at,...patch};
    this.segments.push({phase,from:this.at,to:next,duration,distance:this.distance,attached,placed});
    this.distance+=this.at.root.distanceTo(next.root);this.at=next;
  }
  private turnTo(yaw:number,phase:DealPhase,attached:boolean,placed:boolean) {
    const turn=Math.abs(angle(this.at.yaw,yaw));
    if(turn>.01)this.add(phase,{yaw},.12+turn*.18,false,attached,placed);
  }
  private walkTo(root:THREE.Vector3,phase:DealPhase,attached:boolean,placed:boolean) {
    const delta=root.clone().sub(this.at.root),dist=delta.length();
    if(dist<.004)return;
    const yaw=Math.atan2(delta.x,delta.z);
    this.turnTo(yaw,phase,attached,placed);
    this.add(phase,{root,yaw},Math.max(.18,dist/.37),true,attached,placed);
  }
  sample(time:number):DealPose {
    let elapsed=Math.max(0,time);
    for(let i=0;i<this.segments.length;i++){
      const s=this.segments[i]!,last=i===this.segments.length-1;
      if(elapsed<s.duration||last){
        const t=Math.min(1,elapsed/s.duration),q=smooth(t);
        const lerp=(a:number,b:number)=>a+(b-a)*q;
        const gait=sampleGait(s.from,s.to,q);
        // Head stabilizes against the moving feet. The small bob is zero at
        // every stationary key, especially pickup and release.
        const translating=s.from.root.distanceToSquared(s.to.root)>.000016;
        const bob=gait.activity*(s.attached?.0018:.003)*Math.sin(gait.phase*2);
        // Pigeons alternate a head hold and a short forward thrust in a
        // translating step. Reduce that travel when the bill holds paper,
        // and don't thrust forward during a turn on the same spot.
        const headStep=translating?-gait.activity*(s.attached?.0014:.0045)*Math.sin(gait.phase*2):0;
        const blinkCycle=(Math.max(0,time)+.27)%3.4;
        const blink=gait.activity>0&&blinkCycle<.18?Math.sin(PI*blinkCycle/.18)**2*Math.min(1,gait.activity*2):0;
        // A held sheet hangs slightly under its weight. At the two
        // contact phases, solve the pitch from the edge height so the
        // opposite edge remains on the source/target plane.
        let tilt=lerp(s.from.pitch,s.to.pitch),forward=lerp(s.from.forward,s.to.forward);
        if(s.phase==='peel'||s.phase==='settle'){
          const edgeHeight=s.phase==='peel'?s.from.gripY:s.to.gripY;
          const relative=lerp(s.from.gripY,s.to.gripY)-edgeHeight;
          tilt=Math.asin(THREE.MathUtils.clamp(relative/this.cardHeight,0,1));
          forward=reach+this.cardHeight*(1-Math.cos(tilt));
        }else if(s.phase==='carry'){
          tilt+=.028*gait.activity*Math.sin(gait.phase);
        }
        // Look slightly ahead of an in-place turn before the body catches up.
        // Never rotate the gaze independently when the bill holds the card.
        const turning=angle(s.from.yaw,s.to.yaw);
        const lead=!s.attached&&!translating?Math.sin(PI*q)*THREE.MathUtils.clamp(turning*.22,-.26,.26):0;
        return {phase:s.phase,root:s.from.root.clone().lerp(s.to.root,q),
          yaw:s.from.yaw+angle(s.from.yaw,s.to.yaw)*q,
          forward:forward+headStep+bob*.30,gripY:lerp(s.from.gripY,s.to.gripY)+bob,
          jaw:lerp(s.from.jaw,s.to.jaw),walk:gait.activity,feet:gait.feet,gaitPhase:gait.phase,blink,cardPitch:tilt,
          entryBlend:s.phase==='prepare'?q:1,
          // Only the local chest surface breathes, even if a card is held.
          // The contact solver, rigid skull and feet remain unchanged.
          breath:.0065*Math.sin(Math.max(0,time)*2.7),
          lookYaw:lerp(s.from.lookYaw,s.to.lookYaw)+lead,lookRoll:lerp(s.from.lookRoll,s.to.lookRoll),
          distance:s.distance+s.from.root.distanceTo(s.to.root)*q,
          attached:s.attached,placed:s.placed,done:last&&time>=this.duration-1e-8};
      }
      elapsed-=s.duration;
    }
    throw new Error('Empty Squiky deal');
  }
}
