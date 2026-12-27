import test from 'node:test';
import assert from 'node:assert/strict';
import { SquikyMotion, SQUIKY_PERCH } from '../src/renderer/SquikyMotion.ts';

const viewer={x:0,y:.5,z:.94};
const left={x:-.36,y:.003,z:.07};
const right={x:.25,y:.003,z:.07};
const random=()=>.5;
const advance=(motion,seconds,card=null,hz=60)=>{
  for(let i=0;i<Math.round(seconds*hz);i++)motion.update(1/hz,viewer,card);
  return {...motion.pose};
};
const finite=(pose)=>assert.ok(Object.values(pose).every(Number.isFinite));

test('Squiky looks toward the actual selected card, independent of body yaw',()=>{
  const rig=new SquikyMotion(random);
  const a=advance(rig,1,left);
  const b=advance(rig,1,right);
  assert.ok(b.headYaw-a.headYaw>.65);
  assert.ok(a.headPitch>.15 && b.headPitch>.15);
  assert.ok(Math.abs(a.bodyYaw)<=.11 && Math.abs(b.bodyYaw)<=.11);
  const c=advance(rig,2);
  assert.ok(c.headPitch<0,'viewer is above the tabletop');
});

test('rapid nine-card draw keeps each transition bounded and settles back to the viewer',()=>{
  const rig=new SquikyMotion(random);
  let prev={...rig.pose};
  for(let index=0;index<9;index++){
    rig.draw({x:-.22,y:.08,z:.31},{x:(index%3-1)*.12,y:.003,z:Math.floor(index/3)*.14-.13});
    for(let i=0;i<7;i++){
      const p=rig.update(1/60,viewer,null);
      finite(p);
      assert.ok(Math.abs(p.headYaw-prev.headYaw)<.45);
      assert.ok(Math.abs(p.headReach)<.006);
      assert.ok(Math.abs(p.bodyLift)<.005);
      prev={...p};
    }
  }
  const p=advance(rig,2);
  assert.ok(p.headPitch<0 && Math.abs(p.headReach)<.0001);
  assert.ok(p.leftWing<.001 && p.rightWing<.001);
  assert.equal(SQUIKY_PERCH.y,.002);
});

test('special reveal has a finite asymmetrical wing response even during an existing nod',()=>{
  const rig=new SquikyMotion(random);
  rig.draw(left,right);
  advance(rig,.17);
  rig.reveal(right,true);
  let peak=0,difference=0;
  for(let i=0;i<90;i++){
    const p=rig.update(1/60,viewer,right);
    finite(p);
    peak=Math.max(peak,p.leftWing);
    difference=Math.max(difference,p.leftWing-p.rightWing);
  }
  assert.ok(peak>.15 && peak<.4);
  assert.ok(difference>.012);
  assert.ok(rig.pose.leftWing<.005);
});

test('blink closes completely, reopens and repeats without getting stuck',()=>{
  const rig=new SquikyMotion(random);
  let max=0,openedAfter=false,wasClosed=false,closures=0;
  let previous=0;
  for(let i=0;i<850;i++){
    const {blink}=rig.update(1/120,viewer,null);
    max=Math.max(max,blink);
    if(blink>.98 && previous<=.98){closures++;wasClosed=true;}
    if(wasClosed && blink===0)openedAfter=true;
    assert.ok(blink>=0&&blink<=1);
    previous=blink;
  }
  assert.ok(max>.99 && openedAfter);
  assert.ok(closures>=2);
});

test('idle wing preening is interrupted by the next draw, and reset drops stale attention',()=>{
  const rig=new SquikyMotion(random);
  advance(rig,11.9);
  assert.ok(rig.pose.headYaw<-.95 && rig.pose.rightWing>.025);
  rig.draw(left,right);
  const p=advance(rig,.9);
  assert.ok(p.headYaw>-.8);
  rig.reveal(left,true);
  rig.resetAttention();
  const after=advance(rig,1.3);
  assert.ok(after.leftWing<.005 && after.headPitch<0);
});

test('motion is stable at 30 and 60 Hz and clamps long or invalid deltas',()=>{
  const a=new SquikyMotion(random),b=new SquikyMotion(random);
  a.reveal(right,true);b.reveal(right,true);
  const p=advance(a,.6,right,30),q=advance(b,.6,right,60);
  for(const key of ['headYaw','headPitch','leftWing','rightWing','bodyLift']){
    assert.ok(Math.abs(p[key]-q[key])<.045,key);
  }
  for(const dt of [0,-1,NaN,Infinity,20])finite(a.update(dt,viewer,null));
});

