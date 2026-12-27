import * as THREE from 'three';
import {SQUIKY_PERCH} from './SquikyMotion.ts';
import {sampleGait,type FootContact,type GaitKey} from './SquikyGait.ts';

const PI=Math.PI, reach=.165, carryReach=.128, carryY=.155, LANE=-.262;
export type DealPhase='prepare'|'approach'|'inspect'|'lower'|'grasp'|'peel'|'lift'|'carry'|'place'|'settle'|'release'|'check'|'recover';
export interface DealPose {
  phase:DealPhase; root:THREE.Vector3; yaw:number; forward:number; gripY:number;
  jaw:number; walk:number; distance:number; attached:boolean; placed:boolean; done:boolean;
  feet?:[FootContact,FootContact]; gaitPhase?:number; blink?:number; cardPitch?:number;
  entryBlend?:number; lookYaw?:number; lookRoll?:number; breath?:number; ruffle?:number;
}
interface Key {root:THREE.Vector3;yaw:number;forward:number;gripY:number;jaw:number;pitch:number;lookYaw:number;lookRoll:number}
interface Segment {phase:DealPhase;from:Key;to:Key;duration:number;distance:number;attached:boolean;placed:boolean;route?:Route;mid?:Partial<Key>}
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
const PACE=.50,TURN_RATE=5,CADENCE=4.3,RAMP=.20;
/** A curved walk. Corners are rounded and the body turns while it advances,
 * so a whole crossing has one start and one stop. Time is shared between
 * distance and rotation: tight turns slow the bird down by themselves. */
class Route {
  private readonly keys:GaitKey[]=[];
  private readonly clock:number[]=[0];
  readonly duration:number;
  readonly cycles:number;
  readonly length:number;
  constructor(points:THREE.Vector3[],startYaw:number,endYaw:number) {
    const line=[points[0]!.clone()];
    for(let i=1;i<points.length-1;i++){
      const p=points[i]!,before=points[i-1]!.clone().sub(p),after=points[i+1]!.clone().sub(p);
      const r=Math.min(.10,before.length()*.5,after.length()*.5);
      const a=p.clone().addScaledVector(before.normalize(),r),b=p.clone().addScaledVector(after.normalize(),r);
      for(let k=0;k<=12;k++){
        const t=k/12;
        line.push(a.clone().multiplyScalar((1-t)**2).addScaledVector(p,2*t*(1-t)).addScaledVector(b,t*t));
      }
    }
    line.push(points[points.length-1]!.clone());
    const curve:number[]=[0];
    for(let i=1;i<line.length;i++)curve.push(curve[i-1]!+line[i]!.distanceTo(line[i-1]!));
    const total=this.length=curve[curve.length-1]!,N=96;
    const along=(d:number)=>{
      let i=1;while(i<line.length-1&&curve[i]!<d)i++;
      const span=curve[i]!-curve[i-1]!;
      return line[i-1]!.clone().lerp(line[i]!,span>0?THREE.MathUtils.clamp((d-curve[i-1]!)/span,0,1):1);
    };
    // Unwrapped headings: never spin the long way when facing backwards.
    const heading:number[]=[];
    let last=startYaw;
    for(let i=0;i<=N;i++){
      const d=total*i/N,step=along(Math.min(total,d+.02)).sub(along(Math.max(0,d-.02)));
      last+=angle(last,Math.atan2(step.x,step.z));
      heading.push(last);
    }
    const arrival=last+angle(last,endYaw),blend=Math.min(.13,total*.5);
    for(let i=0;i<=N;i++){
      const d=total*i/N;
      const leave=smooth(Math.min(1,d/blend)),land=smooth(Math.min(1,(total-d)/blend));
      const yaw=arrival+((startYaw+(heading[i]!-startYaw)*leave)-arrival)*land;
      this.keys.push({root:along(d),yaw});
      if(i)this.clock.push(this.clock[i-1]!+total/N/PACE+Math.abs(yaw-this.keys[i-1]!.yaw)/TURN_RATE);
    }
    const walk=this.clock[N]!;
    this.duration=walk+RAMP;
    this.cycles=Math.max(1,Math.round(walk*CADENCE));
  }
  /** Constant pace between a short start and a short stop. */
  progress(time:number):number {
    const T=this.duration,t=THREE.MathUtils.clamp(time,0,T);
    if(t<RAMP)return t*t/(2*RAMP*(T-RAMP));
    if(t>T-RAMP)return 1-(T-t)**2/(2*RAMP*(T-RAMP));
    return (t-RAMP/2)/(T-RAMP);
  }
  keyAt=(progress:number):GaitKey=>{
    const target=THREE.MathUtils.clamp(progress,0,1)*this.clock[this.clock.length-1]!;
    let i=1;while(i<this.clock.length-1&&this.clock[i]!<target)i++;
    const a=this.keys[i-1]!,b=this.keys[i]!,span=this.clock[i]!-this.clock[i-1]!;
    const q=span>0?THREE.MathUtils.clamp((target-this.clock[i-1]!)/span,0,1):1;
    return {root:a.root.clone().lerp(b.root,q),yaw:a.yaw+(b.yaw-a.yaw)*q};
  };
}
/** Pigeons hold the head still in space, then throw it forward: one long hold
 * and one quick thrust for each step. Zero mean, continuous. */
