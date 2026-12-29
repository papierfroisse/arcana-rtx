import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import {linenLight,CANDLE_BASE} from '../src/renderer/LinenLight.ts';
import {buildPaintedRoom} from '../src/renderer/PaintedRefuge.ts';
import {placePlate} from '../src/renderer/RefugePlate.ts';
import {candleFlicker} from '../src/renderer/CabinLighting.ts';
import {paintedPortraitFrame,nineConsultationFrame} from '../src/renderer/ConsultationFraming.ts';
import {cardMetrics} from '../src/renderer/TableLayout.ts';

test('linen wash leaves the room alone and separates cool daylight from warm spill',()=>{
  for(const tall of [true,false]){
    const {w,h,pixels}=linenLight(tall);
    assert.ok(pixels.length<350000);
    const at=(x,y)=>{const i=4*(Math.floor(y*h)*w+Math.floor(x*w));return pixels.slice(i,i+4)};
    for(let i=0;i<w;i++)assert.equal(at(i/w,.35)[3],0);
    const window=at(.43,.58),candle=at(.16,.464),fire=at(.81,.53);
    assert.ok(window[2]>window[0]&&window[3]>230);
    for(const light of [candle,fire])assert.ok(light[0]>light[1]&&light[1]>light[2]&&light[3]>100);
  }
});

test('the 3D candle projects back onto its saucer after portrait and landscape changes',()=>{
  const saved=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>({beginPath(){},ellipse(){},fill(){},fillRect(){},stroke(){},moveTo(){},quadraticCurveTo(){}})})};
  try{
    let paints=0,r;
    const room=buildPaintedRoom(new THREE.Scene(),(_,w,h,view,edge)=>{
      paints++;
      const portrait=w/h<.82;
      return r={portrait,...placePlate(w,h,portrait?852:1671,portrait?1846:941,portrait,edge)};
    });
    const candle=room.root.children.find(o=>o.isPointLight);
    assert.equal(room.root.children.filter(o=>o.isLight&&o.castShadow).length,1);
    for(const aspect of [16/9,390/844,4/3]){
      const f=(aspect<1?paintedPortraitFrame:nineConsultationFrame)(aspect,cardMetrics([58,98]));
      const cam=new THREE.PerspectiveCamera(f.fov,aspect,.02,24);
      cam.position.set(...f.position);cam.lookAt(...f.look);
      const before=paints;
      room.layout(cam,'room');room.layout(cam,'room');
      room.update(3);
      assert.equal(paints,before+1);
      assert.equal(candle.intensity,.42*candleFlicker(3,.9));
      const steady=candle.intensity;
      room.update(3,1);
      assert.ok(Math.abs(candle.intensity-steady*.76)<1e-8);
      room.update(3,0);
      assert.equal(candle.intensity,steady);
      assert.equal(paints,before+1);
      const p=candle.position.clone().setY(0).project(cam);
      const h=Math.round(Math.min(1846,Math.sqrt(1800000/aspect))),w=Math.round(h*aspect);
      const base=aspect<1?CANDLE_BASE.tall:CANDLE_BASE.wide;
      assert.ok(Math.abs((p.x+1)*w/2-r.x-base.x*r.width)<1);
      assert.ok(Math.abs((1-p.y)*h/2-r.y-base.y*r.height)<1);
    }
  }finally{if(saved===undefined)delete globalThis.document;else globalThis.document=saved}
});