test('studying a card produces a lateral curiosity tilt that settles naturally',()=>{
  const rig=new SquikyMotion(random);
  const base=advance(rig,1,right);
  rig.study(right);
  const curious=advance(rig,.46,right);
  assert.ok(curious.headRoll-base.headRoll>.09,'curiosity uses a lateral head tilt');
  assert.ok(curious.headReach>.001);
  assert.ok(curious.leftWing<.001);
  const settled=advance(rig,1.3,right);
  assert.ok(Math.abs(settled.headRoll)<.08);
  assert.ok(settled.headReach<.0001);
});

test('gaze is relative to Squiky’s actual position after a delivery, not a fixed perch',()=>{
  const a=new SquikyMotion(random),b=new SquikyMotion(random),c=new SquikyMotion(random);
  const localAnchor={x:0,y:.002,z:0,yaw:0};
  const movedAnchor={x:.28,y:.002,z:-.22,yaw:0};
  const local={x:.09,y:.004,z:.30};
  const moved={x:local.x+.28,y:local.y,z:local.z-.22};
  for(let i=0;i<90;i++){
    a.update(1/60,viewer,local,localAnchor);
    b.update(1/60,viewer,moved,movedAnchor);
    c.update(1/60,viewer,moved,{...movedAnchor,yaw:.70});
  }
  assert.ok(Math.abs(a.pose.headYaw-b.pose.headYaw)<1e-8);
  assert.ok(Math.abs(a.pose.headPitch-b.pose.headPitch)<1e-8);
  assert.ok(c.pose.headYaw<b.pose.headYaw-.45);
});

test('watches the actual rising paper before reacting, without premature celebratory movement',()=>{
  const a=new SquikyMotion(random),b=new SquikyMotion(random);
  const card={x:.015,y:.003,z:-.05};
  advance(a,.5,card);advance(b,.5,card);
  a.watchFlip(card,.64);b.watchFlip(card,.64);
  const raised={...card,y:.068};
  const lookedUp=advance(a,.30,raised),lookedDown=advance(b,.30,card);
  assert.ok(lookedUp.headPitch<lookedDown.headPitch-.08,'gaze follows actual card height');
  assert.ok(lookedUp.leftWing<.001&&lookedUp.rightWing<.001);
  a.reveal(card,true);
  assert.ok(advance(a,.55,card).leftWing>.1,'reaction occurs only after reveal');
});

test('resting selection releases the gaze and is periodically checked again; live paper stays tracked',()=>{
  const rig=new SquikyMotion(random),live=new SquikyMotion(random);
  const anchor={x:0,y:.002,z:0,yaw:0};
  const card={x:.12,y:.003,z:.22};
  let examined=false,rested=false,checkedAgain=false;
  for(let i=0;i<60*15;i++){
    const t=i/60;
    const p=rig.update(1/60,viewer,card,anchor,'passive');
    const q=live.update(1/60,viewer,card,anchor,'live');
    if(t>1&&t<2.6){examined||=p.headPitch>.28;}
    if(t>4&&t<11){rested||=p.headPitch<-.1;}
    if(rested&&t>11){checkedAgain||=p.headPitch>.28;}
    if(t>1)assert.ok(q.headPitch>.28,'moving target remains in focus');
  }
  assert.ok(examined&&rested&&checkedAgain);
  const other={x:-.12,y:.003,z:.22};
  for(let i=0;i<35;i++)rig.update(1/60,viewer,other,anchor,'passive');
  assert.ok(rig.pose.headYaw<-.3,'a newly selected card immediately retargets');
});

test('a new flip interrupts the previous delight and cannot restart it ahead of landing',()=>{
  const rig=new SquikyMotion(random);
  rig.reveal(right,true);
  advance(rig,.48,right);
  assert.ok(rig.pose.leftWing>.15);
  rig.watchFlip(left,.64);
  const quiet=advance(rig,.35,{...left,y:.05});
  assert.ok(quiet.leftWing<.005&&quiet.rightWing<.005);
  assert.ok(quiet.ruffle<.01);
  const before=advance(rig,.25,left);
  assert.ok(before.leftWing<.001);
  rig.reveal(left,true);
  assert.ok(advance(rig,.5,left).leftWing>.1);
});

test('a spontaneous feather shake is brief, interrupts on attention, and is omitted in reduced motion',()=>{
  const a=new SquikyMotion(random),b=new SquikyMotion(random);
  let peak=0,quiet=0;
  for(let i=0;i<60*6.28;i++){
    const p=a.update(1/60,viewer,null);
    const q=b.update(1/60,viewer,null,SQUIKY_PERCH,'live',true);
    peak=Math.max(peak,p.ruffle);quiet=Math.max(quiet,q.ruffle,q.bellyRuffle);
  }
  assert.ok(peak>.5&&peak<=1);
  assert.equal(quiet,0);
  a.study(right);
  assert.ok(advance(a,.65,right).ruffle<.002);
  b.reveal(right,true);
  for(let i=0;i<34;i++)b.update(1/60,viewer,right,SQUIKY_PERCH,'live',true);
  assert.ok(b.pose.leftWing<.1,'subdued celebration');
});