function headBob(phase:number):number {
  const u=(phase/PI)%1;
  return u<.68?1-2*u/.68:-1+2*smooth((u-.68)/.32);
}
/** A sequence of keyed gestures and curved walks, sampled at any time. */
class Performance {
  protected segments:Segment[]=[];
  protected at!:Key;
  protected distance=0;
  protected cardHeight=.098;
  get duration():number {return this.segments.reduce((sum,s)=>sum+s.duration,0)}
  protected add(phase:DealPhase,patch:Partial<Key>,duration:number,attached:boolean,placed:boolean) {
    const next={...this.at,...patch};
    this.segments.push({phase,from:this.at,to:next,duration,distance:this.distance,attached,placed});
    this.at=next;
  }
  protected walk(via:THREE.Vector3[],root:THREE.Vector3,yaw:number,phase:DealPhase,attached:boolean,placed:boolean,
    mid:Partial<Key>,end:Partial<Key>) {
    // Waypoints on top of each other add no corner.
    const points=[this.at.root,...via,root].filter((p,i,all)=>i===0||p.distanceTo(all[i-1]!)>.012);
    if(points.length<2)points.push(root);
    points[points.length-1]=root;
    const route=new Route(points,this.at.yaw,yaw);
    const next={...this.at,...mid,...end,root:root.clone(),yaw};
    this.segments.push({phase,from:this.at,to:next,mid,duration:route.duration,distance:this.distance,attached,placed,route});
    this.distance+=route.length;this.at=next;
  }
  sample(time:number):DealPose {
    let elapsed=Math.max(0,time);
    for(let i=0;i<this.segments.length;i++){
      const s=this.segments[i]!,last=i===this.segments.length-1;
      if(elapsed<s.duration||last){
        const t=Math.min(1,elapsed/s.duration),q=smooth(t);
        const progress=s.route?s.route.progress(elapsed):q;
        const place=s.route?s.route.keyAt(progress):{root:s.from.root,yaw:s.from.yaw};
        // On a walk, head and card settle early and prepare the arrival late.
        const settleIn=s.route?smooth(Math.min(1,elapsed/Math.min(.42,s.duration*.45))):0;
        const prepare=s.route?smooth(THREE.MathUtils.clamp(1-(s.duration-elapsed)/Math.min(.42,s.duration*.45),0,1)):0;
        const value=(name:'forward'|'gripY'|'jaw'|'pitch'|'lookYaw'|'lookRoll')=>{
          if(!s.route)return s.from[name]+(s.to[name]-s.from[name])*q;
          const cruise=s.mid?.[name]??s.to[name],a=s.from[name]+(cruise-s.from[name])*settleIn;
          return a+(s.to[name]-a)*prepare;
        };
        const gait=sampleGait(s.from,s.to,progress,s.route);
        // Head stabilizes against the moving feet. The small bob is zero at
        // every stationary key, especially pickup and release.
        const translating=!!s.route;
        const bob=gait.activity*(s.attached?.0018:.003)*Math.sin(gait.phase*2);
        const headStep=translating?gait.activity*(s.attached?.0022:.0115)*headBob(gait.phase):0;
        const blinkCycle=(Math.max(0,time)+.27)%3.4;
        const blink=gait.activity>0&&blinkCycle<.18?Math.sin(PI*blinkCycle/.18)**2*Math.min(1,gait.activity*2):0;
        // A held sheet hangs slightly under its weight. At the two
        // contact phases, solve the pitch from the edge height so the
        // opposite edge remains on the source/target plane.
        let tilt=value('pitch'),forward=value('forward');
        if(s.phase==='peel'||s.phase==='settle'){
          const edgeHeight=s.phase==='peel'?s.from.gripY:s.to.gripY;
          const relative=value('gripY')-edgeHeight;
          tilt=Math.asin(THREE.MathUtils.clamp(relative/this.cardHeight,0,1));
          forward=reach+this.cardHeight*(1-Math.cos(tilt));
        }else if(s.phase==='carry'){
          tilt+=.028*gait.activity*Math.sin(gait.phase);
        }
        // Look into the curve before the body follows. Never rotate the gaze
        // independently when the bill holds the card.
        const ahead=s.route&&!s.attached?s.route.keyAt(progress+.12).yaw-place.yaw:0;
        const lead=THREE.MathUtils.clamp(ahead*.45,-.34,.34)*gait.activity;
        return {phase:s.phase,root:place.root.clone(),yaw:place.yaw,
          forward:forward+headStep+bob*.30,gripY:value('gripY')+bob,
          jaw:value('jaw'),walk:gait.activity,feet:gait.feet,gaitPhase:gait.phase,blink,cardPitch:tilt,
          entryBlend:smooth(Math.min(1,Math.max(0,time)/.26)),
          // Only the local chest surface breathes, even if a card is held.
          // The contact solver, rigid skull and feet remain unchanged.
          breath:.0065*Math.sin(Math.max(0,time)*2.7),
          lookYaw:value('lookYaw')+lead,lookRoll:value('lookRoll'),
          distance:s.distance+(s.route?.length??0)*progress,
          attached:s.attached,placed:s.placed,done:last&&time>=this.duration-1e-8};
      }
      elapsed-=s.duration;
    }
    throw new Error('Empty Squiky deal');
  }
}
/** Back to the perch by itself, once the cards no longer need the pigeon. */
export class SquikyHome extends Performance {
  constructor(start:THREE.Vector3,startYaw:number){
    super();
    this.at={root:start.clone(),yaw:startYaw,forward:carryReach,gripY:carryY,jaw:0,pitch:0,lookYaw:0,lookRoll:0};
    this.walk([],new THREE.Vector3(SQUIKY_PERCH.x,SQUIKY_PERCH.y,SQUIKY_PERCH.z),SQUIKY_PERCH.yaw,'recover',false,true,{},{});
  }
}
/**
 * One continuous performed deal. The edge grip is the same local point from
 * pickup to release. Cards come in reading order, so the
 * last row is laid from above the first one, walking on its cards.
 * Movement is kinematic, not a rigid-body or obstacle simulation.
 */
