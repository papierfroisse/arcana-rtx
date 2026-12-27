import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {SPREAD_CATALOG} from '../src/engine/divination/SpreadDefinitions.ts';
import {cardMetrics,stackLayerY,tablePlan,largeGrid,CLOTH_BACK} from '../src/renderer/TableLayout.ts';
import {SquikyDeal,SquikyHome,cardRotationForYaw,gripForCard} from '../src/renderer/SquikyDeal.ts';
import {SQUIKY_PERCH} from '../src/renderer/SquikyMotion.ts';
import {phoneRevealFrame,portraitDealFrame,nineConsultationFrame,paintedPortraitFrame,tableFrame,synthesisFrame,cardCorners} from '../src/renderer/ConsultationFraming.ts';
import {placePlate} from '../src/renderer/RefugePlate.ts';

const decks=[[58,98],[66,120],[56,89]];
const small=Object.values(SPREAD_CATALOG).filter(s=>s.cardCount>0&&s.cardCount<13);
const windows=[[682,679],[1366,768],[1920,1080],[1900,700],[2560,1080],[1024,768],[900,900],[900,1000],[1280,500],[844,390],[667,375],[600,900],[390,844],[360,860],[768,1024],[820,1000]];
const each=fn=>{for(const s of small)for(const mm of decks)for(const portrait of [false,true]){
  const m=cardMetrics(mm),plan=tablePlan(s.id,m,portrait);
  assert.ok(plan,s.id);assert.equal(plan.slots.length,s.cardCount);
  fn({s,m,plan,portrait,label:JSON.stringify([s.id,mm,portrait])});
}};
const cameraFor=(frame,aspect)=>{
  const c=new THREE.PerspectiveCamera(frame.fov,aspect,.02,24);
  c.position.set(...frame.position);c.lookAt(...frame.look);c.updateMatrixWorld();return c;
};
const screen=(p,c)=>{const v=new THREE.Vector3(...p).project(c);return [(v.x+1)/2,(1-v.y)/2]};
const corners=(s,m)=>cardCorners([s],m).map(p=>[p[0],p[2]]);
function overlap(a,b,m){
  const A=corners(a,m),B=corners(b,m);
  return [a.yaw,a.yaw+Math.PI/2,b.yaw,b.yaw+Math.PI/2].every(t=>{
    const on=P=>P.map(p=>p[0]*Math.cos(t)-p[1]*Math.sin(t)),p=on(A),q=on(B);
    return Math.max(...p)>Math.min(...q)&&Math.max(...q)>Math.min(...p);
  });
}
test('every spread up to twelve cards shares the table, without overlapping paper',()=>each(({s,m,plan,label})=>{
  const pile={...plan.stack,y:0};
  plan.slots.forEach((a,i)=>{
    assert.ok(!overlap(a,pile,m),'pile covers a card '+label+i);
    plan.slots.slice(0,i).forEach((b,j)=>{
      if(s.id==='celtic_cross'&&j===0&&i===1){assert.ok(a.y>b.y+m.thickness);return}
      assert.ok(!overlap(a,b,m),label+i+j);
    });
  });
}));
test('Squiky deals every spread of every deck from the same pile and never leaves the cloth',()=>each(({s,m,plan,label})=>{
  const home=new THREE.Vector3(SQUIKY_PERCH.x,SQUIKY_PERCH.y,SQUIKY_PERCH.z);
  let root=home.clone(),yaw=SQUIKY_PERCH.yaw,total=0;
  plan.slots.forEach((slot,i)=>{
    const source=new THREE.Vector3(plan.stack.x,stackLayerY(40-i,m.thickness),plan.stack.z);
    const from=gripForCard(source,cardRotationForYaw(plan.stack.yaw),m.height);
    const to=gripForCard(new THREE.Vector3(slot.x,slot.y,slot.z),cardRotationForYaw(slot.yaw),m.height);
    const deal=new SquikyDeal(root,yaw,from,plan.stack.yaw,to,slot.yaw,i===plan.slots.length-1,m.height,plan.footLift(i),plan.lane);
    const duration=deal.duration;total+=duration;
    let held=false,laid=false;
    for(let t=0;t<=duration+.005;t+=.005){
      const p=deal.sample(t);
      const tip=p.root.clone().add(new THREE.Vector3(Math.sin(p.yaw)*p.forward,p.gripY-p.root.y,Math.cos(p.yaw)*p.forward));
      if(p.attached&&!held){held=true;assert.ok(tip.distanceTo(from)<.0004,label)}
      if(p.placed&&!laid){laid=true;assert.ok(held&&tip.distanceTo(to)<.0004,label)}
      assert.ok(p.root.z>CLOTH_BACK+.03,'off the cloth '+label+p.root.z);
      for(const foot of p.feet??[]){
        const l=foot.position.clone().sub(new THREE.Vector3(plan.stack.x,0,plan.stack.z)).applyAxisAngle(new THREE.Vector3(0,1,0),-plan.stack.yaw);
        assert.ok(Math.abs(l.x)>m.width/2||Math.abs(l.z)>m.height/2,'walks on the pile '+label+i+p.phase);
      }
    }
    const end=deal.sample(duration);assert.ok(end.done);root=end.root;yaw=end.yaw;
  });
  assert.ok(root.distanceTo(home)<1e-8);
  assert.ok(total<6.5*s.cardCount,label+total);
}));
test('Squiky walks home from anywhere on the spread',()=>{
  const walk=new SquikyHome(new THREE.Vector3(.1,.002,.08),.2),end=walk.sample(walk.duration);
  assert.ok(walk.duration<2.5&&end.done);
  assert.ok(end.root.distanceTo(new THREE.Vector3(SQUIKY_PERCH.x,SQUIKY_PERCH.y,SQUIKY_PERCH.z))<1e-8);
});
test('in every window the painted cloth reaches behind the pigeon and the picture covers the glass',()=>{
  for(const [w,h] of windows)for(const s of small)for(const mm of decks){
    const a=w/h,m=cardMetrics(mm),label=JSON.stringify([w,h,s.id,mm]);
    const frame=s.id==='box_of_nine'?(a<1?paintedPortraitFrame:nineConsultationFrame)(a,m):tableFrame(a,m,tablePlan(s.id,m,a<1));
    const c=cameraFor(frame,a),line=z=>screen([SQUIKY_PERCH.x,0,z],c)[1];
    const edge={far:line(CLOTH_BACK-.20),near:line(CLOTH_BACK)};
    assert.ok(edge.far<edge.near&&edge.near<line(SQUIKY_PERCH.z),label);
    const tall=a<.82,[iw,ih]=tall?[852,1846]:[1671,941];
    const p=placePlate(w,h,iw,ih,tall,edge);
    const cloth=(p.y+(tall?.363:.357)*p.height)/h;
    assert.ok(cloth>=edge.far-1e-6&&cloth<=edge.near+1e-6,label+JSON.stringify({cloth,edge}));
    assert.ok(p.x<=1e-6&&p.y<=1e-6&&p.x+p.width>=w-1e-6&&p.y+p.height>=h-1e-6,'hole '+label);
    assert.ok(Math.abs(p.width/p.height-iw/ih)<1e-6);
  }
});
test('cards and pigeon stay in the free part of the glass for every spread',()=>{
  for(const [w,h] of windows)for(const s of small)for(const mm of decks){
    if(s.id==='box_of_nine')continue;
    const a=w/h,m=cardMetrics(mm),plan=tablePlan(s.id,m,a<1),c=cameraFor(tableFrame(a,m,plan),a);
    const pts=[...cardCorners(plan.slots,m),[-.134,.215,-.326]].map(p=>screen(p,c)),label=JSON.stringify([w,h,s.id,mm]);
    const [right,bottom]=a<1?[.98,.71]:[.77,.96];
    for(const [x,y] of pts)assert.ok(x>.02&&x<right&&y>.08&&y<bottom,label+[x,y]);
  }
});
test('closing view fills the area beside the reading with all the cards',()=>{
  for(const [w,h] of windows)for(const s of small)for(const mm of decks){
    const a=w/h,m=cardMetrics(mm),slots=tablePlan(s.id,m,a<1).slots;
    const area=a<1?{left:.025,right:.975,top:.08,bottom:.52}:{left:.025,right:.60,top:.09,bottom:.97};
    const pts=cardCorners(slots,m).map(p=>screen(p,cameraFor(synthesisFrame(a,m,slots,area),a)));
    const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),label=JSON.stringify([w,h,s.id,mm,Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)]);
    assert.ok(Math.min(...xs)>area.left-.01&&Math.max(...xs)<area.right+.01&&Math.min(...ys)>area.top-.01&&Math.max(...ys)<area.bottom+.01,label);
    const fill=Math.max((Math.max(...xs)-Math.min(...xs))/(area.right-area.left),(Math.max(...ys)-Math.min(...ys))/(area.bottom-area.top));
    if(s.cardCount>2)assert.ok(fill>.93,label);
  }
});

