import {Vector3,Quaternion} from 'three';
import {sampleGait} from './SquikyGait.ts';
import {SQUIKY_PERCH as home} from './SquikyMotion.ts';
import {cardSurfaceY,type CardMetrics} from './TableLayout.ts';
import type {DealPose} from './SquikyDeal.ts';

export const TURN={touch:1.55,lift:1.68,land:2.55,coo:3.64,end:4.65};
function ease(t:number,a:number,b:number){
  const u=Math.min(1,Math.max(0,(t-a)/(b-a)));
  return u*u*(3-2*u);
}
// The longitudinal edge stays on the cloth. The opposite corner travels
// around it, driving the head and the card from the same world constraint.
export function sampleTurn(t:number,m:CardMetrics){
  const beat=(a:number,b:number)=>ease(t,a,b);
  const x=-.035,z=-.03,y=cardSurfaceY(m.thickness);
  const angle=Math.PI*(1-beat(TURN.lift,TURN.land));
  const rotation=new Quaternion().setFromAxisAngle(new Vector3(0,0,1),angle);
  const corner=new Vector3(m.width/2,0,-m.height/2+.003);
  const center=new Vector3(m.width/2,0,0).applyQuaternion(rotation).add(new Vector3(x,y,z));
  const tip=corner.clone().applyQuaternion(rotation).add(center);
  const start={root:new Vector3(home.x,home.y,home.z),yaw:home.yaw};
  const at={root:new Vector3(x,home.y,tip.z-.133),yaw:0};
  const heading=Math.atan2(at.root.x-start.root.x,at.root.z-start.root.z);
  const face={...start,yaw:heading},arrive={...at,yaw:heading};
  const back={root:at.root.clone().add(new Vector3(0,0,-.071)),yaw:0};
  const [a,b,q]=t<.22?[start,face,beat(0,.22)] as const:
    t<.84?[face,arrive,beat(.22,.84)] as const:
    t<2.89?[arrive,at,beat(.84,1.08)] as const:[at,back,beat(2.89,3.54)] as const;
  const gait=sampleGait(a,b,q),root=a.root.clone().lerp(b.root,q);
  const reach=beat(1.18,TURN.touch)-beat(TURN.land+.08,2.96);
  const inspect=beat(.87,1.1)-beat(1.18,1.49);
  const call=beat(3.55,3.78)-beat(3.88,4.32);
  const attached=t>=TURN.touch&&t<=TURN.land;
  const pose:DealPose={
    phase:t<.84?'approach':t<1.18?'inspect':t<TURN.touch?'lower':attached?'lift':'recover',
    root,yaw:a.yaw+(b.yaw-a.yaw)*q,walk:gait.activity,feet:gait.feet,gaitPhase:gait.phase,distance:0,
    forward:.124+reach*(Math.hypot(tip.x-x,.133)-.124)-.011*call,
    gripY:.155+reach*(tip.y-.155)-.034*inspect+.012*call+.003*gait.activity*Math.sin(gait.phase),
    jaw:.18*(beat(1.28,1.54)-beat(1.55,1.67)+beat(2.55,2.63)-beat(2.63,2.8))+.09*call,
    lookYaw:.33*inspect+.10*beat(3.21,3.6),lookRoll:-.26*inspect+.12*beat(3.35,3.66),
    blink:beat(3.28,3.34)-beat(3.34,3.44),breath:call,attached,placed:t>=TURN.land,done:t>=TURN.end
  };
  return {pose,corner,rotation,center,sideAngle:reach*Math.atan2(tip.x-x,.133)};
}