export class SquikyDeal extends Performance {
  constructor(start:THREE.Vector3,startYaw:number,sourceGrip:THREE.Vector3,sourceYaw:number,
    targetGrip:THREE.Vector3,targetYaw:number,last:boolean,cardHeight=.098,footLift=0,lane=LANE) {
    super();
    this.cardHeight=cardHeight;
    this.at={root:start.clone(),yaw:startYaw,forward:carryReach,gripY:carryY,jaw:0,pitch:0,lookYaw:0,lookRoll:0};
    const pick=contactRoot(sourceGrip,sourceYaw),drop=contactRoot(targetGrip,targetYaw);
    drop.y+=footLift;
    const edgeLift=.010;
    const edgePitch=Math.asin(edgeLift/cardHeight);
    const edgeReach=reach+cardHeight*(1-Math.cos(edgePitch));
    const side=targetGrip.x<-.045?-1:1;
    // A lateral aisle between pile and spread. Feet keep their height over
    // laid paper until the aisle is reached.
    const waypoint=(x:number,z:number,lift=0)=>new THREE.Vector3(x,SQUIKY_PERCH.y+lift,z);
    const startLift=start.y-SQUIKY_PERCH.y;
    this.walk([waypoint(lane,start.z,startLift),waypoint(lane,pick.z,startLift)],pick,sourceYaw,'approach',false,false,
      {forward:carryReach,gripY:carryY,lookYaw:0,lookRoll:0},{forward:.158,gripY:sourceGrip.y+.118});
    // A lateral-eyed bird first studies the edge, then aligns the bill.
    this.add('inspect',{gripY:sourceGrip.y+.100,lookYaw:side*.16,lookRoll:side*.18},.15,false,false);
    this.add('lower',{forward:reach,gripY:sourceGrip.y,jaw:.20,lookYaw:0,lookRoll:0},.25,false,false);
    // The card remains on the pile while the mandibles close.
    this.add('grasp',{jaw:0},.08,false,false);
    // Lift just the gripped edge; the far edge stays on the pile.
    this.add('peel',{forward:edgeReach,gripY:sourceGrip.y+edgeLift,pitch:edgePitch},.11,true,false);
    this.add('lift',{forward:reach-.004,gripY:sourceGrip.y+.055,pitch:.19},.14,true,false);
    // The first steps finish the lift and the last ones begin the deposit.
    this.walk([waypoint(lane,pick.z),waypoint(lane,drop.z,footLift)],drop,targetYaw,'carry',true,false,
      {forward:carryReach,gripY:carryY,pitch:.19},{forward:reach-.006,gripY:targetGrip.y+.062,pitch:.19});
    // Lower onto the far edge, flatten the last centimetre, then release.
    this.add('place',{forward:edgeReach,gripY:targetGrip.y+edgeLift,pitch:edgePitch},.20,true,false);
    this.add('settle',{forward:reach,gripY:targetGrip.y,pitch:0},.12,true,false);
    this.add('release',{jaw:.24},.08,false,true);
    this.add('check',{forward:.158,gripY:targetGrip.y+.122,jaw:0,lookYaw:-side*.12,lookRoll:-side*.16},.20,false,true);
    if(last){
      // Return to the original perch behind the completed spread.
      const home=waypoint(SQUIKY_PERCH.x,SQUIKY_PERCH.z);
      this.walk([],home,SQUIKY_PERCH.yaw,'recover',false,true,
        {forward:carryReach,gripY:carryY,lookYaw:0,lookRoll:0},{});
    }
  }
}