test('both lids blink with a slight offset, fully reopen, and may perform a double blink',()=>{
  const rig=new SquikyMotion(()=>.1);
  let offset=0,closures=0,prev=0;
  for(let i=0;i<240*2.7;i++){
    const p=rig.update(1/240,viewer,null);
    offset=Math.max(offset,Math.abs(p.blink-p.blinkRight));
    if(p.blink>.98&&prev<=.98)closures++;
    assert.ok(p.blinkRight>=0&&p.blinkRight<=1);
    prev=p.blink;
  }
  assert.ok(offset>.03&&offset<.5);
  assert.equal(closures,2);
  assert.equal(rig.pose.blink,0);assert.equal(rig.pose.blinkRight,0);
});

test('tail follows the mantle, settles and balances preening at different rates',()=>{
  for(const hz of [30,60,120]){
    const rig=new SquikyMotion(random);
    assert.equal(advance(rig,5.9,null,hz).tailFan,0);
    const open=advance(rig,.45,null,hz);
    assert.ok(open.tailFan>.88 && open.tailFan<=1);
    assert.ok(advance(rig,1.4,null,hz).tailFan<.001);
    const grooming=advance(rig,4.25,null,hz);
    assert.ok(grooming.tailFan>.3 && grooming.tailYaw<-.08);
    assert.ok(advance(rig,.7,left,hz).tailFan<.001);
  }
  const quiet=new SquikyMotion(random);
  for(let i=0;i<850;i++){
    const pose=quiet.update(1/60,viewer,null,SQUIKY_PERCH,'live',true);
    assert.equal(pose.tailFan,0);
    assert.equal(pose.tailYaw,0);
  }
});

test('idle inspection turns before reaching, holds one eye towards the viewer and settles',()=>{
  for(const hz of [30,60,120]){
    const rig=new SquikyMotion(random);
    const rest=advance(rig,2.8,null,hz);
    const turn=advance(rig,.25,null,hz);
    const hold=advance(rig,.5,null,hz);
    assert.ok(turn.headYaw-rest.headYaw>.28 && turn.headReach<.005);
    assert.ok(hold.headRoll<-.28 && hold.headReach>.009);
    assert.ok(advance(rig,.4,null,hz).ruffle>.1);
    const settled=advance(rig,.65,null,hz);
    assert.ok(Math.abs(settled.headYaw-rest.headYaw)<.01 && settled.headReach<.0001);
    const opposite=advance(rig,11.4,null,hz);
    assert.ok(opposite.headRoll>.28 && opposite.headReach>.009);
  }
});

test('idle inspection yields to moving cards, reset and reduced motion',()=>{
  for(const action of ['flip','reset','reduced']){
    const rig=new SquikyMotion(random);
    assert.ok(advance(rig,3.5).headReach>.009);
    if(action==='flip')rig.watchFlip(left,.8);
    if(action==='reset')rig.resetAttention();
    for(let i=0;i<30;i++)rig.update(1/60,viewer,action==='flip'?left:null,SQUIKY_PERCH,'live',action==='reduced');
    assert.ok(rig.pose.headReach<.0001 && rig.pose.ruffle<.001);
    if(action==='flip')assert.ok(rig.pose.headYaw<-.9 && rig.pose.headPitch>.25);
  }
  const quiet=new SquikyMotion(random);
  for(let i=0;i<900;i++)assert.equal(quiet.update(1/60,viewer,null,SQUIKY_PERCH,'live',true).headReach,0);
});

test('mantle wave travels down the breast at the same speed across refresh rates',()=>{
  for(const hz of [30,60,120]){
    const rig=new SquikyMotion(random);
    let collar=0,belly=0,first=0,last=0;
    for(let i=1;i<=7*hz;i++){
      const p=rig.update(1/hz,viewer,null);
      if(p.ruffle>collar){collar=p.ruffle;first=i/hz;}
      if(p.bellyRuffle>belly){belly=p.bellyRuffle;last=i/hz;}
    }
    assert.ok(collar>.85 && Math.abs(collar-belly)<.015);
    assert.ok(Math.abs(last-first-.145)<=1/hz);
    const interrupted=new SquikyMotion(random);
    advance(interrupted,6.2,null,hz);
    interrupted.watchFlip(right,1);
    const end=advance(interrupted,.55,right,hz);
    assert.ok(end.bellyRuffle<.001 && end.ruffle<.001);
  }
});
