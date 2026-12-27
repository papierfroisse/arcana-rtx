import type {Reaction} from '../engine/DailyCard.ts';
import {throatPulse} from '../audio/SquikyCall.ts';
import {Vector3,Quaternion} from 'three';
import {cardSupportHeight} from './CardReveal.ts';
import {sampleGait,type GaitKey} from './SquikyGait.ts';
import {SQUIKY_PERCH as home} from './SquikyMotion.ts';
import {cardSurfaceY,type CardMetrics} from './TableLayout.ts';
import type {DealPose} from './SquikyDeal.ts';

export const TURN={touch:1.55,lift:1.68,land:2.55,coo:3.64,end:4.95};
function ease(t:number,a:number,b:number){
  const u=Math.min(1,Math.max(0,(t-a)/(b-a)));
  return u*u*(3-2*u);
}
export interface TableTurn{
  position:Vector3;
  yaw:number;
  reversed:boolean;
  start:GaitKey;
}
// The longitudinal edge stays on the cloth. The opposite corner travels
// around it, driving the head and the card from the same world constraint.
export function sampleTurn(t:number,m:CardMetrics,variant=0,idleSeconds=0,reaction:Reaction='delight',table?:TableTurn){
  const beat=(a:number,b:number)=>ease(t,a,b);
  const x=-.035,z=-.03,y=cardSurfaceY(m.thickness);
  const angle=Math.PI*(1-beat(TURN.lift,TURN.land));
  const rotation=new Quaternion().setFromAxisAngle(new Vector3(0,0,1),angle);
  const corner=new Vector3(m.width/2,0,-m.height/2+.003);
  const center=new Vector3(m.width/2,0,0).applyQuaternion(rotation).add(new Vector3(x,y,z));
  if(table){
    // Within a spread the supporting edge slides beneath the sheet. Rolling
    // around the short axis for reversed cards preserves the original back.
    if(table.reversed){
      rotation.setFromAxisAngle(new Vector3(1,0,0),Math.PI-angle)
        .multiply(new Quaternion().setFromAxisAngle(new Vector3(0,0,1),Math.PI));
    }
    rotation.premultiply(new Quaternion().setFromAxisAngle(new Vector3(0,1,0),table.yaw));
    center.copy(table.position);
    center.y+=cardSupportHeight(rotation,m)-m.thickness/2;
  }
  const tip=corner.clone().applyQuaternion(rotation).add(center);
  const start=table?.start??{root:new Vector3(home.x,home.y,home.z),yaw:home.yaw};
  // Keep the feet stationary through the turn, including a reverse roll.
  const offset=table ? .080 : .084;
  const depth=table?.reversed ? .111 : .145;
  const at={root:new Vector3((table?.position.x??x)-offset,home.y,
    (table?table.position.z-m.height/2+.003:tip.z)-depth),yaw:Math.atan2(offset,.145)};
  const dx=tip.x-at.root.x,dz=tip.z-at.root.z;
  const travel=Math.atan2(at.root.x-start.root.x,at.root.z-start.root.z);
  const heading=table?Math.max(-1.3,Math.min(1.3,travel)):travel;
  const face={...start,yaw:heading},arrive={...at,yaw:heading};
  const back={root:at.root.clone().add(new Vector3(-.018,0,table?-.041:-.068)),yaw:.46};
  const [a,b,q]=t<.22?[start,face,beat(0,.22)] as const:
    t<.84?[face,arrive,beat(.22,.84)] as const:
    t<2.89?[arrive,at,beat(.84,1.08)] as const:[at,back,beat(2.89,3.54)] as const;
  const gait=sampleGait(a,b,q),root=a.root.clone().lerp(b.root,q);
  const reach=beat(1.18,TURN.touch)-beat(TURN.land+.08,2.96);
  const inspect=beat(.87,1.1)-beat(1.18,1.49);
  const side=[1,-1,.64][variant%3]!;
  const glance=beat(2.68,2.95)-beat(3.05,3.36);
  const call=reaction!=='delight'?0:beat(3.48,3.78)-beat(4.39,4.77);
  const alert=reaction==='alert'?beat(3.43,3.65)-beat(4.28,4.74):0;
  const study=reaction==='study'?beat(3.42,3.88)-beat(4.1,4.78):0;
  const pulse=reaction!=='delight'?0:throatPulse(t-TURN.coo);
  const idle=idleSeconds%5.3;
  const resting=ease(idleSeconds,0,.4);
  const restingBlink=ease(idle,1.9,1.96)-ease(idle,1.96,2.06);
  const nod=!alert&&variant%3===2?beat(3.87,4.02)-beat(4.02,4.22):0;
  const attached=t>=TURN.touch&&t<=TURN.land;
  const pose:DealPose={
    phase:t<.84?'approach':t<1.18?'inspect':t<TURN.touch?'lower':attached?'lift':'recover',
    entryBlend:table?beat(0,.18):1,
    root,yaw:a.yaw+(b.yaw-a.yaw)*q,walk:gait.activity,feet:gait.feet,gaitPhase:gait.phase,distance:0,
    forward:.124+reach*(Math.hypot(dx,dz)-.124)-.009*call+.002*pulse,
    gripY:.155+.019*alert-.022*study+reach*(tip.y-.155)-.034*inspect+.009*call+.002*pulse-.011*nod-.021*glance+.0015*resting*Math.sin(idleSeconds*2.7)+.003*gait.activity*Math.sin(gait.phase),
    jaw:.18*(beat(1.28,1.54)-beat(1.55,1.67)+beat(2.55,2.63)-beat(2.63,2.8))+.025*pulse,
    lookYaw:side*.41*study+side*.36*inspect+.29*glance-.24*beat(3.21,3.6)+resting*.13*Math.sin(idleSeconds*1.52),
    lookRoll:-side*.38*study-side*.26*inspect-.16*glance+side*.13*beat(3.35,3.66),
    blink:(reaction==='alert'?beat(4.16,4.24)-beat(4.24,4.37):beat(3.28,3.34)-beat(3.34,3.44))+restingBlink,
    breath:.017*call+.009*pulse+.008*resting*Math.sin(idleSeconds*2.7),
    ruffle:call*(.65+.35*pulse),attached,placed:t>=TURN.land,done:t>=TURN.end
  };
  return {pose,corner,rotation,center,sideAngle:reach*(Math.atan2(dx,dz)-at.yaw)};
}

export function turnFrame(aspect:number){
  const portrait=aspect<1;
  return {
    position:[portrait?-.081:-.062,.28,portrait?.48:.44] as const,
    look:[portrait?-.081:-.062,.076,-.14] as const,
    fov:portrait?Math.max(42,2*Math.atan(.252/aspect)*180/Math.PI):36
  };
}
