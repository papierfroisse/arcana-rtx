import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {SPREAD_CATALOG} from '../src/engine/divination/SpreadDefinitions.ts';
import {cardMetrics,stackLayerY,tablePlan,largeGrid,CLOTH_BACK} from '../src/renderer/TableLayout.ts';
import {SquikyDeal,SquikyHome,cardRotationForYaw,gripForCard} from '../src/renderer/SquikyDeal.ts';
import {SQUIKY_PERCH} from '../src/renderer/SquikyMotion.ts';
import {readingTransition,turnReadingFrame,readingFrame,dealFrame,nineConsultationFrame,paintedPortraitFrame,tableFrame,synthesisFrame,cardCorners} from '../src/renderer/ConsultationFraming.ts';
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

test('the deal shows every card, the pile and the head of Squiky, close up',()=>{
  for(const s of small)for(const mm of decks)for(const a of [.42,390/844,.5625,.8,1.33,1.6,1.78,2.16]){
    const m=cardMetrics(mm),plan=tablePlan(s.id,m,a<1),camera=cameraFor(dealFrame(a,m,plan),a);
    for(const p of [...cardCorners(plan.slots,m),[plan.stack.x,.02,plan.stack.z],[-.134,a<1?.20:.245,-.326]]){
      const [u,v]=screen(p,camera);
      assert.ok(u>.01&&u<.99&&v>.01&&v<.92,JSON.stringify([s.id,mm,a,u,v]));
    }
  }
});
test('nine cards are large on every screen, the far row too',()=>{
  for(const mm of decks)for(const [w,h,right] of [[1366,768,.76],[1440,900,.76],[1920,1080,.76],[844,390,.65]]){
    const m=cardMetrics(mm),plan=tablePlan('box_of_nine',m,false),a=w/h,camera=cameraFor(readingFrame(a,m,plan,right),a);
    const pts=cardCorners(plan.slots,m).map(p=>screen(p,camera)),ys=pts.map(p=>p[1]),xs=pts.map(p=>p[0]);
    assert.ok(Math.min(...ys)>.08&&Math.max(...ys)<.985&&Math.min(...xs)>.03&&Math.max(...xs)<right+.01,JSON.stringify([mm,w,Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)]));
    assert.ok(Math.max(...ys)-Math.min(...ys)>(w>900?.66:.78),JSON.stringify([mm,w,Math.min(...ys),Math.max(...ys)]));
    const far=pts.slice(0,4).map(p=>p[1]),near=pts.slice(24,28).map(p=>p[1]);
    assert.ok((Math.max(...far)-Math.min(...far))/(Math.max(...near)-Math.min(...near))>.42,JSON.stringify([mm,w,far,near]));
  }
});

test('the front row lies on the painted cloth, never on the bare wood',()=>{
  for(const [w,h] of [[1366,768],[1920,1080],[844,390]])for(const line of [-.3,0,.2]){
    const edge={far:line-.05,near:line,front:.99},r=placePlate(w,h,1671,941,false,edge);
    assert.ok(r.y+.90*r.height>=.99*h-1,JSON.stringify([w,h,line,r]));
    assert.ok(r.y<=.001&&r.y+r.height>=h-.001);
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
    const pts=cardCorners(plan.slots,m).map(p=>screen(p,cameraFor(readingFrame(a,m,plan),a)));
    const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),label=JSON.stringify([s.id,mm,w,Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)]);
    assert.ok(Math.min(...xs)>.015&&Math.max(...xs)<.985&&Math.min(...ys)>.06&&Math.max(...ys)<.84,label);
    if(s.id==='box_of_nine'&&a<.5)assert.ok(Math.max(...xs)-Math.min(...xs)>.88,label);
  }
});

test('the turn frames the approach, crown and paper without changing the close reading shot',()=>{
  for(const [w,h] of [[320,568],[390,844],[568,280],[844,390],[1366,768]]){
    const a=w/h,right=w>900?.76:.65;
    for(const mm of decks){
      const m=cardMetrics(mm),plan=tablePlan('box_of_nine',m,a<1);
      const points=cardCorners(plan.slots,m);
      for(const slot of plan.slots){
        const shot=turnReadingFrame(a,m,plan,SQUIKY_PERCH,slot,right);
        const camera=cameraFor(shot,a);
        for(const point of [...points,[SQUIKY_PERCH.x,.25,SQUIKY_PERCH.z],
          [slot.x-.08,.25,slot.z-m.height/2-.142],[slot.x-.098,.25,slot.z-m.height/2-.183]]){
          const [u,v]=screen(point,camera);
          assert.ok(u>.01&&u<(a<1?.99:right+.01)&&v>.07&&v<(a<1?.815:.97),JSON.stringify({w,h,mm,point,u,v}));
        }
      }
    }
  }
});

test('reading move settles in 420 ms and removes the outgoing layer early',()=>{
  let last=0,alpha=1;
  for(let ms=0;ms<=420;ms+=5){
    const {travel,opacity}=readingTransition(ms);
    assert.ok(travel>=last&&travel<=1&&opacity<=alpha&&opacity>=0);
    if(ms>=135)assert.equal(opacity,0);
    last=travel;alpha=opacity;
  }
  assert.deepEqual(readingTransition(0),{travel:0,opacity:1});
  assert.deepEqual(readingTransition(900),{travel:1,opacity:0});
});

test('the nine stay in view between the last step and the reading',()=>{
  for(const [w,h] of [[320,568],[390,844],[568,280],[844,390],[1366,768]]){
    const aspect=w/h,right=w>900?.76:.65;
    for(const mm of decks){
      const m=cardMetrics(mm),plan=tablePlan('box_of_nine',m,aspect<1);
      const points=cardCorners(plan.slots,m),end=readingFrame(aspect,m,plan,right);
      for(const slot of plan.slots){
        const start=turnReadingFrame(aspect,m,plan,SQUIKY_PERCH,slot,right);
        for(let ms=0;ms<=420;ms+=35){
          const {travel}=readingTransition(ms);
          const mix=(x,y)=>THREE.MathUtils.lerp(x,y,travel);
          const vec=(a,b)=>a.map((v,i)=>mix(v,b[i]));
          const cam=cameraFor({position:vec(start.position,end.position),look:vec(start.look,end.look),fov:mix(start.fov,end.fov)},aspect);
          for(const pt of points){
            const [u,v]=screen(pt,cam);
            assert.ok(u>0&&u<(aspect<1?1:right+.01)&&v>0&&v<(aspect<1?.84:1),JSON.stringify({w,h,mm,ms,u,v}));
          }
        }
      }
    }
  }
});