test('portrait deal keeps the pile, moving paper and tail inside the shot',()=>{
  for(const s of small)for(const mm of decks){
    const m=cardMetrics(mm),plan=tablePlan(s.id,m,true);
    const cameras=[.37,390/844,.61,.8,.99].map(a=>cameraFor(portraitDealFrame(a,m,plan),a));
    const q=new THREE.Vector3();
    function inside(p,what){
      for(const camera of cameras){
        q.copy(p).project(camera);
        if(!(Math.abs(q.x)<.99&&q.y<.85&&q.y>-.46))
          assert.fail(JSON.stringify([s.id,mm,camera.aspect,what,q.toArray()]));
      }
    }
    for(const pt of cardCorners([...plan.slots,{...plan.stack,y:.022}],m))
      inside(new THREE.Vector3(...pt),'paper');
    let root=new THREE.Vector3(SQUIKY_PERCH.x,SQUIKY_PERCH.y,SQUIKY_PERCH.z),yaw=SQUIKY_PERCH.yaw;
    const grip=s=>gripForCard(new THREE.Vector3(s.x,s.y,s.z),cardRotationForYaw(s.yaw),m.height);
    for(const [i,slot] of plan.slots.entries()){
      const source=grip({...plan.stack,y:stackLayerY(40-i,m.thickness)});
      const deal=new SquikyDeal(root,yaw,source,plan.stack.yaw,grip(slot),slot.yaw,
        i===plan.slots.length-1,m.height,plan.footLift(i),plan.lane);
      for(let t=0;t<deal.duration;t+=1/30){
        const p=deal.sample(t),axis=new THREE.Vector3(Math.sin(p.yaw),0,Math.cos(p.yaw));
        // Folded tail in the walking pose, including the rig's world scale.
        inside(p.root.clone().addScaledVector(axis,-.23).setY(.12),'tail '+p.phase);
        if(!p.attached)continue;
        const tip=p.root.clone().addScaledVector(axis,p.forward).setY(p.gripY);
        const rotation=cardRotationForYaw(p.yaw,p.cardPitch);
        for(const x of [-m.width/2,m.width/2])for(const z of [0,m.height])
          inside(new THREE.Vector3(x,0,z).applyQuaternion(rotation).add(tip),'in flight');
      }
      const end=deal.sample(deal.duration);root=end.root;yaw=end.yaw;
    }
  }
});

