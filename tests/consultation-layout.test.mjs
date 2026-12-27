import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import fs from 'node:fs';
import {nineSlot,cardMetrics} from '../src/renderer/TableLayout.ts';
import {nineConsultationFrame,paintedPortraitFrame,macroComposition} from '../src/renderer/ConsultationFraming.ts';
import {cardReadingSections} from '../src/ui/ReadingContent.ts';
import {faceOf} from '../src/engine/CardVoice.ts';

function screenBounds(aspect,frame,metrics) {
  const camera=new THREE.PerspectiveCamera(frame.fov,aspect,.02,24);
  camera.position.set(...frame.position);camera.lookAt(...frame.look);camera.updateMatrixWorld();
  const positions=[];
  for(let i=0;i<9;i++){
    const slot=nineSlot(i,metrics);
    for(const x of [-metrics.width/2,metrics.width/2])
      for(const z of [-metrics.height/2,metrics.height/2]){
        const v=new THREE.Vector3(x,0,z).applyAxisAngle(new THREE.Vector3(0,1,0),slot.yaw)
          .add(new THREE.Vector3(slot.x,slot.y,slot.z)).project(camera);
        positions.push([(v.x+1)/2,(1-v.y)/2]);
      }
  }
  return [0,1].flatMap(k=>[Math.min(...positions.map(p=>p[k])),Math.max(...positions.map(p=>p[k]))]);
}
test('Landscape square fits screen and the right interaction dock in both mobile widths',()=>{
  for(const a of [844/390,667/375,1365/768])for(const dims of [[58,98],[66,120],[56,89]]){
    const m=cardMetrics(dims);
    const [left,right,top,bottom]=screenBounds(a,nineConsultationFrame(a,m),m);
    assert.ok(left>.08&&right<.66&&top>.35&&bottom<.97,JSON.stringify({a,dims,left,right,top,bottom}));
  }
});
test('Closer Belline composition increases projected width without changing physical dimensions',()=>{
  const aspect=667/375,m=cardMetrics([58,98]);
  const old=screenBounds(aspect,{position:[-.042,.265,.49],look:[-.042,.032,-.10],fov:48},m);
  const recent=screenBounds(aspect,nineConsultationFrame(aspect,m),m);
  assert.ok(recent[1]-recent[0]>(old[1]-old[0])*1.1);
  assert.equal(m.width,.058);assert.equal(m.height,.098);
});
test('Macro reading card belongs to the left side in landscape and above text in portrait',()=>{
  for(const a of [844/390,667/375,1.33,.75])for(const dims of [[58,98],[66,120],[56,89]]){
    const m=cardMetrics(dims),v=macroComposition(a,m),width=v.heightFraction*m.width/m.height/a;
    const cx=(v.x+1)/2,cy=(1-v.y)/2;
    if(a>=1)assert.ok(cx-width/2>.025&&cx+width/2<.48&&cy-v.heightFraction/2>.10&&cy+v.heightFraction/2<.90);
    else assert.ok(cy+v.heightFraction/2<.50&&cy-v.heightFraction/2>0);
  }
});
test('Reading retains every symbol and speaks for the side that is up, for all three decks',()=>{
  for(const id of ['belline','marseille','lenormand']){
    const deck=JSON.parse(fs.readFileSync(new URL('../src/data/decks/'+id+'.json',import.meta.url)));
    for(const card of deck.cards){
      const orientation=card.meanings.reversedOrIllDignified.applicableAsReversed?'reversed':'upright';
      const sections=cardReadingSections({card,orientation,slotIndex:0,slotLabel:'Première carte'});
      assert.ok(sections.length>=4);
      const symbols=sections.find(s=>s.title==='Symboles');
      assert.equal(symbols.paragraphs.length,card.visualSymbolism.keySymbols.length+1);
      const face=faceOf({card,orientation});
      assert.equal(sections[0].paragraphs[0],face.sense);
      if(orientation==='reversed'){
        const shown=JSON.stringify(sections),u=card.meanings.upright;
        for(const text of [u.love,u.work,u.finances,u.energyWellbeing,u.advice])assert.ok(!shown.includes(text),card.id);
      }
    }
  }
});
test('Portrait square stays above the bottom controls and inside the glass',()=>{
  for(const a of [360/860,390/844,375/667,412/705,430/560])for(const dims of [[58,98],[66,120],[56,89]]){
    const m=cardMetrics(dims);
    const [left,right,top,bottom]=screenBounds(a,nineConsultationFrame(a,m),m);
    assert.ok(left>.025&&right<.975&&top>.15&&bottom<.70,JSON.stringify({a,dims,left,right,top,bottom}));
  }
});

import {FIREPLACE,TABLE_CANDLE} from '../src/renderer/CabinLighting.ts';
test('portrait keeps the live hearth, candle, window and pigeon inside the nine-card frame',()=>{
  for(const a of [.42,.46,.56,.67,.78])for(const dims of [[58,98],[66,120],[56,89]]){
    const frame=nineConsultationFrame(a,cardMetrics(dims));
    const camera=new THREE.PerspectiveCamera(frame.fov,a,.02,24);
    camera.position.set(...frame.position);camera.lookAt(...frame.look);camera.updateMatrixWorld();
    const [x,y,z]=FIREPLACE.position;
    const [px,py,pz]=TABLE_CANDLE.portraitPosition;
    for(const point of [[x,y+.32,z+.1],[px,py+.12,pz],[-.44,.15,-1.94],[-.134,.19,-.326]]){
      const p=new THREE.Vector3(...point).project(camera);
      assert.ok(Math.abs(p.x)<.94&&Math.abs(p.y)<.96,JSON.stringify({a,dims,point,p}));
    }
  }
});

test('painted portrait view enlarges the square and keeps Squiky whole above it',()=>{
  for(const a of [360/860,390/844,375/667,.75])for(const dims of [[58,98],[66,120],[56,89]]){
    const m=cardMetrics(dims),frame=paintedPortraitFrame(a,m);
    const [left,right,top,bottom]=screenBounds(a,frame,m);
    const old=screenBounds(a,nineConsultationFrame(a,m),m);
    const camera=new THREE.PerspectiveCamera(frame.fov,a,.02,24);
    camera.position.set(...frame.position);camera.lookAt(...frame.look);camera.updateMatrixWorld();
    const crown=new THREE.Vector3(-.134,.215,-.326).project(camera),side=new THREE.Vector3(-.215,.1,-.326).project(camera);
    const label=JSON.stringify({a,dims,left,right,top,bottom,crown:(1-crown.y)/2,side:(side.x+1)/2});
    assert.ok(left>.02&&right<.98&&bottom<.80&&top>.34,label);
    if(a<.6)assert.ok(right-left>(old[1]-old[0])*1.3,label);
    assert.ok(crown.y<.90&&side.x>-.98,label);
  }
});