test('large grids never overlap and houses keep their order',()=>{
  for(const [id,count] of [['astrological_wheel',13],['grand_tableau',36]])for(const mm of decks)for(const portrait of [true,false]){
    const m=cardMetrics(mm),places=Array.from({length:count},(_,i)=>largeGrid(id,i,m,portrait));
    places.forEach((a,i)=>places.slice(0,i).forEach((b,j)=>
      assert.ok(Math.abs(a.x-b.x)>=m.width+.003||Math.abs(a.z-b.z)>=m.height+.003,id+i+'/'+j)));
  }
  assert.equal(largeGrid('three_cards',0,cardMetrics(decks[0]),true),null);
});

test('upright phone reading: cards fill the width and stay above the dock',()=>{
  for(const s of small)for(const mm of decks)for(const [w,h] of [[390,844],[360,640],[412,915]]){
    const m=cardMetrics(mm),plan=tablePlan(s.id,m,true),a=w/h;
    const pts=cardCorners(plan.slots,m).map(p=>screen(p,cameraFor(phoneRevealFrame(a,m,plan),a)));
    const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),label=JSON.stringify([s.id,mm,w,Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)]);
    assert.ok(Math.min(...xs)>.015&&Math.max(...xs)<.985&&Math.min(...ys)>.06&&Math.max(...ys)<.84,label);
    if(s.id==='box_of_nine'&&a<.5)assert.ok(Math.max(...xs)-Math.min(...xs)>.88,label);
  }
});
